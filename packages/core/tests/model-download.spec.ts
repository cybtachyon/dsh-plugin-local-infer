/**
 * model-download.spec.ts pins the shared model-artifact download rule
 * (TASK-014): `modelDownloadEntry` builds the one DefaultModel download entry
 * (with the multi-file whole-repo rule), `downloadModelArtifact` runs the
 * audited hf download with the shared failure detail, `modelArtifactFilePath`
 * resolves the concrete artifact path per layout, and `EngineAdapter`'s
 * `ensureModelDownloads` sequences the local-file rule, the presence
 * short-circuit, and the beat that only fires when a download actually runs.
 * A synthetic subclass prices the base members here, per the binding coverage
 * rule (finding 19): provider specs reach core through the compiled lib and
 * never register as core coverage.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EngineAdapter,
  downloadModelArtifact,
  modelArtifactFilePath,
  modelDownloadEntry,
} from '../src/index.ts'
import type {
  BeforeSpawnOptions,
  CommandOutcome,
  Config,
  DeployResult,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ModelArtifactRef,
  ParameterSpec,
} from '../src/index.ts'

// One engine's synthetic artifact map, in the shape all three shipped engine
// maps (NInfer, llama.cpp, Infernix) satisfy: a single-file artifact and a
// multi-file one whose download is the whole repo.
const SINGLE: ModelArtifactRef = {
  repo: 'testorg/model-a',
  file: 'model_a.bin',
  modelId: 'Model-A',
}
const MULTI: ModelArtifactRef = {
  repo: 'testorg/model-multi',
  file: 'multi-00001-of-00002.bin',
  files: ['multi-00001-of-00002.bin', 'multi-00002-of-00002.bin'],
  modelId: 'Model-Multi',
}
const ARTIFACTS: Record<string, ModelArtifactRef> = {
  'model-a': SINGLE,
  'model-multi': MULTI,
}

/** The recording stub host: `outcome` is what every command run returns. */
function stubHost(outcome: CommandOutcome = { ok: true }) {
  const runs: string[] = []
  const spawns: string[][] = []
  const host: LifecycleHost = {
    run: async (command: string) => {
      runs.push(command)
      return outcome
    },
    spawn: (argv: readonly string[]) => {
      spawns.push([...argv])
      return { pid: 1, kill: () => undefined }
    },
    fetch: async () => ({ status: 200, ok: true }),
  }
  return { host, runs, spawns }
}

/**
 * ModelledAdapter is the base-rule fixture: it declares the synthetic
 * artifact map through modelArtifacts() and runs the base
 * ensureModelDownloads from its beforeSpawn, so every pin below prices the
 * members the four copied engine bodies deleted.
 */
class ModelledAdapter extends EngineAdapter {
  readonly id = 'modelled'
  readonly supports = { docker: false, local: true }
  protected readonly defaultPort = 8080

  constructor(host: LifecycleHost) {
    super(host)
  }

  protected override modelArtifacts(): Record<string, ModelArtifactRef> {
    return ARTIFACTS
  }

  parameters(): ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return processPlan()
  }

  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    return this.ensureModelDownloads(plan, options)
  }
}

function processPlan(over: Partial<LaunchPlan> = {}): LaunchPlan {
  return {
    engineId: 'modelled',
    kind: 'process',
    argv: ['modelled-serve', 'm'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
    ...over,
  }
}

/**
 * NoMapAdapter is the Basalt shape: it never overrides modelArtifacts(), so
 * the base hook's default (undefined) runs and every plan key reads as a
 * local file with no host call.
 */
class NoMapAdapter extends EngineAdapter {
  readonly id = 'no-map'
  readonly supports = { docker: false, local: true }
  protected readonly defaultPort = 8080

  constructor(host: LifecycleHost) {
    super(host)
  }

  parameters(): ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return processPlan()
  }

  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    return this.ensureModelDownloads(plan, options)
  }
}

/** Run a deploy through the fixture adapter, recording the progress phases. */
async function deployFixture(
  plan: LaunchPlan,
  outcome?: CommandOutcome,
): Promise<{ result: DeployResult; runs: string[]; spawns: string[][]; phases: string[] }> {
  const { host, runs, spawns } = stubHost(outcome)
  const phases: string[] = []
  const result = await new ModelledAdapter(host).deploy(plan, undefined, (phase) => {
    phases.push(phase)
  })
  return { result, runs, spawns, phases }
}

