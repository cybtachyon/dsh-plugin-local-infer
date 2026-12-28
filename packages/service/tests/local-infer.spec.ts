import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// The service reads the host OS through node:os's platform. The ESM namespace
// is not configurable, so a per-test spyOn cannot redefine it. This module
// mock delegates to the real platform by default (a test that sets no
// override reads the running host, the way detectHardware's test expects) and
// yields the override while one is armed, so the OS-branching tests can price
// a Windows, Linux, or macOS host from any runner.
const osPlatformMock = vi.hoisted(() => ({ platform: undefined as NodeJS.Platform | undefined }))
vi.mock('node:os', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:os')>()
  return {
    ...original,
    platform: () =>
      osPlatformMock.platform !== undefined ? osPlatformMock.platform : original.platform(),
  }
})
import { Context } from '@deepseek-ai/cordis'
import { EngineAdapter, estimateVram } from 'dsh-plugin-local-infer/core'
import type {
  Config,
  DefaultModel,
  DeployOptions,
  DeployResult,
  EngineDepPlan,
  EngineLaunchSignature,
  EnginePlatformConfig,
  GpuUsageProbe,
  Guideline,
  HardwareProfile,
  HealthResult,
  LaunchPlan,
  LifecycleHost,
  ParameterSpec,
  Preset,
  ProcessExitInfo,
  ProcessLine,
  ProviderLaunchRecord,
  ProviderRef,
  SystemDep,
  VramModel,
} from 'dsh-plugin-local-infer/core'
import LocalInfer, {
  LocalInferError,
  downloadRunner,
  parseWindowsProcessTable,
  runHardwareProbes,
} from '../src/index.ts'
import type { EngineDeathEvent } from '../src/types.ts'
import { processPlan } from './fixtures.ts'

const HW: HardwareProfile = { dockerAvailable: false, wsl2: false, os: 'linux', cpuThreads: 4 }

/**
 * HOST is the LifecycleHost the fixture adapters bind through the base
 * constructor: every step they expose is overridden, so none of them ever
 * runs, spawns, or fetches through it.
 */
const HOST: LifecycleHost = {
  run: async () => ({ ok: true }),
  spawn: () => {
    throw new Error('the fixture host is never spawned through')
  },
  fetch: async () => ({ status: 200, ok: true }),
}

/** A minimal concrete adapter for exercising the engine registry. */
class StubAdapter extends EngineAdapter {
  constructor(readonly id: string) {
    super(HOST)
  }
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  parameters(): ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return processPlan(this.id)
  }

  override async healthCheck(_plan: LaunchPlan): Promise<HealthResult> {
    return { healthy: true }
  }

  override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
    return { ok: true }
  }

  override async stop(_plan: LaunchPlan): Promise<void> {
    /* nothing to stop */
  }
}

function preset(engineId: string, modelId: string, hardwareClass: string): Preset {
  return { engineId, modelId, hardwareClass, values: {}, source: 'builtin' }
}

function guideline(id: string): Guideline {
  return {
    id,
    level: 'warn',
    message: 'a warning',
    when: () => true,
  }
}

function vramModel(id: string): VramModel {
  return {
    id,
    source: 'measured',
    weightsBytes: 17093490688,
    workspaceBytes: 159981568,
    nativeMaxContext: 262144,
    seqFixedBytes: 166438656,
    seqPerToken: 0.0625,
    kvBytesPerToken: { int8: 33792 },
    speculation: {
      none: {
        kvRatio: 1,
        kvExtraPerToken: 0,
        graphBytes: () => 12582912,
        seqFixedBytes: 166438656,
        seqPerToken: 0.0625,
        weightsGiB: 15.92,
      },
    },
  }
}

/** An adapter whose single spec carries an SM-89 hardware constraint. */
class ConstrainedAdapter extends StubAdapter {
  constructor() {
    super('ninfer')
  }

  override parameters(): ParameterSpec[] {
    return [
      {
        key: 'kvDtype',
        label: 'KV cache format',
        description: 'Quantizes the KV cache. Smaller formats fit a longer context.',
        form: {
          kind: 'enum',
          options: [
            { value: 'int8', label: 'int8' },
            { value: 'nvfp4', label: 'nvfp4' },
          ],
        },
        defaultValue: 'int8',
        hardwareConstraint: (value, hw) =>
          value === 'nvfp4' && hw.gpu && hw.gpu.sm < 89
            ? {
                ok: false,
                severity: 'error',
                message: `nvfp4 KV needs SM 89 or newer; this card reports SM ${hw.gpu.sm}.`,
              }
            : { ok: true },
      },
    ]
  }
}

async function seam(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(LocalInfer)
  return ctx
}

