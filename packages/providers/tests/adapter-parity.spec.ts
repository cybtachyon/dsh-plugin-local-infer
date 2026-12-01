/**
 * adapter-parity.spec.ts pins the shared behavior of every engine adapter
 * through the public surface (constructor with a stub LifecycleHost, then
 * deploy, healthCheck, stop), so a migration that changes one engine's shared
 * behavior fails here instead of shipping a silent drift (TASK-002).
 *
 * Reading rules for this file:
 * - Every enabled assertion holds at the TASK-001 baseline commit. A new
 *   drift goes into a skipped ('<engine> drift: <what>') describe block
 *   whose comment cites the drift it pins and the task that owns the
 *   unification; that task un-skips the block deliberately once the engine
 *   joins the shared flow. No drift skip remains: drift row 5 retired with
 *   TASK-002 (its wrapper-join half lives in the shared RESOLVING_CASES
 *   table and its gate premise is pinned by the strata engine-directory
 *   block), and drift row 8 closed with TASK-003 (the hyperqwen
 *   healthCheck block carries the closed TASK-010 verdict in its comment).
 * - Command assertions read the stub host's recorded run() strings, never a
 *   `$ <command>` log line: auditRun hands commandLogLine's `$ ` prefix only
 *   to the log sink, so what reaches host.run carries no prefix.
 * - HyperQwen renders compose plans only (its compose deploy and stop joined
 *   the shared base flow with TASK-013), so the process and docker tables
 *   exclude it. It appears in the healthCheck 200 case (it inherits the base
 *   healthCheck since TASK-010), in the row 9 stop block (un-skipped by
 *   TASK-013), and in the row 8 healthCheck block (TASK-003 enabled the
 *   closed TASK-010 verdict as the full-cap compose-poll rule).
 * - The stub host mirrors the one in adapters.spec.ts (that file keeps it
 *   module-local); it adds the writeFile step the Basalt config write needs
 *   and a spawn handle whose hasExited reports the child settled, for the
 *   early-exit health polls.
 */
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BASALT_MODEL_FILE, BasaltAdapter } from '../src/engines/basalt/basaltAdapter.ts'
import { HyperQwenAdapter } from '../src/engines/hyperqwen/hyperqwenAdapter.ts'
import { InfernixAdapter } from '../src/engines/infernix/infernixAdapter.ts'
import {
  LLAMACPP_DOCKER_IMAGE,
  LlamaCppAdapter,
} from '../src/engines/llamacpp/llamacppAdapter.ts'
import {
  NINFER_DOCKER_IMAGE,
  NInferAdapter,
} from '../src/engines/ninfer/ninferAdapter.ts'
import {
  STRATA_DOCKER_IMAGE,
  StrataAdapter,
} from '../src/engines/strata/strataAdapter.ts'
import type {
  CommandOutcome,
  EngineAdapter,
  FetchResult,
  LaunchPlan,
  LifecycleHost,
  ProcessExitInfo,
  ProcessHandle,
} from '../../core/lib/index.js'

/**
 * stubHost is a stub LifecycleHost that records every run, runStream, spawn,
 * writeFile, and fetch call, so the deploy, health, and stop steps can be
 * asserted on without a real build, docker, git repo, or network. `runOk`
 * flips every command to a failed outcome (the failed-sync and failed-pull
 * cases); `runOutput` feeds per-command stdout by substring (the conditional
 * rebuild's behind-check reads `rev-list`); `spawnExited` hands out a handle
 * that reports its child settled, and `exits` collects the onExit listeners
 * the trackChild seam registered so a test can fire the child's exit report.
 */
