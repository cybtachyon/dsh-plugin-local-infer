import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  BuildMode,
  Config,
  DeployOptions,
  DeployResult,
  HardwareProfile,
  LaunchPlan,
  LaunchProgress,
  LifecycleHost,
  ParameterForm,
  ParameterSpec,
  ProcessExitInfo,
  ProcessHandle,
} from '../src/index.ts'

const HW: HardwareProfile = { dockerAvailable: false, wsl2: false, os: 'linux', cpuThreads: 4 }
const PLAN: LaunchPlan = {
  engineId: 'stub',
  kind: 'process',
  port: 8080,
  healthUrl: 'http://127.0.0.1:8080/health',
}

/**
 * HOST is the LifecycleHost the stub adapter binds through the base
 * constructor: the contract test's base healthCheck fetches 200 through it,
 * so the shared poll loop runs without a child process or a real network.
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
  // The widened declarations: DeclaredAdapter below overrides the port, and
  // a literal-typed member would bar a subclass from replacing it.
  protected readonly defaultPort: number = 8080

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
    return {
      engineId: this.id,
      kind: 'process',
      argv: ['stub-serve'],
      port: 8080,
      healthUrl: PLAN.healthUrl,
    }
  }

  // No healthCheck here on purpose: the contract test drives the base poll.
  override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
    return { ok: true }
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
    const plan: LaunchPlan = { ...PLAN }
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

  it('runs the stop sequence: container, stop commands, tracked handle, then pid tail', async () => {
    // The base stop seam (TASK-009): the shared order lives here once, and an
    // engine adds its own lines through stopCommands. The recording host
    // keeps every command in order, so each pin reads the whole stop.
    const runs: string[] = []
    const host: LifecycleHost = {
      run: async (command: string) => {
        runs.push(command)
        return { ok: true }
      },
      spawn: () => {
        throw new Error('the fixture host is never spawned through')
      },
      fetch: async () => ({ status: 200, ok: true }),
    }
    class StopAdapter extends EngineAdapter {
      readonly id = 'stop'
      readonly supports = { docker: true, local: true }
      protected readonly defaultPort = 8080

      constructor() {
        super(host)
      }

      parameters(): ParameterSpec[] {
        return []
      }

      renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
        return {
          engineId: this.id,
          kind: 'process',
          port: 8080,
          healthUrl: 'http://127.0.0.1:8080/health',
        }
      }

      override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
        return { ok: true }
      }

      // No stop here on purpose: the base rule is what these pins price.
      trackHandle(plan: LaunchPlan, handle: ProcessHandle): void {
        this.track(plan, handle)
      }
      trackedHandle(plan: LaunchPlan): ProcessHandle | undefined {
        return this.tracked(plan)
      }
      commandLines(plan: LaunchPlan): readonly string[] {
        return this.stopCommands(plan)
      }
    }
    // The engine-hook shape (Strata declares its binary-plan line the same
    // way): the lines run after the container stop and before the handle kill
    // or the pid tail.
    class CommandStopAdapter extends StopAdapter {
      protected override stopCommands(_plan: LaunchPlan): readonly string[] {
        return ['stub stop']
      }
    }
    const plan = (over: Partial<LaunchPlan>): LaunchPlan => ({
      engineId: 'stop',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
      ...over,
    })

    // The docker head fires only for a docker plan that names a container.
    runs.length = 0
    await new StopAdapter().stop(plan({ kind: 'docker', containerName: 'stop-8080' }))
    expect(runs).toEqual(['docker stop stop-8080'])
    runs.length = 0
    await new StopAdapter().stop(plan({ kind: 'docker' }))
    expect(runs).toEqual([])
    runs.length = 0
    await new StopAdapter().stop(plan({ containerName: 'stop-8080' }))
    expect(runs).toEqual([])

    // The default stopCommands is empty; an engine's override lands its lines
    // after the container stop and before the pid tail.
    expect(new StopAdapter().commandLines(plan({}))).toEqual([])
    runs.length = 0
    await new CommandStopAdapter().stop(plan({ kind: 'docker', containerName: 'stop-8080' }))
    expect(runs).toEqual(['docker stop stop-8080', 'stub stop'])
    runs.length = 0
    await new CommandStopAdapter().stop(plan({ pid: 4321 }))
    expect(runs).toEqual(['stub stop', 'kill 4321'])

    // The tracked handle wins over the plan pid: it is killed and untracked,
    // and the pid tail is skipped.
    const tracked = new StopAdapter()
    let kills = 0
    const trackedPlan = plan({ kind: 'docker', containerName: 'stop-8080', pid: 4321 })
    tracked.trackHandle(trackedPlan, { pid: 999, kill: () => { kills += 1 } })
    runs.length = 0
    await tracked.stop(trackedPlan)
    expect(kills).toBe(1)
    expect(tracked.trackedHandle(trackedPlan)).toBeUndefined()
    expect(runs).toEqual(['docker stop stop-8080'])

    // An untracked plan reaches the pid the stored record stamped, through the
    // host OS signal form, after the container stop when the plan has both.
    runs.length = 0
    await new StopAdapter().stop(plan({ pid: 4321 }))
    expect(runs).toEqual(['kill 4321'])
    runs.length = 0
    await new StopAdapter().stop(plan({ pid: 4321, os: 'windows' }))
    expect(runs).toEqual(['taskkill /PID 4321 /T'])
    runs.length = 0
    await new StopAdapter().stop(plan({ kind: 'docker', containerName: 'stop-8080', pid: 4321 }))
    expect(runs).toEqual(['docker stop stop-8080', 'kill 4321'])
  })

  it('polls health from the base healthCheck, riding the tracked handle', async () => {
    // The base healthCheck seam (TASK-010): the shared pollHealth loop with
    // this.tracked(plan) riding in. The synthetic subclass declares no
    // healthCheck, so these pins price the base rule itself, the rule four
    // engine copies just deleted.
    const fetched: number[] = []
    let fetchStatus = 200
    const host: LifecycleHost = {
      run: async () => ({ ok: true }),
      spawn: () => {
        throw new Error('the fixture host is never spawned through')
      },
      fetch: async () => {
        fetched.push(fetchStatus)
        return { status: fetchStatus, ok: fetchStatus === 200 }
      },
    }
    class HealthAdapter extends EngineAdapter {
      readonly id = 'health'
      readonly supports = { docker: true, local: true }
      protected readonly defaultPort = 8080

      constructor() {
        super(host)
      }

      parameters(): ParameterSpec[] {
        return []
      }

      renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
        return {
          engineId: this.id,
          kind: 'process',
          port: 8080,
          healthUrl: 'http://127.0.0.1:8080/health',
        }
      }

      override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
        return { ok: true }
      }

      // No healthCheck here on purpose: the base poll is what these pins price.
      trackHandle(plan: LaunchPlan, handle: ProcessHandle): void {
        this.track(plan, handle)
      }
    }
    const plan = (over: Partial<LaunchPlan> = {}): LaunchPlan => ({
      engineId: 'health',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
      ...over,
    })

    // A 200 answer is ready, at the first attempt.
    fetchStatus = 200
    fetched.length = 0
    expect(await new HealthAdapter().healthCheck(plan(), { pollMs: 0, maxAttempts: 3 })).toEqual({
      healthy: true,
      status: 200,
    })
    expect(fetched).toEqual([200])

    // The tracked handle rides into the poll: an exited child ends it with the
    // failed verdict before any fetch.
    const exited = new HealthAdapter()
    exited.trackHandle(plan(), { pid: 4242, kill: () => undefined, hasExited: () => true })
    fetchStatus = 503
    fetched.length = 0
    expect(await exited.healthCheck(plan(), { pollMs: 0, maxAttempts: 5 })).toEqual({
      healthy: false,
      state: 'failed',
      detail: 'the engine process exited before it reported ready',
    })
    expect(fetched).toEqual([])

    // The same host and plan on an adapter that tracks nothing runs the full
    // cap: the early exit above came from the tracked handle, not the host,
    // which is what a no-handle poll (a compose engine) cannot do.
    fetched.length = 0
    expect(await new HealthAdapter().healthCheck(plan(), { pollMs: 0, maxAttempts: 5 })).toEqual({
      healthy: false,
      status: 503,
      detail: 'health check did not return 200 within 5 attempts',
    })
    expect(fetched).toHaveLength(5)

    // maxAttempts 0 never fetches: the status-0 initializer verdict survives
    // the consolidation (TASK-004 finding 12).
    fetched.length = 0
    expect(await new HealthAdapter().healthCheck(plan(), { pollMs: 0, maxAttempts: 0 })).toEqual({
      healthy: false,
      status: 0,
      detail: 'health check did not return 200 within 0 attempts',
    })
    expect(fetched).toEqual([])
  })

  it('pulls and starts a docker plan from the base, gated by autoRebuild', async () => {
    // The base deployDockerPlan seam (TASK-011): the gated `docker pull`
    // plus raw spawn plus track rule lives here once, and the three
    // docker-capable adapters delegate to it. The recording host keeps the
    // whole call sequence in order, so each pin prices the pull-before-spawn
    // gate itself, not just the two endpoints.
    const calls: string[] = []
    let pullOutcome: { ok: boolean; detail?: string } = { ok: true }
    const host: LifecycleHost = {
      run: async (command: string) => {
        calls.push(command)
        return pullOutcome
      },
      spawn: (argv, env, cwd) => {
        calls.push(`spawn ${argv.join(' ')} ${JSON.stringify(env)}${cwd === undefined ? '' : ` in ${cwd}`}`)
        return { pid: 4242, kill: () => undefined }
      },
      fetch: async () => ({ status: 200, ok: true }),
    }
    // The engine-hook shape: docker-capable engines declare their image
    // through dockerImage; an engine that declares none keeps the base
    // default undefined and gets a failure, never a silent no-op spawn.
    class DockerAdapter extends EngineAdapter {
      readonly id = 'dock'
      readonly supports = { docker: true, local: true }
      protected readonly defaultPort = 8080

      constructor() {
        super(host)
      }

      parameters(): ParameterSpec[] {
        return []
      }

      renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
        return {
          engineId: this.id,
          kind: 'process',
          port: 8080,
          healthUrl: 'http://127.0.0.1:8080/health',
        }
      }

      override async deploy(_plan: LaunchPlan): Promise<DeployResult> {
        return { ok: true }
      }

      // No dockerImage here on purpose: this fixture prices the base default.
      startDockerPlan(
        plan: LaunchPlan,
        onProgress?: LaunchProgress,
        options?: DeployOptions,
      ): Promise<DeployResult> {
        return this.deployDockerPlan(plan, onProgress, options)
      }
      trackedHandle(plan: LaunchPlan): ProcessHandle | undefined {
        return this.tracked(plan)
      }
    }
    class ImageAdapter extends DockerAdapter {
      protected override dockerImage(): string {
        return 'stub/image'
      }
    }
    const dockerPlan = (over: Partial<LaunchPlan> = {}): LaunchPlan => ({
      engineId: 'dock',
      kind: 'docker',
      argv: ['docker', 'run', 'stub/image', 'serve'],
      env: {},
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
      ...over,
    })
    const runDocker = async (
      adapter: DockerAdapter,
      options?: DeployOptions,
    ): Promise<{ result: DeployResult; phases: string[] }> => {
      const phases: string[] = []
      calls.length = 0
      const result = await adapter.startDockerPlan(dockerPlan(), (step) => {
        phases.push(step)
      }, options)
      return { result, phases }
    }

    // A declared-but-imageless engine fails with its id in the detail and
    // never reaches a run or a spawn.
    const imageless = await runDocker(new DockerAdapter())
    expect(imageless.result).toEqual({ ok: false, detail: 'dock ships no docker image' })
    expect(imageless.phases).toEqual([])
    expect(calls).toEqual([])

    // Auto Rebuild on (explicit true) and absent both run the pull, report
    // the build phase once, then spawn the plan's raw argv: the pull reads as
    // the card's build step, and the spawn stays raw because `docker`
    // resolves on the PATH. The sequence pins the pull before the spawn.
    const adapter = new ImageAdapter()
    const pullThenSpawn = [
      'docker pull stub/image',
      'spawn docker run stub/image serve {}',
    ]
    const on = await runDocker(adapter, { autoRebuild: true })
    expect(on.result.ok).toBe(true)
    expect(on.phases).toEqual(['build'])
    expect(calls).toEqual(pullThenSpawn)
    const absent = await runDocker(adapter)
    expect(absent.result.ok).toBe(true)
    expect(absent.phases).toEqual(['build'])
    expect(calls).toEqual(pullThenSpawn)

    // The spawned handle is tracked under the plan key, the rule the
    // adapters' stop and health reads rely on (the last run's handle is the
    // one the map holds).
    expect(adapter.trackedHandle(dockerPlan())).toBe(absent.result.handle)

    // Auto Rebuild off skips the pull and the build phase; the already-
    // present image starts.
    const off = await runDocker(adapter, { autoRebuild: false })
    expect(off.result).toEqual({ ok: true, handle: off.result.handle })
    expect(off.phases).toEqual([])
    expect(calls).toEqual(['spawn docker run stub/image serve {}'])

    // A failed pull returns before any spawn, with the pull's detail, and the
    // 'unknown' fallback for a detail-less failure.
    pullOutcome = { ok: false, detail: 'daemon not running' }
    const failed = await runDocker(adapter, { autoRebuild: true })
    expect(failed.result).toEqual({ ok: false, detail: 'docker pull failed: daemon not running' })
    expect(failed.phases).toEqual(['build'])
    expect(calls).toEqual(['docker pull stub/image'])
    pullOutcome = { ok: false }
    expect((await runDocker(adapter, { autoRebuild: true })).result).toEqual({
      ok: false,
      detail: 'docker pull failed: unknown',
    })
    pullOutcome = { ok: true }

    // A plan with no argv or env still spawns raw defaults.
    calls.length = 0
    await adapter.startDockerPlan(
      {
        engineId: 'dock',
        kind: 'docker',
        port: 8080,
        healthUrl: 'http://127.0.0.1:8080/health',
      },
      undefined,
      { autoRebuild: false },
    )
    expect(calls).toEqual(['spawn  {}'])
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
      engineId: 'stub',
      kind: 'process',
      argv: ['basalt-serve'],
      port: 8080,
      healthUrl: PLAN.healthUrl,
      configFile: { path: '/tmp/basalt_config.json', content: '{"server":{}}' },
    }
    const without: LaunchPlan = {
      engineId: 'stub',
      kind: 'process',
      port: 8080,
      healthUrl: PLAN.healthUrl,
    }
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
