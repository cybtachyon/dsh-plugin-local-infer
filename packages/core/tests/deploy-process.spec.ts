/**
 * deploy-process.spec.ts pins the base process-plan deploy (TASK-012): the
 * `deploy` dispatcher, the acquire gate, the buildLogs threading, the
 * `beforeSpawn` hook, and the launch-argv resolution with its plan.argv stamp
 * live once on EngineAdapter and every engine adapter inherits them. The
 * synthetic subclasses here price the rules the five copied deploy bodies
 * deleted, per the binding coverage rule (finding 19): provider specs reach
 * core through the compiled lib and never register as core coverage.
 */
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  BeforeSpawnOptions,
  Config,
  DeployOptions,
  DeployResult,
  EngineAcquireRequest,
  EngineAcquireResult,
  EngineAcquirer,
  HardwareProfile,
  LaunchPlan,
  LaunchProgress,
  LifecycleHost,
  ParameterSpec,
  ProcessHandle,
} from '../src/index.ts'

// The detail an engine-directory-less source build reports, carried verbatim
// from Strata's pre-TASK-012 hard-fail.
const NO_ENGINE_DIR =
  'the source build needs an engine directory (the Get step checkout) to run the OS wrapper'

/** The recording state shared by the fixture host, acquirer, and hook. */
interface Fixture {
  calls: string[]
  phases: string[]
  requests: EngineAcquireRequest[]
  acquireResult: EngineAcquireResult
  hookFails: boolean
  hookProgress: boolean
}

function freshFixture(): Fixture {
  return {
    calls: [],
    phases: [],
    requests: [],
    acquireResult: { ok: true, buildLogs: '' },
    hookFails: false,
    hookProgress: false,
  }
}

const fx = freshFixture()

function resetFixture(): void {
  Object.assign(fx, freshFixture())
}

const HOST: LifecycleHost = {
  run: async (command: string) => {
    fx.calls.push(`run ${command}`)
    return { ok: true }
  },
  spawn: (argv: readonly string[], env: Record<string, string>, cwd?: string) => {
    fx.calls.push(`spawn ${argv.join(' ')} ${JSON.stringify(env)}${cwd === undefined ? '' : ` in ${cwd}`}`)
    return { pid: 4242, kill: () => undefined }
  },
  fetch: async () => ({ status: 200, ok: true }),
}

const ACQUIRE: EngineAcquirer = async (_host, request) => {
  fx.calls.push('acquire')
  fx.requests.push(request)
  return fx.acquireResult
}

/**
 * ProcessAdapter is the base-dispatcher fixture: it declares no deploy, so
 * every pin below prices EngineAdapter's own process-deploy sequence.
 */
class ProcessAdapter extends EngineAdapter {
  readonly id = 'proc'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  constructor(acquire?: EngineAcquirer) {
    super(HOST, acquire)
  }

  parameters(): ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return processPlan()
  }

  trackedHandle(plan: LaunchPlan): ProcessHandle | undefined {
    return this.tracked(plan)
  }
}

/** The Strata shape: the launch wrapper only lives inside the checkout. */
class CheckoutAdapter extends ProcessAdapter {
  protected override readonly requiresEngineDirectory = true
  protected override readonly launchBinaryInCheckout = true
}

/** The bare-name join on its own, without the engine-directory gate. */
class BareJoinAdapter extends ProcessAdapter {
  protected override readonly launchBinaryInCheckout = true
}

/** The NInfer/Basalt shape: a pre-spawn hook with progress and a failure. */
class HookedAdapter extends ProcessAdapter {
  protected override async beforeSpawn(
    _plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    fx.calls.push('hook')
    if (fx.hookProgress) {
      // The hook reads the run's progress sink off the options: the seam the
      // adapters' model downloads report their phase through.
      options?.onProgress?.('download')
    }
    return fx.hookFails ? { ok: false, detail: 'hook failed' } : { ok: true }
  }
}

function processPlan(over: Partial<LaunchPlan> = {}): LaunchPlan {
  return {
    engineId: 'proc',
    kind: 'process',
    argv: ['proc-serve', 'x.model'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
    ...over,
  }
}

const PLATFORM = { engineId: 'proc', engineDirectory: '/engine' }

describe('deploy dispatches on the plan kind', () => {
  it('routes docker plans to the docker rule and compose plans to the compose up rule', async () => {
    resetFixture()
    // The docker-capable engines' docker branch runs from the base dispatcher
    // now; an engine that declares no image fails the docker plan. The
    // compose branch (TASK-013) is the shared up rule the compose engine
    // inherits: the plan kind picks it, so any engine hands a compose plan to
    // the formatter and the audited up run.
    const dockerPlan = processPlan({ kind: 'docker', argv: ['docker', 'run', 'stub/image'] })
    expect(await new ProcessAdapter(ACQUIRE).deploy(dockerPlan)).toEqual({
      ok: false,
      detail: 'proc ships no docker image',
    })
    const composePlan = processPlan({ kind: 'compose' })
    expect(await new ProcessAdapter(ACQUIRE).deploy(composePlan)).toEqual({ ok: true })
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single up --pull always -d',
    ])
  })

  it('runs the process sequence for a process plan', async () => {
    resetFixture()
    const result = await new ProcessAdapter().deploy(processPlan())
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {}'])
  })
})

