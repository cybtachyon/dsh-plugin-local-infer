import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import LocalInfer from 'dsh-plugin-local-infer/service'
import {
  configFileFromSpecs,
  dshConfigCacheDirectory,
  hfHubCacheDirectory,
  hubCacheModelDirectory,
  repoIdFromUrl,
} from 'dsh-plugin-local-infer/core'
import type {
  CommandOutcome,
  Config,
  FetchResult,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ProcessHandle,
} from 'dsh-plugin-local-infer/core'
import type { ParameterDeploy, ParameterSpec } from 'dsh-plugin-local-infer/core'
import localInferProviders from '../src/index.ts'
import { ENGINES } from '../src/engines.ts'
import { engineOsProfile, engineSource } from '../src/acquire.ts'
import { defaultModelFor, defaultModelsForEngine } from '../src/model-defaults.ts'
import { BASALT_VRAM_MODELS, basaltVramModel } from '../src/vram.ts'
import { BUILTIN_GUIDELINES } from '../src/guidelines.ts'
import { BUILTIN_PRESETS } from '../src/presets.ts'
import {
  BASALT_CONFIG_FILE,
  BASALT_MODEL_FILE,
  BASALT_MODEL_REPO,
  BasaltAdapter,
} from '../src/engines/basalt/basaltAdapter.ts'
import {
  BASALT_CONFIG_VERSION,
  BASALT_DEFAULT_MODEL_ID,
  BASALT_DEEPSEEK_MODEL_FILE,
  BASALT_DEEPSEEK_MODEL_ID,
  BASALT_DEEPSEEK_MODEL_REPO,
  BASALT_DEEPSEEK_SERVED_MODEL_ID,
  BASALT_EXPERT_CACHE_OPTIONS,
  BASALT_KV_OPTIONS,
  BASALT_MODEL_FACTS,
  BASALT_PARAMETERS,
  BASALT_SERVED_MODEL_ID,
  BASALT_VISION_OPTIONS,
  basaltModelKey,
  basaltServedName,
} from '../src/engines/basalt/basalt.ts'
import { BASALT_LINUX } from '../src/engines/basalt/basaltLinux.ts'
import { BASALT_MACOS } from '../src/engines/basalt/basaltMacOS.ts'
import { BASALT_WINDOWS } from '../src/engines/basalt/basaltWindows.ts'

/**
 * UPSTREAM_ENTRY_KEYS lists the settings the Basalt settings tables publish for
 * a `models[]` entry, pasted from docs/configuration/index.md at the
 * `3548683` baseline (Basalt 0.7.3): the Server table's `model entry` and
 * `entry` rows (:59-90, with the nine sampling keys on the shared row at :84)
 * and the entry rows of Model and GPUs (:110-112), Slots (:182-183), and Vision
 * (:218-223). It is upstream's vocabulary, not a restatement of the surface, so
 * the case that reads it measures the surface against the doc. On a re-baseline,
 * re-paste it from the same tables at the new clone commit: the case below reads
 * only this list, so a renamed or retired upstream setting surfaces there as an
 * unexpected entry key.
 */
const UPSTREAM_ENTRY_KEYS: readonly string[] = [
  'model',
  'alias',
  'fit-max-tokens',
  'idle-unload',
  'idle-sleep',
  'min-free-vram-mib',
  'grammar',
  'temperature',
  'top-p',
  'top-k',
  'min-p',
  'presence-penalty',
  'frequency-penalty',
  'repetition-penalty',
  'penalty-last-n',
  'seed',
  'reasoning-effort',
  'reasoning-budget-tokens',
  'thinking-loop-tokens',
  'thinking-max-codeblocks',
  'answer-room',
  'gpu',
  'gpu-mode',
  'gpu-share',
  'max-running',
  'kv-pool',
  'vision',
  'vision-exe',
  'video-max-tokens',
]

/**
 * ACCEPTED_ENTRY_DEVIATIONS lists the `models[]` keys this plugin deliberately
 * writes although the upstream entry vocabulary above does not carry them, each
 * cited where the deviation is recorded: `max-context` is a docs engine row
 * (docs/configuration/index.md:119) the plugin has always written into the
 * entry for every model (the gap file's section 2), pinned as intentional by
 * the block-placement case. Both deviation checks below compare against this
 * one list.
 */
const ACCEPTED_ENTRY_DEVIATIONS: readonly string[] = ['max-context']