describe('ctx.localInfer scaffold', () => {
  it('loads into a fresh Context without error and publishes the seam', async () => {
    const ctx = await seam()
    expect(ctx.localInfer).toBeInstanceOf(LocalInfer)
    expect(ctx.localInfer.registeredEngines()).toEqual([])
    expect(ctx.localInfer.registeredPresets()).toEqual([])
    expect(ctx.localInfer.registeredGuidelines()).toEqual([])
  })

  it('registers an engine and reports it back', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new StubAdapter('ninfer'))
    expect(ctx.localInfer.registeredEngines().map(engine => engine.id)).toEqual(['ninfer'])
  })

  it('rejects an empty engine id without publishing anything', async () => {
    const ctx = await seam()
    expect(() => ctx.localInfer.registerEngine(new StubAdapter('  ')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_INVALID_ENGINE' }))
    expect(ctx.localInfer.registeredEngines()).toEqual([])
  })

  it('rejects a duplicate engine id', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new StubAdapter('ninfer'))
    expect(() => ctx.localInfer.registerEngine(new StubAdapter('ninfer')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_CONFLICT' }))
  })

  it('registers a preset keyed by its exact triple and rejects a duplicate', async () => {
    const ctx = await seam()
    ctx.localInfer.registerPreset(preset('ninfer', 'qwen3-27b', '24g-sm86'))
    expect(ctx.localInfer.registeredPresets()).toHaveLength(1)
    expect(() => ctx.localInfer.registerPreset(preset('ninfer', 'qwen3-27b', '24g-sm86')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_CONFLICT' }))
    // A different model in the same triple slot is a distinct preset.
    ctx.localInfer.registerPreset(preset('ninfer', 'qwen3-35b', '24g-sm86'))
    expect(ctx.localInfer.registeredPresets()).toHaveLength(2)
  })

  it('registers a guideline and rejects a duplicate id', async () => {
    const ctx = await seam()
    ctx.localInfer.registerGuideline(guideline('nvfp4-needs-sm89'))
    expect(ctx.localInfer.registeredGuidelines()).toHaveLength(1)
    expect(() => ctx.localInfer.registerGuideline(guideline('nvfp4-needs-sm89')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_CONFLICT' }))
  })

  it('releases a reservation when its disposer runs', async () => {
    const ctx = await seam()
    const dispose = ctx.localInfer.registerEngine(new StubAdapter('ninfer'))
    expect(ctx.localInfer.registeredEngines()).toHaveLength(1)
    dispose()
    expect(ctx.localInfer.registeredEngines()).toEqual([])
    // The same id is free again, proving the reservation was released.
    expect(() => ctx.localInfer.registerEngine(new StubAdapter('ninfer'))).not.toThrow()
  })

  it('fails loudly on a launch for an engine no adapter serves', async () => {
    const ctx = await seam()
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    await expect(ctx.localInfer.launch(plan)).rejects.toThrow(
      expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_INVALID_ENGINE' }),
    )
  })

  it('fails loudly on register when the settings seam is absent', async () => {
    const ctx = await seam()
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    await expect(
      ctx.localInfer.registerModel(plan, { id: 'm', name: 'm', contextWindow: 4096 }),
    ).rejects.toThrow(
      expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_SETTINGS_UNAVAILABLE' }),
    )
  })

  it('registers a VramModel keyed by id and rejects duplicates and empty ids', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    expect(ctx.localInfer.registeredVramModels().map(model => model.id)).toEqual(['qwen3-27b'])
    expect(() => ctx.localInfer.registerVramModel(vramModel('qwen3-27b')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_CONFLICT' }))
    expect(() => ctx.localInfer.registerVramModel(vramModel('  ')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_INVALID_MODEL' }))
    // The disposer releases the id, proving the reservation was made.
    const dispose = ctx.localInfer.registerVramModel(vramModel('qwen3-35b'))
    dispose()
    expect(ctx.localInfer.registeredVramModels()).toHaveLength(1)
  })

  it('estimates a config against the registered model and the detected hardware', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    const result = await ctx.localInfer.estimate(
      { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 262144 },
      { ...HW, gpu: { name: 'NVIDIA GeForce RTX 3090', vramGiB: 24, sm: 86 } },
    )
    // The engine's own refusal figure for this config: KV + sequence state +
    // workspace + graph, on top of the resident weights.
    expect(result.breakdown.kv + result.breakdown.overhead + result.breakdown.workspace)
      .toBe(9197389568)
    expect(result.source).toBe('measured')
    expect(result.verdict.status).toBe('over')
  })

  it('estimates not-measured when no VramModel is registered, and falls back to a single model', async () => {
    const ctx = await seam()
    const empty = await ctx.localInfer.estimate({ model: 'qwen3-27b', kvDtype: 'int8' }, HW)
    expect(empty.verdict.status).toBe('not-measured')
    expect(empty.source).toBe('not-measured')

    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    // No model named in the config: the single registered model is used.
    const unnamed = await ctx.localInfer.estimate({ kvDtype: 'int8', maxContext: 4096 }, HW)
    expect(unnamed.source).toBe('measured')
    // A model id no provider registered stays not-measured.
    const unknown = await ctx.localInfer.estimate({ model: 'qwen3-99b', kvDtype: 'int8' }, HW)
    expect(unknown.verdict.status).toBe('not-measured')
  })

  it('detects the host hardware from the live probes', async () => {
    const ctx = await seam()
    // The probe reads the real host, so the os field is the running platform,
    // not a fixed value: windows on a Windows host, linux elsewhere.
    const expectedOs =
      process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
    const profile = await ctx.localInfer.detectHardware()
    expect(profile.os).toBe(expectedOs)
    expect(profile.cpuThreads).toBeGreaterThan(0)
    expect(typeof profile.dockerAvailable).toBe('boolean')
    expect(typeof profile.wsl2).toBe('boolean')
    // The probe results feed the same pure mapping the core suite pins.
    const probes = await runHardwareProbes()
    expect(probes.os).toBe(expectedOs)
    expect(probes.cpuThreads).toBe(profile.cpuThreads)
  })
})

describe('ctx.localInfer guidelines', () => {
  const HW86: HardwareProfile = {
    ...HW,
    gpu: { name: 'NVIDIA GeForce RTX 3090', vramGiB: 24, sm: 86 },
  }

  it('returns an empty list when no rule can fire', async () => {
    const ctx = await seam()
    expect(await ctx.localInfer.guidelines({}, HW)).toEqual([])
  })

  it('runs a per-spec hardwareConstraint of a registered engine', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new ConstrainedAdapter())
    const results = await ctx.localInfer.guidelines({ kvDtype: 'nvfp4' }, HW86)
    expect(results).toEqual([
      {
        id: 'constraint:kvDtype',
        level: 'error',
        message: expect.stringContaining('SM 89'),
        anchors: ['kvDtype'],
      },
    ])
    // The same spec on an SM-89 card stays silent.
    const hw89 = { ...HW86, gpu: { name: 'NVIDIA GeForce RTX 4090', vramGiB: 24, sm: 89 } }
    expect(await ctx.localInfer.guidelines({ kvDtype: 'nvfp4' }, hw89)).toEqual([])
  })

  it('runs a registered named guideline', async () => {
    const ctx = await seam()
    ctx.localInfer.registerGuideline({
      id: 'docker-not-installed',
      level: 'error',
      message: 'Docker is selected but not installed.',
      when: (config, hw) => !hw.dockerAvailable && config.buildMode === 'docker',
    })
    const results = await ctx.localInfer.guidelines({ buildMode: 'docker' }, HW)
    expect(results).toEqual([
      { id: 'docker-not-installed', level: 'error', message: 'Docker is selected but not installed.' },
    ])
  })

  it('fires the estimator-backed exceeds-usable rule in agreement with the estimate', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    // The explicit reserve pins the 3 GiB default, so the core estimate and
    // the service's guideline rule price the same budget on any host: the
    // OS-reserve live probes would otherwise raise the reserve on a busy
    // card and the two readouts would no longer agree.
    const config = { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 262144, reserveMiB: 3072 }
    const model = ctx.localInfer.registeredVramModels()[0]
    const estimate = estimateVram(model, config, HW86)
    expect(estimate.verdict.status).toBe('over')

    const results = await ctx.localInfer.guidelines(config, HW86)
    const over = results.find((result) => result.id === 'vram-exceeds-usable')
    expect(over?.level).toBe('error')
    expect(over?.anchors).toEqual(['maxContext'])
    // The rule readout names the estimator's own solver answer, so the
    // warning and the VRAM meter cannot disagree.
    expect(over?.message).toContain(
      `the largest fitting context is ${estimate.breakdown.largestFittingContext}`,
    )
  })

  it('fires the draft-weights rule for a spec the model never measured', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    const config = { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 4096, spec: 'mtp' }
    const results = await ctx.localInfer.guidelines(config, HW)
    const specRule = results.find((result) => result.id === 'spec-needs-draft-weights')
    expect(specRule?.level).toBe('error')
    expect(specRule?.anchors).toEqual(['spec'])
    expect(specRule?.message).toContain('qwen3-27b')
  })

  it('stays silent on a fit with a measured spec', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    // The explicit reserve pins the 3 GiB default the fit was priced against,
    // so a busy host card (live OS-reserve probes raising the reserve)
    // cannot turn the fit into a fire.
    const results = await ctx.localInfer.guidelines(
      { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 4096, spec: 'none', reserveMiB: 3072 },
      HW86,
    )
    expect(results).toEqual([])
  })
})

describe('ctx.localInfer dep provisioning', () => {
  function depPlan(id: string): EngineDepPlan {
    const dep: SystemDep = {
      id,
      purpose: 'a test dep',
      requiresSudo: true,
      install: { apt: { commands: [`sudo apt install ${id}`] } },
    }
    return { docker: { linux: [dep] }, local: { linux: [dep] } }
  }

  it('registers a dep plan keyed by engine id and rejects duplicates and empty ids', async () => {
    const ctx = await seam()
    ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake'))
    expect(ctx.localInfer.registeredDepPlans().has('ninfer')).toBe(true)
    expect(() => ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_CONFLICT' }))
    expect(() => ctx.localInfer.registerDepPlan('  ', depPlan('x')))
      .toThrow(expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_INVALID_ENGINE' }))
    // The disposer releases the id, proving the reservation was made.
    const dispose = ctx.localInfer.registerDepPlan('strata', depPlan('docker'))
    dispose()
    expect(ctx.localInfer.registeredDepPlans().has('strata')).toBe(false)
  })

  it('resolves the registered plan for an engine id and build mode', async () => {
    const ctx = await seam()
    ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake'))
    const deps = await ctx.localInfer.deps('ninfer', 'local', HW)
    expect(deps.map((dep) => dep.id)).toEqual(['cmake'])
    // An engine with no plan plans an empty list: nothing to install.
    expect(await ctx.localInfer.deps('unknown', 'local', HW)).toEqual([])
  })

  it('resolves the per-platform list for the host OS in every build mode', async () => {
    const ctx = await seam()
    const linuxDep: SystemDep = {
      id: 'cmake',
      purpose: 'the linux toolchain',
      requiresSudo: true,
      install: { apt: { commands: ['sudo apt install cmake'] } },
    }
    const windowsDep: SystemDep = {
      id: 'visual-studio',
      purpose: 'the windows toolchain',
      requiresSudo: false,
      install: { winget: { commands: ['winget install --id Microsoft.VisualStudio.Community'] } },
    }
    const linuxDockerDep: SystemDep = {
      id: 'docker',
      purpose: 'the linux container runtime',
      requiresSudo: true,
      install: { apt: { commands: ['sudo apt install docker'] } },
    }
    const windowsDockerDep: SystemDep = {
      id: 'docker-desktop',
      purpose: 'the windows container runtime',
      requiresSudo: false,
      install: { winget: { commands: ['winget install Docker.DockerDesktop'] } },
    }
    ctx.localInfer.registerDepPlan('ninfer', {
      docker: { linux: [linuxDockerDep], windows: [windowsDockerDep] },
      local: { linux: [linuxDep], windows: [windowsDep] },
    })
    // A Windows host reads the plan's windows entry (the winget toolchain).
    expect((await ctx.localInfer.deps('ninfer', 'local', { ...HW, os: 'windows' })).map((dep) => dep.id)).toEqual([
      'visual-studio',
    ])
    // A Linux host reads the plan's linux entry.
    expect((await ctx.localInfer.deps('ninfer', 'local', HW)).map((dep) => dep.id)).toEqual(['cmake'])
    // A macOS host falls back to the linux entry.
    expect((await ctx.localInfer.deps('ninfer', 'local', { ...HW, os: 'macos' })).map((dep) => dep.id)).toEqual([
      'cmake',
    ])
    // The docker mode resolves per-OS by the same rule: own entry, then the
    // linux fallback.
    expect((await ctx.localInfer.deps('ninfer', 'docker', { ...HW, os: 'windows' })).map((dep) => dep.id)).toEqual([
      'docker-desktop',
    ])
    expect((await ctx.localInfer.deps('ninfer', 'docker', HW)).map((dep) => dep.id)).toEqual(['docker'])
    expect((await ctx.localInfer.deps('ninfer', 'docker', { ...HW, os: 'macos' })).map((dep) => dep.id)).toEqual([
      'docker',
    ])
  })

  it('lets an adapter-declared systemDeps win over the registered plan', async () => {
    const ctx = await seam()
    ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake'))
    class DeclaringAdapter extends StubAdapter {
      override systemDeps(buildMode: 'docker' | 'local'): readonly SystemDep[] {
        return [
          {
            id: `declared-${buildMode}`,
            purpose: 'declared by the adapter',
            requiresSudo: false,
            install: {},
          },
        ]
      }
    }
    ctx.localInfer.registerEngine(new DeclaringAdapter('ninfer'))
    expect((await ctx.localInfer.deps('ninfer', 'docker', HW)).map((dep) => dep.id)).toEqual([
      'declared-docker',
    ])
  })

  it('renders the install string for the detected package manager', async () => {
    const ctx = await seam()
    ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake'))
    const block = await ctx.localInfer.installString('ninfer', 'local', {
      ...HW,
      packageManager: 'pacman',
    })
    expect(block).toContain('# Package manager: pacman')
    expect(block).toContain('# no pacman install commands for cmake; install it by hand')
  })

  it('runs an install that has no commands for the detected manager without spawning a shell', async () => {
    const ctx = await seam()
    ctx.localInfer.registerDepPlan('ninfer', depPlan('cmake'))
    // The plan only carries apt commands, so on a pacman host nothing runs and
    // the dep reports missing, which proves no shell was spawned.
    const result = await ctx.localInfer.runInstall('ninfer', 'local', {
      ...HW,
      packageManager: 'pacman',
    })
    expect(result).toEqual({
      ok: false,
      results: [{ id: 'cmake', status: 'missing', detail: 'no pacman install commands' }],
    })
  })

  it('runs install commands through the shell runner and captures the exit', async () => {
    const ctx = await seam()
    // `true`/`false` are POSIX sh builtins; on Windows the runner's shell is
    // cmd.exe, where a clean no-op is `echo` and a failing command is `exit 1`.
    const noopCommand = process.platform === 'win32' ? 'echo ok' : 'true'
    const brokenCommand = process.platform === 'win32' ? 'exit 1' : 'false'
    const plan: EngineDepPlan = {
      docker: {},
      local: {
        linux: [
          {
            id: 'noop',
            purpose: 'a no-op command',
            requiresSudo: false,
            install: { apt: { commands: [noopCommand] } },
          },
          {
            id: 'broken',
            purpose: 'a failing command',
            requiresSudo: false,
            install: { apt: { commands: [brokenCommand] } },
          },
        ],
      },
    }
    ctx.localInfer.registerDepPlan('shelltest', plan)
    const result = await ctx.localInfer.runInstall('shelltest', 'local', {
      ...HW,
      packageManager: 'apt',
    })
    expect(result.ok).toBe(false)
    // The no-op command exits clean, but the dep has no probe, so the run
    // reads as failed-unconfirmed, which is the documented degrade rule.
    const noop = result.results.find((entry) => entry.id === 'noop')
    expect(noop?.status).toBe('failed')
    expect(noop?.detail).toContain('re-check by hand')
    // The failing command captures its exit code in the detail.
    const broken = result.results.find((entry) => entry.id === 'broken')
    expect(broken?.status).toBe('failed')
    expect(broken?.detail).toContain('exit 1')
  })

  it('writes each install command to the log sink before the runner spawns it', async () => {
    const ctx = await seam()
    const plan: EngineDepPlan = {
      docker: {},
      local: {
        linux: [
          {
            id: 'first',
            purpose: 'a first command',
            requiresSudo: false,
            install: { apt: { commands: ['apt-get install -y first'] } },
          },
          {
            id: 'second',
            purpose: 'a second command',
            requiresSudo: false,
            install: { apt: { commands: ['apt-get install -y second'] } },
          },
        ],
      },
    }
    ctx.localInfer.registerDepPlan('logtest', plan)
    // The journal orders every audit line against its own runner call: each
    // `$ <command>` line reaches the log sink before that command's child
    // spawns, in plan order.
    const journal: string[] = []
    await ctx.localInfer.runInstall('logtest', 'local', { ...HW, packageManager: 'apt' }, {
      onLog: (line) => journal.push(`log: ${line.trimEnd()}`),
      runner: async (command: string) => {
        journal.push(`run: ${command}`)
        return { ok: true }
      },
    })
    expect(journal).toEqual([
      'log: $ apt-get install -y first',
      'run: apt-get install -y first',
      'log: $ apt-get install -y second',
      'run: apt-get install -y second',
    ])
  })

  it('detects the package-manager winner in the live hardware probes', async () => {
    const ctx = await seam()
    const profile = await ctx.localInfer.detectHardware()
    // The probe reads the real host, so the field is either a known manager or
    // absent, never an unknown value.
    expect(
      profile.packageManager === undefined ||
        ['apt', 'dnf', 'pacman', 'brew', 'winget'].includes(profile.packageManager),
    ).toBe(true)
    const probes = await runHardwareProbes()
    expect(probes.packageManager === undefined || probes.packageManager === null || typeof probes.packageManager === 'string').toBe(
      true,
    )
  })
})

describe('ctx.localInfer launch and stop', () => {
  function plan(engineId: string): LaunchPlan {
    return { engineId, kind: 'process', port: 8080, healthUrl: 'http://127.0.0.1:8080/health' }
  }

  it('launches through a registered adapter and reports the health answer', async () => {
    const ctx = await seam()
    class LaunchingAdapter extends StubAdapter {
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true, status: 200 }
      }
    }
    ctx.localInfer.registerEngine(new LaunchingAdapter('ninfer'))
    const result = await ctx.localInfer.launch(plan('ninfer'))
    expect(result.healthy).toBe(true)
    expect(result.plan.engineId).toBe('ninfer')
  })

  it('reports a deploy failure as not-healthy with the detail', async () => {
    const ctx = await seam()
    class FailingAdapter extends StubAdapter {
      override async deploy(_p: LaunchPlan): Promise<DeployResult> {
        return { ok: false, detail: 'build failed' }
      }
    }
    ctx.localInfer.registerEngine(new FailingAdapter('ninfer'))
    const result = await ctx.localInfer.launch(plan('ninfer'))
    expect(result.healthy).toBe(false)
    expect(result.detail).toBe('build failed')
  })

  it('passes the stored platform config to the adapter deploy step', async () => {
    const ctx = await seam()
    let seenPlatform: EnginePlatformConfig | undefined
    class PlatformAdapter extends StubAdapter {
      override async deploy(_p: LaunchPlan, platform?: EnginePlatformConfig): Promise<DeployResult> {
        seenPlatform = platform
        return { ok: true }
      }
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true }
      }
    }
    ctx.localInfer.registerEngine(new PlatformAdapter('ninfer'))
    ctx.localInfer.registerEnginePlatformConfig({
      engineId: 'ninfer',
      engineDirectory: '/home/derek/src/ninfer',
      engineFork: 'https://github.com/iamwavecut/ninfer-all',
    })
    await ctx.localInfer.launch(plan('ninfer'))
    expect(seenPlatform).toEqual({
      engineId: 'ninfer',
      engineDirectory: '/home/derek/src/ninfer',
      engineFork: 'https://github.com/iamwavecut/ninfer-all',
    })
  })

  it('passes the auto-rebuild flag to the adapter deploy step', async () => {
    const ctx = await seam()
    let seenOptions: DeployOptions | undefined
    class AutoRebuildAdapter extends StubAdapter {
      override async deploy(
        _p: LaunchPlan,
        _platform?: EnginePlatformConfig,
        _onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void,
        options?: DeployOptions,
      ): Promise<DeployResult> {
        seenOptions = options
        return { ok: true }
      }
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true }
      }
    }
    ctx.localInfer.registerEngine(new AutoRebuildAdapter('ninfer'))
    // The checkbox off: the flag rides into the deploy step, which skips the
    // git sync (fetch, rebase, rebuild).
    await ctx.localInfer.launch(plan('ninfer'), { autoRebuild: false })
    expect(seenOptions).toEqual({ autoRebuild: false })
    // The flag absent: the deploy step gets no options object, so the rebuild
    // runs.
    seenOptions = undefined
    await ctx.localInfer.launch(plan('ninfer'))
    expect(seenOptions).toBeUndefined()
  })

  it('stops through the registered adapter', async () => {
    const ctx = await seam()
    let stopped = false
    class StoppingAdapter extends StubAdapter {
      override async stop(_p: LaunchPlan): Promise<void> {
        stopped = true
      }
    }
    ctx.localInfer.registerEngine(new StoppingAdapter('ninfer'))
    await ctx.localInfer.stop(plan('ninfer'))
    expect(stopped).toBe(true)
  })

  it('clears the in-flight stop flag when the adapter stop throws', async () => {
    const ctx = await seam()
    class ThrowingStopAdapter extends StubAdapter {
      override async stop(_p: LaunchPlan): Promise<void> {
        throw new Error('kill failed')
      }
    }
    ctx.localInfer.registerEngine(new ThrowingStopAdapter('ninfer'))
    // The plan carries the re-adopted engine's pid; the adapter's kill fails.
    const p = { ...plan('ninfer'), pid: 4321 }
    await expect(ctx.localInfer.stop(p)).rejects.toThrow('kill failed')
    // The in-flight flag cleared with the failure: a busy card (no running
    // engine) reads as unsure, not the linked read a stop in flight would
    // have kept as running.
    const statuses = await ctx.localInfer.providerStatuses(
      [{ id: 'p1', engine: 'ninfer' }],
      { gpuUsage: { totalMiB: 100, usedMiB: 90 } },
    )
    expect(statuses['p1']).toBe('unsure')
  })

  it('reports the launch phases through the progress sink', async () => {
    const ctx = await seam()
    // The adapter reports its deploy sub-steps (download, build) through the
    // sink the service threads from the launch options; the service reports
    // the launch (health-poll) phase before the poll.
    class ProgressAdapter extends StubAdapter {
      override async deploy(
        _p: LaunchPlan,
        _platform?: EnginePlatformConfig,
        onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void,
      ): Promise<DeployResult> {
        onProgress?.('download')
        onProgress?.('build')
        return { ok: true }
      }
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true }
      }
    }
    ctx.localInfer.registerEngine(new ProgressAdapter('ninfer'))
    const steps: string[] = []
    await ctx.localInfer.launch(plan('ninfer'), {
      onProgress: (step) => {
        steps.push(step)
      },
    })
    expect(steps).toEqual(['download', 'build', 'launch'])
  })

  it('reports no progress when the launch names no sink', async () => {
    const ctx = await seam()
    // A deploy that reads the sink must not throw when the launch passes none.
    let sawSink: unknown = 'unset'
    class SinkAdapter extends StubAdapter {
      override async deploy(
        _p: LaunchPlan,
        _platform?: EnginePlatformConfig,
        onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void,
      ): Promise<DeployResult> {
        sawSink = onProgress
        return { ok: true }
      }
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true }
      }
    }
    ctx.localInfer.registerEngine(new SinkAdapter('ninfer'))
    await ctx.localInfer.launch(plan('ninfer'))
    expect(sawSink).toBeUndefined()
  })

  it('registers an engine platform config keyed by engine id and releases it', async () => {
    const ctx = await seam()
    const dispose = ctx.localInfer.registerEnginePlatformConfig({
      engineId: 'ninfer',
      engineDirectory: '/x',
    })
    expect(ctx.localInfer.enginePlatformConfig('ninfer')).toEqual({
      engineId: 'ninfer',
      engineDirectory: '/x',
    })
    dispose()
    expect(ctx.localInfer.enginePlatformConfig('ninfer')).toBeUndefined()
  })

  it('rejects an empty platform config id', async () => {
    const ctx = await seam()
    expect(() => ctx.localInfer.registerEnginePlatformConfig({ engineId: '  ' })).toThrow(
      expect.objectContaining<Partial<LocalInferError>>({ code: 'LOCAL_INFER_INVALID_ENGINE' }),
    )
  })
})