function stubHost() {
  const state = {
    run: [] as string[],
    spawn: [] as { argv: string[]; env: Record<string, string>; cwd?: string }[],
    fetch: [] as string[],
    killed: [] as number[],
    exits: [] as ((exit: ProcessExitInfo) => void)[],
    writeFile: [] as { path: string; content: string }[],
    fetchStatus: 200,
    runOk: true,
    runOutput: {} as Record<string, string>,
    spawnExited: false,
  }
  const host: LifecycleHost = {
    async run(command: string): Promise<CommandOutcome> {
      state.run.push(command)
      return state.runOk ? { ok: true } : { ok: false, detail: 'run failed' }
    },
    async runStream(
      command: string,
      onOutput: (chunk: string) => void,
    ): Promise<CommandOutcome> {
      state.run.push(command)
      const output =
        Object.entries(state.runOutput).find(([key]) => command.includes(key))?.[1] ?? ''
      if (output !== '') onOutput(output)
      return state.runOk ? { ok: true } : { ok: false, detail: 'run failed' }
    },
    spawn(argv: readonly string[], env: Record<string, string>, cwd?: string): ProcessHandle {
      state.spawn.push({ argv: [...argv], env: { ...env }, cwd })
      if (state.spawnExited) {
        // A settled child: hasExited reports true and the handle exposes no
        // onExit listener, so the tracked map keeps the entry the health
        // poll reads.
        return {
          pid: 1234,
          kill: (): void => {
            state.killed.push(1234)
          },
          hasExited: (): boolean => true,
        }
      }
      return {
        pid: 1234,
        kill: (): void => {
          state.killed.push(1234)
        },
        // The test drives the child's death by firing these listeners, the
        // same seam the live host's close/error events reach.
        onExit: (listener: (exit: ProcessExitInfo) => void): void => {
          state.exits.push(listener)
        },
      }
    },
    async writeFile(path: string, content: string): Promise<void> {
      state.writeFile.push({ path, content })
    },
    async fetch(url: string): Promise<FetchResult> {
      state.fetch.push(url)
      return { status: state.fetchStatus, ok: state.fetchStatus === 200 }
    },
  }
  return { host, state }
}

/**
 * ParityEngine is one engine's parity fixture: how to build the adapter, the
 * process plan its deploy spawns (a plan that names no modelId keeps the
 * model download a no-op for every engine but Basalt), and for the
 * docker-capable engines the docker plan, the container name, and the image
 * the pull step names.
 */
interface ParityEngine {
  id: string
  engineDirectory: string
  adapter: (host: LifecycleHost) => EngineAdapter
  processPlan: () => LaunchPlan
  docker?: { plan: () => LaunchPlan; image: string; containerName: string }
}

const NINFER: ParityEngine = {
  id: 'ninfer',
  engineDirectory: '/src/ninfer',
  adapter: (host) => new NInferAdapter(host),
  processPlan: () => ({
    engineId: 'ninfer',
    kind: 'process',
    argv: ['ninfer-serve', '/models/x.ninfer'],
    env: {},
    port: 18020,
    healthUrl: 'http://127.0.0.1:18020/health',
  }),
  docker: {
    image: NINFER_DOCKER_IMAGE,
    containerName: 'ninfer-18020',
    plan: () => ({
      engineId: 'ninfer',
      kind: 'docker',
      argv: ['docker', 'run', NINFER_DOCKER_IMAGE, 'serve', 'x.ninfer'],
      env: {},
      containerName: 'ninfer-18020',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }),
  },
}