describe('Basalt parameter surface', () => {
  it('ships the basalt config surface, one spec per setting, in form order', () => {
    const keys = BASALT_PARAMETERS.map((spec) => spec.key)
    expect(keys).toEqual([
      'port',
      'host',
      'gpu',
      'gpuMode',
      'gpuShare',
      'peerReserveMib',
      'vision',
      'prefill',
      'spec',
      'video',
      'videoMaxTokens',
      'imageUrlHost',
      'imageDir',
      'imageRemoteOnly',
      'maxRunning',
      'kvPool',
      'stallSeconds',
      'vram-reserve-mib',
      'kvDtype',
      'kvResident',
      'maxContext',
      'ropeScaling',
      'ropeScale',
      'expertCache',
      'residentExperts',
      'temperature',
      'topP',
      'topK',
      'minP',
      'presencePenalty',
      'frequencyPenalty',
      'repetitionPenalty',
      'penaltyLastN',
      'seed',
      'reasoningEffort',
      'reasoningBudgetTokens',
      'thinkingLoopTokens',
      'answerRoom',
      'lazy',
      'maxPayloadMib',
      'modelCacheMib',
      'fitMaxTokens',
      'idleUnload',
      'idleSleep',
      'minFreeVramMib',
      'grammar',
      'model',
      'alias',
    ])
  })

  it('places every spec in the block its upstream Where column names', () => {
    // `server` for the shared server options, `models[]` for a docs `entry`
    // row, `engine` for an engine flag (docs/configuration/index.md). Only
    // the plugin-side `video` switch carries no config target: the envelope
    // gate that turns it into the presence of `video-max-tokens` is the
    // adapter's (TASK-004), and an unexpected entry key stops the start.
    expect(Object.fromEntries(BASALT_PARAMETERS.map((spec) => configBlock(spec)))).toEqual({
      port: 'server',
      host: 'server',
      gpu: 'models[]',
      gpuMode: 'models[]',
      gpuShare: 'models[]',
      peerReserveMib: 'engine',
      vision: 'models[]',
      prefill: 'engine',
      spec: 'engine',
      video: 'none',
      videoMaxTokens: 'models[]',
      imageUrlHost: 'server',
      imageDir: 'server',
      imageRemoteOnly: 'server',
      maxRunning: 'models[]',
      kvPool: 'models[]',
      stallSeconds: 'engine',
      'vram-reserve-mib': 'engine',
      kvDtype: 'engine',
      kvResident: 'engine',
      // max-context is a docs engine row; the plugin's entry placement is the
      // accepted deviation the gap file's section 2 records for every model.
      maxContext: 'models[]',
      ropeScaling: 'engine',
      ropeScale: 'engine',
      expertCache: 'engine',
      residentExperts: 'engine',
      temperature: 'models[]',
      topP: 'models[]',
      topK: 'models[]',
      minP: 'models[]',
      presencePenalty: 'models[]',
      frequencyPenalty: 'models[]',
      repetitionPenalty: 'models[]',
      penaltyLastN: 'models[]',
      seed: 'models[]',
      reasoningEffort: 'models[]',
      reasoningBudgetTokens: 'models[]',
      thinkingLoopTokens: 'models[]',
      answerRoom: 'models[]',
      lazy: 'server',
      maxPayloadMib: 'server',
      modelCacheMib: 'server',
      fitMaxTokens: 'models[]',
      idleUnload: 'models[]',
      idleSleep: 'models[]',
      minFreeVramMib: 'models[]',
      grammar: 'models[]',
      model: 'models[]',
      // The alias is adapter-stamped today, but it declares its docs block.
      alias: 'models[]',
    })
  })

  it('spells every config key as the dash form the config parser matches', () => {
    // Keys are flag names without dashes, and the parser only lowercases and
    // turns `_` into `-` (docs/configuration/index.md#how-settings-are-given:31,
    // serve/config.py:154-156), so each camelCase form key names its flag
    // spelling in `deploy.key`.
    for (const spec of BASALT_PARAMETERS) {
      const target = configTarget(spec)
      if (target === undefined) continue
      expect(target.key ?? spec.key).toMatch(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    }
  })

  it('offers the kv, vision, and expert-cache option lists', () => {
    // The kv list is the union of the per-model sets upstream documents
    // (docs/configuration/index.md#context-and-kv-cache:97,
    // docs/models/index.md:18); the field description names the models
    // each format takes.
    expect(BASALT_KV_OPTIONS.map((option) => option.value)).toEqual([
      'fp16',
      'int8',
      'q4_0',
      'k8v4',
      'k8v5',
      'nvfp4',
      'fp8',
    ])
    // The union claim is the facts table's, so check it against the table: an
    // option no row accepts would render as a key the envelope gate always
    // drops, and an accepted format missing here would leave the card unable
    // to name it.
    const acceptedKv = new Set(
      Object.values(BASALT_MODEL_FACTS).flatMap((facts) => facts.kvFormats),
    )
    expect(new Set(BASALT_KV_OPTIONS.map((option) => option.value))).toEqual(acceptedKv)
    // KV options carry no note: the dropdown renders the short label alone,
    // and the per-format notes live in the field description (the help row).
    const kvSpec = BASALT_PARAMETERS.find((spec) => spec.key === 'kvDtype')!
    for (const option of BASALT_KV_OPTIONS) {
      expect(option.label).toBe(option.value)
      expect(option.note).toBeUndefined()
      expect(kvSpec.description).toContain(`${option.value}:`)
    }
    expect(BASALT_VISION_OPTIONS.map((option) => option.value)).toEqual(['off', 'dynamic', 'cpu'])
    expect(BASALT_EXPERT_CACHE_OPTIONS.map((option) => option.value)).toEqual(['auto'])
  })

  it('offers the GPU mode list the upstream mode rows name, pool included', () => {
    // The mode list is upstream's, not a narrower copy: the Model and GPUs row
    // names peer, split, and pool (the server's mode, and this engine always
    // starts `basalt serve`), and calls tensor a reserved name every model
    // refuses (docs/configuration/index.md#model-and-gpus:111,
    // docs/configuration/gpus.md#modes:35-39). Pool is the mode the 0.7.x
    // surface added, and it stays offered while the field keeps no default, so
    // an untouched card never sends a mode a one-card run would reject.
    const gpuMode = BASALT_PARAMETERS.find((spec) => spec.key === 'gpuMode')
    expect(gpuMode?.form).toMatchObject({
      kind: 'enum',
      options: [{ value: 'peer' }, { value: 'split' }, { value: 'pool' }, { value: 'tensor' }],
    })
    expect(gpuMode?.defaultValue).toBeUndefined()
  })

  it('declares no default where the upstream rule is absence', () => {
    // A spec with neither a config value nor a default is left out of the
    // rendered file (core spec-render.ts specConfigValue), which is the honest
    // encoding for the fields upstream leaves off: the per-model drafting
    // window (`spec`), the slot levers one model family or the other refuses,
    // the model's own RoPE rule, the nine sampling keys a pack's `sampling`
    // block answers for, and the idle and payload ceilings. The KV format, the
    // video budget, the reserve, and the resident-expert lever joined the list
    // when the 0.7.x packs took those rules (TASK-015); a typed value still
    // renders, and an untouched field keeps the pack's own answer.
    expect(
      BASALT_PARAMETERS.filter((spec) => spec.defaultValue === undefined).map((spec) => spec.key),
    ).toEqual([
      'gpu',
      'gpuMode',
      'gpuShare',
      'spec',
      'videoMaxTokens',
      'imageUrlHost',
      'imageDir',
      'maxRunning',
      'kvPool',
      'vram-reserve-mib',
      'kvDtype',
      'ropeScaling',
      'ropeScale',
      'residentExperts',
      'temperature',
      'topP',
      'topK',
      'minP',
      'presencePenalty',
      'frequencyPenalty',
      'repetitionPenalty',
      'penaltyLastN',
      'seed',
      'reasoningEffort',
      'modelCacheMib',
      'idleUnload',
      'idleSleep',
      'minFreeVramMib',
      'model',
      'alias',
    ])
  })

  it('keeps the video switch and the Custom Arguments rows out of the file', () => {
    // Upstream has no `video` key and no `customArgs` key, and an unexpected
    // name in either block stops the start (serve/config.py:204-235). The
    // video switch gates `video-max-tokens` in the adapter's envelope render
    // (TASK-004); the Custom Arguments rows ride the serve command line.
    const content = configFileFromSpecs(
      BASALT_PARAMETERS,
      {
        video: true,
        videoMaxTokens: 4096,
        customArgs: [{ key: '--ram-reserve-mib', value: '4096' }],
      },
      'json',
    )
    const object = JSON.parse(content) as {
      server: Record<string, unknown>
      models: Record<string, unknown>[]
      engine: Record<string, unknown>
    }
    expect(object.models[0]).not.toHaveProperty('video')
    expect(object.engine).not.toHaveProperty('video')
    expect(object.engine).not.toHaveProperty('customArgs')
    expect(object.server).not.toHaveProperty('customArgs')
    // The budget the switch gates does render its own value.
    expect(object.models[0]?.['video-max-tokens']).toBe(4096)
  })

  it('names no entry key the upstream settings tables do not publish', () => {
    // The invariant that carries what the pre-0.7 slot gate used to check by
    // hand: the surface may put only a published setting into a `models[]`
    // entry. An unexpected name in any block stops the start
    // (serve/config.py:204-235), and Basalt 0.7.0 removed the fixed-slot lever
    // outright (docs/changelog/0.7.0.md#upgrading:50), so a key upstream never
    // published is a config the engine refuses.
    const published = new Set(UPSTREAM_ENTRY_KEYS)
    const entryKeys = BASALT_PARAMETERS.map((spec) => ({
      block: configTarget(spec)?.block,
      key: configTarget(spec)?.key ?? spec.key,
    }))
      .filter((entry) => entry.block === 'models[]')
      .map((entry) => entry.key)
    expect(entryKeys.filter((key) => !published.has(key))).toEqual(ACCEPTED_ENTRY_DEVIATIONS)
    // A rendered entry carries those keys and nothing else, so the same check
    // holds for the file the deploy step writes with the spec defaults alone.
    const object = JSON.parse(
      configFileFromSpecs(BASALT_PARAMETERS, { model: 'm.basalt' }, 'json'),
    ) as { models: Record<string, unknown>[] }
    const rendered = Object.keys(object.models[0] ?? {}).filter((key) => !published.has(key))
    expect(rendered).toEqual(ACCEPTED_ENTRY_DEVIATIONS)
    // The removed lever is out of both vocabularies, so no config render can
    // bring the key back.
    expect(entryKeys).not.toContain('parallel')
    expect(BASALT_PARAMETERS.map((spec) => spec.key)).not.toContain('parallel')
  })

  it('writes nothing for a parallel value a pre-0.7 config still carries', () => {
    // A config saved before the 0.7.x surface change can still hold the removed
    // slot lever in its store. The renderer walks the declared specs, never the
    // config's own keys, so the undeclared value reaches no block and the file
    // is the one the same config writes without it. That matters: upstream says
    // a config that still names `parallel` stops at the start
    // (docs/changelog/0.7.0.md#upgrading:50), so a saved value must never reach
    // the file.
    const blocks = (config: Config): unknown =>
      JSON.parse(configFileFromSpecs(BASALT_PARAMETERS, config, 'json')) as unknown
    expect(blocks({ model: 'm.basalt', parallel: 4 })).toEqual(blocks({ model: 'm.basalt' }))
    const object = JSON.parse(
      configFileFromSpecs(BASALT_PARAMETERS, { model: 'm.basalt', parallel: 4 }, 'json'),
    ) as { models: Record<string, unknown>[]; engine: Record<string, unknown> }
    expect(object.models[0]).not.toHaveProperty('parallel')
    expect(object.engine).not.toHaveProperty('parallel')
  })

  it('renders a comma-separated repeatable key as the list the file wants', () => {
    // A repeatable option takes a list in the config file
    // (docs/configuration/index.md#how-settings-are-given:31), so one form row
    // of comma-separated hosts or directories renders as that list.
    const content = configFileFromSpecs(
      BASALT_PARAMETERS,
      { imageUrlHost: 'a.example, b.example', imageDir: 'images' },
      'json',
    )
    const object = JSON.parse(content) as { server: Record<string, unknown> }
    expect(object.server['image-url-host']).toEqual(['a.example', 'b.example'])
    expect(object.server['image-dir']).toEqual(['images'])
  })

  it('reads the model key from the config, falling back to an empty string', () => {
    expect(basaltModelKey({ model: 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt' })).toBe(
      'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt',
    )
    expect(basaltModelKey({})).toBe('')
    expect(basaltModelKey({ model: 42 })).toBe('')
  })

  it('renders a representative config into a { server, models, engine } JSON object', () => {
    const config = {
      port: 8090,
      host: '127.0.0.1',
      gpu: '0,1',
      'vram-reserve-mib': 1024,
      vision: 'dynamic',
      model: 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt',
      kvDtype: 'int8',
      maxContext: 32768,
      expertCache: 'auto',
      prefill: 'auto',
      residentExperts: true,
      spec: 8,
    }
    const content = configFileFromSpecs(BASALT_PARAMETERS, config, 'json')
    const object = JSON.parse(content) as {
      server: Record<string, unknown>
      models: Record<string, unknown>[]
      engine: Record<string, unknown>
    }
    // The shared server options nest under `server`.
    expect(object.server).toEqual({
      port: 8090,
      host: '127.0.0.1',
      'image-remote-only': false,
      lazy: false,
      'max-payload-mib': 256,
    })
    // The per-model settings merge into the one `models` entry, the
    // multi-word key under its dash flag spelling.
    expect(object.models).toHaveLength(1)
    expect(object.models[0]).toEqual({
      gpu: '0,1',
      vision: 'dynamic',
      'max-context': 32768,
      'reasoning-budget-tokens': 0,
      'thinking-loop-tokens': 256,
      'answer-room': 'auto',
      'fit-max-tokens': false,
      grammar: true,
      model: 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt',
    })
    // The shared engine flags nest under `engine`, the multi-word keys under
    // their dash flag spellings, and the KV format under the flag spelling its
    // deploy target declares, which the surface key does not.
    expect(object.engine).toEqual({
      'peer-reserve-mib': 600,
      prefill: 'auto',
      spec: 8,
      'stall-seconds': 60,
      'vram-reserve-mib': 1024,
      kv: 'int8',
      'kv-resident': 0,
      'expert-cache': 'auto',
      'resident-experts': true,
    })
  })

  it('renders the spec defaults for unset settings and omits the defaultless gpu', () => {
    // Only the model and the kv format are set. Every spec that declares a
    // defaultValue renders that default; the specs whose upstream rule is
    // absence stay out, so `spec`, the video budget, the reserve, the resident
    // experts, and the slot, sampling and rope keys all keep the pack's own
    // rule, and gpu stays out too so the engine picks the card itself.
    const content = configFileFromSpecs(
      BASALT_PARAMETERS,
      { model: 'm.basalt', kvDtype: 'int8' },
      'json',
    )
    const object = JSON.parse(content) as {
      server: Record<string, unknown>
      models: Record<string, unknown>[]
      engine: Record<string, unknown>
    }
    expect(object.server).toEqual({
      port: 8080,
      host: '127.0.0.1',
      'image-remote-only': false,
      lazy: false,
      'max-payload-mib': 256,
    })
    expect(object.models).toHaveLength(1)
    expect(object.models[0]).toEqual({
      vision: 'off',
      'max-context': 8192,
      'reasoning-budget-tokens': 0,
      'thinking-loop-tokens': 256,
      'answer-room': 'auto',
      'fit-max-tokens': false,
      grammar: true,
      model: 'm.basalt',
    })
    expect(object.engine).toEqual({
      'peer-reserve-mib': 600,
      prefill: 'auto',
      'stall-seconds': 60,
      kv: 'int8',
      'kv-resident': 0,
      'expert-cache': 'auto',
    })
  })
})

/**
 * configTarget is a spec's config deploy target, or undefined for a spec that
 * declares none (the plugin-side `video` switch).
 */
function configTarget(spec: ParameterSpec): ConfigTarget | undefined {
  const deploy = spec.deploy
  const targets: readonly ParameterDeploy[] =
    deploy === undefined
      ? []
      : Array.isArray(deploy)
        ? (deploy as readonly ParameterDeploy[])
        : [deploy as ParameterDeploy]
  return targets.find((entry) => entry.target === 'config') as ConfigTarget | undefined
}

/** The config-arm member of the deploy union, the one that carries a block. */
type ConfigTarget = Extract<ParameterDeploy, { target: 'config' }>

/**
 * configBlock maps a spec key to the config block its deploy target names, or
 * `none` for a spec with no config target.
 */
function configBlock(spec: ParameterSpec): [string, string] {
  return [spec.key, configTarget(spec)?.block ?? 'none']
}

describe('Basalt Blackwell constraint', () => {
  const gpuSpec = BASALT_PARAMETERS.find((spec) => spec.key === 'gpu')
  const constraint = gpuSpec?.hardwareConstraint
  expect(constraint).toBeTypeOf('function')

  function profile(sm: number): HardwareProfile {
    return {
      gpu: { name: 'NVIDIA Blackwell', vramGiB: 32, sm },
      dockerAvailable: false,
      wsl2: false,
      os: 'linux',
      cpuThreads: 8,
    }
  }

  it('passes on a Blackwell card (SM 120)', () => {
    expect(constraint!('0', profile(120))).toEqual({ ok: true })
  })

  it('passes on the Arm64 integrated card (SM 121)', () => {
    // The Arm64 build targets compute capability 12.1 (docs/arm64.md#building),
    // so the DGX Spark card is accepted beside the x86-64 SM 120 one.
    expect(constraint!('0', profile(121))).toEqual({ ok: true })
  })

  it('fires for a card below SM 120', () => {
    const result = constraint!('0', profile(89))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.severity).toBe('error')
      expect(result.message).toContain('SM 89')
    }
  })

  it('fires when no GPU is detected', () => {
    const noGpu: HardwareProfile = {
      dockerAvailable: false,
      wsl2: false,
      os: 'linux',
      cpuThreads: 8,
    }
    const result = constraint!('0', noGpu)
    expect(result.ok).toBe(false)
  })
})

describe('Basalt OS profiles', () => {
  it('spells the README CMake commands for the Linux and Windows routes', () => {
    // The Linux route is the CMake build alone; the serve/ server pip
    // requirements ride the BASALT_PYTHON dep (fc68df6), not the build step.
    expect(BASALT_LINUX.buildSteps).toEqual([
      // -DBASALT_MODELS is a required configure option upstream: a configure
      // without it stops (docs/building.md#building-only-some-models:20).
      'cmake -S {dir} -B {dir}/build -DCMAKE_BUILD_TYPE=Release -DBASALT_MODELS=all && cmake --build {dir}/build -j',
    ])
    // The Windows route adds the Ninja generator and runs in the MSVC
    // developer shell (vcvars64.bat) so cl, cmake, and ninja are on the path.
    // The required -DBASALT_MODELS option rides the configure inside that
    // shell, so the developer environment is what CMake sees.
    expect(BASALT_WINDOWS.buildSteps).toHaveLength(1)
    expect(BASALT_WINDOWS.buildSteps[0]).toContain('-G Ninja')
    expect(BASALT_WINDOWS.buildSteps[0]).toContain('vcvars64.bat')
    expect(BASALT_WINDOWS.buildSteps[0]).toContain(
      'cmake -S {dir} -B {dir}/build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBASALT_MODELS=all',
    )
    expect(BASALT_WINDOWS.buildSteps[0]).toContain('cmake --build {dir}/build -j')
  })

  it('names every model to the configure on both routes', () => {
    // `all` builds every architecture id, including models added later, so a
    // pack the card offers cannot hit "a Basalt model this build left out"
    // (docs/building.md:44-47). No route pins a narrower id list, and no route
    // adds a -DCMAKE_CUDA_ARCHITECTURES flag: the plugin has no CPU-architecture
    // concept (docs/arm64.md:23-24).
    for (const steps of [BASALT_LINUX.buildSteps, BASALT_WINDOWS.buildSteps]) {
      expect(steps).toHaveLength(1)
      expect(steps[0]).toContain('-DBASALT_MODELS=all')
      expect(steps[0]).not.toContain('DCMAKE_CUDA_ARCHITECTURES')
    }
  })

  it('leaves the binary in the bin directory with the per-OS name', () => {
    // CMake sets RUNTIME_OUTPUT_DIRECTORY to the repo's bin/ folder, so the
    // profile's buildDir names bin/, not the CMake build/ tree.
    expect(BASALT_LINUX.buildDir).toBe('bin')
    expect(BASALT_LINUX.binary).toBe('basalt')
    expect(BASALT_WINDOWS.buildDir).toBe('bin')
    expect(BASALT_WINDOWS.binary).toBe('basalt.exe')
  })

  it('reuses the shared Linux route on macOS, where no Blackwell GPU exists', () => {
    expect(BASALT_MACOS).toBe(BASALT_LINUX)
  })

  it('rides the CUDA toolkit, the C++20 compiler, the serve pip packages, and the FFmpeg runtime on the Linux toolchain', () => {
    const ids = BASALT_LINUX.deps?.map((dep) => dep.id) ?? []
    expect(ids).toEqual([
      'cmake',
      'compiler',
      'cuda-toolkit',
      'basalt-pip',
      'hf-cli',
      'git',
      'basalt-ffmpeg',
    ])
  })

  it('rides Ninja, the MSVC workload, the serve pip packages, and the FFmpeg runtime on the Windows toolchain', () => {
    const ids = BASALT_WINDOWS.deps?.map((dep) => dep.id) ?? []
    expect(ids).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'cuda-toolkit',
      'basalt-pip',
      'hf-cli',
      'git',
      'basalt-ffmpeg',
    ])
  })

  it('rides the FFmpeg video runtime on every Basalt profile, the winget row probe-only', () => {
    // Q3 ruling: dep plans take no config input, so the FFmpeg dep always
    // rides the profiles and the `video` toggle gates only the config
    // rendering. It is required only for video input
    // (docs/platforms.md#ffmpeg-for-video:76-77 at 3548683). Upstream names
    // shared DLLs beside basalt.exe or on PATH, so no winget install command
    // is invented for Windows: the winget block is the empty list that
    // renders the by-hand note.
    expect(BASALT_LINUX.deps?.[BASALT_LINUX.deps?.length - 1]?.id).toBe('basalt-ffmpeg')
    expect(BASALT_WINDOWS.deps?.[BASALT_WINDOWS.deps?.length - 1]?.id).toBe('basalt-ffmpeg')
    const ffmpeg = BASALT_WINDOWS.deps?.find((dep) => dep.id === 'basalt-ffmpeg')
    expect(ffmpeg?.install.winget?.commands).toEqual([])
  })

  it('carries pypdf in the serve pip install, requirements.txt included', () => {
    // requirements.txt:9 at 3548683 pins pypdf==7.0.1 for document input; the
    // dep installs it on every manager. The probe omits it on purpose: the
    // server imports pypdf lazily (serve/api/documents.py:251-257), so its
    // absence never stops a start.
    const python = BASALT_LINUX.deps?.find((dep) => dep.id === 'basalt-pip')
    for (const manager of ['apt', 'dnf', 'pacman', 'brew', 'winget'] as const) {
      expect(python?.install[manager]?.commands[0]).toContain('pillow pypdf psutil')
    }
  })
})