describe('modelDownloadEntry builds the DefaultModel entry once', () => {
  it('stamps the engine, key, advertised label, repo URL, and artifact file', () => {
    expect(modelDownloadEntry('modelled', 'model-a', SINGLE)).toEqual({
      engineId: 'modelled',
      modelId: 'model-a',
      label: 'Model-A',
      url: 'https://huggingface.co/testorg/model-a',
      file: 'model_a.bin',
    })
  })

  it('drops the file from a multi-file entry so the download pulls the whole repo', () => {
    const entry = modelDownloadEntry('modelled', 'model-multi', MULTI)
    expect(entry).toEqual({
      engineId: 'modelled',
      modelId: 'model-multi',
      label: 'Model-Multi',
      url: 'https://huggingface.co/testorg/model-multi',
    })
    expect(Object.hasOwn(entry, 'file')).toBe(false)
  })

  it('keeps the file when the artifact lists just one file', () => {
    const entry = modelDownloadEntry('modelled', 'model-a', {
      ...SINGLE,
      files: [SINGLE.file],
    })
    expect(entry.file).toBe(SINGLE.file)
  })
})

describe('downloadModelArtifact runs the audited hf download', () => {
  const ENTRY = modelDownloadEntry('modelled', 'model-a', SINGLE)

  it('runs the exact command with the flat --local-dir target', async () => {
    const { host, runs } = stubHost()
    expect(await downloadModelArtifact(host, ENTRY, '/models', false)).toEqual({ ok: true })
    expect(runs).toEqual(['hf download testorg/model-a model_a.bin --local-dir /models --format human'])
  })

  it('drops --local-dir under the hub-cache layout', async () => {
    const { host, runs } = stubHost()
    expect(await downloadModelArtifact(host, ENTRY, '/hub', true)).toEqual({ ok: true })
    expect(runs).toEqual(['hf download testorg/model-a model_a.bin --format human'])
  })

  it('reports the shared failure detail, with the unknown fallback', async () => {
    const failed = stubHost({ ok: false, detail: 'curl 56' })
    expect(await downloadModelArtifact(failed.host, ENTRY, '/models', false)).toEqual({
      ok: false,
      detail: 'model download failed: curl 56',
    })
    const bare = stubHost({ ok: false })
    expect(await downloadModelArtifact(bare.host, ENTRY, '/models', false)).toEqual({
      ok: false,
      detail: 'model download failed: unknown',
    })
  })
})