const LLAMACPP: ParityEngine = {
  id: 'llamacpp',
  engineDirectory: '/src/llamacpp',
  adapter: (host) => new LlamaCppAdapter(host),
  processPlan: () => ({
    engineId: 'llamacpp',
    kind: 'process',
    argv: ['llama-server', '--model', '/models/x.gguf'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
  }),
  docker: {
    image: LLAMACPP_DOCKER_IMAGE,
    containerName: 'llamacpp-8080',
    plan: () => ({
      engineId: 'llamacpp',
      kind: 'docker',
      argv: ['docker', 'run', LLAMACPP_DOCKER_IMAGE, '--model', '/models/x.gguf'],
      env: {},
      containerName: 'llamacpp-8080',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }),
  },
}

const INFERNIX: ParityEngine = {
  id: 'infernix',
  engineDirectory: '/src/infernix',
  adapter: (host) => new InfernixAdapter(host),
  processPlan: () => ({
    engineId: 'infernix',
    kind: 'process',
    argv: ['infernix-serve', '/models/x.infernix'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
  }),
}

const STRATA: ParityEngine = {
  id: 'strata',
  engineDirectory: '/src/strata',
  adapter: (host) => new StrataAdapter(host),
  // The source-build plan: the first token is the OS wrapper, so the deploy
  // takes the git-sync route (not the binary installer route).
  processPlan: () => ({
    engineId: 'strata',
    kind: 'process',
    argv: ['setup.sh', '--model', 'qwen3.8-flash-next'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
  }),
  docker: {
    image: STRATA_DOCKER_IMAGE,
    containerName: 'strata-8080',
    plan: () => ({
      engineId: 'strata',
      kind: 'docker',
      argv: ['docker', 'run', '-d', STRATA_DOCKER_IMAGE],
      env: {},
      containerName: 'strata-8080',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }),
  },
}

// A model directory that does not exist keeps the presence gate off the real
// hub cache: the artifact reads as absent and the deploy runs its hf download
// through the stub host (never the machine's cache). The config path only
// reaches the recorded writeFile, which never touches disk.
const BASALT_MODEL_DIRECTORY = 'parity-basalt-models'
const BASALT_CONFIG_PATH = '/tmp/parity-basalt/basalt_config.json'

const BASALT: ParityEngine = {
  id: 'basalt',
  engineDirectory: '/src/basalt',
  adapter: (host) => new BasaltAdapter(host),
  processPlan: () => ({
    engineId: 'basalt',
    kind: 'process',
    // The build-tree relative binary (CMake's bin/ output), the form
    // renderLaunch stamps: the shared argv rule joins it against the engine
    // directory.
    argv: [join('bin', 'basalt'), 'serve', '--config', BASALT_CONFIG_PATH],
    env: {},
    modelFile: BASALT_MODEL_FILE,
    modelDirectory: BASALT_MODEL_DIRECTORY,
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
    configFile: { path: BASALT_CONFIG_PATH, content: '{"models":[{}]}' },
  }),
}

/** The five local-capable engines: every process-deploy and stop-tail case. */
const LOCAL_ENGINES: readonly ParityEngine[] = [NINFER, LLAMACPP, INFERNIX, STRATA, BASALT]

/** The three docker-capable engines: the pull gate and the stop head. */
const DOCKER_ENGINES = [NINFER, LLAMACPP, STRATA] as const

const HYPERQWEN_COMPOSE_PLAN = (): LaunchPlan => ({
  engineId: 'hyperqwen',
  kind: 'compose',
  composeFile: 'docker-compose.yml',
  profile: 'single',
  env: {},
  port: 18020,
  healthUrl: 'http://127.0.0.1:18020/health',
})

describe('process deploy: autoRebuild gates the git sync', () => {
  for (const engine of LOCAL_ENGINES) {
    it(`${engine.id}: autoRebuild off skips the git sync and launches the checkout as-is`, async () => {
      const { host, state } = stubHost()
      // The checkout reads as behind, so the sync would rebuild when it runs:
      // the flag alone has to keep the git commands out.
      state.runOutput['rev-list'] = '3'
      const adapter = engine.adapter(host)
      const result = await adapter.deploy(
        engine.processPlan(),
        { engineId: engine.id, engineDirectory: engine.engineDirectory },
        undefined,
        { autoRebuild: false },
      )
      expect(result.ok).toBe(true)
      expect(state.run.filter((command) => command.includes('git -C'))).toEqual([])
      expect(state.spawn).toHaveLength(1)
    })

    it(`${engine.id}: the default autoRebuild syncs the engine directory before the spawn`, async () => {
      const { host, state } = stubHost()
      // The checkout reads as up to date: the sync runs, the rebuild skips.
      state.runOutput['rev-list'] = '0'
      const adapter = engine.adapter(host)
      const result = await adapter.deploy(engine.processPlan(), {
        engineId: engine.id,
        engineDirectory: engine.engineDirectory,
      })
      expect(result.ok).toBe(true)
      expect(state.run[0]).toContain(
        `git -C ${engine.engineDirectory} rev-parse --is-inside-work-tree`,
      )
      expect(state.spawn).toHaveLength(1)
    })

    it(`${engine.id}: a failed git sync returns before any spawn`, async () => {
      const { host, state } = stubHost()
      state.runOk = false
      const adapter = engine.adapter(host)
      const result = await adapter.deploy(engine.processPlan(), {
        engineId: engine.id,
        engineDirectory: engine.engineDirectory,
      })
      expect(result.ok).toBe(false)
      expect(result.detail).toContain('git clone failed')
      expect(state.spawn).toHaveLength(0)
    })
  }
})

describe('process deploy: the launch binary resolves against the engine directory', () => {
  // The engines whose deploy joins the launch binary onto the engine
  // directory and stamps plan.argv with the spawn argv. A bare launch name
  // is a separate rule (left for the path), except for an engine declaring
  // launchBinaryInCheckout: Strata's OS wrapper is a bare name that only
  // lives in the checkout, so the shared rule joins it too. Each fixture
  // names its engine's build-tree relative (or checkout-bare) binary here.
  const RESOLVING_CASES = [
    { engine: NINFER, relativeBinary: join('build-windows', 'apps', 'Release', 'ninfer-serve.exe') },
    { engine: BASALT, relativeBinary: join('bin', 'basalt') },
    // Unified by TASK-012 (drift row 5, finding 1): the wrapper join left
    // Strata's hand-inlined join for the shared launchBinaryInCheckout rule.
    { engine: STRATA, relativeBinary: 'setup.sh' },
  ] as const
  for (const { engine, relativeBinary } of RESOLVING_CASES) {
    it(`${engine.id}: a relative binary spawns engine-directory-joined and plan.argv keeps the spawn argv`, async () => {
      const { host, state } = stubHost()
      state.runOutput['rev-list'] = '0'
      const adapter = engine.adapter(host)
      const plan = engine.processPlan()
      plan.argv = [relativeBinary, ...(plan.argv?.slice(1) ?? [])]
      const result = await adapter.deploy(plan, {
        engineId: engine.id,
        engineDirectory: engine.engineDirectory,
      })
      expect(result.ok).toBe(true)
      const joined = join(engine.engineDirectory, relativeBinary)
      expect(state.spawn).toHaveLength(1)
      expect(state.spawn[0]?.argv[0]).toBe(joined)
      // The plan is the launch record's argv source, so the deploy leaves it
      // carrying exactly what it spawned (the re-link rule matches the record
      // argv against the live process line).
      expect(plan.argv?.[0]).toBe(joined)
    })
  }
})

describe('llamacpp deploy: the spawn resolves the launch binary and stamps plan.argv', () => {
  // The unified drift row 5 (pre-existing finding 3): llama.cpp used to spawn
  // raw plan.argv; the spawn now runs through the base deployProcessPlan
  // argv rule and stamps plan.argv when the resolution changes. The OS binary
  // functions still return bare names, so a rendered launch spawns unchanged;
  // this case pins the shared rule's join for the latent relative binary.
  // TASK-012 passed this block unchanged and un-skipped it.
  it('llamacpp: a relative binary spawns engine-directory-joined and plan.argv keeps the spawn argv', async () => {
    const { host, state } = stubHost()
    state.runOutput['rev-list'] = '0'
    const adapter = LLAMACPP.adapter(host)
    const plan = LLAMACPP.processPlan()
    plan.argv = [join('build', 'bin', 'llama-server'), '--model', '/models/x.gguf']
    const result = await adapter.deploy(plan, {
      engineId: 'llamacpp',
      engineDirectory: LLAMACPP.engineDirectory,
    })
    expect(result.ok).toBe(true)
    const joined = join(LLAMACPP.engineDirectory, 'build', 'bin', 'llama-server')
    expect(state.spawn[0]?.argv[0]).toBe(joined)
    expect(plan.argv?.[0]).toBe(joined)
  })
})

describe('infernix deploy: the spawn resolves the launch binary and stamps plan.argv', () => {
  // The unified drift row 5 (pre-existing finding 3): Infernix used to spawn
  // raw plan.argv; the spawn now runs through the base deployProcessPlan
  // argv rule and stamps plan.argv when the resolution changes. The OS binary
  // functions still return bare names, so a rendered launch spawns unchanged;
  // this case pins the shared rule's join for the latent relative binary.
  // TASK-012 passed this block unchanged and un-skipped it.
  it('infernix: a relative binary spawns engine-directory-joined and plan.argv keeps the spawn argv', async () => {
    const { host, state } = stubHost()
    state.runOutput['rev-list'] = '0'
    const adapter = INFERNIX.adapter(host)
    const plan = INFERNIX.processPlan()
    plan.argv = [join('build', 'bin', 'infernix-serve'), '/models/x.infernix']
    const result = await adapter.deploy(plan, {
      engineId: 'infernix',
      engineDirectory: INFERNIX.engineDirectory,
    })
    expect(result.ok).toBe(true)
    const joined = join(INFERNIX.engineDirectory, 'build', 'bin', 'infernix-serve')
    expect(state.spawn[0]?.argv[0]).toBe(joined)
    expect(plan.argv?.[0]).toBe(joined)
  })
})

describe('strata deploy: the source build gates the engine directory (drift row 5)', () => {
  // Drift row 5 closed. TASK-012's verdict: Strata declares
  // requiresEngineDirectory, the flag finding 1's owning design names. A
  // source build's launch command is a bare wrapper name inside the checkout
  // (setup.sh, START-HERE.bat on Windows: strataLinux.ts, strataWindows.ts),
  // and spawn resolves a bare name against the PATH, never the cwd, so a
  // source plan without the platform's engine directory can only ENOENT; the
  // engine-directory failure is the honest result. The base
  // deployProcessPlan gate answers with that detail before any acquisition,
  // command, or spawn, and TASK-002 pins it as behavior here. The retired
  // block's wrapper-join half lives in the shared RESOLVING_CASES table
  // above.
  it('strata: a source build with no engine directory hard-fails with the base detail and runs nothing', async () => {
    const { host, state } = stubHost()
    const adapter = STRATA.adapter(host)
    const result = await adapter.deploy(STRATA.processPlan())
    expect(result.ok).toBe(false)
    expect(result.detail).toBe(
      'the source build needs an engine directory (the Get step checkout) to run the OS wrapper',
    )
    // The gate precedes the git sync, the install, and the spawn: the stub
    // host records no command and no child.
    expect(state.run).toEqual([])
    expect(state.spawn).toHaveLength(0)
  })
})

describe('docker deploy: autoRebuild gates the image pull', () => {
  for (const engine of DOCKER_ENGINES) {
    const docker = engine.docker!
    it(`${engine.id}: autoRebuild off skips the docker pull and starts the present image`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      const phases: string[] = []
      const result = await adapter.deploy(
        docker.plan(),
        undefined,
        (step) => {
          phases.push(step)
        },
        { autoRebuild: false },
      )
      expect(result.ok).toBe(true)
      expect(state.run).toEqual([])
      expect(phases).toEqual([])
      expect(state.spawn).toHaveLength(1)
    })

    it(`${engine.id}: the default autoRebuild pulls the image before the spawn`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      const phases: string[] = []
      const result = await adapter.deploy(docker.plan(), undefined, (step) => {
        phases.push(step)
      })
      expect(result.ok).toBe(true)
      // The recorded run carries no `$ ` prefix: the exec audit writes that
      // line through the log sink only.
      expect(state.run[0]).toBe(`docker pull ${docker.image}`)
      expect(phases).toEqual(['build'])
      expect(state.spawn).toHaveLength(1)
    })

    it(`${engine.id}: a failed docker pull returns before any spawn`, async () => {
      const { host, state } = stubHost()
      state.runOk = false
      const adapter = engine.adapter(host)
      const result = await adapter.deploy(docker.plan())
      expect(result.ok).toBe(false)
      expect(result.detail).toContain('docker pull failed')
      expect(state.spawn).toHaveLength(0)
    })
  }
})

describe('docker deploy: the spawned container is tracked and dropped on exit', () => {
  // The shared trackChild seam: the child's exit report drops the tracked
  // entry, so the next stop signals nothing rather than a pid a recycled
  // process may have taken over.
  for (const engine of DOCKER_ENGINES) {
    const docker = engine.docker!
    it(`${engine.id}: the stop after the tracked child exits signals no handle again`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      const plan = docker.plan()
      const result = await adapter.deploy(plan)
      expect(result.handle?.pid).toBe(1234)
      for (const listener of state.exits) {
        listener({ code: null, signal: 'SIGKILL' })
      }
      await adapter.stop(plan)
      // The dead handle left the map with its child: only the container stop
      // command ran, and no handle or plan pid was signalled.
      expect(state.killed).toEqual([])
      expect(state.run).toContain(`docker stop ${docker.containerName}`)
    })
  }
})

