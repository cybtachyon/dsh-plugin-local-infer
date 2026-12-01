/**
 * The launch and stop route helpers over the stub service (plan render,
 * progress phases, log persistence, compose args, sudo, cancel) and the
 * platform config (§3.10) round trip and launch pass-through. (Split from
 * route.spec.ts by describe, TASK-012.) The draft-aware launch contract
 * (PLAN-DRAFT-LAUNCH TASK-01) pins that a launch request's engine, config,
 * platform, and autoRebuild fields drive the plan render and the Get steps
 * over the stored values, and that the run mutates only the named entry's
 * launch record and the last-run logs, never the stored config.
 * @module dsh-plugin-local-infer/ui/tests/
 */

import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type {
  Config,
  DefaultModel,
  EngineAdapter,
  EnginePlatformConfig,
  LaunchPlan,
} from 'dsh-plugin-local-infer/core'
import {
  CHAT_TEMPLATE_FILE,
  DEFAULT_LOG_PATH_TEMPLATE,
  dshEngineCacheDirectory,
  formatLaunchCommand,
  resolveLogPath,
} from 'dsh-plugin-local-infer/core'
import type { LaunchResult } from 'dsh-plugin-local-infer/service'
import { localInferConfigPath, readConfig, writeConfig } from '../src/config.ts'
import { launchEngine, stopEngine } from '../src/ops/engine.ts'
import { RouteError } from '../src/route.ts'
import { buildSummary } from '../src/viewmodels/summary.ts'
import { MODEL_DIR, argvAdapter, composeAdapter, fakeAdapter, pointHomeAt, stubGetHost, stubService } from './fixtures.ts'

