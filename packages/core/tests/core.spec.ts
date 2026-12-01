import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  BuildMode,
  Config,
  DeployResult,
  HealthResult,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ParameterForm,
  ParameterSpec,
  ProcessExitInfo,
  ProcessHandle,
} from '../src/index.ts'

const HW: HardwareProfile = { dockerAvailable: false, wsl2: false, os: 'linux', cpuThreads: 4 }
const PLAN: LaunchPlan = { kind: 'process', port: 8080, healthUrl: 'http://127.0.0.1:8080/health' }

/**
 * HOST is the LifecycleHost the stub adapter binds through the base
 * constructor: the suite drives only the overridden methods, so no step
 * ever runs, spawns, or fetches through it.
 */
const HOST: LifecycleHost = {
  run: async () => ({ ok: true }),
  spawn: () => {
    throw new Error('the fixture host is never spawned through')
  },
  fetch: async () => ({ status: 200, ok: true }),
}

/** A minimal concrete adapter proving the abstract contract is satisfiable. */
class StubAdapter extends EngineAdapter {
  readonly id = 'stub'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  constructor() {
    super(HOST)
  }

  parameters(): ParameterSpec[] {
    return [{
      key: 'maxContext',
      label: 'Max context',
      description: 'Longest conversation the engine will accept.',
      form: { kind: 'number', min: 256 },
    }]
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return { kind: 'process', argv: ['stub-serve'], port: 8080, healthUrl: PLAN.healthUrl }
  }

  async healthCheck(_plan: LaunchPlan): Promise<HealthResult> {
    return { healthy: true, status: 200 }
  }

  async deploy(_plan: LaunchPlan): Promise<DeployResult> {
    return { ok: true }
  }

  async stop(_plan: LaunchPlan): Promise<void> {
    /* no local process to stop in the stub */
  }
}