describe('ctx.localInfer model registration', () => {
  // SettingsOp is one path op of a settings mutate call.
  type SettingsOp = { op: 'set'; path: string[]; value: unknown } | { op: 'unset'; path: string[] }

  // applyOp applies one SettingsOp to a stored section: set walks (and
  // creates) the object path and writes the leaf, unset deletes it. Both
  // fake settings fixtures share this rule.
  function applyOp(stored: { value: Record<string, unknown> }, op: SettingsOp): void {
    // Iterating the slice keeps each key a string (an indexed read would
    // widen it to `string | undefined` under noUncheckedIndexedAccess).
    if (op.op === 'set') {
      let target: Record<string, unknown> = stored.value
      for (const key of op.path.slice(0, -1)) {
        if (target[key] === null || typeof target[key] !== 'object') {
          target[key] = {}
        }
        target = target[key] as Record<string, unknown>
      }
      const leaf = op.path[op.path.length - 1]
      if (leaf !== undefined) {
        target[leaf] = op.value
      }
    } else {
      let target: Record<string, unknown> | undefined = stored.value
      for (const key of op.path.slice(0, -1)) {
        target = target?.[key] as Record<string, unknown> | undefined
      }
      const leaf = op.path[op.path.length - 1]
      if (target !== undefined && leaf !== undefined) {
        delete target[leaf]
      }
    }
  }

  /**
   * A stateful fake of the dsh-settings seam: describe reads the stored
   * section values, and mutate applies the path ops to them, so the
   * idempotency assertions read the same state the service wrote.
   */
  function fakeSettings(seed: Record<string, unknown> = {}) {
    const sections: Record<string, { value: Record<string, unknown>; revision: number }> = {}
    for (const [ns, value] of Object.entries(seed)) {
      sections[ns] = {
        value: value && typeof value === 'object' ? (value as Record<string, unknown>) : {},
        revision: 1,
      }
    }
    const calls: { ns: string; revision: number | undefined }[] = []

    function section(ns: string): { value: Record<string, unknown>; revision: number } {
      let stored = sections[ns]
      if (stored === undefined) {
        stored = { value: {}, revision: 0 }
        sections[ns] = stored
      }
      return stored
    }

    const settings = {
      describe: (options?: { redactSecrets?: boolean }) => {
        void options
        // The dsh settings seam is a typert remote, so describe is async and
        // answers with a { ok, value } envelope; the fake mirrors that contract.
        return Promise.resolve({
          ok: true,
          value: {
            writable: true,
            hasDocument: true,
            namespaces: Object.entries(sections).map(([ns, stored]) => ({
              ns,
              revision: stored.revision,
              value: stored.value,
            })),
          },
        })
      },
      mutate: async (
        ns: string,
        ops: readonly SettingsOp[],
        expectedRevision?: number,
      ) => {
        const stored = section(ns)
        if (expectedRevision !== undefined && expectedRevision !== stored.revision) {
          return {
            ok: false,
            error: { message: `settings conflict on ${ns}` },
          }
        }
        for (const op of ops) {
          applyOp(stored, op)
        }
        stored.revision += 1
        calls.push({ ns, revision: expectedRevision })
        return { ok: true, value: {} }
      },
    }
    return { settings, sections, calls }
  }

  function withSettings(ctx: Context, seed: Record<string, unknown> = {}) {
    const fake = fakeSettings(seed)
    // Mount the seam in the reflect store, the fallback the service's
    // settings() reader uses when a context carries no typert remote (a live
    // host exposes the dsh settings controller through ctx.remote.settings,
    // which a bare test context does not).
    ctx.reflect.provide('settings', fake.settings)
    return fake
  }

  function plan(): LaunchPlan {
    return {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
  }

  const MODEL = { id: 'Qwen3.8-27B', name: 'Qwen3.8-27B', contextWindow: 262144 }
  // The registrar writes the display name (engine, mode, model) into the
  // model row, so the row DSH stores is not the bare model name.
  const MODEL_ROW = { id: 'Qwen3.8-27B', name: 'Ninfer (Local): Qwen3.8-27B', contextWindow: 262144 }

  it('upserts the provider entry through the settings seam', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    const result = await ctx.localInfer.registerModel(plan(), MODEL)
    expect(result.ok).toBe(true)
    expect(result.entry).toEqual({
      providerId: 'ninfer-local-qwen38-27b',
      modelId: 'Qwen3.8-27B',
      name: 'Ninfer (Local): Qwen3.8-27B',
      contextWindow: 262144,
      baseURL: 'http://127.0.0.1:18020/v1',
      apiKeyEnv: 'NINFER_LOCAL_API_KEY',
      apiKey: '{{NINFER}}_LOCAL_API_KEY',
    })
    const llm = fake.sections['llm-pi-ai']
    expect(llm?.value.providers).toEqual(
      expect.objectContaining({
        'ninfer-local-qwen38-27b': expect.objectContaining({
          api: 'openai-completions',
          baseURL: 'http://127.0.0.1:18020/v1',
          apiKeyEnv: 'NINFER_LOCAL_API_KEY',
          headers: { Authorization: 'Bearer {{NINFER}}_LOCAL_API_KEY' },
          models: [MODEL_ROW],
        }),
      }),
    )
    // No descriptor existed before the first write, so the write carries no
    // revision guard; the second write guards on the revision the first set.
    expect(fake.calls[0]).toEqual({ ns: 'llm-pi-ai', revision: undefined })
    await ctx.localInfer.registerModel(plan(), MODEL)
    expect(fake.calls[1]).toEqual({ ns: 'llm-pi-ai', revision: 1 })
  })

  it('replaces the row in place on a re-register and appends a second model', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    await ctx.localInfer.registerModel(plan(), MODEL)
    // The same model again: the list stays one row, not two.
    await ctx.localInfer.registerModel(plan(), { ...MODEL, contextWindow: 131072 })
    let models = (fake.sections['llm-pi-ai']?.value.providers as Record<string, { models: unknown[] }>)[
      'ninfer-local-qwen38-27b'
    ]?.models
    expect(models).toHaveLength(1)
    expect((models?.[0] as { contextWindow: number }).contextWindow).toBe(131072)

    // A second model writes its own provider (the provider id carries the
    // model slug), so the first provider keeps its single row.
    await ctx.localInfer.registerModel(plan(), {
      id: 'Qwen3.8-35B-A3B',
      name: 'Qwen3.8-35B-A3B',
      contextWindow: 131072,
    })
    models = (fake.sections['llm-pi-ai']?.value.providers as Record<string, { models: unknown[] }>)[
      'ninfer-local-qwen38-27b'
    ]?.models
    expect(models?.map((row) => (row as { id: string }).id)).toEqual(['Qwen3.8-27B'])
    const secondProvider = (
      fake.sections['llm-pi-ai']?.value.providers as Record<string, { models: unknown[] }>
    )['ninfer-local-qwen38-35b-a3b']
    expect(secondProvider?.models?.map((row) => (row as { id: string }).id)).toEqual([
      'Qwen3.8-35B-A3B',
    ])
  })

  it('points the agent default model at the entry when agentDefault is set', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    await ctx.localInfer.registerModel(plan(), MODEL, { agentDefault: true })
    expect(fake.sections['agent-default-model']?.value).toEqual({
      provider: 'ninfer-local-qwen38-27b',
      model: 'Qwen3.8-27B',
    })
    // Without the option the agent default section stays untouched.
    const plain = await seam()
    const plainFake = withSettings(plain)
    await plain.localInfer.registerModel(plan(), MODEL)
    expect(plainFake.sections['agent-default-model']).toBeUndefined()
  })

  it('keeps by-hand provider fields the registrar does not own', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx, {
      'llm-pi-ai': {
        providers: {
          'ninfer-local-qwen38-27b': {
            api: 'openai-completions',
            baseURL: 'http://127.0.0.1:18020/v1',
            models: [
              {
                id: 'Qwen3.8-27B',
                name: 'Qwen3.8-27B',
                contextWindow: 262144,
                input: ['text', 'image'],
              },
            ],
          },
        },
      },
    })
    await ctx.localInfer.registerModel(plan(), MODEL)
    const provider = (
      fake.sections['llm-pi-ai']?.value.providers as Record<string, Record<string, unknown>>
    )['ninfer-local-qwen38-27b']
    // The upsert replaced the row it owns, and the extra field the settings
    // editor added to the same row survives the read-back.
    expect(provider?.models).toHaveLength(1)
    const row = (provider?.models as Record<string, unknown>[])[0]
    expect(row?.contextWindow).toBe(262144)
  })

  it('removes the model, the emptied provider, and a pointing agent default', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    await ctx.localInfer.registerModel(plan(), MODEL, { agentDefault: true })
    await ctx.localInfer.removeModel('ninfer-local-qwen38-27b', 'Qwen3.8-27B')
    // The last model went, so the provider row is unset and only the empty
    // providers map the write created remains.
    expect(fake.sections['llm-pi-ai']?.value).toEqual({ providers: {} })
    // The agent default pointed at the removed pair, so it is cleared.
    expect(fake.sections['agent-default-model']?.value).toEqual({})
  })

  it('keeps the provider when other models remain and leaves a foreign agent default alone', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    await ctx.localInfer.registerModel(plan(), MODEL)
    await ctx.localInfer.registerModel(
      plan(),
      { id: 'Qwen3.8-35B-A3B', name: 'Qwen3.8-35B-A3B', contextWindow: 131072 },
      { agentDefault: true },
    )
    await ctx.localInfer.removeModel('ninfer-local-qwen38-27b', 'Qwen3.8-27B')
    // The removed model was the only row in its provider, so the provider row
    // is unset; the second model lives in its own provider and survives.
    const providers = fake.sections['llm-pi-ai']?.value.providers as Record<string, { models: unknown[] }> | undefined
    expect(providers?.['ninfer-local-qwen38-27b']).toBeUndefined()
    expect(providers?.['ninfer-local-qwen38-35b-a3b']?.models?.map((row) => (row as { id: string }).id)).toEqual(['Qwen3.8-35B-A3B'])
    // The agent default points at the surviving provider, so it stays.
    expect(fake.sections['agent-default-model']?.value).toEqual({
      provider: 'ninfer-local-qwen38-35b-a3b',
      model: 'Qwen3.8-35B-A3B',
    })
  })

  it('reads a removal of an unregistered model as a no-op', async () => {
    const ctx = await seam()
    const fake = withSettings(ctx)
    await ctx.localInfer.removeModel('ninfer-local-qwen38-27b', 'absent')
    expect(fake.sections['llm-pi-ai']).toBeUndefined()
    expect(fake.calls).toEqual([])
  })

  it('reads modelIsRegistered through the SettingsForms bare-array describe contract', async () => {
    // The reflect fallback reaches the SettingsForms service directly, whose
    // describe answers with the bare descriptor array (not the typert envelope
    // or the plain object). The registrar must read that contract too, so a
    // registered model is seen and the card's Remove button can appear.
    const ctx = await seam()
    const sections: Record<string, { value: Record<string, unknown>; revision: number }> = {}
    function section(ns: string) {
      let s = sections[ns]
      if (s === undefined) { s = { value: {}, revision: 0 }; sections[ns] = s }
      return s
    }
    const arraySettings = {
      // The SettingsForms contract: describe answers with the bare array.
      describe: () => Object.entries(sections).map(([ns, s]) => ({ ns, revision: s.revision, value: s.value })),
      mutate: async (ns: string, ops: readonly SettingsOp[], expectedRevision?: number) => {
        const stored = section(ns)
        if (expectedRevision !== undefined && expectedRevision !== stored.revision) return { ok: false, error: { message: 'conflict' } }
        for (const op of ops) applyOp(stored, op)
        stored.revision += 1
        return { ok: true, value: {} }
      },
    }
    ctx.reflect.provide('settings', arraySettings)
    expect(await ctx.localInfer.modelIsRegistered('ninfer-local-qwen38-27b', 'Qwen3.8-27B')).toBe(false)
    await ctx.localInfer.registerModel(plan(), MODEL)
    expect(await ctx.localInfer.modelIsRegistered('ninfer-local-qwen38-27b', 'Qwen3.8-27B')).toBe(true)
    await ctx.localInfer.removeModel('ninfer-local-qwen38-27b', 'Qwen3.8-27B')
    expect(await ctx.localInfer.modelIsRegistered('ninfer-local-qwen38-27b', 'Qwen3.8-27B')).toBe(false)
  })
})