describe('launch and stop route helpers', () => {
  let home: string

  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), 'local-infer-launch-'))
    pointHomeAt(home)
  })

  afterAll(() => {
    rmSync(home, { recursive: true, force: true })
  })

  it('renders the plan through the registered adapter and returns the launch answer', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    const result = await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      undefined,
      stubGetHost().host,
    )
    expect(result.healthy).toBe(true)
    expect(result.plan.engineId).toBe('ninfer')
  })

  it('reports the real phase sequence and threads the progress sink to the service launch', async () => {
    // The trust gate is on, so the Get-steps dep install reports prereqs as it
    // starts; the sync/build step reports build as it runs; the route then
    // threads the same sink to the service launch, which reports the deploy
    // sub-steps.
    writeConfig('ninfer', { port: 18020 }, true)
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    // The stub service's launch records the sink the route threads and reports
    // the deploy sub-steps it would, so the test prices the full sequence the
    // card's button reads.
    let seenSink: ((step: 'prereqs' | 'download' | 'build' | 'launch') => void) | undefined
    service.launch = async (plan: LaunchPlan, options?: { onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void }): Promise<LaunchResult> => {
      seenSink = options?.onProgress
      options?.onProgress?.('download')
      options?.onProgress?.('build')
      return { plan, healthy: true }
    }
    const steps: string[] = []
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      (step) => {
        steps.push(step)
      },
      stubGetHost().host,
    )
    expect(typeof seenSink).toBe('function')
    // The Get-steps phases land first (the dep install's prereqs, then the
    // sync/build's build), then the sink rides to the service launch, which
    // reports the deploy sub-steps.
    expect(steps).toEqual(['prereqs', 'build', 'download', 'build'])
  })

  it('skips the prereqs phase when the trust gate is off', async () => {
    // The trust gate is off, so no system-dependency install runs and the
    // prereqs phase is not reported; the sequence starts at the sync/build
    // step and continues with the deploy steps.
    writeConfig('ninfer', { port: 18020 }, false)
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    service.launch = async (plan: LaunchPlan, options?: { onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void }): Promise<LaunchResult> => {
      options?.onProgress?.('download')
      options?.onProgress?.('build')
      return { plan, healthy: true }
    }
    const steps: string[] = []
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      (step) => {
        steps.push(step)
      },
      stubGetHost().host,
    )
    expect(steps).toEqual(['build', 'download', 'build'])
  })

  it('reports the real step order when the checkout and the model must be fetched', async () => {
    // The gate is on and the model artifact and the checkout are absent, so
    // the dep install, the sync/build, and the model download all actually
    // run: the steps announce their phases as their work starts, in the real
    // sequence prereqs -> build -> download, and the deploy reports launch.
    writeConfig('ninfer', { model: 'qwen3-27b', modelDirectory: MODEL_DIR }, true)
    mkdirSync(MODEL_DIR, { recursive: true })
    rmSync(join(MODEL_DIR, 'qwen3_8_27b_nvfp4.ninfer'), { force: true })
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    service.launch = async (plan: LaunchPlan, options?: { onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void }): Promise<LaunchResult> => {
      // The deploy reports the health-poll phase as the real service does.
      options?.onProgress?.('launch')
      return { plan, healthy: true }
    }
    const steps: string[] = []
    await launchEngine(
      service,
      { engine: 'ninfer', config: { model: 'qwen3-27b', modelDirectory: MODEL_DIR } },
      (step) => {
        steps.push(step)
      },
      stubGetHost({ exists: false }).host,
    )
    expect(steps).toEqual(['prereqs', 'build', 'download', 'launch'])
  })

  it('reports only the launch step when every Get step is already satisfied', async () => {
    // The gate is off (no install runs, the satisfied re-check announces
    // nothing), Auto Rebuild is off (no sync/build), and the model artifact
    // is on disk (no download): the only phase the run reports is the
    // deploy's health poll.
    writeConfig('ninfer', { model: 'qwen3-27b', modelDirectory: MODEL_DIR }, false)
    mkdirSync(MODEL_DIR, { recursive: true })
    writeFileSync(join(MODEL_DIR, 'qwen3_8_27b_nvfp4.ninfer'), 'present')
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    service.launch = async (plan: LaunchPlan, options?: { onProgress?: (step: 'prereqs' | 'download' | 'build' | 'launch') => void }): Promise<LaunchResult> => {
      options?.onProgress?.('launch')
      return { plan, healthy: true }
    }
    const steps: string[] = []
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { model: 'qwen3-27b', modelDirectory: MODEL_DIR },
        autoRebuild: false,
      },
      (step) => {
        steps.push(step)
      },
      stubGetHost().host,
    )
    expect(steps).toEqual(['launch'])
  })

  it('threads the auto-rebuild flag to the service launch', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    // The checkbox off: the route passes the flag into the service launch
    // options, which the service threads to the deploy step, which skips the
    // git sync (fetch, rebase, rebuild).
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 }, autoRebuild: false },
      undefined,
      stubGetHost().host,
    )
    expect(seenOptions?.autoRebuild).toBe(false)
    // The flag absent: the route omits the key, so the deploy step runs the
    // rebuild. The reset runs through a closure: a direct
    // `seenOptions = undefined` narrows the next read to undefined (the
    // checker never tracks the capture's reassignments), so the assertion
    // would price `autoRebuild` off `never`.
    const resetSeenOptions = (): void => {
      seenOptions = undefined
    }
    resetSeenOptions()
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      undefined,
      stubGetHost().host,
    )
    expect(seenOptions?.autoRebuild).toBeUndefined()
  })

  it('skips sync and build but still downloads absent artifacts when autoRebuild is false', async () => {
    // Q3: the idempotent model and chat-template fetches are not part of the
    // Auto Rebuild skip. The trust gate is off, so the only Get steps that
    // could run are the sync/build (skipped) and the two artifact downloads
    // (absent here, so they run).
    writeConfig('ninfer', { model: 'qwen3-27b', modelDirectory: MODEL_DIR }, false)
    rmSync(join(MODEL_DIR, 'qwen3_8_27b_nvfp4.ninfer'), { force: true })
    rmSync(join(MODEL_DIR, CHAT_TEMPLATE_FILE), { force: true })
    const downloads: string[] = []
    const templateDownloads: string[] = []
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], {
      onDownload: ({ entry }) => {
        downloads.push(entry.modelId)
      },
      onDownloadChatTemplate: ({ repo }) => {
        templateDownloads.push(repo)
      },
    })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    const getHost = stubGetHost()
    const steps: string[] = []
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { model: 'qwen3-27b', modelDirectory: MODEL_DIR, chatTemplate: 'test/template-repo' },
        autoRebuild: false,
      },
      (step) => {
        steps.push(step)
      },
      getHost.host,
    )
    // The deploy receives the explicit false, so its own acquisition steps
    // (git sync, image pull, installer) skip too.
    expect(seenOptions?.autoRebuild).toBe(false)
    // The Get run logs carry the skip line, and no git or build command
    // reached the host at all.
    const lastLogs = readConfig().lastLogs
    expect(lastLogs).toContain('engine sync and build: auto rebuild off, skipped')
    expect(getHost.state.run).toEqual([])
    expect(getHost.state.streamed).toEqual([])
    // The absent model artifact and chat template still fetch (Q3), each
    // announcing its download phase as it starts; the skipped sync/build
    // announces nothing.
    expect(downloads).toEqual(['qwen3-27b'])
    expect(templateDownloads).toEqual(['test/template-repo'])
    expect(steps).toEqual(['download', 'download'])
    expect(lastLogs).not.toContain('is already present, skipped')
  })

  it('skips the artifact downloads with their lines when autoRebuild is false and the artifacts are present', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b', modelDirectory: MODEL_DIR }, false)
    writeFileSync(join(MODEL_DIR, 'qwen3_8_27b_nvfp4.ninfer'), 'present')
    writeFileSync(join(MODEL_DIR, CHAT_TEMPLATE_FILE), 'present')
    const downloads: string[] = []
    const templateDownloads: string[] = []
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], {
      onDownload: ({ entry }) => {
        downloads.push(entry.modelId)
      },
      onDownloadChatTemplate: ({ repo }) => {
        templateDownloads.push(repo)
      },
    })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    const getHost = stubGetHost()
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { model: 'qwen3-27b', modelDirectory: MODEL_DIR, chatTemplate: 'test/template-repo' },
        autoRebuild: false,
      },
      undefined,
      getHost.host,
    )
    expect(seenOptions?.autoRebuild).toBe(false)
    // The whole Get run touches no host command: sync/build skipped, both
    // artifacts present.
    expect(getHost.state.run).toEqual([])
    expect(getHost.state.streamed).toEqual([])
    const lastLogs = readConfig().lastLogs
    expect(lastLogs).toContain('engine sync and build: auto rebuild off, skipped')
    expect(lastLogs).toContain('model download: qwen3-27b is already present, skipped')
    expect(lastLogs).toContain('chat template: test/template-repo is already present, skipped')
    expect(downloads).toEqual([])
    expect(templateDownloads).toEqual([])
  })

  it('runs the Get sync and build and announces the build phase when autoRebuild is true', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([])
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    // A clean existing checkout: the sync runs status, fetch, and rebase
    // through the host, then the build runs the engine's Linux cmake step.
    const getHost = stubGetHost({ exists: true })
    const steps: string[] = []
    await launchEngine(
      service,
      { engine: 'ninfer', config: {}, autoRebuild: true },
      (step) => {
        steps.push(step)
      },
      getHost.host,
    )
    expect(seenOptions?.autoRebuild).toBe(true)
    // The sync/build phase announces 'build' as its work starts (the deploy
    // stub reports nothing, so it is the run's only phase).
    expect(steps).toEqual(['build'])
    const directory = dshEngineCacheDirectory('ninfer')
    expect(getHost.state.run).toEqual([`git -C ${directory} rev-parse --is-inside-work-tree`])
    expect(getHost.state.streamed).toEqual([
      `git -C ${directory} status --short`,
      `git -C ${directory} fetch origin`,
      `git -C ${directory} rebase origin/master || { git -C ${directory} rebase --abort; exit 1; }`,
      `cmake -S ${directory} -B ${directory}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build ${directory}/build -j`,
    ])
    const lastLogs = readConfig().lastLogs
    expect(lastLogs).toContain('engine clone: ninfer')
    expect(lastLogs).toContain('engine build: ninfer')
    expect(lastLogs).not.toContain('auto rebuild off, skipped')
  })

  it('keeps the full Get run for a launch request with no autoRebuild key', async () => {
    // Server note: a request with no key (CLI, legacy client) keeps today's
    // full run; only an explicit false skips. The absent checkout takes the
    // clone path, then the build step runs.
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([])
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    const getHost = stubGetHost({ exists: false })
    const steps: string[] = []
    await launchEngine(
      service,
      { engine: 'ninfer', config: {} },
      (step) => {
        steps.push(step)
      },
      getHost.host,
    )
    // The deploy receives no flag, so its own rebuild runs, as always.
    expect(seenOptions?.autoRebuild).toBeUndefined()
    expect(steps).toEqual(['build'])
    const directory = dshEngineCacheDirectory('ninfer')
    expect(getHost.state.run).toEqual([`git -C ${directory} rev-parse --is-inside-work-tree`])
    expect(getHost.state.streamed).toEqual([
      `git clone https://github.com/Neroued/ninfer ${directory}`,
      `cmake -S ${directory} -B ${directory}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build ${directory}/build -j`,
    ])
    const lastLogs = readConfig().lastLogs
    expect(lastLogs).toContain('engine clone: ninfer')
    expect(lastLogs).toContain('engine build: ninfer')
  })

  it('launches the current version and skips the deploy git sync after a Get rebase failure', async () => {
    // The checkout directory exists (a current version to launch), so the
    // launch's Get-step rebase failure is non-fatal under the override the
    // launch always sets: the launch continues with the checkout's current
    // version.
    writeConfig('ninfer', { modelDirectory: MODEL_DIR }, true)
    mkdirSync(dshEngineCacheDirectory('ninfer'), { recursive: true })
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], {
      launchResult: {
        plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' },
        healthy: true,
        logs: 'engine booted\n',
      },
    })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true, logs: 'engine booted\n' }
    }
    const result = await launchEngine(
      service,
      { engine: 'ninfer', config: { modelDirectory: MODEL_DIR }, autoRebuild: true },
      undefined,
      stubGetHost({ exists: true, fail: ['rebase'] }).host,
    )
    // The sync failed, so the deploy's own git sync (it would hit the same
    // rebase conflict) is skipped and the checkout's current version
    // launches.
    expect(result.healthy).toBe(true)
    expect(seenOptions?.autoRebuild).toBe(false)
    // The Get error line and the continue note persist under the
    // "Launching..." separator, so the Logs section names the broken
    // rebase after a reload.
    const lastLogs = readConfig().lastLogs
    expect(lastLogs.startsWith('--- Launching...\n')).toBe(true)
    expect(lastLogs).toContain('!! git rebase')
    expect(lastLogs).toContain('engine sync failed; continuing with the current version')
    // The same run reached the configured log file. The file name carries a
    // timestamp, so the newest ninfer-model run file is the one this launch
    // wrote.
    const logFile = resolveLogPath(
      readConfig().logPath,
      'ninfer',
      undefined,
      new Date(),
      process.env.HOME ?? '',
    )
    const dir = dirname(logFile)
    const logNames = (existsSync(dir) ? readdirSync(dir) : [])
      .filter((name) => name.startsWith('ninfer-model-') && name.endsWith('.log'))
      .sort()
    expect(logNames.length).toBeGreaterThan(0)
    expect(readFileSync(join(dir, logNames[logNames.length - 1]!), 'utf8')).toContain('!! git rebase')
    rmSync(dshEngineCacheDirectory('ninfer'), { recursive: true, force: true })
  })

  it('keeps the request auto-rebuild flag when the Get sync passes', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    // The Get sync passes (no stubbed failure), so the request's autoRebuild
    // threads into the deploy unchanged, on and absent.
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], {
      launchResult: {
        plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' },
        healthy: true,
      },
    })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenOptions = options
      return { plan, healthy: true }
    }
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 }, autoRebuild: true },
      undefined,
      stubGetHost().host,
    )
    expect(seenOptions?.autoRebuild).toBe(true)
    // The reset through a closure keeps the next read on the declared type
    // (see the auto-rebuild threading test).
    const resetSeenOptions = (): void => {
      seenOptions = undefined
    }
    resetSeenOptions()
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      undefined,
      stubGetHost().host,
    )
    expect(seenOptions?.autoRebuild).toBeUndefined()
  })

  it('streams the Get-step download chunks through the launch onChunk sink', async () => {
    writeConfig('ninfer', { port: 18020, model: 'qwen3-27b', modelDirectory: MODEL_DIR }, true)
    // The model artifact starts absent, so the launch's Get-step download runs.
    rmSync(join(MODEL_DIR, 'qwen3_8_27b_nvfp4.ninfer'), { force: true })
    const service = stubService([], {
      launchResult: { plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' }, healthy: true },
    })
    service.downloadModel = (
      _entry: DefaultModel,
      _directory: string,
      options?: { onChunk?: (chunk: string) => void },
    ) => {
      options?.onChunk?.('42%| 4.2G/10G [00:12<00:16, 300.0MiB/s]\n')
      return Promise.resolve({ ok: true })
    }
    const chunks: string[] = []
    const result = await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020, model: 'qwen3-27b', modelDirectory: MODEL_DIR } },
      undefined,
      stubGetHost({ exists: false }).host,
      undefined,
      (chunk) => {
        chunks.push(chunk)
      },
    )
    expect(result.healthy).toBe(true)
    expect(chunks).toEqual(['42%| 4.2G/10G [00:12<00:16, 300.0MiB/s]\n'])
  })

  it('persists the launch logs as the last run and writes the log file', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], {
      launchResult: {
        plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' },
        healthy: true,
        logs: 'engine booted\nlistening on 18020',
      },
    })
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020, model: 'qwen3-8-27b' } },
      undefined,
      stubGetHost().host,
    )
    // The last run is persisted under the "Launching..." separator, so the
    // card's Logs section shows it after a reload, and the resolved log file
    // carries the same output. The Get-step output the launch ran leads the
    // persisted run, so the launch preserves the Get logs, not wipes them.
    const lastLogs = readConfig().lastLogs
    expect(lastLogs.startsWith('--- Launching...\n')).toBe(true)
    expect(lastLogs).toContain('get complete')
    expect(lastLogs).toContain('model download: qwen3-8-27b has no registered default, skipped')
    expect(lastLogs.endsWith('engine booted\nlistening on 18020')).toBe(true)
    const logFile = resolveLogPath(
      readConfig().logPath,
      'ninfer',
      'qwen3-8-27b',
      new Date(),
      process.env.HOME ?? '',
    )
    // The exact timestamp the launch resolved is not known from here, so
    // assert the directory the file lands in holds a matching log.
    const dir = dirname(logFile)
    const entries = existsSync(dir) ? readdirSync(dir) : []
    expect(entries.some((name) => name.startsWith('ninfer-qwen3-8-27b-') && name.endsWith('.log'))).toBe(
      true,
    )
  })

  it('persists the Get-step output exactly once in a successful launch run', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], {
      launchResult: {
        plan: { engineId: 'ninfer', kind: 'process', port: 18020, healthUrl: 'http://127.0.0.1:18020/health' },
        healthy: true,
        logs: 'engine booted\nlistening on 18020',
      },
    })
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020, model: 'qwen3-8-27b' } },
      undefined,
      stubGetHost().host,
    )
    // The Get-step output leads the run logs composeLaunchLogs assembled in
    // the result, so the persisted run carries it once, not twice.
    const lastLogs = readConfig().lastLogs
    expect(lastLogs.match(/get complete/g)?.length).toBe(1)
  })

  it('prints the plan launch command above the run logs the card shows', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const argv = ['infernix-serve', '/opt/hf-models/m.infernix', '--host', '127.0.0.1', '--port', '18080']
    const service = stubService([], {
      engines: [argvAdapter('infernix', argv)],
      launchResult: {
        plan: { engineId: 'infernix', kind: 'process', argv, port: 18080, healthUrl: 'http://127.0.0.1:18080/health' },
        healthy: true,
        logs: 'engine booted',
      },
    })
    const result = await launchEngine(
      service,
      { engine: 'infernix', config: {} },
      undefined,
      stubGetHost().host,
    )
    const note = '[local-infer] launch: infernix-serve /opt/hf-models/m.infernix --host 127.0.0.1 --port 18080\n'
    // The Get-step output the launch ran leads the result logs the route hands
    // the card, the command line follows it, and the engine output comes last.
    // The persisted last run carries the same order under the "Launching..."
    // separator, so the Logs section diagnoses the exact child process.
    expect(result.logs).toContain('get complete')
    expect(result.logs?.endsWith(`${note}engine booted`)).toBe(true)
    const lastLogs = readConfig().lastLogs
    expect(lastLogs.startsWith('--- Launching...\n')).toBe(true)
    expect(lastLogs).toContain('get complete')
    expect(lastLogs.endsWith(`${note}engine booted`)).toBe(true)
  })

  it('orders the build output before the launch command and the engine output', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const argv = ['infernix-serve', '/opt/hf-models/m.infernix', '--host', '127.0.0.1', '--port', '18080']
    const buildLogs =
      '>> /engines/infernix is behind dsh-fork/main; rebasing and rebuilding.\n' +
      '$ cd /engines/infernix && cmake --preset release\nbuild ok\n'
    const service = stubService([], {
      engines: [argvAdapter('infernix', argv)],
      launchResult: {
        plan: { engineId: 'infernix', kind: 'process', argv, port: 18080, healthUrl: 'http://127.0.0.1:18080/health' },
        healthy: true,
        logs: 'engine booted',
        buildLogs,
      },
    })
    const result = await launchEngine(
      service,
      { engine: 'infernix', config: {} },
      undefined,
      stubGetHost().host,
    )
    const note = '[local-infer] launch: infernix-serve /opt/hf-models/m.infernix --host 127.0.0.1 --port 18080\n'
    // The Get-step output the launch ran leads, the build output follows it,
    // the launch command follows that, and the engine output comes last.
    const logs = result.logs ?? ''
    const getEnd = logs.indexOf('get complete')
    const buildStart = logs.indexOf(buildLogs)
    const noteStart = logs.indexOf(note)
    expect(getEnd).toBeGreaterThanOrEqual(0)
    expect(buildStart).toBeGreaterThan(getEnd)
    expect(noteStart).toBeGreaterThanOrEqual(buildStart + buildLogs.length)
    expect(logs.endsWith('engine booted')).toBe(true)
    // The buildLogs transport field is folded into logs and cleared.
    expect(result.buildLogs).toBeUndefined()
  })

  it('persists the launch command before the deploy so a hung launch stays readable', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], { engines: [argvAdapter('infernix', ['infernix-serve', '--port', '18080'])] })
    let logsDuringLaunch: string | undefined
    service.launch = async (plan: LaunchPlan): Promise<LaunchResult> => {
      // The route wrote the Get steps and the command line before calling the
      // service, so a reload while the deploy and health poll are in flight
      // still shows them.
      logsDuringLaunch = readConfig().lastLogs
      return { plan, healthy: true }
    }
    await launchEngine(service, { engine: 'infernix', config: {} }, undefined, stubGetHost().host)
    expect(logsDuringLaunch).toContain('get complete')
    expect(logsDuringLaunch?.endsWith('[local-infer] launch: infernix-serve --port 18080\n')).toBe(true)
  })

  it('reports the launch command even when the deploy failed silently', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], {
      engines: [argvAdapter('infernix', ['infernix-serve', '--port', '18080'])],
      launchResult: {
        plan: { engineId: 'infernix', kind: 'process', argv: ['infernix-serve'], port: 18080, healthUrl: 'http://127.0.0.1:18080/health' },
        healthy: false,
        detail: 'build failed',
      },
    })
    const result = await launchEngine(
      service,
      { engine: 'infernix', config: {} },
      undefined,
      stubGetHost().host,
    )
    // A deploy that produced no engine output still carries the Get steps it
    // ran and the command it tried to run, so the Logs section is never blank
    // on a failed launch. The persisted last run leads with the "Launching..."
    // separator.
    expect(result.logs).toContain('get complete')
    expect(result.logs?.endsWith('[local-infer] launch: infernix-serve --port 18080\n')).toBe(true)
    const lastLogs = readConfig().lastLogs
    expect(lastLogs.startsWith('--- Launching...\n')).toBe(true)
    expect(lastLogs).toContain('get complete')
    expect(lastLogs.endsWith('[local-infer] launch: infernix-serve --port 18080\n')).toBe(true)
  })

  it('persists the compose up line with the pull policy the deploy runs', async () => {
    writeConfig('hyperqwen', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    // The compose engine (Hyper-Qwen): Auto Rebuild off makes the deploy run
    // the up line with `--pull missing`, and the persisted Logs line must be
    // that same command string, not the default `--pull always` line.
    let seenPlan: LaunchPlan | undefined
    let seenOptions: { autoRebuild?: boolean } | undefined
    const service = stubService([], { engines: [composeAdapter('hyperqwen')] })
    service.launch = async (plan: LaunchPlan, options?: { autoRebuild?: boolean }): Promise<LaunchResult> => {
      seenPlan = plan
      seenOptions = options
      return { plan, healthy: true }
    }
    await launchEngine(
      service,
      { engine: 'hyperqwen', config: {}, autoRebuild: false },
      undefined,
      stubGetHost().host,
    )
    expect(seenOptions?.autoRebuild).toBe(false)
    // The persisted note is the core formatter's string over the very plan
    // and flag the deploy received (the formatter is what the Hyper-Qwen
    // deploy runs), so the Logs line and the host command cannot drift.
    const deployLine = formatLaunchCommand(seenPlan!, seenOptions?.autoRebuild)
    expect(deployLine).toBe(
      'docker compose -f docker-compose.yml --profile single up --pull missing -d',
    )
    expect(readConfig().lastLogs.endsWith(`[local-infer] launch: ${deployLine}\n`)).toBe(true)
  })

  it('persists a compose launch record with no pid and the launched compose arguments', async () => {
    writeConfig('hyperqwen', {}, false, {}, true, [
      { id: 'p1', engine: 'hyperqwen', config: {}, platform: {} },
    ])
    const service = stubService([], { engines: [composeAdapter('hyperqwen')] })
    service.enginePlatformConfig = (engineId: string) =>
      engineId === 'hyperqwen' ? { engineId, dockerTag: '--profile batch' } : undefined
    await launchEngine(
      service,
      { engine: 'hyperqwen', config: {}, providerId: 'p1' },
      undefined,
      stubGetHost().host,
    )
    // A compose up starts no tracked process, so this is the one launch that
    // persists a pid-less record: it carries the compose arguments the up
    // command ran (the stamped platform docker tag), which is how a later
    // stop downs the profile that was really started.
    const record = readConfig().providers[0]?.launch
    expect(record).toBeDefined()
    expect(record?.pid).toBeUndefined()
    expect(record?.composeArgs).toBe('--profile batch')
    expect(record?.engineId).toBe('hyperqwen')
    expect(record?.port).toBe(18020)
  })

  it('downs the launched compose profile after the card docker tag changed', async () => {
    writeConfig('hyperqwen', {}, false, {}, true, [
      {
        id: 'p1',
        engine: 'hyperqwen',
        config: {},
        platform: {},
        launch: {
          startedAt: '2026-10-14T12:00:00.000Z',
          argv: [],
          previousPids: [],
          engineId: 'hyperqwen',
          port: 18020,
          composeArgs: '--profile batch',
        },
      },
    ])
    let stoppedPlan: LaunchPlan | undefined
    const service = stubService([], { engines: [composeAdapter('hyperqwen')] })
    // The card's docker-tag field now names a different profile than the one
    // the launch ran: the down must still select the launched profile.
    service.enginePlatformConfig = (engineId: string) =>
      engineId === 'hyperqwen' ? { engineId, dockerTag: '--profile changed' } : undefined
    service.stop = async (plan: LaunchPlan) => {
      stoppedPlan = plan
    }
    await stopEngine(service, { engine: 'hyperqwen', config: {}, providerId: 'p1' })
    expect(stoppedPlan?.composeArgs).toBe('--profile batch')
    // The pid-less record names no process to signal, and the stop still
    // clears the record with the compose arguments on it.
    expect(stoppedPlan?.pid).toBeUndefined()
    expect(readConfig().providers[0]?.launch).toBeUndefined()
  })

  it('falls back to the platform lookup when the stored record carries no compose arguments', async () => {
    // A record stored before the composeArgs field existed: the stop keeps
    // today's platform lookup, so an older stored config still downs its
    // stack with the current docker-tag field.
    writeConfig('hyperqwen', {}, false, {}, true, [
      {
        id: 'p1',
        engine: 'hyperqwen',
        config: {},
        platform: {},
        launch: {
          pid: 12345,
          startedAt: '2026-10-14T12:00:00.000Z',
          argv: [],
          previousPids: [],
          engineId: 'hyperqwen',
          port: 18020,
        },
      },
    ])
    let stoppedPlan: LaunchPlan | undefined
    const service = stubService([], { engines: [composeAdapter('hyperqwen')] })
    service.enginePlatformConfig = (engineId: string) =>
      engineId === 'hyperqwen' ? { engineId, dockerTag: '--profile current' } : undefined
    service.stop = async (plan: LaunchPlan) => {
      stoppedPlan = plan
    }
    await stopEngine(service, { engine: 'hyperqwen', config: {}, providerId: 'p1' })
    expect(stoppedPlan?.composeArgs).toBe('--profile current')
  })

  it('renders the plan and calls the service stop entry point with it', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    let stoppedPlan: LaunchPlan | undefined
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    service.stop = async (plan: LaunchPlan) => {
      stoppedPlan = plan
    }
    await stopEngine(service, { engine: 'ninfer', config: {} })
    expect(stoppedPlan?.engineId).toBe('ninfer')
    expect(stoppedPlan?.kind).toBe('process')
  })

  it('refuses to launch an engine no adapter serves with a 404', async () => {
    writeConfig('ninfer', {}, false) // Pinned: the trust gate is off, no platform, no providers.
    const service = stubService([], { engines: [] })
    await expect(launchEngine(service, { engine: 'strata' })).rejects.toThrow(
      expect.objectContaining<Partial<RouteError>>({ status: 404 }),
    )
  })

  it('persists the launch record on the provider entry the launch names', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      { id: 'p1', engine: 'ninfer', config: { model: 'qwen3-27b' }, platform: {} },
    ])
    const service = stubService([], {
      launchResult: {
        plan: {
          engineId: 'ninfer',
          kind: 'process',
          argv: ['ninfer-serve', '/models/m.ninfer', '--port', '18020'],
          port: 18020,
          modelId: 'qwen3-27b',
          healthUrl: 'http://127.0.0.1:18020/health',
        },
        healthy: true,
        pid: 12345,
        parentPid: 999,
      },
    })
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { model: 'qwen3-27b' },
        providerId: 'p1',
      },
      undefined,
      stubGetHost().host,
    )
    // The record the restart re-link prices: the engine pid, the DSH parent
    // pid, the launch arguments, and the previous-pid list the core builder
    // seeds from the parent pid.
    const record = readConfig().providers[0]?.launch
    expect(record?.pid).toBe(12345)
    expect(record?.parentPid).toBe(999)
    expect(record?.argv).toEqual(['ninfer-serve', '/models/m.ninfer', '--port', '18020'])
    expect(record?.previousPids).toEqual([999])
    expect(record?.engineId).toBe('ninfer')
    expect(record?.port).toBe(18020)
    expect(record?.modelId).toBe('qwen3-27b')
    expect(typeof record?.startedAt).toBe('string')
  })

  it('persists the launch record on the engine+model entry when the launch names no provider', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      { id: 'p1', engine: 'ninfer', config: { model: 'qwen3-27b' }, platform: {} },
    ])
    const service = stubService([], {
      launchResult: {
        plan: {
          engineId: 'ninfer',
          kind: 'process',
          argv: ['ninfer-serve'],
          port: 18020,
          healthUrl: 'http://127.0.0.1:18020/health',
        },
        healthy: true,
        pid: 12345,
        parentPid: 999,
      },
    })
    // No providerId: the route falls back to the stored entry with the same
    // engine and model.
    await launchEngine(
      service,
      { engine: 'ninfer', config: { model: 'qwen3-27b' } },
      undefined,
      stubGetHost().host,
    )
    expect(readConfig().providers[0]?.launch?.pid).toBe(12345)
  })

  it('persists no launch record when the deploy started no tracked process', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      { id: 'p1', engine: 'ninfer', config: { model: 'qwen3-27b' }, platform: {} },
    ])
    const service = stubService([], {
      launchResult: {
        plan: {
          engineId: 'ninfer',
          kind: 'process',
          port: 18020,
          healthUrl: 'http://127.0.0.1:18020/health',
        },
        healthy: true,
      },
    })
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { model: 'qwen3-27b' },
        providerId: 'p1',
      },
      undefined,
      stubGetHost().host,
    )
    expect(readConfig().providers[0]?.launch).toBeUndefined()
  })

  it('clears the launch record on a stop of the named provider', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      {
        id: 'p1',
        engine: 'ninfer',
        config: { model: 'qwen3-27b' },
        platform: {},
        launch: {
          pid: 12345,
          startedAt: '2026-10-14T12:00:00.000Z',
          argv: ['ninfer-serve'],
          parentPid: 999,
          previousPids: [888, 999],
          engineId: 'ninfer',
          port: 18020,
          modelId: 'qwen3-27b',
        },
      },
    ])
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    await stopEngine(service, {
      engine: 'ninfer',
      config: { model: 'qwen3-27b' },
      providerId: 'p1',
    })
    // The record (the previous-pid list with it) is gone, so a recycled pid
    // cannot re-link an engine the user just stopped.
    const stored = readConfig()
    expect(stored.providers[0]?.launch).toBeUndefined()
  })

  it('stamps the re-adopted engine pid from the stored launch record', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      {
        id: 'p1',
        engine: 'ninfer',
        config: { model: 'qwen3-27b' },
        platform: {},
        launch: {
          pid: 12345,
          startedAt: '2026-10-14T12:00:00.000Z',
          argv: ['ninfer-serve'],
          previousPids: [888, 999],
          engineId: 'ninfer',
          port: 18020,
          modelId: 'qwen3-27b',
        },
      },
    ])
    let stoppedPlan: LaunchPlan | undefined
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    service.stop = async (plan: LaunchPlan) => {
      stoppedPlan = plan
    }
    await stopEngine(service, {
      engine: 'ninfer',
      config: { model: 'qwen3-27b' },
      providerId: 'p1',
    })
    // The pid the adapter signals through the host: the process a DSH restart
    // re-adopted, which the adapter tracks no child handle for.
    expect(stoppedPlan?.pid).toBe(12345)
  })

  it('stamps no pid when the target entry carries no launch record', async () => {
    writeConfig('ninfer', { model: 'qwen3-27b' }, false, {}, true, [
      { id: 'p1', engine: 'ninfer', config: { model: 'qwen3-27b' }, platform: {} },
    ])
    let stoppedPlan: LaunchPlan | undefined
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    service.stop = async (plan: LaunchPlan) => {
      stoppedPlan = plan
    }
    await stopEngine(service, {
      engine: 'ninfer',
      config: { model: 'qwen3-27b' },
      providerId: 'p1',
    })
    // A fresh stop of an idle engine names nothing to signal.
    expect(stoppedPlan?.pid).toBeUndefined()
  })

  it('persists a stop-failure note to the last-run logs and the log file', async () => {
    writeConfig(
      'ninfer',
      { model: 'qwen3-27b' },
      false,
      {},
      true,
      [
        {
          id: 'p1',
          engine: 'ninfer',
          config: { model: 'qwen3-27b' },
          platform: {},
          launch: {
            pid: 12345,
            startedAt: '2026-10-14T12:00:00.000Z',
            argv: ['ninfer-serve'],
            previousPids: [999],
            engineId: 'ninfer',
            port: 18020,
            modelId: 'qwen3-27b',
          },
        },
      ],
      DEFAULT_LOG_PATH_TEMPLATE,
      'engine up\n',
    )
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    service.stop = async (): Promise<void> => {
      throw new Error('stop: signal pid 12345 failed: No such process')
    }
    await expect(
      stopEngine(service, {
        engine: 'ninfer',
        config: { model: 'qwen3-27b' },
        providerId: 'p1',
      }),
    ).rejects.toThrow('stop: signal pid 12345 failed')
    // The failure note landed in the last-run logs (the card's Logs section)
    // beside the previous run, and the record stays, so the engine the kill
    // could not reach is not read as stopped.
    const stored = readConfig()
    expect(stored.lastLogs).toContain('engine up')
    expect(stored.lastLogs).toContain(
      '[local-infer] stop failed for ninfer (qwen3-27b): stop: signal pid 12345 failed: No such process',
    )
    expect(stored.providers[0]?.launch).toBeDefined()
    // The note also reached the configured log file, the same per-run rule the
    // launch step applies.
    const logFile = resolveLogPath(
      stored.logPath,
      'ninfer',
      'qwen3-27b',
      new Date(),
      process.env.HOME ?? '',
    )
    const dir = dirname(logFile)
    const entries = existsSync(dir) ? readdirSync(dir) : []
    expect(
      entries.some((name) => name.startsWith('ninfer-qwen3-27b-') && name.endsWith('.log')),
    ).toBe(true)
  })

  it('writes no stop-failure note when the stop succeeds', async () => {
    writeConfig(
      'ninfer',
      { model: 'qwen3-27b' },
      false,
      {},
      true,
      [
        {
          id: 'p1',
          engine: 'ninfer',
          config: { model: 'qwen3-27b' },
          platform: {},
          launch: {
            pid: 12345,
            startedAt: '2026-10-14T12:00:00.000Z',
            argv: ['ninfer-serve'],
            previousPids: [999],
            engineId: 'ninfer',
            port: 18020,
            modelId: 'qwen3-27b',
          },
        },
      ],
      DEFAULT_LOG_PATH_TEMPLATE,
      'engine up\n',
    )
    const service = stubService([], { engines: [fakeAdapter('ninfer')] })
    await stopEngine(service, {
      engine: 'ninfer',
      config: { model: 'qwen3-27b' },
      providerId: 'p1',
    })
    // The last-run logs stay as the launch left them, and the record is
    // cleared with the stop.
    const stored = readConfig()
    expect(stored.lastLogs).toBe('engine up\n')
    expect(stored.providers[0]?.launch).toBeUndefined()
  })
})