describe('core domain model', () => {
  it('lets a concrete adapter satisfy the EngineAdapter contract', async () => {
    const adapter = new StubAdapter()
    const specs = adapter.parameters()
    expect(specs[0]?.key).toBe('maxContext')
    expect(adapter.renderLaunch({}, HW)).toMatchObject({ kind: 'process', port: 8080 })
    expect(await adapter.deploy(PLAN)).toEqual({ ok: true })
    expect(await adapter.healthCheck(PLAN)).toMatchObject({ healthy: true, status: 200 })
    await expect(adapter.stop(PLAN)).resolves.toBeUndefined()
  })

  it('tracks, reads, and drops a spawned handle through the base members', () => {
    // The base track/tracked/untrack seam (TASK-007): the protected members
    // read through a subclass, so the pin prices the map rule itself, the
    // same rule every engine's deploy and stop now share.
    class TrackingAdapter extends StubAdapter {
      trackHandle(plan: LaunchPlan, handle: ProcessHandle): void {
        this.track(plan, handle)
      }
      trackedHandle(plan: LaunchPlan): ProcessHandle | undefined {
        return this.tracked(plan)
      }
      untrackHandle(plan: LaunchPlan): void {
        this.untrack(plan)
      }
    }
    const adapter = new TrackingAdapter()
    const plan: LaunchPlan = { ...PLAN, engineId: 'stub' }
    const exits: ((exit: ProcessExitInfo) => void)[] = []
    const handle: ProcessHandle = {
      pid: 4242,
      kill: () => undefined,
      onExit: (listener) => {
        exits.push(listener)
      },
    }
    adapter.trackHandle(plan, handle)
    expect(adapter.trackedHandle(plan)).toBe(handle)
    // The shared trackChild rule: the child's exit report drops the entry,
    // so a later stop finds nothing instead of a possibly recycled pid.
    for (const listener of exits) {
      listener({ code: null, signal: 'SIGKILL' })
    }
    expect(adapter.trackedHandle(plan)).toBeUndefined()
    // untrack is stop's own removal path after it killed the handle.
    adapter.trackHandle(plan, handle)
    adapter.untrackHandle(plan)
    expect(adapter.trackedHandle(plan)).toBeUndefined()
  })

  it('resolves port and build mode from the config or the declared defaults', () => {
    // The base port/buildMode seam (TASK-008): the config-or-default reads
    // live here, and each engine declares its defaults as data. The two
    // synthetic subclasses spell the two live shapes: a docker+local engine
    // (NInfer and llama.cpp) and the three-mode engine (Strata).
    class DeclaredAdapter extends StubAdapter {
      protected override readonly defaultPort = 18020
      resolvePort(config: Config): number {
        return this.port(config)
      }
      resolveMode(config: Config): BuildMode {
        return this.buildMode(config)
      }
    }
    class ThreeModeAdapter extends DeclaredAdapter {
      override readonly supports = { docker: true, local: true, binary: true }
      protected override readonly defaultBuildMode: BuildMode = 'binary'
    }
    const two = new DeclaredAdapter()
    expect(two.resolvePort({ port: 9999 })).toBe(9999)
    // A non-numeric port is not a port: the declared default answers.
    expect(two.resolvePort({ port: '9999' })).toBe(18020)
    expect(two.resolvePort({ port: null })).toBe(18020)
    expect(two.resolvePort({})).toBe(18020)
    expect(two.resolveMode({ buildMode: 'docker' })).toBe('docker')
    expect(two.resolveMode({ buildMode: 'local' })).toBe('local')
    // The supports gate excludes the mode a two-mode engine lacks, and an
    // unrecognized string falls back too: this reproduces the deleted NInfer
    // and llama.cpp copies, where only the exact 'docker' string reached a
    // docker plan and everything else rendered local.
    expect(two.resolveMode({ buildMode: 'binary' })).toBe('local')
    expect(two.resolveMode({ buildMode: 'bogus' })).toBe('local')
    expect(two.resolveMode({ buildMode: 7 })).toBe('local')
    expect(two.resolveMode({})).toBe('local')
    const three = new ThreeModeAdapter()
    // The Strata shape: every supported mode passes through, and the
    // declared binary default answers anything the gate rejects.
    expect(three.resolveMode({ buildMode: 'docker' })).toBe('docker')
    expect(three.resolveMode({ buildMode: 'local' })).toBe('local')
    expect(three.resolveMode({ buildMode: 'binary' })).toBe('binary')
    expect(three.resolveMode({ buildMode: 'bogus' })).toBe('binary')
    expect(three.resolveMode({})).toBe('binary')
    expect(three.resolvePort({ port: 9999 })).toBe(9999)
    expect(three.resolvePort({})).toBe(18020)
  })

  it('keeps the form union closed to the six control kinds', () => {
    const forms: ParameterForm[] = [
      { kind: 'boolean' },
      { kind: 'enum', options: [{ value: 'rk4v4', label: 'RK 4/4', note: '31% smaller than rk8v4' }] },
      { kind: 'number', min: 0, max: 8, step: 1 },
      { kind: 'text', placeholder: 'path to a template' },
      { kind: 'path' },
      {
        kind: 'combo',
        options: [{ value: 'froggeric/Qwen-Fixed-Chat-Templates', label: 'Froggeric22', source: 'popular' }],
      },
    ]
    expect(forms.map(form => form.kind)).toEqual(['boolean', 'enum', 'number', 'text', 'path', 'combo'])
  })

  it('accepts a plan with a configFile and a plan without one', () => {
    const withFile: LaunchPlan = {
      kind: 'process',
      argv: ['basalt-serve'],
      port: 8080,
      healthUrl: PLAN.healthUrl,
      configFile: { path: '/tmp/basalt_config.json', content: '{"server":{}}' },
    }
    const without: LaunchPlan = { kind: 'process', port: 8080, healthUrl: PLAN.healthUrl }
    expect(withFile.configFile).toEqual({ path: '/tmp/basalt_config.json', content: '{"server":{}}' })
    expect(without.configFile).toBeUndefined()
  })

  it('accepts a behavior-first spec with a vram contribution and a constraint', () => {
    const spec: ParameterSpec = {
      key: 'kvDtype',
      label: 'KV format',
      description: 'How the KV cache is quantized; smaller fits a longer context.',
      form: { kind: 'enum', options: [{ value: 'bf16', label: 'BF16' }, { value: 'rk4v4', label: 'RK 4/4' }] },
      vramContribution: (_value, ctx) => ({ kv: ctx.ctx * 128 }),
      hardwareConstraint: (_value, hw) => (hw.gpu?.sm === undefined ? { ok: true } : { ok: true }),
    }
    expect(spec.vramContribution?.('rk4v4', { kvDtype: 'rk4v4', ctx: 4096 })).toEqual({ kv: 4096 * 128 })
    expect(spec.hardwareConstraint?.('rk4v4', HW)).toEqual({ ok: true })
  })
})