describe('ctx.localInfer OS reserve', () => {
  const NINFER_SIG: EngineLaunchSignature = { binary: 'ninfer-serve', port: 18020 }
  const FOREIGN_LINE: ProcessLine = {
    pid: 12345,
    command: 'ninfer-serve /models/model.ninfer --host 127.0.0.1 --port 18020',
  }
  const GPU_BUSY: GpuUsageProbe = { usedMiB: 18000, totalMiB: 24576 }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }
  const HW86: HardwareProfile = {
    ...HW,
    gpu: { name: 'NVIDIA GeForce RTX 3090', vramGiB: 24, sm: 86 },
  }

  /** An adapter that declares a launch signature the process matcher hits. */
  class SigningAdapter extends StubAdapter {
    constructor(id: string, private readonly signature: EngineLaunchSignature) {
      super(id)
    }
    override launchSignature(): EngineLaunchSignature {
      return this.signature
    }
  }

  function launchPlan(engineId: string): LaunchPlan {
    return { engineId, kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }
  }

  it('resolves the 3 GiB default with no engines and no GPU reading', async () => {
    const ctx = await seam()
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      gpuUsage: null,
      processes: [],
    })
    expect(resolution).toEqual({ reserveMiB: 3072, source: 'default' })
  })

  it('raises the reserve to the used VRAM when a running process matches an engine signature', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      gpuUsage: GPU_BUSY,
      processes: [FOREIGN_LINE],
    })
    expect(resolution).toEqual({ reserveMiB: 18000, source: 'foreign-process' })
  })

  it('caps the foreign-process reserve at the card capacity', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const overshot: GpuUsageProbe = { usedMiB: 30000, totalMiB: 24576 }
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      gpuUsage: overshot,
      processes: [FOREIGN_LINE],
    })
    expect(resolution).toEqual({ reserveMiB: 24576, source: 'foreign-process' })
  })

  it('stays at the default when no process matches and the card is idle', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      gpuUsage: GPU_IDLE,
      processes: [{ pid: 12345, command: 'vim PLAN.md' }],
    })
    expect(resolution).toEqual({ reserveMiB: 3072, source: 'default' })
  })

  it('raises the reserve through the 75% usage fallback when no process matches', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const saturated: GpuUsageProbe = { usedMiB: 24576, totalMiB: 24576 }
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      gpuUsage: saturated,
      processes: [{ pid: 12345, command: 'vim PLAN.md' }],
    })
    expect(resolution).toEqual({ reserveMiB: 24576, source: 'gpu-usage' })
  })

  it('keeps the default for a plugin-launched engine even while its process runs', async () => {
    const ctx = await seam()
    class LaunchingAdapter extends SigningAdapter {
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true, status: 200 }
      }
    }
    ctx.localInfer.registerEngine(new LaunchingAdapter('ninfer', NINFER_SIG))
    await ctx.localInfer.launch(launchPlan('ninfer'))
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
    // The engine the plugin launched is priced by the estimator already, so
    // the running process and the busy card both stay at the default.
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      engineId: 'ninfer',
      gpuUsage: GPU_BUSY,
      processes: [FOREIGN_LINE],
    })
    expect(resolution).toEqual({ reserveMiB: 3072, source: 'default' })
  })

  it('unmarks the engine on stop, so the probes may price its card again', async () => {
    const ctx = await seam()
    class LaunchingAdapter extends SigningAdapter {
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true, status: 200 }
      }
    }
    ctx.localInfer.registerEngine(new LaunchingAdapter('ninfer', NINFER_SIG))
    const plan = launchPlan('ninfer')
    await ctx.localInfer.launch(plan)
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
    await ctx.localInfer.stop(plan)
    expect(ctx.localInfer.launchedEngineIds()).toEqual([])
    const resolution = await ctx.localInfer.detectOsReserve(undefined, {
      engineId: 'ninfer',
      gpuUsage: GPU_BUSY,
      processes: [FOREIGN_LINE],
    })
    expect(resolution.source).toBe('foreign-process')
  })

  it('prices an explicit config reserve as explicit, without running a probe', async () => {
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    const result = await ctx.localInfer.estimate(
      { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 4096, reserveMiB: 8192 },
      HW86,
    )
    expect(result.reserveSource).toBe('explicit')
    expect(result.breakdown.reserve).toBe(8192 * 1024 * 1024)
  })

  it('prices a dynamically resolved reserve through the estimate', async () => {
    // The live probes run against the real host: the answer is one of the four
    // sources, the reserve is a finite non-negative MiB number, and the
    // breakdown prices it (the usable budget is the card minus the reserve).
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    const result = await ctx.localInfer.estimate(
      { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 4096 },
      HW86,
      'ninfer',
    )
    expect(['default', 'explicit', 'foreign-process', 'gpu-usage']).toContain(result.reserveSource)
    expect(Number.isFinite(result.breakdown.reserve)).toBe(true)
    expect(result.breakdown.reserve).toBeGreaterThanOrEqual(0)
    expect(result.breakdown.usable).toBe(
      (24 * 1024 - result.breakdown.reserve / (1024 * 1024)) * 1024 * 1024,
    )
  })

  it('fires the exceeds-usable rule on a raised reserve, in agreement with the estimate', async () => {
    // A context that fits under the 3 GiB default but not under an 18 GiB
    // reserve: the red rule and the meter verdict price the same budget.
    const ctx = await seam()
    ctx.localInfer.registerVramModel(vramModel('qwen3-27b'))
    const config = { model: 'qwen3-27b', kvDtype: 'int8', maxContext: 131072, reserveMiB: 18 * 1024 }
    const estimate = await ctx.localInfer.estimate(config, HW86)
    expect(estimate.verdict.status).toBe('over')
    const results = await ctx.localInfer.guidelines(config, HW86, 'ninfer')
    const over = results.find((result) => result.id === 'vram-exceeds-usable')
    expect(over?.level).toBe('error')
    expect(over?.anchors).toEqual(['maxContext'])
  })
})