describe('infernix deploy: the spawned process is tracked and dropped on exit', () => {
  // The unified drift row 2 (pre-existing finding 2): Infernix now spawns
  // through the base track seam (trackChild), so the entry drops when the
  // child ends and a later stop signals nothing rather than a possibly
  // recycled pid. TASK-007 landed the seam and joined Infernix to the rule
  // the other four engines already followed; the block above
  // ('docker deploy: the spawned container is tracked and dropped on
  // exit') is this case's docker twin.
  it('infernix: the stop after the tracked child exits signals no handle again', async () => {
    const { host, state } = stubHost()
    const adapter = INFERNIX.adapter(host)
    const plan = INFERNIX.processPlan()
    await adapter.deploy(plan)
    for (const listener of state.exits) {
      listener({ code: null, signal: 'SIGKILL' })
    }
    await adapter.stop(plan)
    expect(state.killed).toEqual([])
  })
})

describe('stop: a docker plan stops the named container', () => {
  // HyperQwen is excluded by capability, not drift: it renders compose plans
  // only and stops through the base compose down (drift row 7, unified by
  // TASK-013).
  for (const engine of DOCKER_ENGINES) {
    const docker = engine.docker!
    it(`${engine.id}: stop runs docker stop with the plan's container name`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      await adapter.stop(docker.plan())
      expect(state.run).toEqual([`docker stop ${docker.containerName}`])
      expect(state.killed).toEqual([])
    })
  }
})