describe('the acquire gate', () => {
  it('acquires only with an engine directory and Auto Rebuild on', async () => {
    resetFixture()
    const adapter = new ProcessAdapter(ACQUIRE)
    const progress: LaunchProgress = (step) => {
      fx.phases.push(step)
    }
    // Absent (undefined) reads as enabled, and an explicit true runs the
    // acquisition; the request carries the engine, directory, platform, run
    // options, plan os, and the progress sink through.
    const windows = processPlan({ os: 'windows' })
    const options: DeployOptions = { allowRunDeps: true }
    await adapter.deploy(windows, PLATFORM, progress, options)
    expect(fx.requests).toHaveLength(1)
    const request = fx.requests[0]!
    expect(request.engineId).toBe('proc')
    expect(request.directory).toBe('/engine')
    expect(request.platform).toBe(PLATFORM)
    expect(request.options).toBe(options)
    expect(request.os).toBe('windows')
    expect(request.onProgress).toBe(progress)
    // An explicit true takes the same path.
    fx.requests.length = 0
    await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM, undefined, {
      autoRebuild: true,
    })
    expect(fx.requests).toHaveLength(1)
    // Auto Rebuild off: no acquisition, the checkout launches as-is.
    fx.calls.length = 0
    fx.requests.length = 0
    const off = await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM, undefined, {
      autoRebuild: false,
    })
    expect(fx.requests).toHaveLength(0)
    expect(fx.phases).toEqual([])
    expect(off.ok).toBe(true)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {} in /engine'])
    // No platform config: no directory, no acquisition, the spawn runs with
    // no cwd.
    fx.calls.length = 0
    await new ProcessAdapter(ACQUIRE).deploy(processPlan())
    expect(fx.requests).toHaveLength(0)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {}'])
    // An adapter with no acquirer never acquires but still spawns: the core
    // fixture shape and an engine without a git source.
    fx.calls.length = 0
    const unbound = await new ProcessAdapter().deploy(processPlan(), PLATFORM)
    expect(unbound.ok).toBe(true)
    expect(fx.requests).toHaveLength(0)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {} in /engine'])
  })

  it('omits the optional request fields the deploy call did not carry', async () => {
    resetFixture()
    await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    const request = fx.requests[0]!
    // exactOptionalPropertyTypes: the base carries only the fields the call
    // set, never `key: undefined`.
    expect(Object.hasOwn(request, 'options')).toBe(false)
    expect(Object.hasOwn(request, 'os')).toBe(false)
    expect(Object.hasOwn(request, 'onProgress')).toBe(false)
  })

  it('short-circuits a failed acquisition with its detail and build logs', async () => {
    resetFixture()
    fx.acquireResult = { ok: false, detail: 'git clone failed', buildLogs: 'LOG' }
    const result = await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    expect(result).toEqual({ ok: false, detail: 'git clone failed', logs: 'LOG' })
    // No hook, no spawn: the failed acquisition ends the sequence at once.
    expect(fx.calls).toEqual(['acquire'])
    resetFixture()
    // A detail-less failure reports the 'unknown' fallback.
    fx.acquireResult = { ok: false, buildLogs: '' }
    expect(await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)).toEqual({
      ok: false,
      detail: 'unknown',
      logs: '',
    })
  })
})

describe('the beforeSpawn hook', () => {
  it('runs between the acquisition and the spawn and carries the progress sink', async () => {
    resetFixture()
    fx.acquireResult = { ok: true, buildLogs: 'LOG' }
    fx.hookProgress = true
    const progress: LaunchProgress = (step) => {
      fx.phases.push(step)
    }
    const result = await new HookedAdapter(ACQUIRE).deploy(processPlan(), PLATFORM, progress)
    expect(result.ok).toBe(true)
    expect(result.logs).toBe('LOG')
    // The sequence: acquire, hook, spawn, in that order.
    expect(fx.calls).toEqual(['acquire', 'hook', 'spawn proc-serve x.model {} in /engine'])
    // The hook reports through the run's progress sink, the rule the model
    // downloads of every adapter that deleted its deploy body rely on.
    expect(fx.phases).toEqual(['download'])
  })

  it('short-circuits before the spawn and rides the build logs', async () => {
    resetFixture()
    fx.acquireResult = { ok: true, buildLogs: 'LOG' }
    fx.hookFails = true
    const result = await new HookedAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    // The withLogs rule: the sync's captured output attaches to the failure.
    expect(result).toEqual({ ok: false, detail: 'hook failed', logs: 'LOG' })
    expect(fx.calls).toEqual(['acquire', 'hook'])
    resetFixture()
    fx.hookFails = true
    // Empty build logs attach nothing.
    const bare = await new HookedAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    expect(bare).toEqual({ ok: false, detail: 'hook failed' })
  })

  it('defaults to a passing hook, so a plain plan spawns', async () => {
    resetFixture()
    const result = await new ProcessAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    expect(result.ok).toBe(true)
    expect(result.logs).toBeUndefined()
    expect(fx.calls).toEqual(['acquire', 'spawn proc-serve x.model {} in /engine'])
  })
})