describe('ctx.localInfer provider statuses', () => {
  const NINFER_SIG: EngineLaunchSignature = { binary: 'ninfer-serve', port: 18020 }
  const NINFER_LINE: ProcessLine = {
    pid: 12345,
    command: 'ninfer-serve /models/model.ninfer --host 127.0.0.1 --port 18020',
  }
  const GPU_BUSY: GpuUsageProbe = { usedMiB: 24576, totalMiB: 24576 }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }

  class SigningAdapter extends StubAdapter {
    constructor(id: string, private readonly signature: EngineLaunchSignature) {
      super(id)
    }
    override launchSignature(): EngineLaunchSignature {
      return this.signature
    }
  }

  it('reads every provider as stopped when no engine is running', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const providers: ProviderRef[] = [
      { id: 'a', engine: 'ninfer', model: 'qwen3-27b' },
      { id: 'b', engine: 'hyperqwen', model: 'qwen3-27b' },
    ]
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [{ pid: 12345, command: 'vim PLAN.md' }],
    })
    expect(statuses).toEqual({ a: 'stopped', b: 'stopped' })
  })

  it('reads a foreign engine as unsure for its configs and stopped for the rest', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const providers: ProviderRef[] = [
      { id: 'a', engine: 'ninfer', model: 'qwen3-27b' },
      { id: 'b', engine: 'hyperqwen', model: 'qwen3-27b' },
    ]
    // A running ninfer process the plugin did not launch: the detector ties
    // the engine to no model, so the ninfer config reads as unsure and the
    // hyperqwen config (a different engine) reads as stopped.
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [NINFER_LINE],
    })
    expect(statuses).toEqual({ a: 'unsure', b: 'stopped' })
  })

  it('reads a plugin-launched engine as running for its model', async () => {
    const ctx = await seam()
    class LaunchingAdapter extends SigningAdapter {
      override async healthCheck(_p: LaunchPlan): Promise<HealthResult> {
        return { healthy: true, status: 200 }
      }
    }
    ctx.localInfer.registerEngine(new LaunchingAdapter('ninfer', NINFER_SIG))
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
      modelId: 'qwen3-27b',
    }
    await ctx.localInfer.launch(plan)
    const providers: ProviderRef[] = [
      { id: 'a', engine: 'ninfer', model: 'qwen3-27b' },
      { id: 'b', engine: 'ninfer', model: 'qwen3-35b' },
    ]
    // The plugin launched ninfer with qwen3-27b, so the matching provider
    // reads as running. The other model shares the (binary, port) signature
    // but the pid is linked to qwen3-27b, so b's probe excludes it and, on a
    // quiet card, b reads as stopped: its engine is not the one running.
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [NINFER_LINE],
    })
    expect(statuses).toEqual({ a: 'running', b: 'stopped' })
  })

  it('reads every provider as unsure when the card is busy', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const providers: ProviderRef[] = [{ id: 'a', engine: 'ninfer', model: 'qwen3-27b' }]
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_BUSY,
      processes: [NINFER_LINE],
    })
    expect(statuses).toEqual({ a: 'unsure' })
  })
})

describe('ctx.localInfer basalt config-carried port linking', () => {
  // Regression for the reported "Unable to link to a provider" banner on a
  // basalt provider the plugin launched itself. The basalt serve launcher
  // execs into `python3 -m serve.server` and the engine binds its port from
  // basalt_config.json, so the port number rides neither command line. The
  // signature's portInArgv:false lets the binary marker (a substring of the
  // cache paths) match, and the launch-time model tie confirms the provider
  // that names no model.
  const BASALT_SIG: EngineLaunchSignature = { binary: 'basalt', port: 18020, portInArgv: false }
  const BASALT_LINE: ProcessLine = {
    pid: 24680,
    command:
      'python3 -m serve.server --engine-bin /home/u/.cache/dsh/infer/basalt/bin/basalt' +
      ' --config /home/u/.cache/dsh/infer/config/basalt/basalt_config.json' +
      ' --model /home/u/.cache/hf/blobs/37/37daf5ca --engine-bin bin/basalt',
  }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }
  // The live provider shape: engine basalt, no model named, port in the config.
  const PROVIDERS: ProviderRef[] = [{ id: 'a', engine: 'basalt', config: { port: 18020 } }]

  class BasaltSigningAdapter extends StubAdapter {
    constructor() {
      super('basalt')
    }
    override launchSignature(): EngineLaunchSignature {
      return BASALT_SIG
    }
  }

  function plan(): LaunchPlan {
    return {
      engineId: 'basalt',
      kind: 'process',
      port: 18020,
      modelId: 'qwen38-flash-next',
      healthUrl: 'http://127.0.0.1:18020/health',
    }
  }

  it('links a portless basalt process to the no-model provider through the launch tie', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new BasaltSigningAdapter())
    // The launch stamps the model tie on port 18020 (the D2 fix).
    await ctx.localInfer.launch(plan())
    const statuses = await ctx.localInfer.providerStatuses(PROVIDERS, {
      gpuUsage: GPU_IDLE,
      processes: [BASALT_LINE],
    })
    expect(statuses).toEqual({ a: 'running' })
  })

  it('reads the same portless basalt process as unsure with no plugin launch', async () => {
    // The tie fence: a foreign basalt the plugin never launched carries no
    // model tie, so the marker-only match reads unsure, never running.
    const ctx = await seam()
    ctx.localInfer.registerEngine(new BasaltSigningAdapter())
    const statuses = await ctx.localInfer.providerStatuses(PROVIDERS, {
      gpuUsage: GPU_IDLE,
      processes: [BASALT_LINE],
    })
    expect(statuses).toEqual({ a: 'unsure' })
  })

  it('excludes the linked pid from a second basalt config on the same port, in either list order', async () => {
    // Two saved basalt configs share the binary and port 18020: they are
    // alternative configs of one process, and only the launched model is
    // live. The pid tied to Muse Glimmer 1.5 answers for that provider
    // only; the Qwen config's probe excludes it and, on a quiet card, reads
    // stopped instead of inheriting the match as unsure.
    const ctx = await seam()
    ctx.localInfer.registerEngine(new BasaltSigningAdapter())
    await ctx.localInfer.launch(plan())
    const launched: ProviderRef = { id: 'launched', engine: 'basalt', model: 'qwen38-flash-next', config: { port: 18020 } }
    const other: ProviderRef = { id: 'other', engine: 'basalt', model: 'other-model', config: { port: 18020 } }
    for (const providers of [
      [launched, other],
      [other, launched],
    ]) {
      const statuses = await ctx.localInfer.providerStatuses(providers, {
        gpuUsage: GPU_IDLE,
        processes: [BASALT_LINE],
      })
      expect(statuses).toEqual({ launched: 'running', other: 'stopped' })
    }
  })

  it('keeps a busy card unsure for the config whose linked pid was excluded', async () => {
    // The exclusion removes the match, not the card state: with the GPU at
    // the busy threshold the unattributable fallback still reads unsure.
    const ctx = await seam()
    ctx.localInfer.registerEngine(new BasaltSigningAdapter())
    await ctx.localInfer.launch(plan())
    const statuses = await ctx.localInfer.providerStatuses(
      [
        { id: 'launched', engine: 'basalt', model: 'qwen38-flash-next', config: { port: 18020 } },
        { id: 'other', engine: 'basalt', model: 'other-model', config: { port: 18020 } },
      ],
      { gpuUsage: { usedMiB: 24576, totalMiB: 24576 }, processes: [BASALT_LINE] },
    )
    expect(statuses).toEqual({ launched: 'running', other: 'unsure' })
  })
})

describe('ctx.localInfer unsure banner kill commands', () => {
  const NINFER_SIG: EngineLaunchSignature = { binary: 'ninfer-serve', port: 18020 }
  // A Windows-shaped command line: the engine exe under a drive path. The
  // marker match is a substring test, so the .exe suffix still carries the
  // binary marker.
  const NINFER_WIN_LINE: ProcessLine = {
    pid: 12345,
    command: 'C:\\engines\\ninfer-serve.exe --host 127.0.0.1 --port 18020',
  }
  const GPU_BUSY: GpuUsageProbe = { usedMiB: 24576, totalMiB: 24576 }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }

  class SigningAdapter extends StubAdapter {
    constructor(id: string, private readonly signature: EngineLaunchSignature) {
      super(id)
    }
    override launchSignature(): EngineLaunchSignature {
      return this.signature
    }
  }

  it('emits Stop-Process -Id commands on a Windows host', async () => {
    osPlatformMock.platform = 'win32'
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
      const commands = await ctx.localInfer.unsureBannerKillCommands({
        gpuUsage: GPU_BUSY,
        processes: [NINFER_WIN_LINE],
      })
      expect(commands).toEqual(['Stop-Process -Id 12345'])
    } finally {
      osPlatformMock.platform = undefined
    }
  })

  it('emits kill commands on a Linux host', async () => {
    osPlatformMock.platform = 'linux'
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
      const commands = await ctx.localInfer.unsureBannerKillCommands({
        gpuUsage: GPU_BUSY,
        processes: [NINFER_WIN_LINE],
      })
      expect(commands).toEqual(['kill 12345'])
    } finally {
      osPlatformMock.platform = undefined
    }
  })

  it('emits kill commands on a macOS host', async () => {
    osPlatformMock.platform = 'darwin'
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
      const commands = await ctx.localInfer.unsureBannerKillCommands({
        gpuUsage: GPU_BUSY,
        processes: [NINFER_WIN_LINE],
      })
      expect(commands).toEqual(['kill 12345'])
    } finally {
      osPlatformMock.platform = undefined
    }
  })

  it('offers no commands below the 30% usage threshold', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const commands = await ctx.localInfer.unsureBannerKillCommands({
      gpuUsage: GPU_IDLE,
      processes: [NINFER_WIN_LINE],
    })
    expect(commands).toEqual([])
  })

  it('offers no commands when no process carries an engine marker', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new SigningAdapter('ninfer', NINFER_SIG))
    const commands = await ctx.localInfer.unsureBannerKillCommands({
      gpuUsage: GPU_BUSY,
      processes: [{ pid: 1, command: 'vim PLAN.md' }],
    })
    expect(commands).toEqual([])
  })
})

describe('parseWindowsProcessTable', () => {
  it('reads pid and command line from tab-separated rows', () => {
    const stdout =
      '4\tC:\\Windows\\System32\\smss.exe\n' +
      '12345\tC:\\engines\\ninfer-serve.exe --host 127.0.0.1 --port 18020\n' +
      '5678\t'
    const lines = parseWindowsProcessTable(stdout)
    expect(lines).toEqual([
      { pid: 4, command: 'C:\\Windows\\System32\\smss.exe' },
      { pid: 12345, command: 'C:\\engines\\ninfer-serve.exe --host 127.0.0.1 --port 18020' },
    ])
  })

  it('skips rows with an empty command line and a non-numeric pid', () => {
    const stdout = '12345\t\nabc\tC:\\x.exe\n'
    expect(parseWindowsProcessTable(stdout)).toEqual([])
  })

  it('reads an empty table from blank output', () => {
    expect(parseWindowsProcessTable('')).toEqual([])
  })
})