describe('Basalt registration', () => {
  it('ships the ENGINES entry as local-build only, wired to the basalt surface', () => {
    const basalt = ENGINES.find((engine) => engine.id === 'basalt')
    expect(basalt).toBeDefined()
    expect(basalt?.supports).toEqual({ docker: false, local: true })
    expect(basalt?.parameters).toBe(BASALT_PARAMETERS)
  })

  it('resolves the upstream source and the per-OS profiles', () => {
    const source = engineSource('basalt')
    expect(source?.repo).toBe('https://github.com/jesdga95/basalt')
    expect(source?.branch).toBe('main')
    expect(engineOsProfile('basalt', 'linux')).toBe(BASALT_LINUX)
    expect(engineOsProfile('basalt', 'macos')).toBe(BASALT_MACOS)
    expect(engineOsProfile('basalt', 'windows')).toBe(BASALT_WINDOWS)
  })

  it('carries the facts-table artifacts as default models, in table order', () => {
    const models = defaultModelsForEngine('basalt')
    const rows = Object.entries(BASALT_MODEL_FACTS)
    expect(models).toHaveLength(rows.length)
    // The list is projected from the table, so it mirrors the table's order.
    expect(models.map((model) => model.modelId)).toEqual(rows.map(([modelId]) => modelId))
    // Each artifact downloads from the repo and file its table row names.
    for (const [modelId, facts] of rows) {
      const row = defaultModelFor('basalt', modelId)
      expect(row?.label).toBe(facts.label)
      expect(row?.url).toBe(`https://huggingface.co/${facts.repo}`)
      expect(row?.file).toBe(facts.file)
    }
    // The adapter constants pin the first two rows: the UI reads the first
    // row as the engine's face, and the DeepSeek row was the second shipped.
    expect(models[0]?.modelId).toBe(BASALT_DEFAULT_MODEL_ID)
    expect(models[0]?.file).toBe(BASALT_MODEL_FILE)
    expect(models[1]?.modelId).toBe(BASALT_DEEPSEEK_MODEL_ID)
    expect(models[1]?.file).toBe(BASALT_DEEPSEEK_MODEL_FILE)
    // GLM-5.3-Flash stays out of the table, so no row resolves for it (Q5).
    expect(defaultModelFor('basalt', 'glm-53-flash')).toBeUndefined()
  })

  it('registers the basalt adapter with the provider seam', async () => {
    const ctx = new Context()
    await ctx.plugin(LocalInfer)
    await ctx.plugin(localInferProviders)
    // A duplicate id registration throws, so basalt in the list proves the
    // adapter registered without colliding with the five engines ahead of it.
    const ids = ctx.localInfer.registeredEngines().map((engine) => engine.id)
    expect(ids).toContain('basalt')
  })
})