describe('the launch argv resolution stamps plan.argv', () => {
  it('joins a relative path against the engine directory and stamps the plan', async () => {
    resetFixture()
    const plan = processPlan({ argv: ['build/bin/proc-serve', 'x.model'] })
    const result = await new ProcessAdapter().deploy(plan, PLATFORM)
    expect(result.ok).toBe(true)
    const joined = join('/engine', 'build/bin/proc-serve')
    expect(fx.calls).toEqual([`spawn ${joined} x.model {} in /engine`])
    // The plan is the launch record's argv source: the re-link rule needs the
    // record to name the spawn.
    expect(plan.argv).toEqual([joined, 'x.model'])
  })

  it('leaves a bare name to the PATH unless launchBinaryInCheckout is set', async () => {
    resetFixture()
    const plan = processPlan()
    const originalArgv = plan.argv
    const result = await new ProcessAdapter().deploy(plan, PLATFORM)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {} in /engine'])
    // Nothing resolved differently: the plan keeps its own argv array.
    expect(plan.argv).toBe(originalArgv)

    resetFixture()
    // The Strata shape: the OS wrapper is a bare name inside the checkout,
    // and spawn resolves a bare name against the PATH, not the cwd.
    const wrapper = processPlan({ argv: ['setup.sh', '--yes'] })
    expect((await new CheckoutAdapter().deploy(wrapper, PLATFORM)).ok).toBe(true)
    expect(fx.calls).toEqual([`spawn ${join('/engine', 'setup.sh')} --yes {} in /engine`])
    expect(wrapper.argv).toEqual([join('/engine', 'setup.sh'), '--yes'])

    resetFixture()
    // Without an engine directory there is nothing to join against: a bare
    // joiner engine without the required-directory gate spawns as-is.
    const bare = processPlan({ argv: ['setup.sh', '--yes'] })
    const bareArgv = bare.argv
    expect((await new BareJoinAdapter().deploy(bare)).ok).toBe(true)
    expect(fx.calls).toEqual(['spawn setup.sh --yes {}'])
    expect(bare.argv).toBe(bareArgv)
  })

  it('leaves an absolute first token untouched', async () => {
    resetFixture()
    const plan = processPlan({ argv: ['/opt/proc-serve', 'x.model'] })
    const originalArgv = plan.argv
    expect((await new CheckoutAdapter().deploy(plan, PLATFORM)).ok).toBe(true)
    expect(fx.calls).toEqual(['spawn /opt/proc-serve x.model {} in /engine'])
    expect(plan.argv).toBe(originalArgv)
  })

  it('spawns a bare plan that carries no argv and no env', async () => {
    resetFixture()
    // The plan.argv ?? [] and plan.env ?? {} fallbacks (finding 28): no
    // engine renders a plan with neither, so this synthetic plan prices the
    // empty-spawn shape the deploy falls back to.
    const bare: LaunchPlan = {
      engineId: 'proc',
      kind: 'process',
      port: 8080,
      healthUrl: 'http://127.0.0.1:8080/health',
    }
    const result = await new ProcessAdapter().deploy(bare)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['spawn  {}'])
    // Empty resolves to empty: the stamp-on-difference rule leaves the plan
    // with no argv, exactly as it arrived.
    expect(bare.argv).toBeUndefined()
  })
})

describe('the requiresEngineDirectory gate', () => {
  it('fails before any acquisition or spawn', async () => {
    resetFixture()
    const result = await new CheckoutAdapter(ACQUIRE).deploy(processPlan())
    expect(result).toEqual({ ok: false, detail: NO_ENGINE_DIR })
    expect(fx.calls).toEqual([])
    // Auto Rebuild off does not skip the gate: the launch cannot find the
    // engine at all.
    resetFixture()
    expect(
      await new CheckoutAdapter(ACQUIRE).deploy(processPlan(), undefined, undefined, {
        autoRebuild: false,
      }),
    ).toEqual({ ok: false, detail: NO_ENGINE_DIR })
    expect(fx.calls).toEqual([])
  })

  it('proceeds once the platform names the directory', async () => {
    resetFixture()
    const result = await new CheckoutAdapter(ACQUIRE).deploy(processPlan(), PLATFORM)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual([
      'acquire',
      `spawn ${join('/engine', 'proc-serve')} x.model {} in /engine`,
    ])
  })

  it('keeps an engine without the flag able to launch without a directory', async () => {
    resetFixture()
    const result = await new ProcessAdapter(ACQUIRE).deploy(processPlan())
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['spawn proc-serve x.model {}'])
  })
})

describe('the spawned process is tracked', () => {
  it('records the handle under the plan key', async () => {
    resetFixture()
    const adapter = new ProcessAdapter()
    const plan = processPlan()
    const result = await adapter.deploy(plan)
    expect(adapter.trackedHandle(plan)).toBe(result.handle)
  })
})