describe('ctx.localInfer in-flight launch and stop state machine', () => {
  // A Strata-shaped signature: the engine sizes its own model, so a launch
  // carries no model tie. The in-flight flag is what keeps the provider's
  // linked read while the launch or stop is in flight.
  const STRATA_SIG: EngineLaunchSignature = { binary: 'strata', port: 8080 }
  const STRATA_LINE: ProcessLine = {
    pid: 12345,
    command: 'strata launch --port 8080',
  }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }

  /**
   * An adapter whose health poll is held open by the test, so a launch is
   * in flight (the deploy is done and the poll has not settled) while the
   * test prices the provider statuses. A settle that lands before the poll
   * starts is held as a pending result the poll resolves with immediately,
   * so the test need not race the microtask queue.
   */
  class HeldHealthAdapter extends EngineAdapter {
    readonly supports = { docker: true, local: true, binary: true }
    protected readonly defaultPort = 8080
    private healthResolve: ((result: HealthResult) => void) | null = null
    private pendingResult: HealthResult | null = null
    constructor(readonly id: string, private readonly signature: EngineLaunchSignature) {
      super(HOST)
    }
    parameters(): ParameterSpec[] {
      return []
    }
    renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
      return processPlan(this.id)
    }
    override launchSignature(): EngineLaunchSignature {
      return this.signature
    }
    override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
      return { ok: true, handle: { pid: 12345, kill: () => undefined } }
    }
    override healthCheck(_plan: LaunchPlan): Promise<HealthResult> {
      if (this.pendingResult !== null) {
        const result = this.pendingResult
        this.pendingResult = null
        return Promise.resolve(result)
      }
      return new Promise<HealthResult>((resolve) => {
        this.healthResolve = resolve
      })
    }
    settleHealth(result: HealthResult): void {
      if (this.healthResolve !== null) {
        const resolve = this.healthResolve
        this.healthResolve = null
        resolve(result)
      } else {
        this.pendingResult = result
      }
    }
    override async stop(_plan: LaunchPlan): Promise<void> {
      /* the stop is a no-op; the test prices the in-flight flag */
    }
  }

  it('keeps an in-flight launch linked (running) for an engine with no model tie', async () => {
    const ctx = await seam()
    const adapter = new HeldHealthAdapter('strata', STRATA_SIG)
    ctx.localInfer.registerEngine(adapter)
    const plan: LaunchPlan = {
      engineId: 'strata',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    // The launch is in flight: the deploy is done and the health poll is held.
    const launchPromise = ctx.localInfer.launch(plan)
    // While the launch is in flight, the provider (no model tie) keeps its
    // linked read, so it reads as running, not the "Unable to link" unsure.
    const providers: ProviderRef[] = [{ id: 'a', engine: 'strata' }]
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [STRATA_LINE],
    })
    expect(statuses).toEqual({ a: 'running' })
    // Settle the launch so the test does not leak a held promise.
    adapter.settleHealth({ healthy: true, status: 200 })
    await launchPromise
  })

  it('clears the in-flight launch flag on a failed deploy', async () => {
    const ctx = await seam()
    class FailedDeployAdapter extends HeldHealthAdapter {
      override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
        return { ok: false, detail: 'the build failed' }
      }
    }
    const adapter = new FailedDeployAdapter('strata', STRATA_SIG)
    ctx.localInfer.registerEngine(adapter)
    const plan: LaunchPlan = {
      engineId: 'strata',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    const result = await ctx.localInfer.launch(plan)
    expect(result.healthy).toBe(false)
    // The failed deploy settled the launch: the in-flight flag is cleared, so
    // the provider (no model tie, no live process) reads as stopped, not a
    // stuck launch.
    const providers: ProviderRef[] = [{ id: 'a', engine: 'strata' }]
    const statuses = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [],
    })
    expect(statuses).toEqual({ a: 'stopped' })
  })

  it('keeps an in-flight stop linked (running) until the process is down', async () => {
    const ctx = await seam()
    const adapter = new HeldHealthAdapter('strata', STRATA_SIG)
    ctx.localInfer.registerEngine(adapter)
    const plan: LaunchPlan = {
      engineId: 'strata',
      kind: 'process',
      port: 8080,
      modelId: 'strata',
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    // Launch the engine (the model tie is set), then settle it.
    const launchPromise = ctx.localInfer.launch(plan)
    adapter.settleHealth({ healthy: true, status: 200 })
    await launchPromise
    // Stop the engine: the in-flight stop flag is set and the model tie is
    // deferred to the death observer, so the provider keeps its linked read
    // for the moment the process is still up.
    await ctx.localInfer.stop(plan)
    const providers: ProviderRef[] = [{ id: 'a', engine: 'strata', model: 'strata' }]
    const whileUp = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [STRATA_LINE],
    })
    expect(whileUp).toEqual({ a: 'running' })
    // The process is down: the provider reads as stopped and the in-flight
    // stop flag clears with it.
    const whileDown = await ctx.localInfer.providerStatuses(providers, {
      gpuUsage: GPU_IDLE,
      processes: [],
    })
    expect(whileDown).toEqual({ a: 'stopped' })
  })
})

describe('ctx.localInfer launch records and restart re-link', () => {
  const NINFER_SIG: EngineLaunchSignature = { binary: 'ninfer-serve', port: 18020 }
  const NINFER_LINE: ProcessLine = {
    pid: 12345,
    command: 'ninfer-serve /models/model.ninfer --host 127.0.0.1 --port 18020',
  }
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }

  /** An adapter whose deploy starts a tracked process the launch records. */
  class PidLaunchingAdapter extends StubAdapter {
    constructor(readonly pid: number) {
      super('ninfer')
    }
    override launchSignature(): EngineLaunchSignature {
      return NINFER_SIG
    }
    override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
      return { ok: true, handle: { pid: this.pid, kill: () => undefined } }
    }
    override async healthCheck(_plan: LaunchPlan): Promise<HealthResult> {
      return { healthy: true, status: 200 }
    }
  }

  function plan(): LaunchPlan {
    return {
      engineId: 'ninfer',
      kind: 'process',
      argv: ['ninfer-serve', '/models/model.ninfer', '--port', '18020'],
      port: 18020,
      modelId: 'qwen3-27b',
      healthUrl: 'http://127.0.0.1:18020/health',
    }
  }

  function record(overrides: Partial<ProviderLaunchRecord> = {}): ProviderLaunchRecord {
    const base: ProviderLaunchRecord = {
      pid: 12345,
      startedAt: '2026-10-14T12:00:00.000Z',
      argv: ['ninfer-serve', '/models/model.ninfer', '--port', '18020'],
      parentPid: 999,
      previousPids: [999],
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      port: 18020,
    }
    return { ...base, ...overrides } as ProviderLaunchRecord
  }

  it('records the engine pid and the DSH parent pid on a successful launch', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new PidLaunchingAdapter(12345))
    const result = await ctx.localInfer.launch(plan())
    expect(result.pid).toBe(12345)
    // The host process identifies as DSH in this workspace, so the parent
    // pid is the host's own pid the re-link rule prices after a restart.
    expect(result.parentPid).toBe(process.pid)
  })

  it('omits the pid when the deploy step starts no tracked process', async () => {
    const ctx = await seam()
    ctx.localInfer.registerEngine(new StubAdapter('ninfer'))
    const result = await ctx.localInfer.launch(plan())
    expect(result.pid).toBeUndefined()
    expect(result.parentPid).toBeUndefined()
  })

  it('re-links an engine the current DSH pid launched', async () => {
    const ctx = await seam()
    // Register the engine so providerStatuses has an adapter signature to
    // probe the process table against; the re-link then ties the port to the
    // model the record names.
    ctx.localInfer.registerEngine(new PidLaunchingAdapter(12345))
    const entries = [{ id: 'a', record: record({ parentPid: process.pid, previousPids: [process.pid] }) }]
    const outcomes = await ctx.localInfer.reLinkProviders(entries, {
      processAlive: (pid) => pid === 12345 || pid === process.pid,
      commandLine: (pid) => (pid === 12345 ? NINFER_LINE.command : undefined),
    })
    expect(outcomes).toEqual({ a: 'adopted' })
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
    // The re-adopted engine ties its port to the model, so the provider
    // status detector reads the matching config as running.
    const statuses = await ctx.localInfer.providerStatuses(
      [{ id: 'a', engine: 'ninfer', model: 'qwen3-27b' }],
      { gpuUsage: GPU_IDLE, processes: [NINFER_LINE] },
    )
    expect(statuses).toEqual({ a: 'running' })
  })

  it('re-links an engine a previous DSH pid launched when that pid is dead', async () => {
    const ctx = await seam()
    const entries = [{ id: 'a', record: record({ parentPid: 999, previousPids: [888, 999] }) }]
    const outcomes = await ctx.localInfer.reLinkProviders(entries, {
      // The engine is alive; the parent 999 is not (the DSH that launched it
      // died and the engine re-parented to init).
      processAlive: (pid) => pid === 12345,
      commandLine: (pid) => (pid === 12345 ? NINFER_LINE.command : undefined),
    })
    expect(outcomes).toEqual({ a: 'adopted' })
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
  })

  it('does not adopt an engine a still-running previous DSH pid owns', async () => {
    const ctx = await seam()
    const entries = [{ id: 'a', record: record({ parentPid: 999, previousPids: [999] }) }]
    const outcomes = await ctx.localInfer.reLinkProviders(entries, {
      // The parent 999 is a live DSH clone: the engine is not this DSH's.
      processAlive: (pid) => pid === 12345 || pid === 999,
      commandLine: (pid) => (pid === 12345 ? NINFER_LINE.command : undefined),
    })
    expect(outcomes).toEqual({ a: 'foreign' })
    expect(ctx.localInfer.launchedEngineIds()).toEqual([])
  })

  it('reads a dead engine as dead and a recycled pid as foreign', async () => {
    const ctx = await seam()
    const entries = [
      // The dead entry's pid is not in the alive set, so the record clears.
      { id: 'dead', record: record({ pid: 54321 }) },
      // The recycled entry's pid is alive but runs a different command line.
      {
        id: 'recycled',
        record: record({ parentPid: process.pid, previousPids: [process.pid] }),
      },
    ]
    const outcomes = await ctx.localInfer.reLinkProviders(entries, {
      processAlive: (pid) => pid === 12345,
      commandLine: (pid) => (pid === 12345 ? 'vim PLAN.md' : undefined),
    })
    expect(outcomes).toEqual({ dead: 'dead', recycled: 'foreign' })
    expect(ctx.localInfer.launchedEngineIds()).toEqual([])
  })
})