describe('Basalt VRAM, guideline, and preset data', () => {
  it('registers one estimated VRAM model per facts-table artifact', () => {
    expect(BASALT_VRAM_MODELS.map((model) => model.id)).toEqual(
      Object.keys(BASALT_MODEL_FACTS),
    )
    for (const model of BASALT_VRAM_MODELS) {
      // The measured figures are not yet available, so the model is flagged
      // estimated and the meter never reads it as authoritative.
      expect(model.source).toBe('estimated')
    }
    expect(basaltVramModel('qwen38-flash-next')?.id).toBe('qwen38-flash-next')
    expect(basaltVramModel('deepseek-v41-flash')?.id).toBe('deepseek-v41-flash')
    expect(basaltVramModel('qwen3-27b')).toBeUndefined()
  })

  it('fires the basalt-needs-blackwell guideline only off an sm_120 or sm_121 card', () => {
    const rule = BUILTIN_GUIDELINES.find((guideline) => guideline.id === 'basalt-needs-blackwell')
    expect(rule).toBeDefined()
    expect(rule?.level).toBe('error')
    const sm86: HardwareProfile = {
      gpu: { name: 'NVIDIA GeForce RTX 3090', vramGiB: 24, sm: 86 },
      dockerAvailable: false,
      wsl2: false,
      os: 'linux',
      cpuThreads: 8,
    }
    const sm120: HardwareProfile = {
      gpu: { name: 'NVIDIA Blackwell', vramGiB: 32, sm: 120 },
      dockerAvailable: false,
      wsl2: false,
      os: 'linux',
      cpuThreads: 8,
    }
    // The GB10 class: SM 121 is the Blackwell part on Arm64 hosts
    // (docs/arm64.md:15,23).
    const sm121: HardwareProfile = {
      gpu: { name: 'NVIDIA GB10', vramGiB: 16, sm: 121 },
      dockerAvailable: false,
      wsl2: false,
      os: 'linux',
      cpuThreads: 8,
    }
    // The sm_86 card with the GPU key absent: the exactOptionalPropertyTypes
    // shape of "no detected GPU", which the rule reads by value.
    const { gpu: _noGpu, ...smNoGpu } = sm86
    // A basalt config on a non-Blackwell card, or with no detected GPU, fires.
    expect(rule?.when({ engine: 'basalt' }, sm86)).toBe(true)
    expect(rule?.when({ engine: 'basalt' }, smNoGpu)).toBe(true)
    // A basalt config on either Blackwell card stays silent, and a non-basalt
    // config never fires the rule.
    expect(rule?.when({ engine: 'basalt' }, sm120)).toBe(false)
    expect(rule?.when({ engine: 'basalt' }, sm121)).toBe(false)
    expect(rule?.when({ engine: 'ninfer' }, sm86)).toBe(false)
    expect(rule?.when({ engine: 'ninfer' }, sm121)).toBe(false)
  })

  it('ships a Basalt Blackwell long-context preset per artifact on the wildcard class', () => {
    const basalt = BUILTIN_PRESETS.filter((preset) => preset.engineId === 'basalt')
    expect(basalt).toHaveLength(Object.keys(BASALT_MODEL_FACTS).length)
    for (const preset of basalt) {
      // Basalt runs on any Blackwell card, so each preset is keyed to the
      // wildcard class, not a specific card, and every row is its model's
      // default (rows are keyed by the engine/model/class triple).
      expect(preset.hardwareClass).toBe('*')
      expect(preset.isDefault).toBe(true)
      expect(preset.values.maxContext).toBe(32768)
    }
    expect(basalt[0]?.modelId).toBe('qwen38-flash-next')
    expect(basalt[0]?.values).toEqual({ kvDtype: 'int8', maxContext: 32768 })
    // The DeepSeek row carries its pack's narrow KV option beside the context:
    // fp8 is the format the pack names, spelled on the surface key the resolver
    // and the estimator read (TASK-017).
    const deepseek = basalt.find((preset) => preset.modelId === 'deepseek-v41-flash')
    expect(deepseek?.values).toEqual({ kvDtype: 'fp8', maxContext: 32768 })
  })
})

describe('Basalt facts table consistency', () => {
  it('carries one row per published pack, with no per-model slot column', () => {
    // The table is the source the three registries project, so its row set is
    // pinned here: the pack list docs/models/models.json publishes at the
    // `3548683` baseline holds through the Gemma rows, and Muse Glimmer 1.5
    // joins from docs/models/museglimmer.md (fetched 2026-12-19);
    // GLM-5.3-Flash names no pack and Mistral 5 Nano's newer published pack
    // has no row until the surface re-baselines, so twelve remain, in table
    // order. Qwen4-35B-A3B is the pack the 0.7.x baseline added
    // (docs/changelog/0.7.0.md:3).
    expect(Object.keys(BASALT_MODEL_FACTS)).toEqual([
      'qwen38-flash-next',
      'deepseek-v41-flash',
      'qwen38-27b',
      'qwen4-35b-a3b',
      'qwen36-35b-a3b',
      'hy4-flash',
      'inkling-2-mini',
      'ernie-55-flash',
      'gemma-4-26b-a4b',
      'gemma-4-31b',
      'gemma-4-12b',
      'muse-glimmer-15-30b',
    ])
    // 0.7.0 removed the fixed-slot lever (docs/changelog/0.7.0.md#upgrading:50),
    // so the table publishes no per-model slot refusal and no row may grow one
    // back: the surface declares no `parallel` to refuse.
    for (const facts of Object.values(BASALT_MODEL_FACTS)) {
      expect(facts).not.toHaveProperty('parallelRefused')
    }
  })

  it('keys the default models, VRAM rows, and presets to the table ids', () => {
    const entries = Object.entries(BASALT_MODEL_FACTS)
    const ids = entries.map(([modelId]) => modelId)
    // The three registries project the table, so their id lists are the
    // table's key list in the same order.
    expect(defaultModelsForEngine('basalt').map((model) => model.modelId)).toEqual(ids)
    expect(BASALT_VRAM_MODELS.map((model) => model.id)).toEqual(ids)
    const basaltPresets = BUILTIN_PRESETS.filter((preset) => preset.engineId === 'basalt')
    expect(basaltPresets.map((preset) => preset.modelId)).toEqual(ids)
    // Served names are the resolution key for the config entry alias and
    // /v1/models, so the table column stays unique.
    expect(new Set(entries.map(([, facts]) => facts.servedName)).size).toBe(entries.length)
  })

  it('resolves every served name through the table scan, basename first', () => {
    for (const facts of Object.values(BASALT_MODEL_FACTS)) {
      expect(basaltServedName(facts.file)).toBe(facts.servedName)
      // A cache path into the same artifact resolves by its basename.
      expect(basaltServedName(`/cache/dir/${facts.file}`)).toBe(facts.servedName)
    }
    // An unknown artifact keeps the basename fallback.
    expect(basaltServedName('models/m.basalt')).toBe('m.basalt')
  })
})

const ADAPTER_HW: HardwareProfile = {
  dockerAvailable: false,
  wsl2: false,
  os: 'linux',
  cpuThreads: 8,
}

/**
 * basaltConfigPath is the config file path every renderLaunch expects: the
 * plugin config cache home in the per-engine subdirectory, composed with the
 * shared builder the adapter itself consumes (never a restated literal).
 */
function basaltConfigPath(): string {
  return join(dshConfigCacheDirectory(), 'basalt', BASALT_CONFIG_FILE)
}

/**
 * modelEntryPath reads the `model` value out of the single entry of a plan's
 * rendered config envelope, so the specs assert on the absolute artifact
 * path the entry carries (the renderLaunch placeholder, restamped to the
 * concrete path by the deploy step).
 */
function modelEntryPath(plan: LaunchPlan): unknown {
  const envelope = JSON.parse(plan.configFile?.content ?? '{}') as {
    models?: Record<string, unknown>[]
  }
  return envelope.models?.[0]?.model
}

/**
 * sealedEnvelope renders a config through the adapter and parses the sealed
 * v2 envelope, so the per-model gating specs assert on the models entry and
 * the engine block exactly as the deploy step would write them.
 */
function sealedEnvelope(adapter: BasaltAdapter, config: Config): {
  entry: Record<string, unknown>
  engine: Record<string, unknown>
} {
  const envelope = JSON.parse(
    adapter.renderLaunch(config, ADAPTER_HW).configFile?.content ?? '{}',
  ) as {
    models?: Record<string, unknown>[]
    engine?: Record<string, unknown>
  }
  return { entry: envelope.models?.[0] ?? {}, engine: envelope.engine ?? {} }
}

/**
 * basaltStubHost is a stub LifecycleHost that records every run, writeFile,
 * and spawn call in a single ordered sequence, so the adapter's deploy step
 * can be asserted on without a real build, model download, or spawn.
 * `runOutput` feeds per-command stdout (the behind-check count) so the
 * conditional rebuild prices the checkout without a real git repo.
 */
function basaltStubHost() {
  const state = {
    sequence: [] as string[],
    run: [] as string[],
    writeFile: [] as { path: string; content: string }[],
    spawn: [] as { argv: string[]; env: Record<string, string>; cwd?: string | undefined }[],
    killed: [] as number[],
    runOutput: {} as Record<string, string>,
    // Command substrings that read as failures, so a test prices one failing
    // step (the model download) without failing the git sync.
    runFail: [] as string[],
    // An optional effect the host runs per command, so a test lets the stub
    // hf download complete the fetch on disk (write the snapshot links an
    // interrupted download never left) inside the deploy's own timeline.
    runEffect: undefined as ((command: string) => void) | undefined,
    fetchStatus: 200,
    // A test-driven spawn handle (e.g. one whose hasExited reports the child
    // settled); undefined keeps the default live handle.
    spawnHandle: undefined as ProcessHandle | undefined,
  }
  const fails = (command: string): boolean => state.runFail.some((key) => command.includes(key))
  const host: LifecycleHost = {
    async run(command: string): Promise<CommandOutcome> {
      state.run.push(command)
      state.sequence.push(`run: ${command}`)
      if (fails(command)) return { ok: false, detail: 'run failed' }
      state.runEffect?.(command)
      return { ok: true }
    },
    async runStream(
      command: string,
      onOutput: (chunk: string) => void,
    ): Promise<CommandOutcome> {
      state.run.push(command)
      state.sequence.push(`run: ${command}`)
      const output =
        Object.entries(state.runOutput).find(([key]) => command.includes(key))?.[1] ?? ''
      if (output !== '') onOutput(output)
      if (fails(command)) return { ok: false, detail: 'run failed' }
      state.runEffect?.(command)
      return { ok: true }
    },
    spawn(argv: readonly string[], env: Record<string, string>, cwd?: string): ProcessHandle {
      state.spawn.push({ argv: [...argv], env: { ...env }, cwd })
      state.sequence.push(`spawn: ${argv.join(' ')}`)
      if (state.spawnHandle !== undefined) return state.spawnHandle
      return {
        pid: 4321,
        // A running engine that has printed output reads as starting.
        logs: 'loading model',
        kill: (): void => {
          state.killed.push(4321)
        },
        onExit: (): void => {},
      }
    },
    async writeFile(path: string, content: string): Promise<void> {
      state.writeFile.push({ path, content })
      state.sequence.push(`writeFile: ${path}`)
    },
    async fetch(): Promise<FetchResult> {
      return { status: state.fetchStatus, ok: state.fetchStatus === 200 }
    },
  }
  return { host, state }
}