describe('stop: no tracked child signals the plan pid', () => {
  for (const engine of LOCAL_ENGINES) {
    it(`${engine.id}: a Linux plan signals plan.pid through kill`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      // No deploy ran, so the adapter tracks no child: the stop reaches the
      // process a DSH restart re-adopted through the pid the record stamped.
      const plan: LaunchPlan = { ...engine.processPlan(), pid: 4321 }
      await adapter.stop(plan)
      expect(state.run).toEqual(['kill 4321'])
      expect(state.killed).toEqual([])
    })

    it(`${engine.id}: a Windows plan signals plan.pid through taskkill`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      const plan: LaunchPlan = { ...engine.processPlan(), pid: 4321, os: 'windows' }
      await adapter.stop(plan)
      expect(state.run).toEqual(['taskkill /PID 4321 /T'])
    })

    it(`${engine.id}: a failed pid signal rejects with the host detail`, async () => {
      const { host, state } = stubHost()
      state.runOk = false
      const adapter = engine.adapter(host)
      const plan: LaunchPlan = { ...engine.processPlan(), pid: 4321 }
      await expect(adapter.stop(plan)).rejects.toThrow(
        'stop: signal pid 4321 failed: run failed',
      )
    })
  }
})

describe('hyperqwen stop: the compose down runs before the pid tail (drift row 9)', () => {
  // The unified drift row 9 (pre-existing finding 6): Hyper-Qwen's compose
  // stop is the base stop now (TASK-013), so a compose plan gets the
  // `formatComposeDownCommand` line (moved off the base to the
  // launch-command module by TASK-017) and then the shared stopProcessPlan
  // tail that signals a pid the launch record stamped. TASK-013 un-skipped
  // this block and it passed unchanged.
  it('hyperqwen: a plan carrying a pid is signalled through kill', async () => {
    const { host, state } = stubHost()
    const adapter = new HyperQwenAdapter(host)
    const plan: LaunchPlan = { ...HYPERQWEN_COMPOSE_PLAN(), pid: 4321 }
    await adapter.stop(plan)
    expect(state.run).toContain('kill 4321')
  })
})