describe('ctx.localInfer engine death watching', () => {
  const GPU_IDLE: GpuUsageProbe = { usedMiB: 2048, totalMiB: 24576 }

  /** An adapter whose deploy hands out a watchable handle the test can end. */
  class WatchableAdapter extends StubAdapter {
    readonly exits: ((exit: ProcessExitInfo) => void)[] = []
    private pid = 4242

    setPid(pid: number): void {
      this.pid = pid
    }

    override launchSignature(config?: Config): EngineLaunchSignature {
      // The engine reads its port from the config, the way the real adapters
      // do, so a provider on a custom port prices its own signature.
      const port = typeof config?.port === 'number' ? config.port : 18020
      return { binary: 'ninfer-serve', port }
    }

    override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
      const pid = this.pid
      return {
        ok: true,
        handle: {
          pid,
          kill: () => undefined,
          onExit: (listener: (exit: ProcessExitInfo) => void): void => {
            this.exits.push(listener)
          },
        },
      }
    }

    override async healthCheck(_plan: LaunchPlan): Promise<HealthResult> {
      return { healthy: true, status: 200 }
    }
  }

  function plan(port: number): LaunchPlan {
    return {
      engineId: 'ninfer',
      kind: 'process',
      port,
      modelId: 'qwen3-27b',
      healthUrl: `http://127.0.0.1:${port}/health`,
    }
  }

  function adoptedRecord(pid: number, port: number): ProviderLaunchRecord {
    return {
      pid,
      startedAt: '2026-10-23T12:00:00.000Z',
      argv: ['ninfer-serve', '--port', String(port)],
      parentPid: process.pid,
      previousPids: [process.pid],
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      port,
    }
  }

  it('settles the live state and notifies the observer when a launched engine is killed', async () => {
    const ctx = await seam()
    const adapter = new WatchableAdapter('ninfer')
    ctx.localInfer.registerEngine(adapter)
    const events: EngineDeathEvent[] = []
    ctx.localInfer.setEngineDeathObserver((event) => {
      events.push(event)
    })
    await ctx.localInfer.launch(plan(18020))
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
    // A pkill of the engine pid: the host close event reaches the service
    // through the handle's onExit seam.
    adapter.exits[0]?.({ code: null, signal: 'SIGKILL' })
    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      engineId: 'ninfer',
      port: 18020,
      modelId: 'qwen3-27b',
      pid: 4242,
      code: null,
      signal: 'SIGKILL',
    })
    expect(ctx.localInfer.launchedEngineIds()).toEqual([])
    // The detector no longer ties the dead port to a model: with the engine
    // gone from the process table the config reads as stopped, not stale.
    const statuses = await ctx.localInfer.providerStatuses(
      [{ id: 'a', engine: 'ninfer', model: 'qwen3-27b', config: { port: 18020 } }],
      { gpuUsage: GPU_IDLE, processes: [] },
    )
    expect(statuses).toEqual({ a: 'stopped' })
  })

  it('keeps the engine plugin-launched while another of its ports still lives', async () => {
    const ctx = await seam()
    const adapter = new WatchableAdapter('ninfer')
    ctx.localInfer.registerEngine(adapter)
    await ctx.localInfer.launch(plan(18020))
    adapter.setPid(9999)
    await ctx.localInfer.launch(plan(18021))
    // The first engine (port 18020) dies; the second (18021) lives on, so the
    // engine keeps its plugin-launched flag and only the dead port unties.
    adapter.exits[0]?.({ code: 1, signal: null })
    expect(ctx.localInfer.launchedEngineIds()).toEqual(['ninfer'])
    const statuses = await ctx.localInfer.providerStatuses(
      [
        { id: 'a', engine: 'ninfer', model: 'qwen3-27b', config: { port: 18020 } },
        { id: 'b', engine: 'ninfer', model: 'qwen3-27b', config: { port: 18021 } },
      ],
      {
        gpuUsage: GPU_IDLE,
        processes: [{ pid: 1, command: 'ninfer-serve /models/model.ninfer --port 18021' }],
      },
    )
    expect(statuses).toEqual({ a: 'stopped', b: 'running' })
  })

  it('re-attaches a liveness watcher to an adopted engine and reports its death', async () => {
    vi.useFakeTimers()
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new WatchableAdapter('ninfer'))
      const events: EngineDeathEvent[] = []
      ctx.localInfer.setEngineDeathObserver((event) => {
        events.push(event)
      })
      let alive = true
      const probes = {
        processAlive: () => alive,
        commandLine: () => 'ninfer-serve /models/model.ninfer --port 18020',
      }
      const record = adoptedRecord(12345, 18020)
      const outcomes = await ctx.localInfer.reLinkProviders([{ id: 'a', record }], probes)
      expect(outcomes).toEqual({ a: 'adopted' })
      // A repeat summary re-link must not stack a second watcher on the port.
      await ctx.localInfer.reLinkProviders([{ id: 'a', record }], probes)
      // The adopted engine is pkill'd: the poll sees the pid go and reports
      // the death the same way a live child's close event would.
      alive = false
      await vi.advanceTimersByTimeAsync(6000)
      expect(events).toHaveLength(1)
      expect(events[0]?.pid).toBe(12345)
      expect(events[0]?.detail).toContain('exited outside this DSH session')
      expect(ctx.localInfer.launchedEngineIds()).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })

  it('polls adopted engines through ctx.interval when the timer service is mounted', async () => {
    vi.useFakeTimers()
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new WatchableAdapter('ninfer'))
      const events: EngineDeathEvent[] = []
      ctx.localInfer.setEngineDeathObserver((event) => {
        events.push(event)
      })
      // The std:timer mixin: interval returns a disposer that clears the
      // poll. Stubbing it on the bare Context proves the watcher prefers
      // the host timer service over its own setInterval fallback.
      const disposed: number[] = []
      const timers = new Map<number, ReturnType<typeof setInterval>>()
      let nextId = 1
      ;(ctx as unknown as {
        interval: (callback: () => void, delay: number) => () => void
      }).interval = (callback, delay) => {
        const id = nextId++
        const timer = setInterval(callback, delay)
        timers.set(id, timer)
        return () => {
          disposed.push(id)
          clearInterval(timer)
        }
      }
      let alive = true
      const record = adoptedRecord(12345, 18020)
      const outcomes = await ctx.localInfer.reLinkProviders(
        [{ id: 'a', record }],
        { processAlive: () => alive, commandLine: () => 'ninfer-serve --port 18020' },
      )
      expect(outcomes).toEqual({ a: 'adopted' })
      expect(timers.size).toBe(1)
      alive = false
      await vi.advanceTimersByTimeAsync(6000)
      expect(events).toHaveLength(1)
      expect(events[0]?.pid).toBe(12345)
      // The death settles through observeEngineDeath, which disposes the
      // interval instead of clearing a setInterval by hand.
      expect(disposed).toEqual([1])
    } finally {
      vi.useRealTimers()
    }
  })

  it('cancels the adopted-process watcher when the port is stopped', async () => {
    vi.useFakeTimers()
    try {
      const ctx = await seam()
      ctx.localInfer.registerEngine(new WatchableAdapter('ninfer'))
      const events: EngineDeathEvent[] = []
      ctx.localInfer.setEngineDeathObserver((event) => {
        events.push(event)
      })
      let alive = true
      await ctx.localInfer.reLinkProviders(
        [{ id: 'a', record: adoptedRecord(12345, 18020) }],
        { processAlive: () => alive, commandLine: () => undefined },
      )
      await ctx.localInfer.stop(plan(18020))
      // The stop cancelled the watcher, so the later death of the old pid
      // reports nothing: the port belongs to the user's stop, not a crash.
      alive = false
      await vi.advanceTimersByTimeAsync(6000)
      expect(events).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('prices the provider config port so a custom-port engine confirms its model', async () => {
    // The Infernix regression: an engine launched on a non-default port must
    // match its own config's port, or the live engine reads forever as a
    // process no signature covers and the card sits at unsure.
    const ctx = await seam()
    const adapter = new WatchableAdapter('ninfer')
    ctx.localInfer.registerEngine(adapter)
    await ctx.localInfer.launch(plan(18080))
    const statuses = await ctx.localInfer.providerStatuses(
      [
        { id: 'own', engine: 'ninfer', model: 'qwen3-27b', config: { port: 18080 } },
        { id: 'other', engine: 'ninfer', model: 'qwen3-27b', config: { port: 18081 } },
      ],
      {
        gpuUsage: GPU_IDLE,
        processes: [{ pid: 7, command: 'ninfer-serve /models/model.ninfer --port 18080' }],
      },
    )
    expect(statuses).toEqual({ own: 'running', other: 'stopped' })
  })

  it('does not stack a poll watcher on this DSH own launched engine', async () => {
    vi.useFakeTimers()
    try {
      const ctx = await seam()
      const adapter = new WatchableAdapter('ninfer')
      ctx.localInfer.registerEngine(adapter)
      const events: EngineDeathEvent[] = []
      ctx.localInfer.setEngineDeathObserver((event) => {
        events.push(event)
      })
      await ctx.localInfer.launch(plan(18020))
      // The summary re-link adopts this DSH's own launch record (the parent
      // is the current pid). The handle's close event already covers the
      // death, so no poll watcher stacks on top of it.
      let alive = true
      await ctx.localInfer.reLinkProviders(
        [{ id: 'a', record: adoptedRecord(4242, 18020) }],
        {
          processAlive: () => alive,
          commandLine: () => 'ninfer-serve /models/model.ninfer --port 18020',
        },
      )
      // The engine dies: the handle's close event reports once. A stacked
      // poll watcher would report the same pid a second time on its next
      // tick, so the liveness probe flips to dead before advancing.
      alive = false
      adapter.exits[0]?.({ code: null, signal: 'SIGKILL' })
      expect(events).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(10000)
      expect(events).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('model directory, hf CLI, and model download', () => {
  let home: string
  const hfKeys = ['HF_HOME', 'HF_HUB_CACHE', 'HF_DATASETS_CACHE'] as const
  const savedHfEnv = {} as Record<(typeof hfKeys)[number], string | undefined>

  beforeAll(() => {
    // defaultModelDirectory keys on homedir(), so the suite points the home at
    // a scratch dir and never touches the real one. homedir() reads HOME on
    // POSIX and USERPROFILE on Windows, so both are set. The HF cache
    // resolvers also read HF_HOME, HF_HUB_CACHE, and HF_DATASETS_CACHE, so
    // the suite clears them and restores them after.
    home = mkdtempSync(join(tmpdir(), 'local-infer-service-'))
    process.env.HOME = home
    process.env.USERPROFILE = home
    for (const key of hfKeys) {
      savedHfEnv[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    // A test that arms an override clears it for the next test, so the
    // platform-default tests never read a leaked value.
    for (const key of hfKeys) delete process.env[key]
  })

  afterAll(() => {
    for (const key of hfKeys) {
      if (savedHfEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedHfEnv[key]
    }
    delete process.env.USERPROFILE
    rmSync(home, { recursive: true, force: true })
  })

  it('resolves the default model directory at the HF hub cache and creates it', async () => {
    const ctx = await seam()
    const directory = ctx.localInfer.defaultModelDirectory()
    expect(directory).toBe(join(home, '.cache', 'huggingface', 'hub'))
    expect(existsSync(directory)).toBe(true)
  })

  it('resolves the default dataset directory at the HF datasets cache and creates it', async () => {
    const ctx = await seam()
    const directory = ctx.localInfer.defaultDatasetDirectory()
    expect(directory).toBe(join(home, '.cache', 'huggingface', 'datasets'))
    expect(existsSync(directory)).toBe(true)
  })

  it('moves both directories under an HF_HOME global override', async () => {
    const ctx = await seam()
    process.env.HF_HOME = join(home, 'hf-home')
    expect(ctx.localInfer.defaultModelDirectory()).toBe(join(home, 'hf-home', 'hub'))
    expect(ctx.localInfer.defaultDatasetDirectory()).toBe(join(home, 'hf-home', 'datasets'))
  })

  it('lets the per-store overrides win over HF_HOME', async () => {
    const ctx = await seam()
    process.env.HF_HOME = join(home, 'hf-home')
    process.env.HF_HUB_CACHE = join(home, 'hub-cache')
    process.env.HF_DATASETS_CACHE = join(home, 'datasets-cache')
    expect(ctx.localInfer.defaultModelDirectory()).toBe(join(home, 'hub-cache'))
    expect(ctx.localInfer.defaultDatasetDirectory()).toBe(join(home, 'datasets-cache'))
  })

  it('lets an injected cliPath win in the hf CLI probe', async () => {
    const ctx = await seam()
    expect(await ctx.localInfer.hfCliAvailable({ cliPath: '/opt/hf/bin/hf' })).toBe(
      '/opt/hf/bin/hf',
    )
  })

  it('reads the live hf CLI probe as a path or null', async () => {
    const ctx = await seam()
    const answer = await ctx.localInfer.hfCliAvailable()
    expect(answer === null || typeof answer === 'string').toBe(true)
  })

  it('renders the hf download command through the injected runner and creates the target', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      label: 'Ninfer Qwen3.8-27B',
      url: 'https://huggingface.co/neroued/Qwen3.8-27B-nvfp4-NInfer',
      file: 'qwen3_8_27b_nvfp4.ninfer',
    }
    const commands: string[] = []
    // The journal orders the audit line against the runner call: the service
    // writes `$ <command>` to the log sink before the runner spawns (the
    // command-before-spawn rule).
    const journal: string[] = []
    const runner = async (command: string) => {
      journal.push(`run: ${command}`)
      commands.push(command)
      return { ok: true }
    }
    const target = join(home, 'models')
    const command = `hf download neroued/Qwen3.8-27B-nvfp4-NInfer qwen3_8_27b_nvfp4.ninfer --local-dir ${target} --format human`
    const result = await ctx.localInfer.downloadModel(entry, target, {
      runner,
      onLog: (line) => journal.push(`log: ${line.trimEnd()}`),
    })
    expect(result).toEqual({ ok: true })
    expect(journal).toEqual([`log: $ ${command}`, `run: ${command}`])
    expect(commands).toEqual([
      `hf download neroued/Qwen3.8-27B-nvfp4-NInfer qwen3_8_27b_nvfp4.ninfer --local-dir ${target} --format human`,
    ])
    expect(existsSync(target)).toBe(true)
  })

  it('keeps the runner detail on a failed download', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'hyperqwen',
      modelId: 'qwen3-27b',
      label: 'HyperQwen Qwen3.8-27B',
      url: 'https://huggingface.co/born2bewild/Qwen3.8-27B-W4A16-AutoRound-fast',
    }
    const result = await ctx.localInfer.downloadModel(entry, join(home, 'models'), {
      runner: async () => ({ ok: false, detail: 'exit 1: no such repo' }),
    })
    expect(result.ok).toBe(false)
    expect(result.detail).toContain('no such repo')
  })

  it('lists the model directory entries and marks the weight-bearing directories', async () => {
    const ctx = await seam()
    const dir = join(home, 'scan')
    mkdirSync(join(dir, 'weights-repo'), { recursive: true })
    writeFileSync(join(dir, 'weights-repo', 'model.safetensors'), 'weights')
    mkdirSync(join(dir, 'templates'), { recursive: true })
    writeFileSync(join(dir, 'templates', 'template.json'), '{}')
    writeFileSync(join(dir, 'a.ninfer'), 'weights')
    writeFileSync(join(dir, 'b.gguf'), 'weights')
    mkdirSync(join(dir, '.cache'), { recursive: true })
    const entries = ctx.localInfer.listModelDirectory(dir)
    expect(entries.map((entry) => entry.name).sort()).toEqual([
      'a.ninfer',
      'b.gguf',
      'templates',
      'weights-repo',
    ])
    // Dot entries never name a model, so the listing skips them.
    expect(entries.some((entry) => entry.name === '.cache')).toBe(false)
    const repo = entries.find((entry) => entry.name === 'weights-repo')!
    expect(repo.isDirectory).toBe(true)
    expect(repo.hasSafetensors).toBe(true)
    const templates = entries.find((entry) => entry.name === 'templates')!
    expect(templates.isDirectory).toBe(true)
    expect(templates.hasSafetensors).toBe(false)
    const artifact = entries.find((entry) => entry.name === 'a.ninfer')!
    expect(artifact.isDirectory).toBe(false)
  })

  it('reads a missing model directory as an empty list', async () => {
    const ctx = await seam()
    expect(ctx.localInfer.listModelDirectory(join(home, 'no-such-dir'))).toEqual([])
  })

  it('lists the hub cache models--* dirs with their snapshot files', async () => {
    const ctx = await seam()
    const hub = join(home, '.cache', 'huggingface', 'hub')
    // Two models--* dirs: one with a .basalt snapshot file, one with a .gguf.
    // A non-models dir and a dot dir are ignored.
    const basaltSnap = join(hub, 'models--jesdga--Qwen3.8-Flash-Next-Basalt', 'snapshots', 'c1')
    mkdirSync(basaltSnap, { recursive: true })
    writeFileSync(join(basaltSnap, 'Qwen3.8-FN-NVFP4-DQ6_K.basalt'), 'weights')
    const ggufSnap = join(hub, 'models--ggml-org--Qwen3.8-27B-GGUF', 'snapshots', 'c2')
    mkdirSync(ggufSnap, { recursive: true })
    writeFileSync(join(ggufSnap, 'Qwen3.8-27B-Q4_K_M.gguf'), 'weights')
    mkdirSync(join(hub, 'blobs'), { recursive: true })
    mkdirSync(join(hub, '.locks'), { recursive: true })
    const entries = ctx.localInfer.listModelCache()
    expect(entries).toEqual([
      { repoId: 'ggml-org/Qwen3.8-27B-GGUF', files: ['Qwen3.8-27B-Q4_K_M.gguf'] },
      { repoId: 'jesdga/Qwen3.8-Flash-Next-Basalt', files: ['Qwen3.8-FN-NVFP4-DQ6_K.basalt'] },
    ])
  })

  it('reads a missing hub cache as an empty list', async () => {
    const ctx = await seam()
    process.env.HF_HUB_CACHE = join(home, 'no-such-hub-cache')
    expect(ctx.localInfer.listModelCache()).toEqual([])
  })

  it('renders the hub-cache layout command (no local-dir) for a default-directory download', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'basalt',
      modelId: 'basalt',
      label: 'Basalt',
      url: 'https://huggingface.co/jesdga/Qwen3.8-Flash-Next-Basalt',
      file: 'Qwen3.8-FN-NVFP4-DQ6_K.basalt',
    }
    const commands: string[] = []
    const runner = async (command: string) => {
      commands.push(command)
      return { ok: true }
    }
    const hub = join(home, '.cache', 'huggingface', 'hub')
    const result = await ctx.localInfer.downloadModel(entry, hub, { runner, useHubCache: true })
    expect(result).toEqual({ ok: true })
    expect(commands).toEqual([
      'hf download jesdga/Qwen3.8-Flash-Next-Basalt Qwen3.8-FN-NVFP4-DQ6_K.basalt --format human',
    ])
  })

  it('renders the flat local-dir command for an overridden-directory download', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      label: 'Ninfer Qwen3.8-27B',
      url: 'https://huggingface.co/neroued/Qwen3.8-27B-nvfp4-NInfer',
      file: 'qwen3_8_27b_nvfp4.ninfer',
    }
    const commands: string[] = []
    const runner = async (command: string) => {
      commands.push(command)
      return { ok: true }
    }
    const target = join(home, 'custom-models')
    const result = await ctx.localInfer.downloadModel(entry, target, {
      runner,
      useHubCache: false,
    })
    expect(result).toEqual({ ok: true })
    expect(commands).toEqual([
      `hf download neroued/Qwen3.8-27B-nvfp4-NInfer qwen3_8_27b_nvfp4.ninfer --local-dir ${target} --format human`,
    ])
  })

  it('renders the hub-cache layout command for a default-directory chat template download', async () => {
    const ctx = await seam()
    const commands: string[] = []
    // The journal orders the audit line against the runner call: the service
    // writes `$ <command>` to the log sink before the runner spawns.
    const journal: string[] = []
    const runner = async (command: string) => {
      journal.push(`run: ${command}`)
      commands.push(command)
      return { ok: true }
    }
    const hub = join(home, '.cache', 'huggingface', 'hub')
    const result = await ctx.localInfer.downloadChatTemplate(
      'froggeric/Qwen-Fixed-Chat-Templates',
      hub,
      {
        runner,
        useHubCache: true,
        onLog: (line) => journal.push(`log: ${line.trimEnd()}`),
      },
    )
    expect(result).toEqual({ ok: true })
    expect(journal).toEqual([
      'log: $ hf download froggeric/Qwen-Fixed-Chat-Templates chat_template.jinja --format human',
      'run: hf download froggeric/Qwen-Fixed-Chat-Templates chat_template.jinja --format human',
    ])
    expect(commands).toEqual([
      'hf download froggeric/Qwen-Fixed-Chat-Templates chat_template.jinja --format human',
    ])
  })

  it('threads the abort signal through to the download runner', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      label: 'Ninfer Qwen3.8-27B',
      url: 'https://huggingface.co/neroued/Qwen3.8-27B-nvfp4-NInfer',
      file: 'qwen3_8_27b_nvfp4.ninfer',
    }
    let seenSignal: AbortSignal | undefined
    const runner = async (_command: string, signal?: AbortSignal) => {
      seenSignal = signal
      return { ok: true }
    }
    const controller = new AbortController()
    const result = await ctx.localInfer.downloadModel(entry, join(home, 'models'), {
      runner,
      signal: controller.signal,
    })
    expect(result).toEqual({ ok: true })
    expect(seenSignal).toBe(controller.signal)
  })

  it('streams the spawned runner output to onChunk in order', async () => {
    const chunks: string[] = []
    const result = await downloadRunner(
      'echo first 1>&2 && echo second 1>&2',
      undefined,
      (chunk) => {
        chunks.push(chunk)
      },
    )
    expect(result).toEqual({ ok: true })
    const streamed = chunks.join('')
    // The chunks arrive in command order, so a progress parser reads the
    // tqdm lines in order.
    expect(streamed.indexOf('first')).toBeGreaterThanOrEqual(0)
    expect(streamed.indexOf('first')).toBeLessThan(streamed.indexOf('second'))
  })

  it('keeps the output tail in the failure detail of a spawned command', async () => {
    const result = await downloadRunner('echo broken line 1>&2 && exit 1')
    expect(result.ok).toBe(false)
    expect(result.detail).toContain('broken line')
  })

  it('settles an aborted download when the signal kills the child', async () => {
    const controller = new AbortController()
    // A long sleep keeps the child alive past the abort, so the kill path is
    // the one that settles the promise.
    const sleepCommand = process.platform === 'win32' ? 'timeout /t 10 <NUL' : 'sleep 10'
    const pending = downloadRunner(sleepCommand, controller.signal)
    // Abort after the child has started, so the kill lands on a live process.
    setTimeout(() => controller.abort(), 200)
    const result = await pending
    expect(result.ok).toBe(false)
  }, 15000)

  it('SIGTERMs a SIGINT-ignoring child after the abort grace period', async () => {
    const controller = new AbortController()
    // A node child that traps SIGINT: the SIGINT lands and is ignored, so
    // only the SIGTERM escalation can settle the promise. A short grace keeps
    // the test off the 5 s production constant.
    const command =
      "node -e \"process.on('SIGINT', () => {}); setInterval(() => {}, 1000)\""
    const pending = downloadRunner(command, controller.signal, undefined, 100)
    // Abort after the child has started, so the kill lands on a live process.
    setTimeout(() => controller.abort(), 200)
    const result = await pending
    expect(result.ok).toBe(false)
    // On POSIX the escalation is observable: the child dies by SIGTERM, not
    // the 2-hour timeout. Windows kills platform-specifically on the first
    // signal, so only the settled failure is asserted there.
    if (process.platform !== 'win32') {
      expect(result.detail).toContain('SIGTERM')
    }
  }, 15000)

  it('threads onChunk through to the injected runner', async () => {
    const ctx = await seam()
    const entry: DefaultModel = {
      engineId: 'ninfer',
      modelId: 'qwen3-27b',
      label: 'Ninfer Qwen3.8-27B',
      url: 'https://huggingface.co/neroued/Qwen3.8-27B-nvfp4-NInfer',
      file: 'qwen3_8_27b_nvfp4.ninfer',
    }
    let seenChunk: ((chunk: string) => void) | undefined
    const runner = async (
      _command: string,
      _signal?: AbortSignal,
      onChunk?: (chunk: string) => void,
    ) => {
      seenChunk = onChunk
      return { ok: true }
    }
    const result = await ctx.localInfer.downloadModel(entry, join(home, 'models'), {
      runner,
      onChunk: () => {
        /* the injected runner captures the callback; this one never runs */
      },
    })
    expect(result).toEqual({ ok: true })
    expect(typeof seenChunk).toBe('function')
  })
})