/**
 * seededHubCache points HF_HUB_CACHE at a temp dir seeded with the basalt
 * model's content-addressed tree (the blobs store plus, unless `snapshot`
 * is false, a snapshot commit holding the .basalt file), so a hub-cache
 * layout deploy reads a deterministic tree, never the real cache. The
 * snapshot-less form stands in for a download interrupted before the
 * snapshot links were written. Returns the hub root, the snapshot artifact
 * path (whether or not it was seeded), and a cleanup that restores the env
 * and removes the dir.
 */
function seededHubCache(options?: {
  snapshot?: boolean
}): { hub: string; snapshot: string; cleanup: () => void } {
  const withSnapshot = options?.snapshot ?? true
  const hub = mkdtempSync(join(tmpdir(), 'basalt-hub-'))
  const saved = process.env.HF_HUB_CACHE
  process.env.HF_HUB_CACHE = hub
  const modelDir = hubCacheModelDirectory(repoIdFromUrl(`https://huggingface.co/${BASALT_MODEL_REPO}`))
  mkdirSync(join(hub, modelDir, 'blobs'), { recursive: true })
  const snapshotDir = join(hub, modelDir, 'snapshots', 'c1')
  if (withSnapshot) {
    mkdirSync(snapshotDir, { recursive: true })
    writeFileSync(join(snapshotDir, BASALT_MODEL_FILE), 'weights')
  }
  return {
    hub,
    snapshot: join(snapshotDir, BASALT_MODEL_FILE),
    cleanup: (): void => {
      if (saved === undefined) delete process.env.HF_HUB_CACHE
      else process.env.HF_HUB_CACHE = saved
      rmSync(hub, { recursive: true, force: true })
    },
  }
}

describe('BasaltAdapter.renderLaunch', () => {
  it('renders a serve process plan with the v2 config envelope the surface renders', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const config = {
      port: 8090,
      host: '127.0.0.1',
      gpu: '0,1',
      'vram-reserve-mib': 1024,
      vision: 'dynamic',
      model: 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt',
      kvDtype: 'int8',
      maxContext: 32768,
      expertCache: 'auto',
      prefill: 'auto',
      residentExperts: true,
      spec: 8,
      modelDirectory: 'models',
    }
    const plan = adapter.renderLaunch(config, ADAPTER_HW)
    expect(plan.kind).toBe('process')
    expect(plan.engineId).toBe('basalt')
    expect(plan.port).toBe(8090)
    expect(plan.healthUrl).toBe('http://127.0.0.1:8090/health')
    const argv = plan.argv ?? []
    // The binary is spelled as a build-tree relative path (CMake's bin/
    // output dir), so the deploy step joins it against the engine directory.
    // The serve CLI takes every setting and the model from the config file;
    // the CLI-only --engine-bin flag pins the build-tree binary the first
    // token names, and no --model flag rides the argv (upstream rejects the
    // pair beside --config).
    expect(argv).toEqual([
      join('bin', 'basalt'),
      'serve',
      '--config',
      basaltConfigPath(),
      '--engine-bin',
      join('bin', 'basalt'),
    ])
    // The plan stamps the resolved model value, so the deploy step downloads
    // exactly the file the config entry names without re-parsing the file.
    expect(plan.modelFile).toBe('models/Qwen3.8-FN-NVFP4-DQ6_K.basalt')
    // The config file lands in the plugin config cache home, not the model
    // directory the config was rendered with.
    expect(plan.configFile?.path).toBe(basaltConfigPath())
    expect(plan.modelDirectory).toBe('models')
    // The config file is the v2 envelope: the version stamp plus the blocks
    // the surface renders, in the upstream key order, with the models entry
    // carrying the placeholder path the deploy step later resolves and the
    // deterministic served alias for the bundled artifact.
    const envelope = JSON.parse(plan.configFile?.content ?? '{}') as {
      version: number
      server: Record<string, unknown>
      models: Record<string, unknown>[]
      engine: Record<string, unknown>
    }
    expect(Object.keys(envelope)).toEqual(['version', 'models', 'engine', 'server'])
    expect(envelope.version).toBe(BASALT_CONFIG_VERSION)
    expect(envelope.server).toEqual({
      port: 8090,
      host: '127.0.0.1',
      'image-remote-only': false,
      lazy: false,
      'max-payload-mib': 256,
    })
    expect(envelope.models).toEqual([
      {
        gpu: '0,1',
        vision: 'dynamic',
        'max-context': 32768,
        'reasoning-budget-tokens': 0,
        'thinking-loop-tokens': 256,
        'answer-room': 'auto',
        'fit-max-tokens': false,
        grammar: true,
        model: join('models', 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt'),
        // The adapter's stamp wins over the surface's `alias` field, so the
        // published name is what `/v1/models` lists.
        alias: BASALT_SERVED_MODEL_ID,
      },
    ])
    // The video switch is off (the default), so the Q3 gate keeps the budget
    // out of the entry even for this video-capable pack.
    expect(envelope.models?.[0]).not.toHaveProperty('video-max-tokens')
    expect(envelope.engine).toEqual({
      'peer-reserve-mib': 600,
      prefill: 'auto',
      spec: 8,
      'stall-seconds': 60,
      'vram-reserve-mib': 1024,
      kv: 'int8',
      'kv-resident': 0,
      'expert-cache': 'auto',
      'resident-experts': true,
    })
  })

  it('lands the config file in the plugin config cache for a bare config', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch({}, ADAPTER_HW)
    // A bare config (no model directory) targets the hub cache for the model
    // artifact, but the config file always lands in the plugin config cache
    // home, and the launch runs on the CLI default port.
    expect(plan.configFile?.path).toBe(basaltConfigPath())
    expect(plan.modelDirectory).toBeUndefined()
    expect(plan.port).toBe(8080)
    // A bare config names no model, so the plan stamps the engine default
    // artifact for the deploy step to download. Upstream refuses a models
    // entry without a `model`, so the envelope's entry carries the
    // placeholder path into the hub cache root even here.
    expect(plan.modelFile).toBe(BASALT_MODEL_FILE)
    expect(modelEntryPath(plan)).toBe(join(hfHubCacheDirectory(), BASALT_MODEL_FILE))
  })

  it('maps a registry-key model value to its artifact file name', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // A registry key (the Model dropdown's default-model selection) maps to
    // the default model entry's artifact file through the default list, and
    // the config entry names it at the download target, never the raw key.
    const keyed = adapter.renderLaunch({ model: 'qwen38-flash-next' }, ADAPTER_HW)
    expect(keyed.modelFile).toBe(BASALT_MODEL_FILE)
    expect(modelEntryPath(keyed)).toBe(join(hfHubCacheDirectory(), BASALT_MODEL_FILE))
    // A .basalt file name (a directory-scan selection) passes through, and
    // the config entry points at it in the model directory.
    const file = adapter.renderLaunch(
      { model: 'models/m.basalt', modelDirectory: 'models' },
      ADAPTER_HW,
    )
    expect(file.modelFile).toBe('models/m.basalt')
    expect(modelEntryPath(file)).toBe(join('models', 'models/m.basalt'))
    // A value that is neither a .basalt name nor a known registry key falls
    // back to the engine default artifact.
    const unknown = adapter.renderLaunch({ model: 'not-a-key' }, ADAPTER_HW)
    expect(unknown.modelFile).toBe(BASALT_MODEL_FILE)
  })

  it('stamps the DeepSeek artifact placeholder and served alias for the DeepSeek key', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // The second model's registry key maps to the DeepSeek pack: the entry's
    // model placeholder names its artifact file at the download target, and
    // the alias is the name the API reports (the pack's stored meta.name is
    // not knowable to the plugin, so the alias pins it).
    const plan = adapter.renderLaunch({ model: BASALT_DEEPSEEK_MODEL_ID }, ADAPTER_HW)
    expect(plan.modelFile).toBe(BASALT_DEEPSEEK_MODEL_FILE)
    expect(plan.modelId).toBe(BASALT_DEEPSEEK_MODEL_ID)
    expect(modelEntryPath(plan)).toBe(join(hfHubCacheDirectory(), BASALT_DEEPSEEK_MODEL_FILE))
    const envelope = JSON.parse(plan.configFile?.content ?? '{}') as {
      models?: Record<string, unknown>[]
    }
    expect(envelope.models?.[0]?.alias).toBe(BASALT_DEEPSEEK_SERVED_MODEL_ID)
    // The bundled Qwen key keeps today's served alias, so nothing
    // user-visible moves for the existing artifact.
    const qwen = adapter.renderLaunch({ model: BASALT_DEFAULT_MODEL_ID }, ADAPTER_HW)
    const qwenEnvelope = JSON.parse(qwen.configFile?.content ?? '{}') as {
      models?: Record<string, unknown>[]
    }
    expect(qwenEnvelope.models?.[0]?.alias).toBe(BASALT_SERVED_MODEL_ID)
  })

  it('stamps the plan modelId from the raw config model for the status tie', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // The raw config.model value stamps the plan, so the service's
    // launched-models tie compares equal against the provider's stored
    // config.model. A registry key (the Model dropdown's selection) stamps
    // that key.
    const keyed = adapter.renderLaunch({ model: 'qwen38-flash-next' }, ADAPTER_HW)
    expect(keyed.modelId).toBe('qwen38-flash-next')
    // A .basalt file name (a directory-scan selection) stamps the path the
    // engine serves.
    const file = adapter.renderLaunch({ model: 'models/m.basalt' }, ADAPTER_HW)
    expect(file.modelId).toBe('models/m.basalt')
    // A bare config names the engine's single default model.
    const bare = adapter.renderLaunch({}, ADAPTER_HW)
    expect(bare.modelId).toBe(BASALT_DEFAULT_MODEL_ID)
  })

  it('spells the Windows binary on a Windows host', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const windows: HardwareProfile = { ...ADAPTER_HW, os: 'windows' }
    const plan = adapter.renderLaunch({}, windows)
    expect(plan.argv?.[0]).toBe(join('bin', 'basalt.exe'))
  })

  it('renders video-max-tokens only when the video switch meets a video-capable model', () => {
    // The Q3 gate: the plugin `video` switch (a keyless spec) renders the
    // budget through this adapter seal alone, and the facts row of the
    // resolved artifact decides whether the model may carry it.
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    expect(
      sealedEnvelope(adapter, { video: true, videoMaxTokens: 4096 }).entry['video-max-tokens'],
    ).toBe(4096)
    // Switch on + the default pack's row lists video, resolved by the registry
    // key and by the artifact file alike: the entry carries the typed budget.
    expect(
      sealedEnvelope(
        adapter,
        { video: true, videoMaxTokens: 4096, model: BASALT_DEFAULT_MODEL_ID },
      ).entry['video-max-tokens'],
    ).toBe(4096)
    expect(
      sealedEnvelope(adapter, { video: true, videoMaxTokens: 4096, model: BASALT_MODEL_FILE })
        .entry['video-max-tokens'],
    ).toBe(4096)
    // The budget declares no default (TASK-015), so the switch alone keeps the
    // key out and the pack's own token budget rules.
    expect(sealedEnvelope(adapter, { video: true }).entry['video-max-tokens']).toBeUndefined()
    // Switch off (the default and the explicit off): the key stays out even for
    // the video-capable pack with a budget typed.
    expect(sealedEnvelope(adapter, {}).entry['video-max-tokens']).toBeUndefined()
    expect(
      sealedEnvelope(adapter, { video: false, videoMaxTokens: 4096 }).entry['video-max-tokens'],
    ).toBeUndefined()
    // Switch on + a model whose row reads no video (DeepSeek: text, image):
    // the key stays out, resolved by registry key and by artifact file.
    expect(
      sealedEnvelope(
        adapter,
        { video: true, videoMaxTokens: 4096, model: BASALT_DEEPSEEK_MODEL_ID },
      ).entry['video-max-tokens'],
    ).toBeUndefined()
    const deepseekFile = BASALT_MODEL_FACTS[BASALT_DEEPSEEK_MODEL_ID].file
    expect(
      sealedEnvelope(adapter, { video: true, videoMaxTokens: 4096, model: deepseekFile }).entry[
        'video-max-tokens'
      ],
    ).toBeUndefined()
    // A custom .basalt path has no facts row and gates nothing: the switch
    // alone decides.
    expect(
      sealedEnvelope(
        adapter,
        { video: true, videoMaxTokens: 4096, model: 'models/m.basalt' },
      ).entry['video-max-tokens'],
    ).toBe(4096)
    expect(
      sealedEnvelope(adapter, { video: false, model: 'models/m.basalt' }).entry['video-max-tokens'],
    ).toBeUndefined()
  })

  it('omits a kv format the model does not accept instead of shipping a refusal', () => {
    // A model runs its own kv set and refuses a value outside it with the
    // start (docs/models/index.md:18); the form shows one union list for
    // every model, so the seal drops the key and the pack's own kvDefault
    // (key absent) rules.
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // A format inside the row's set renders, under the file's own `kv`
    // spelling, which the surface key (kvDtype) is not.
    expect(
      sealedEnvelope(adapter, { model: 'qwen38-27b', kvDtype: 'nvfp4' }).engine.kv,
    ).toBe('nvfp4')
    // The format declares no default (TASK-015), so an untouched field keeps
    // the key out and the pack's own format rules.
    expect(sealedEnvelope(adapter, { model: 'qwen38-27b' }).engine.kv).toBeUndefined()
    // q4_0 belongs to Qwen3.8-Flash-Next alone, k8v4 with it: on Qwen3.8-27B
    // and DeepSeek the key stays out.
    expect(
      sealedEnvelope(adapter, { model: 'qwen38-27b', kvDtype: 'q4_0' }).engine.kv,
    ).toBeUndefined()
    expect(
      sealedEnvelope(adapter, { model: BASALT_DEEPSEEK_MODEL_ID, kvDtype: 'k8v4' }).engine.kv,
    ).toBeUndefined()
    // DeepSeek's own fp8 renders.
    expect(
      sealedEnvelope(adapter, { model: BASALT_DEEPSEEK_MODEL_ID, kvDtype: 'fp8' }).engine.kv,
    ).toBe('fp8')
    // A custom artifact with no row keeps the value: the pass-through rule.
    expect(
      sealedEnvelope(adapter, { model: 'models/m.basalt', kvDtype: 'q4_0' }).engine.kv,
    ).toBe('q4_0')
  })

  it('appends the Custom Arguments rows after the engine-bin pair', () => {
    // The card's Custom Arguments rows ride the serve command line, words
    // argparse does not know go to the engine as typed (serve/config.py:
    // 59-72); the merge mirrors the infernix and ninfer adapters.
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch(
      {
        customArgs: [
          { key: '--ram-reserve-mib', value: '4096' },
          { key: '--no-warmup' },
          { key: '  ' },
        ],
      },
      ADAPTER_HW,
    )
    expect(plan.argv).toEqual([
      join('bin', 'basalt'),
      'serve',
      '--config',
      basaltConfigPath(),
      '--engine-bin',
      join('bin', 'basalt'),
      '--ram-reserve-mib',
      '4096',
      '--no-warmup',
    ])
  })
})