describe('platform config (§3.10) round trip and launch pass-through', () => {
  let home: string

  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), 'local-infer-platform-'))
    pointHomeAt(home)
  })

  afterAll(() => {
    rmSync(home, { recursive: true, force: true })
  })

  it('round-trips the per-engine platform config through the file', () => {
    writeConfig('ninfer', {}, false, {
      ninfer: { engineDirectory: '/home/derek/src/ninfer', engineFork: 'https://github.com/iamwavecut/ninfer-all' },
    })
    const stored = readConfig()
    expect(stored.platform).toEqual({
      ninfer: {
        engineDirectory: '/home/derek/src/ninfer',
        engineFork: 'https://github.com/iamwavecut/ninfer-all',
      },
    })
  })

  it('drops a non-object platform map and non-string fields', () => {
    const path = localInferConfigPath()
    // A by-hand edit can leave a malformed platform map; the route reads it
    // as absent rather than poisoning the deploy step.
    writeFileSync(
      path,
      JSON.stringify({
        engine: 'ninfer',
        config: {},
        allowRunDeps: false,
        platform: { ninfer: { engineDirectory: 42, engineFork: 'ok' }, hyperqwen: 'not-an-object' },
      }),
    )
    expect(readConfig().platform).toEqual({
      ninfer: { engineFork: 'ok' },
    })
  })

  it('exposes the stored platform map in the summary', async () => {
    writeConfig('ninfer', {}, false, {
      ninfer: { engineDirectory: '/home/derek/src/ninfer' },
    })
    const summary = await buildSummary(stubService([]), { engine: 'ninfer', config: {} })
    expect(summary.platformConfigs).toEqual({
      ninfer: { engineDirectory: '/home/derek/src/ninfer' },
    })
  })

  it('seeds the engine platform defaults in the summary engine list', async () => {
    writeConfig('ninfer', {}, false, {})
    const summary = await buildSummary(stubService([]), { engine: 'ninfer', config: {} })
    const ninfer = summary.engines.find((entry) => entry.id === 'ninfer')
    expect(ninfer?.defaultBuildCommand).toBe(
      'cmake -S {dir} -B {dir}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build {dir}/build -j',
    )
    expect(ninfer?.defaultDockerTag).toBe('ghcr.io/iamwavecut/ninfer-all')
    // A docker-only engine (compose vLLM) carries a docker tag and no local
    // build command; a local-only engine (Infernix) is the reverse. The compose
    // engine's tag field seeds the compose arguments (the profile the up runs).
    const hyperqwen = summary.engines.find((entry) => entry.id === 'hyperqwen')
    expect(hyperqwen?.defaultDockerTag).toBe('--profile single')
    expect(hyperqwen?.defaultBuildCommand).toBeUndefined()
    const infernix = summary.engines.find((entry) => entry.id === 'infernix')
    expect(infernix?.defaultBuildCommand).toBe('cd {dir} && cmake --preset release && cmake --build build -j')
    expect(infernix?.defaultDockerTag).toBeUndefined()
    // Every engine entry carries its default checkout home, so the card's
    // Engine Directory placeholder shows the real path for the selected engine.
    expect(ninfer?.defaultEngineDirectory).toBe(dshEngineCacheDirectory('ninfer'))
    expect(infernix?.defaultEngineDirectory).toBe(dshEngineCacheDirectory('infernix'))
  })

  it('round-trips the build commands and docker tag platform overrides', async () => {
    writeConfig('ninfer', {}, false, {
      ninfer: {
        buildCommands: 'cmake -S {dir} -B {dir}/build',
        dockerTag: 'ghcr.io/iamwavecut/ninfer-all:dev',
      },
    })
    const summary = await buildSummary(stubService([]), { engine: 'ninfer', config: {} })
    expect(summary.platformConfigs).toEqual({
      ninfer: {
        buildCommands: 'cmake -S {dir} -B {dir}/build',
        dockerTag: 'ghcr.io/iamwavecut/ninfer-all:dev',
      },
    })
  })

  it('registers the request platform override with the service before launch', async () => {
    writeConfig('ninfer', { port: 18020 }, false, {}) // Pinned: clean stored platform map; the request carries the override.
    let seen: EnginePlatformConfig | undefined
    const service = stubService([], {
      onPlatform: (config: EnginePlatformConfig) => {
        seen = config
      },
    })
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { port: 18020 },
        platform: { engineDirectory: '/home/derek/src/ninfer', engineFork: 'https://github.com/iamwavecut/ninfer-all' },
      },
      undefined,
      stubGetHost().host,
    )
    expect(seen).toEqual({
      engineId: 'ninfer',
      engineDirectory: '/home/derek/src/ninfer',
      engineFork: 'https://github.com/iamwavecut/ninfer-all',
    })
  })

  it('registers the fallback engine directory when the launch request carries no platform', async () => {
    // Reset the stored platform map so the test reads a clean entry, not the
    // build commands and docker tag a sibling test wrote.
    writeConfig('ninfer', { port: 18020 }, false, {})
    let seen: EnginePlatformConfig | undefined
    const service = stubService([], {
      onPlatform: (config: EnginePlatformConfig) => {
        seen = config
      },
    })
    // A launch with no Engine Directory override falls back to the engine's
    // default checkout home (~/.cache/dsh/infer/<engine-id>), so the deploy
    // step resolves a relative launch path against a real checkout; the
    // fallback rides the in-memory registry only, never the stored map.
    await launchEngine(
      service,
      { engine: 'ninfer', config: { port: 18020 } },
      undefined,
      stubGetHost().host,
    )
    expect(seen).toEqual({
      engineId: 'ninfer',
      engineDirectory: dshEngineCacheDirectory('ninfer'),
    })
    // The resolved default never leaks into storage: the stored platform
    // map stays the clean entry the test wrote.
    expect(readConfig().platform).toEqual({})
  })
})