describe('healthCheck: a 200 answer reads as ready', () => {
  const HEALTH_ENGINES = [NINFER, LLAMACPP, INFERNIX, STRATA, BASALT] as const
  for (const engine of HEALTH_ENGINES) {
    it(`${engine.id}: polls to a 200 and returns ready`, async () => {
      const { host, state } = stubHost()
      const adapter = engine.adapter(host)
      const result = await adapter.healthCheck(engine.processPlan(), {
        pollMs: 0,
        maxAttempts: 3,
      })
      expect(result.healthy).toBe(true)
      expect(result.status).toBe(200)
      expect(state.fetch).toHaveLength(1)
    })
  }

  it('hyperqwen: polls to a 200 and returns ready', async () => {
    const { host } = stubHost()
    const adapter = new HyperQwenAdapter(host)
    const result = await adapter.healthCheck(HYPERQWEN_COMPOSE_PLAN(), {
      pollMs: 0,
      maxAttempts: 3,
    })
    expect(result.healthy).toBe(true)
    expect(result.status).toBe(200)
  })
})

describe('healthCheck: a settled tracked child ends the poll as failed', () => {
  // The shared poll reads the tracked handle's hasExited before the fetch, so
  // a child that crashed reports failed at once, without polling the URL.
  // (Drift row 8, unified by TASK-010: NInfer, llama.cpp, and Infernix now
  // run the base healthCheck with the tracked handle riding in; Strata keeps
  // its download-phase override and Basalt its verdict-mapping override. The
  // observable contract below is the rule all five now share.)
  const TRACKED_ENGINES = [
    { engine: NINFER, plan: () => NINFER.processPlan() },
    { engine: LLAMACPP, plan: () => LLAMACPP.processPlan() },
    { engine: INFERNIX, plan: () => INFERNIX.processPlan() },
    // The docker plan keeps this case off Strata's engineDirectory gate
    // (drift row 5); the tracking and the poll read the same map.
    { engine: STRATA, plan: () => STRATA.docker!.plan() },
    { engine: BASALT, plan: () => BASALT.processPlan() },
  ] as const
  for (const { engine, plan } of TRACKED_ENGINES) {
    it(`${engine.id}: the deploy's handle reporting exit fails the poll before any fetch`, async () => {
      const { host, state } = stubHost()
      state.spawnExited = true
      const adapter = engine.adapter(host)
      const launchPlan = plan()
      const deploy = await adapter.deploy(launchPlan, undefined, undefined, {
        autoRebuild: false,
      })
      expect(deploy.ok).toBe(true)
      const result = await adapter.healthCheck(launchPlan, { pollMs: 0, maxAttempts: 5 })
      expect(result.healthy).toBe(false)
      expect(result.state).toBe('failed')
      expect(result.detail).toContain('exited before it reported ready')
      expect(state.fetch).toHaveLength(0)
    })
  }
})