describe('BasaltAdapter.deploy', () => {
  it('builds, downloads the model, writes the config, and spawns in order', async () => {
    const { host, state } = basaltStubHost()
    // The checkout is behind the remote branch, so the conditional rebuild
    // runs the build steps.
    state.runOutput['rev-list'] = '3'
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch(
      { port: 8090, model: 'models/Qwen3.8-FN-NVFP4-DQ6_K.basalt', modelDirectory: 'models' },
      ADAPTER_HW,
    )
    const result = await adapter.deploy(plan, {
      engineId: 'basalt',
      engineDirectory: '/src/basalt',
    })
    expect(result.ok).toBe(true)
    expect(result.handle).toBeDefined()
    // The build step, the model download, the config write, and the spawn
    // fire in order.
    const buildIndex = state.sequence.findIndex((entry) => entry.includes('cmake -S /src/basalt'))
    const downloadIndex = state.sequence.findIndex((entry) =>
      entry.includes(`hf download ${BASALT_MODEL_REPO} ${BASALT_MODEL_FILE}`),
    )
    const writeIndex = state.sequence.findIndex((entry) => entry.startsWith('writeFile:'))
    const spawnIndex = state.sequence.findIndex((entry) => entry.startsWith('spawn:'))
    expect(buildIndex).toBeGreaterThan(-1)
    expect(downloadIndex).toBeGreaterThan(buildIndex)
    expect(writeIndex).toBeGreaterThan(downloadIndex)
    expect(spawnIndex).toBeGreaterThan(writeIndex)
    // The download targets the model directory, and the config write carries
    // the rendered content.
    expect(state.run).toContain(
      `hf download ${BASALT_MODEL_REPO} ${BASALT_MODEL_FILE} --local-dir models --format human`,
    )
    // The config path is the plugin config cache home in the per-engine
    // subdirectory, never the model directory the plan carries.
    expect(state.writeFile).toHaveLength(1)
    expect(state.writeFile[0]?.path).toBe(basaltConfigPath())
    // The written envelope carries the downloaded artifact path resolved
    // into the models entry (the flat --local-dir join), replacing the
    // renderLaunch placeholder.
    const written = JSON.parse(state.writeFile[0]?.content ?? '{}') as {
      models?: Record<string, unknown>[]
    }
    expect(written.models?.[0]?.model).toBe(join('models', 'Qwen3.8-FN-NVFP4-DQ6_K.basalt'))
    // The spawn runs the serve command with the config and engine-bin flags,
    // in the engine directory. The first token is the build-tree path joined
    // against the engine directory (CMake's bin/ output dir), so the spawn
    // resolves the real binary without the PATH. The --engine-bin value is
    // the build-tree binary the first token names; the model rides the config
    // file's entry, so no --model flag rides the spawn.
    expect(state.spawn).toHaveLength(1)
    expect(state.spawn[0]?.argv).toEqual([
      join('/src/basalt', 'bin', 'basalt'),
      'serve',
      '--config',
      basaltConfigPath(),
      '--engine-bin',
      join('bin', 'basalt'),
    ])
    expect(state.spawn[0]?.cwd).toBe('/src/basalt')
    // The rebuild decision and output ride the result logs.
    expect(result.logs).toContain('is behind origin/main')
    expect(result.logs).toContain('cmake -S /src/basalt')
  })

  it('downloads the DeepSeek artifact from its own repo', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    const adapter = new BasaltAdapter(host)
    // The DeepSeek pack lives on its own repo: the deploy resolves the
    // download entry through the default model list, so the hf command names
    // the DeepSeek repo and file, not the bundled Qwen repo.
    const plan = adapter.renderLaunch(
      { port: 8090, model: BASALT_DEEPSEEK_MODEL_ID, modelDirectory: 'models' },
      ADAPTER_HW,
    )
    const result = await adapter.deploy(plan, {
      engineId: 'basalt',
      engineDirectory: '/src/basalt',
    })
    expect(result.ok).toBe(true)
    expect(state.run).toContain(
      `hf download ${BASALT_DEEPSEEK_MODEL_REPO} ${BASALT_DEEPSEEK_MODEL_FILE} --local-dir models --format human`,
    )
    // The written entry carries the DeepSeek artifact's flat join and keeps
    // the deterministic alias through the deploy restamp.
    const written = JSON.parse(state.writeFile[0]?.content ?? '{}') as {
      models?: Record<string, unknown>[]
    }
    expect(written.models?.[0]?.model).toBe(join('models', BASALT_DEEPSEEK_MODEL_FILE))
    expect(written.models?.[0]?.alias).toBe(BASALT_DEEPSEEK_SERVED_MODEL_ID)
  })

  it('skips the git sync when autoRebuild is off', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '3'
    const adapter = new BasaltAdapter(host)
    // An overridden (absent) model directory keeps the presence check off the
    // real hub cache, so the model download runs deterministically.
    const plan = adapter.renderLaunch({ port: 8090, modelDirectory: 'models' }, ADAPTER_HW)
    const result = await adapter.deploy(
      plan,
      { engineId: 'basalt', engineDirectory: '/src/basalt' },
      undefined,
      { autoRebuild: false },
    )
    expect(result.ok).toBe(true)
    // No git sync and no build when the Auto Rebuild checkbox is off, but the
    // model download and the spawn still run.
    expect(state.run).not.toContain('git -C /src/basalt rev-parse --is-inside-work-tree')
    expect(state.run.some((c) => c.includes('cmake -S /src/basalt'))).toBe(false)
    expect(state.run.some((c) => c.includes('hf download'))).toBe(true)
    expect(state.spawn).toHaveLength(1)
  })

  it('resolves a relative build-tree binary against the engine directory', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    const adapter = new BasaltAdapter(host)
    // A relative launch path (a build-tree binary, CMake's bin/ output dir)
    // is joined against the engine directory, so the spawn resolves an
    // absolute path. The named model directory keeps the model presence
    // check off the real hub cache (the flat layout is deterministic), so
    // the test is hermetic on a clean runner.
    const relativeBinary = join('bin', 'basalt')
    const plan: LaunchPlan = {
      engineId: 'basalt',
      kind: 'process',
      argv: [relativeBinary, 'serve', '--config', BASALT_CONFIG_FILE],
      env: {},
      port: 8090,
      healthUrl: 'http://127.0.0.1:8090/health',
      modelDirectory: 'models',
      configFile: { path: BASALT_CONFIG_FILE, content: '{}' },
    }
    const result = await adapter.deploy(plan, {
      engineId: 'basalt',
      engineDirectory: '/src/basalt',
    })
    expect(result.ok).toBe(true)
    expect(state.spawn).toHaveLength(1)
    expect(state.spawn[0]?.argv[0]).toBe(join('/src/basalt', relativeBinary))
    // The hand-built content is not a v2 envelope, so the artifact swap
    // leaves it untouched: the config is written verbatim.
    expect(state.writeFile[0]?.content).toBe('{}')
  })

  it('fails the launch when the model download fails', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    // The hf download is the only command that fails, so the launch aborts
    // before the config write and the spawn. An overridden (absent) model
    // directory keeps the presence check off the real hub cache, so the
    // download runs and fails deterministically.
    state.runFail.push('hf download')
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch({ port: 8090, modelDirectory: 'models' }, ADAPTER_HW)
    const result = await adapter.deploy(plan, {
      engineId: 'basalt',
      engineDirectory: '/src/basalt',
    })
    expect(result.ok).toBe(false)
    expect(result.detail).toContain('model download failed')
    // The config write and the spawn never run after a failed download.
    expect(state.writeFile).toHaveLength(0)
    expect(state.spawn).toHaveLength(0)
  })

  it('skips the download and spawns serve for a seeded hub-cache artifact', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    const { snapshot, cleanup } = seededHubCache()
    try {
      const adapter = new BasaltAdapter(host)
      // A bare config (no model directory) targets the hub cache, so the
      // deploy reads the seeded artifact as present and skips the download.
      const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
      const result = await adapter.deploy(plan, {
        engineId: 'basalt',
        engineDirectory: '/src/basalt',
      })
      expect(result.ok).toBe(true)
      // The seeded artifact is on disk, so the deploy skips the download.
      expect(state.run.some((command) => command.includes('hf download'))).toBe(false)
      // The spawn runs the config-carried serve command with the
      // engine-directory-joined binary (the model rides the config entry,
      // not the argv), and the config write lands in the plugin config cache.
      expect(state.spawn).toHaveLength(1)
      expect(state.spawn[0]?.argv).toEqual([
        join('/src/basalt', 'bin', 'basalt'),
        'serve',
        '--config',
        basaltConfigPath(),
        '--engine-bin',
        join('bin', 'basalt'),
      ])
      expect(state.writeFile).toHaveLength(1)
      expect(state.writeFile[0]?.path).toBe(basaltConfigPath())
      // The written config carries the hub-cache snapshot path in the models
      // entry: the artifact delivery the serve CLI resolves (no --model flag
      // rides the argv to carry it).
      const written = JSON.parse(state.writeFile[0]?.content ?? '{}') as {
        models?: Record<string, unknown>[]
      }
      expect(written.models?.[0]?.model).toBe(snapshot)
    } finally {
      cleanup()
    }
  })

  it('re-fetches into the hub cache when blobs survive without a snapshot', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    // A first download interrupted before the snapshot links were written
    // leaves only the blobs store, so the presence gate reads the artifact
    // as absent. The stub's runEffect stands in for the hf CLI completing
    // the fetch: it reuses the blobs and writes the snapshot links inside
    // the deploy's own timeline, so the later lookup resolves.
    const { snapshot, cleanup } = seededHubCache({ snapshot: false })
    state.runEffect = (command): void => {
      if (!command.includes('hf download')) return
      mkdirSync(snapshot.slice(0, snapshot.lastIndexOf('/')), { recursive: true })
      writeFileSync(snapshot, 'weights')
    }
    try {
      const adapter = new BasaltAdapter(host)
      // A bare config (no model directory) targets the hub cache, so the
      // deploy gates on the seeded tree.
      const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
      const result = await adapter.deploy(plan, {
        engineId: 'basalt',
        engineDirectory: '/src/basalt',
      })
      expect(result.ok).toBe(true)
      // The blob-only cache fails the gate, so the hub-cache download runs
      // (no --local-dir), reusing the blobs to write the missing links.
      expect(state.run).toContain(
        `hf download ${BASALT_MODEL_REPO} ${BASALT_MODEL_FILE} --format human`,
      )
      // The completed fetch resolves: the config's models entry carries the
      // snapshot path the fetch wrote, not a dead-end failure.
      expect(state.writeFile).toHaveLength(1)
      const written = JSON.parse(state.writeFile[0]?.content ?? '{}') as {
        models?: Record<string, unknown>[]
      }
      expect(written.models?.[0]?.model).toBe(snapshot)
      expect(result.detail ?? '').not.toContain('no hub-cache snapshot')
    } finally {
      cleanup()
    }
  })

  it('writes the config file into the plugin config cache, never the model or engine dirs', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    const { hub, cleanup } = seededHubCache()
    try {
      const adapter = new BasaltAdapter(host)
      const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
      const result = await adapter.deploy(plan, {
        engineId: 'basalt',
        engineDirectory: '/src/basalt',
      })
      expect(result.ok).toBe(true)
      // The Get step's dirty-check scenario: the config write lands in the
      // plugin config cache home (the per-engine subdirectory), so neither
      // the engine's git checkout nor the hub cache carries a
      // basalt_config.json.
      expect(state.writeFile).toHaveLength(1)
      expect(state.writeFile[0]?.path).toBe(basaltConfigPath())
      expect(state.writeFile[0]?.path.startsWith('/src/basalt')).toBe(false)
      expect(state.writeFile[0]?.path.startsWith(hub)).toBe(false)
    } finally {
      cleanup()
    }
  })

  it('writes the default-launch config under ~/.cache/dsh/infer/config, not the model dir', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    // The path builders key on homedir(), which reads HOME on POSIX and
    // USERPROFILE on Windows, so a default (bare-config) launch prices the
    // config home against a stub, never the real one. The seeded hub cache
    // pins HF_HUB_CACHE explicitly, so the model layout stays unaffected.
    const home = join(tmpdir(), 'basalt-stub-home')
    const savedHome = process.env.HOME
    const savedUserProfile = process.env.USERPROFILE
    process.env.HOME = home
    process.env.USERPROFILE = home
    const { cleanup } = seededHubCache()
    try {
      const adapter = new BasaltAdapter(host)
      const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
      const result = await adapter.deploy(plan, {
        engineId: 'basalt',
        engineDirectory: '/src/basalt',
      })
      expect(result.ok).toBe(true)
      expect(state.writeFile).toHaveLength(1)
      const writtenPath = state.writeFile[0]?.path ?? ''
      expect(writtenPath).toBe(
        join(home, '.cache', 'dsh', 'infer', 'config', 'basalt', BASALT_CONFIG_FILE),
      )
      // The model directory (the hub cache for the default layout) carries
      // no config file.
      expect(writtenPath.startsWith(process.env.HF_HUB_CACHE ?? '')).toBe(false)
    } finally {
      if (savedHome === undefined) delete process.env.HOME
      else process.env.HOME = savedHome
      if (savedUserProfile === undefined) delete process.env.USERPROFILE
      else process.env.USERPROFILE = savedUserProfile
      cleanup()
    }
  })

  it('writes the resolved config content and spawn argv back onto the plan', async () => {
    const { host, state } = basaltStubHost()
    state.runOutput['rev-list'] = '0'
    // The seed keeps the bare-config deploy hermetic: the artifact is on
    // disk, so no download runs and the spawn is reached.
    const { snapshot, cleanup } = seededHubCache()
    try {
      const adapter = new BasaltAdapter(host)
      const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
      const result = await adapter.deploy(plan, {
        engineId: 'basalt',
        engineDirectory: '/src/basalt',
      })
      expect(result.ok).toBe(true)
      // The plan mirrors what deploy wrote and spawned: the config content
      // carries the snapshot artifact path in the models entry, and the argv
      // is exactly the spawn. The plan is the launch record's argv source,
      // and the re-link rule substring-matches every record argv token
      // against the live command line, so the record must name the spawn,
      // not the rendered build-tree relative path.
      expect(plan.configFile?.content).toBe(state.writeFile[0]?.content)
      const written = JSON.parse(plan.configFile?.content ?? '{}') as {
        models?: Record<string, unknown>[]
      }
      expect(written.models?.[0]?.model).toBe(snapshot)
      expect(plan.argv).toEqual(state.spawn[0]?.argv)
      expect(plan.argv?.[0]).toBe(join('/src/basalt', 'bin', 'basalt'))
    } finally {
      cleanup()
    }
  })
})