describe('launch request overrides (draft-aware launch contract)', () => {
  let home: string

  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), 'local-infer-request-override-'))
    pointHomeAt(home)
  })

  afterAll(() => {
    rmSync(home, { recursive: true, force: true })
  })

  // An adapter that renders the request config's port into the plan, so the
  // plan pins WHICH config the render read (the shared fakeAdapter ignores
  // the config and always answers the same port).
  function portAdapter(engineId: string): EngineAdapter {
    return {
      ...fakeAdapter(engineId),
      renderLaunch: (config: Config): LaunchPlan => {
        const port = typeof config.port === 'number' ? config.port : 18020
        return { engineId, kind: 'process', port, healthUrl: `http://127.0.0.1:${port}/health` }
      },
    } as unknown as EngineAdapter
  }

  it('renders the plan and runs the Get steps from the request engine, config, platform, and autoRebuild', async () => {
    // Every stored value disagrees with the request: the stored engine is
    // ninfer, the stored port 18020, the stored model qwen3-27b (a
    // registered default), the stored entry's Auto Rebuild true, and the
    // stored platform entry for the request's engine names another checkout.
    // The launch must render and run from the request values only.
    writeConfig(
      'ninfer',
      { port: 18020, model: 'qwen3-27b' },
      false, // Pinned: the trust gate is off, so no dep install reaches the host.
      { hyperqwen: { engineDirectory: '/stored/dir', engineFork: 'https://example.com/stored/fork' } },
      true,
      [
        {
          id: 'p1',
          engine: 'ninfer',
          config: { port: 18020, model: 'qwen3-27b' },
          platform: {},
          autoRebuild: true,
        },
      ],
    )
    const registrations: EnginePlatformConfig[] = []
    const service = stubService([], {
      engines: [fakeAdapter('ninfer'), portAdapter('hyperqwen')],
      onPlatform: (config: EnginePlatformConfig) => {
        registrations.push(config)
      },
    })
    let seenPlan: LaunchPlan | undefined
    let seenOptions: { autoRebuild?: boolean } | undefined
    service.launch = async (
      plan: LaunchPlan,
      options?: { autoRebuild?: boolean },
    ): Promise<LaunchResult> => {
      seenPlan = plan
      seenOptions = options
      return { plan, healthy: true }
    }
    const getHost = stubGetHost()
    await launchEngine(
      service,
      {
        engine: 'hyperqwen',
        config: { port: 19020, model: 'draft-model' },
        platform: {
          engineDirectory: '/request/dir',
          engineFork: 'https://example.com/request/fork',
        },
        providerId: 'p1',
        autoRebuild: false,
      },
      undefined,
      getHost.host,
    )
    // The plan renders from the request engine (the stored engine is ninfer)
    // and the request port (the stored config names 18020).
    expect(seenPlan?.engineId).toBe('hyperqwen')
    expect(seenPlan?.port).toBe(19020)
    // The deploy receives the request's Auto Rebuild flag; the stored entry
    // carries autoRebuild true and never reaches the run.
    expect(seenOptions?.autoRebuild).toBe(false)
    // The request platform entry registers under the request engine, once.
    expect(registrations).toEqual([
      {
        engineId: 'hyperqwen',
        engineDirectory: '/request/dir',
        engineFork: 'https://example.com/request/fork',
      },
    ])
    const lastLogs = readConfig().lastLogs
    // The Get run header names the request engine and the request Engine
    // Directory, not the stored engine or the stored checkout.
    expect(lastLogs).toContain('get hyperqwen in /request/dir')
    expect(lastLogs).not.toContain('/stored/dir')
    // The sync/build step skips on the request flag (an explicit false), and
    // the run touches no host command at all.
    expect(lastLogs).toContain('engine sync and build: auto rebuild off, skipped')
    expect(getHost.state.run).toEqual([])
    expect(getHost.state.streamed).toEqual([])
    // The model step reads the request's model; the stored model never
    // reaches the run.
    expect(lastLogs).toContain('model download: draft-model has no registered default, skipped')
    expect(lastLogs).not.toContain('qwen3-27b')
  })

  it('mutates only the named entry launch record and the last-run logs, never the stored config', async () => {
    // The same draft request as the sibling test, launched over a stored
    // config that disagrees with it on every field, with a second entry that
    // matches the draft's engine and config: the record must land on the
    // entry the request names, and every other stored byte must stay.
    writeConfig(
      'ninfer',
      { port: 18020, model: 'qwen3-27b' },
      false,
      { hyperqwen: { engineDirectory: '/stored/dir', engineFork: 'https://example.com/stored/fork' } },
      true,
      [
        {
          id: 'p1',
          engine: 'ninfer',
          config: { port: 18020, model: 'qwen3-27b' },
          platform: {},
          autoRebuild: true,
        },
        {
          id: 'p2',
          engine: 'hyperqwen',
          config: { port: 19020, model: 'draft-model' },
          platform: {},
        },
      ],
      DEFAULT_LOG_PATH_TEMPLATE,
      'previous run\n',
    )
    const service = stubService([], {
      engines: [fakeAdapter('ninfer'), portAdapter('hyperqwen')],
    })
    service.launch = async (plan: LaunchPlan): Promise<LaunchResult> => ({
      plan,
      healthy: true,
      pid: 12345,
      parentPid: 999,
    })
    await launchEngine(
      service,
      {
        engine: 'hyperqwen',
        config: { port: 19020, model: 'draft-model' },
        platform: {
          engineDirectory: '/request/dir',
          engineFork: 'https://example.com/request/fork',
        },
        providerId: 'p1',
        autoRebuild: false,
      },
      undefined,
      stubGetHost().host,
    )
    const stored = readConfig()
    // The draft never persists: the stored engine, config, trust gate,
    // platform map, help toggle, and log location read exactly as written,
    // although the launch ran a different engine, config, and platform.
    expect(stored.engine).toBe('ninfer')
    expect(stored.config).toEqual({ port: 18020, model: 'qwen3-27b' })
    expect(stored.allowRunDeps).toBe(false)
    expect(stored.platform).toEqual({
      hyperqwen: { engineDirectory: '/stored/dir', engineFork: 'https://example.com/stored/fork' },
    })
    expect(stored.showHelp).toBe(true)
    expect(stored.logPath).toBe(DEFAULT_LOG_PATH_TEMPLATE)
    // The launch record lands on the entry the request names and describes
    // the run the draft drove (the request engine at the request port); the
    // entry's own fields stay as saved.
    expect(stored.providers).toHaveLength(2)
    const target = stored.providers[0]!
    expect(target.id).toBe('p1')
    expect(target.engine).toBe('ninfer')
    expect(target.config).toEqual({ port: 18020, model: 'qwen3-27b' })
    expect(target.platform).toEqual({})
    expect(target.autoRebuild).toBe(true)
    expect(target.launch?.pid).toBe(12345)
    expect(target.launch?.engineId).toBe('hyperqwen')
    expect(target.launch?.port).toBe(19020)
    // The other entry stays byte-identical, no record, even though it
    // matches the draft's engine and config: the providerId picks the target.
    expect(stored.providers[1]).toEqual({
      id: 'p2',
      engine: 'hyperqwen',
      config: { port: 19020, model: 'draft-model' },
      platform: {},
    })
    // The last-run logs are the only other field the run changed.
    expect(stored.lastLogs.startsWith('--- Launching...\n')).toBe(true)
  })

  it('registers a request platform entry that differs from the stored one in memory only', async () => {
    writeConfig('ninfer', { port: 18020 }, false, {
      ninfer: { engineDirectory: '/stored/dir', engineFork: 'https://example.com/stored/fork' },
    })
    const registrations: EnginePlatformConfig[] = []
    const service = stubService([], {
      engines: [fakeAdapter('ninfer')],
      onPlatform: (config: EnginePlatformConfig) => {
        registrations.push(config)
      },
    })
    // An absent checkout takes the clone path, so the request's Engine Fork
    // and Engine Directory reach the host commands the Get run streams.
    const getHost = stubGetHost({ exists: false })
    await launchEngine(
      service,
      {
        engine: 'ninfer',
        config: { port: 18020 },
        platform: {
          engineDirectory: '/request/dir',
          engineFork: 'https://example.com/request/fork',
        },
        autoRebuild: true,
      },
      undefined,
      getHost.host,
    )
    // The service registry receives the request entry once (the fallback
    // directory rule finds the entry already naming the effective directory,
    // so no second registration rides); the stored entry never registers.
    expect(registrations).toEqual([
      {
        engineId: 'ninfer',
        engineDirectory: '/request/dir',
        engineFork: 'https://example.com/request/fork',
      },
    ])
    // The Get run works the request checkout: the probe, the clone of the
    // request fork, and the build all name /request/dir.
    expect(readConfig().lastLogs).toContain('get ninfer in /request/dir')
    expect(getHost.state.run).toEqual(['git -C /request/dir rev-parse --is-inside-work-tree'])
    expect(getHost.state.streamed).toEqual([
      'git clone https://example.com/request/fork /request/dir',
      'cmake -S /request/dir -B /request/dir/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build /request/dir/build -j',
    ])
    // Memory only: the stored platform map keeps the stored entry, and the
    // stored entry's checkout never appears in the run.
    expect(readConfig().platform).toEqual({
      ninfer: { engineDirectory: '/stored/dir', engineFork: 'https://example.com/stored/fork' },
    })
    expect(readConfig().lastLogs).not.toContain('/stored/dir')
  })
})