describe('hyperqwen healthCheck: the poll never sees a tracked handle (drift row 8)', () => {
  // Drift row 8 closed. TASK-010's verdict (2026-11-30): Hyper-Qwen inherits
  // the base healthCheck, and the base passes this.tracked(plan) into
  // pollHealth, but the early-exit branch has no code path for this engine:
  // its deploy runs `docker compose up` through auditRun (the base
  // deployComposePlan), never host.spawn, so the children map stays empty
  // and the compose engine has no tracked child to ride the poll. TASK-003
  // enables the closed verdict as this case: the shared early-exit rule
  // stays pinned by the TRACKED_ENGINES block above, and this compose
  // complement pins the consequence for this engine: the poll always reads
  // a missing handle, so it runs the attempt cap and settles with the
  // timeout verdict even when the host's spawn handles would report settled.
  it('hyperqwen: a compose deploy tracks no handle, so the poll runs the full cap to the timeout verdict', async () => {
    const { host, state } = stubHost()
    // The settled-handle flag is the retired skip's premise: it can only act
    // through a tracked child, and a compose deploy spawns none.
    state.spawnExited = true
    state.fetchStatus = 503
    const adapter = new HyperQwenAdapter(host)
    const plan = HYPERQWEN_COMPOSE_PLAN()
    const deploy = await adapter.deploy(plan, undefined, undefined, { autoRebuild: false })
    expect(deploy.ok).toBe(true)
    // The premise: nothing reached the tracked map, so the poll's handle
    // argument is undefined and the early-exit branch reads nothing.
    expect(state.spawn).toHaveLength(0)
    const result = await adapter.healthCheck(plan, { pollMs: 0, maxAttempts: 5 })
    // The shared pollHealth timeout shape: status carries the last fetch
    // answer and detail names the attempt cap; the state key never rides
    // here, unlike the exit verdict's state 'failed'.
    expect(result).toStrictEqual({
      healthy: false,
      status: 503,
      detail: 'health check did not return 200 within 5 attempts',
    })
    expect(state.fetch).toEqual(Array.from({ length: 5 }, () => plan.healthUrl))
  })
})