describe('BasaltAdapter.healthCheck', () => {
  it('reports ready when the health URL returns 200', async () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
    const result = await adapter.healthCheck(plan, { pollMs: 0, maxAttempts: 1 })
    expect(result.healthy).toBe(true)
    expect(result.state).toBe('ready')
  })

  it('reports the start phase from the tracked process output', async () => {
    const { host, state } = basaltStubHost()
    state.fetchStatus = 503
    const adapter = new BasaltAdapter(host)
    // The named model directory keeps the deploy's model presence check off
    // the real hub cache, so the test is hermetic on a clean runner.
    const plan = adapter.renderLaunch({ port: 8090, modelDirectory: 'models' }, ADAPTER_HW)
    // A tracked process that has output reads as starting (in progress), not
    // failed.
    await adapter.deploy(plan, { engineId: 'basalt', engineDirectory: '/src/basalt' })
    const result = await adapter.healthCheck(plan, { pollMs: 0, maxAttempts: 1 })
    expect(result.healthy).toBe(false)
    expect(result.state).toBe('starting')
  })

  it('reports failed when no process is tracked', async () => {
    const { host } = basaltStubHost()
    host.fetch = async () => ({ status: 503, ok: false })
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch({ port: 8090 }, ADAPTER_HW)
    // No deploy tracked a process, so a down health URL reads as failed.
    const result = await adapter.healthCheck(plan, { pollMs: 0, maxAttempts: 1 })
    expect(result.healthy).toBe(false)
    expect(result.state).toBe('failed')
  })

  it('reports failed immediately when the tracked child has exited', async () => {
    const { host, state } = basaltStubHost()
    state.fetchStatus = 503
    // The tracked child settled (a crash), so the health poll ends before the
    // first fetch and the health check reads as failed, not starting.
    state.spawnHandle = {
      pid: 4321,
      logs: 'loading model',
      kill: (): void => {
        state.killed.push(4321)
      },
      onExit: (): void => {},
      hasExited: (): boolean => true,
    }
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch({ port: 8090, modelDirectory: 'models' }, ADAPTER_HW)
    await adapter.deploy(plan, { engineId: 'basalt', engineDirectory: '/src/basalt' })
    const result = await adapter.healthCheck(plan, { pollMs: 0, maxAttempts: 5 })
    expect(result.healthy).toBe(false)
    expect(result.state).toBe('failed')
    expect(result.detail).toBe('the engine process exited before it reported ready')
  })
})