describe('ensureModelDownloads sequences the base download rule', () => {
  // A model directory that does not exist keeps the presence gate off the
  // real hub cache: the artifact reads as absent and the download command
  // reaches the stub host. Present cases seed real files.
  it('launches an unknown plan.modelId as a local file with zero host calls', async () => {
    const { result, runs, spawns, phases } = await deployFixture(
      processPlan({ modelId: 'user-scan.bin', modelDirectory: '/models' }),
    )
    expect(result.ok).toBe(true)
    expect(runs).toEqual([])
    // The 'download' phase only rides a download that actually runs: an
    // unmapped local artifact name reports nothing (the unified beat rule).
    expect(phases).toEqual([])
    expect(spawns).toEqual([['modelled-serve', 'm']])
    // A plan that names no model at all takes the same local-file path.
    const bare = await deployFixture(processPlan())
    expect(bare.result.ok).toBe(true)
    expect(bare.runs).toEqual([])
    expect(bare.phases).toEqual([])
  })

  it('runs no download for an engine that declares no artifact map', async () => {
    // The Basalt shape: a plan whose model key would map to a shipped artifact
    // still launches untouched, because the base hook default is undefined.
    const dir = mkdtempSync(join(tmpdir(), 'core-dl-nomap-'))
    try {
      const { host, runs, spawns } = stubHost()
      const phases: string[] = []
      const result = await new NoMapAdapter(host).deploy(
        processPlan({ modelId: 'model-a', modelDirectory: dir }),
        undefined,
        (phase) => {
          phases.push(phase)
        },
      )
      expect(result.ok).toBe(true)
      expect(runs).toEqual([])
      expect(phases).toEqual([])
      expect(spawns).toEqual([['modelled-serve', 'm']])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('skips the download when the artifact is present', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-dl-present-'))
    try {
      writeFileSync(join(dir, SINGLE.file), 'w')
      const { result, runs, spawns, phases } = await deployFixture(
        processPlan({ modelId: 'model-a', modelDirectory: dir }),
      )
      expect(result.ok).toBe(true)
      expect(runs).toEqual([])
      expect(phases).toEqual([])
      expect(spawns).toEqual([['modelled-serve', 'm']])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('downloads an absent artifact once, reporting the download phase', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-dl-absent-'))
    try {
      const { result, runs, phases } = await deployFixture(
        processPlan({ modelId: 'model-a', modelDirectory: dir }),
      )
      expect(result.ok).toBe(true)
      expect(runs).toEqual([
        `hf download testorg/model-a model_a.bin --local-dir ${dir} --format human`,
      ])
      expect(phases).toEqual(['download'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('downloads a multi-file artifact as the whole repo', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-dl-multi-'))
    try {
      const { result, runs } = await deployFixture(
        processPlan({ modelId: 'model-multi', modelDirectory: dir }),
      )
      expect(result.ok).toBe(true)
      // The entry carries no file, so the command names only the repo: the
      // multi-file download lands every shard plus what ships beside them.
      expect(runs).toEqual([`hf download testorg/model-multi --local-dir ${dir} --format human`])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('resolves the default layout against the hub cache', async () => {
    const hub = mkdtempSync(join(tmpdir(), 'core-dl-hub-'))
    const saved = process.env.HF_HUB_CACHE
    process.env.HF_HUB_CACHE = hub
    try {
      const absent = await deployFixture(processPlan({ modelId: 'model-a' }))
      expect(absent.result.ok).toBe(true)
      expect(absent.runs).toEqual(['hf download testorg/model-a model_a.bin --format human'])
      expect(absent.phases).toEqual(['download'])
      // A seeded snapshot makes the artifact present: no re-fetch, no phase.
      const snapshot = join(hub, 'models--testorg--model-a', 'snapshots', 'c1')
      mkdirSync(snapshot, { recursive: true })
      writeFileSync(join(snapshot, SINGLE.file), 'w')
      const present = await deployFixture(processPlan({ modelId: 'model-a' }))
      expect(present.result.ok).toBe(true)
      expect(present.runs).toEqual([])
      expect(present.phases).toEqual([])
    } finally {
      if (saved === undefined) delete process.env.HF_HUB_CACHE
      else process.env.HF_HUB_CACHE = saved
      rmSync(hub, { recursive: true, force: true })
    }
  })

  it('fails the deploy with the shared detail before any spawn', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-dl-fail-'))
    try {
      const failed = await deployFixture(processPlan({ modelId: 'model-a', modelDirectory: dir }), {
        ok: false,
        detail: 'curl 56',
      })
      expect(failed.result).toEqual({ ok: false, detail: 'model download failed: curl 56' })
      expect(failed.phases).toEqual(['download'])
      expect(failed.spawns).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('modelArtifactFilePath resolves the concrete artifact path', () => {
  const ENTRY = modelDownloadEntry('modelled', 'model-a', SINGLE)

  it('returns the hub-cache snapshot for the default layout', () => {
    const hub = mkdtempSync(join(tmpdir(), 'core-path-hub-'))
    try {
      const snapshot = join(hub, 'models--testorg--model-a', 'snapshots', 'c1')
      mkdirSync(snapshot, { recursive: true })
      const file = join(snapshot, SINGLE.file)
      writeFileSync(file, 'w')
      expect(modelArtifactFilePath(ENTRY, hub, true)).toBe(file)
    } finally {
      rmSync(hub, { recursive: true, force: true })
    }
  })

  it('returns the flat join for a model-directory override', () => {
    expect(modelArtifactFilePath(ENTRY, '/models', false)).toBe(join('/models', SINGLE.file))
  })

  it('returns null when the hub cache holds no snapshot', () => {
    const hub = mkdtempSync(join(tmpdir(), 'core-path-none-'))
    try {
      mkdirSync(join(hub, 'models--testorg--model-a', 'blobs'), { recursive: true })
      expect(modelArtifactFilePath(ENTRY, hub, true)).toBeNull()
    } finally {
      rmSync(hub, { recursive: true, force: true })
    }
  })

  it('resolves the snapshot directory for a whole-repo entry (no file)', () => {
    const hub = mkdtempSync(join(tmpdir(), 'core-path-repo-'))
    try {
      const snapshot = join(hub, 'models--testorg--model-a', 'snapshots', 'c1')
      mkdirSync(snapshot, { recursive: true })
      expect(modelArtifactFilePath({ url: ENTRY.url }, hub, true)).toBe(snapshot)
    } finally {
      rmSync(hub, { recursive: true, force: true })
    }
  })

  it('returns null for the flat layout when the entry names no artifact file', () => {
    expect(modelArtifactFilePath({ url: ENTRY.url }, '/models', false)).toBeNull()
  })
})