describe('BasaltAdapter.stop', () => {
  it('signals the tracked handle and drops the entry', async () => {
    const { host, state } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // The named model directory keeps the deploy's model presence check off
    // the real hub cache, so the test is hermetic on a clean runner.
    const plan = adapter.renderLaunch({ port: 8090, modelDirectory: 'models' }, ADAPTER_HW)
    const result = await adapter.deploy(plan, {
      engineId: 'basalt',
      engineDirectory: '/src/basalt',
    })
    expect(result.ok).toBe(true)
    await adapter.stop(plan)
    expect(state.killed).toEqual([4321])
    // A second stop finds no tracked handle, so it is a no-op.
    await adapter.stop(plan)
    expect(state.killed).toEqual([4321])
  })

  it('signals the plan pid when no tracked child exists (a re-adopted engine)', async () => {
    const { host, state } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // No deploy ran, so the adapter tracks no child: the stop reaches the
    // process a DSH restart re-adopted through the pid the record stamped.
    const plan = { ...adapter.renderLaunch({ port: 8090 }, ADAPTER_HW), pid: 777 }
    await adapter.stop(plan)
    expect(state.run).toContain('kill 777')
    expect(state.killed).toEqual([])
  })

  it('throws with the host detail when the pid kill fails', async () => {
    const { host, state } = basaltStubHost()
    state.runFail.push('kill 777')
    const adapter = new BasaltAdapter(host)
    const plan = { ...adapter.renderLaunch({ port: 8090 }, ADAPTER_HW), pid: 777 }
    await expect(adapter.stop(plan)).rejects.toThrow('stop: signal pid 777 failed: run failed')
  })
})

describe('BasaltAdapter model data', () => {
  it('publishes the served model id for the bundled artifacts and the file name otherwise', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // The serve server answers to the config entry's alias (renderLaunch
    // stamps it from the same basaltServedName) beside the artifact file
    // name. The bare config, the registry key, and the bundled artifact
    // file name all pick the bundled artifact, so each publishes its served
    // id.
    const served = { id: BASALT_SERVED_MODEL_ID, name: BASALT_SERVED_MODEL_ID }
    expect(adapter.modelRef({})).toEqual(served)
    expect(adapter.modelRef({ model: BASALT_DEFAULT_MODEL_ID })).toEqual(served)
    expect(adapter.modelRef({ model: BASALT_MODEL_FILE })).toEqual(served)
    // The DeepSeek pack publishes its deterministic served id, not the
    // unknown meta.name stored in the pack.
    const deepseek = { id: BASALT_DEEPSEEK_SERVED_MODEL_ID, name: BASALT_DEEPSEEK_SERVED_MODEL_ID }
    expect(adapter.modelRef({ model: BASALT_DEEPSEEK_MODEL_ID })).toEqual(deepseek)
    expect(adapter.modelRef({ model: BASALT_DEEPSEEK_MODEL_FILE })).toEqual(deepseek)
    // Every facts-table artifact publishes its table servedName, reached
    // through the table scan whether the config carries the file name or a
    // path into it.
    for (const facts of Object.values(BASALT_MODEL_FACTS)) {
      const tableServed = { id: facts.servedName, name: facts.servedName }
      expect(adapter.modelRef({ model: facts.file })).toEqual(tableServed)
      expect(adapter.modelRef({ model: `models/${facts.file}` })).toEqual(tableServed)
    }
    // A custom .basalt pick publishes its basename: the engine accepts the
    // artifact's own file name beside the served name.
    expect(adapter.modelRef({ model: 'models/m.basalt' })).toEqual({
      id: 'm.basalt',
      name: 'm.basalt',
    })
  })

  it('withholds the image input only when vision is off or unset', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    expect(adapter.modelInput({ vision: 'off' })).toEqual(['text'])
    expect(adapter.modelInput({})).toEqual(['text'])
    expect(adapter.modelInput({ vision: 'dynamic' })).toEqual(['text', 'image'])
    expect(adapter.modelInput({ vision: 'cpu' })).toEqual(['text', 'image'])
    // A pinned GPU number (a string or a number) enables the image input.
    expect(adapter.modelInput({ vision: '2' })).toEqual(['text', 'image'])
    expect(adapter.modelInput({ vision: 2 })).toEqual(['text', 'image'])
  })

  it('reports the video modality only when the switch meets a video-capable model', () => {
    // Upstream gates video on vision plus FFmpeg; the plugin `video` switch
    // additionally demands the resolved artifact's facts row to list the
    // input (docs/models/index.md:17), so the card never offers a modality
    // a row that refuses video parts cannot read.
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // Switch on + the row lists video: resolved by the bare config (the
    // engine default), the registry key, and the artifact file alike.
    const videoCapable = ['text', 'image', 'video']
    expect(adapter.modelInput({ vision: 'dynamic', video: true })).toEqual(videoCapable)
    expect(
      adapter.modelInput({ vision: 'dynamic', video: true, model: BASALT_DEFAULT_MODEL_ID }),
    ).toEqual(videoCapable)
    expect(
      adapter.modelInput({
        vision: 'dynamic',
        video: true,
        model: `models/${BASALT_MODEL_FACTS['qwen38-27b'].file}`,
      }),
    ).toEqual(videoCapable)
    // Switch off keeps today's image-only report.
    expect(adapter.modelInput({ vision: 'dynamic' })).toEqual(['text', 'image'])
    expect(adapter.modelInput({ vision: 'dynamic', video: false })).toEqual(['text', 'image'])
    // A row without video (DeepSeek reads text and image) reports none even
    // with the switch on.
    expect(
      adapter.modelInput({ vision: 'dynamic', video: true, model: BASALT_DEEPSEEK_MODEL_ID }),
    ).toEqual(['text', 'image'])
    // off vision reports text only: the switch cannot lift the upstream
    // vision gate.
    expect(adapter.modelInput({ vision: 'off', video: true })).toEqual(['text'])
    // A custom artifact with no facts row keeps the text/image report: the
    // switch cannot verify an unlisted pack's capability.
    expect(adapter.modelInput({ vision: 'dynamic', video: true, model: 'models/m.basalt' })).toEqual(
      ['text', 'image'],
    )
  })

  it('keeps the basaltServedName stamp ahead of the alias field value', () => {
    // The surface declares `alias`, so a typed value renders into the block
    // map, but the envelope seal restamps the entry from basaltServedName
    // (the facts-table servedName scan) and the registrar publishes that
    // same resolution: /v1/models always lists what DSH routes to.
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    const plan = adapter.renderLaunch(
      { model: BASALT_DEEPSEEK_MODEL_ID, alias: 'My Custom Name' },
      ADAPTER_HW,
    )
    expect(sealedEnvelope(adapter, { model: BASALT_DEEPSEEK_MODEL_ID, alias: 'My Custom Name' }).entry.alias).toBe(
      BASALT_DEEPSEEK_SERVED_MODEL_ID,
    )
    expect(plan.configFile?.content).toContain(BASALT_DEEPSEEK_SERVED_MODEL_ID)
    expect(plan.configFile?.content).not.toContain('My Custom Name')
    expect(
      adapter.modelRef({ model: BASALT_DEEPSEEK_MODEL_ID, alias: 'My Custom Name' }),
    ).toEqual({ id: BASALT_DEEPSEEK_SERVED_MODEL_ID, name: BASALT_DEEPSEEK_SERVED_MODEL_ID })
    // A later table row keeps its served name the same way.
    const gemma = BASALT_MODEL_FACTS['gemma-4-31b']
    expect(sealedEnvelope(adapter, { model: gemma.file, alias: 'other name' }).entry.alias).toBe(
      gemma.servedName,
    )
  })

  it('signs the launch with the basalt binary and the config port carried outside argv', () => {
    const { host } = basaltStubHost()
    const adapter = new BasaltAdapter(host)
    // The serve CLI binds the port from the basalt_config.json server block,
    // so the signature declares portInArgv false while the port stays the
    // model-tie key. A bare config keeps the serve CLI default port.
    expect(adapter.launchSignature({ port: 8090 })).toEqual({
      binary: 'basalt',
      port: 8090,
      portInArgv: false,
    })
    expect(adapter.launchSignature({})).toEqual({
      binary: 'basalt',
      port: 8080,
      portInArgv: false,
    })
  })
})
