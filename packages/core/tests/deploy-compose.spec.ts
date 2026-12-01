/**
 * deploy-compose.spec.ts pins the base compose-plan lifecycle (TASK-013): the
 * `deployComposePlan` up rule (the platform dockerTag stamp, the
 * `formatLaunchCommand` line with its Auto Rebuild `--pull` rule, the
 * rebuild-gated 'build' phase, the failed-up detail, and the handle-less
 * result) and the `composeDownCommand` down line the base `stop` runs for a
 * compose plan live once on EngineAdapter, and the compose engine inherits
 * them. The synthetic subclass here prices the rules the Hyper-Qwen `deploy`
 * and `stop` bodies deleted, per the binding coverage rule (finding 19):
 * provider specs reach core through the compiled lib and never register as
 * core coverage.
 */
import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  CommandOutcome,
  Config,
  DeployOptions,
  DeployResult,
  EnginePlatformConfig,
  HardwareProfile,
  LaunchPlan,
  LaunchProgress,
  LaunchStep,
  LifecycleHost,
  ParameterSpec,
  ProcessHandle,
} from '../src/index.ts'

/** The recording state shared by the fixture host and the adapter fixtures. */
interface Fixture {
  calls: string[]
  phases: LaunchStep[]
  runOutcome: CommandOutcome
}

function freshFixture(): Fixture {
  return { calls: [], phases: [], runOutcome: { ok: true } }
}

const fx = freshFixture()

function resetFixture(): void {
  Object.assign(fx, freshFixture())
}

const HOST: LifecycleHost = {
  run: async (command: string) => {
    fx.calls.push(`run ${command}`)
    return fx.runOutcome
  },
  spawn: (argv: readonly string[]) => {
    fx.calls.push(`spawn ${argv.join(' ')}`)
    return { pid: 4242, kill: () => undefined }
  },
  fetch: async () => ({ status: 200, ok: true }),
}

/**
 * ComposeAdapter is the compose-engine fixture: it declares no deploy and no
 * stop, so every pin below prices EngineAdapter's own compose rules. The
 * exposed seam reads the protected members the way the docker fixture's
 * startDockerPlan seam does (TASK-011).
 */
class ComposeAdapter extends EngineAdapter {
  readonly id = 'comp'
  readonly supports = { docker: true, local: false }
  protected readonly defaultPort = 18020

  constructor() {
    super(HOST)
  }

  parameters(): ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return composePlan()
  }

  startComposePlan(
    plan: LaunchPlan,
    platform?: EnginePlatformConfig,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    return this.deployComposePlan(plan, platform, onProgress, options)
  }

  downCommand(plan: LaunchPlan): string {
    return this.composeDownCommand(plan)
  }

  trackedHandle(plan: LaunchPlan): ProcessHandle | undefined {
    return this.tracked(plan)
  }

  trackHandle(plan: LaunchPlan, handle: ProcessHandle): void {
    this.track(plan, handle)
  }
}

function composePlan(over: Partial<LaunchPlan> = {}): LaunchPlan {
  return {
    engineId: 'comp',
    kind: 'compose',
    env: {},
    composeFile: 'docker-compose.yml',
    profile: 'single',
    port: 18020,
    healthUrl: 'http://127.0.0.1:18020/health',
    ...over,
  }
}

const progress: LaunchProgress = (step) => {
  fx.phases.push(step)
}

describe('the compose up runs the formatted command through the host', () => {
  it('runs the default-profile line with the rebuild pull and the build phase', async () => {
    resetFixture()
    const result = await new ComposeAdapter().deploy(composePlan(), undefined, progress)
    expect(result).toEqual({ ok: true })
    // No handle and no tracked child: a compose up is a short-lived auditRun
    // command, never a tracked process the stop or the health poll can ride.
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single up --pull always -d',
    ])
    expect(fx.phases).toEqual(['build'])
    expect(new ComposeAdapter().trackedHandle(composePlan())).toBeUndefined()
  })

  it('keeps the pull and the build phase on an explicit Auto Rebuild true', async () => {
    resetFixture()
    const result = await new ComposeAdapter().deploy(composePlan(), undefined, progress, {
      autoRebuild: true,
    })
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single up --pull always -d',
    ])
    expect(fx.phases).toEqual(['build'])
  })

  it('starts the present image with --pull missing and announces no build phase when Auto Rebuild is off', async () => {
    resetFixture()
    const result = await new ComposeAdapter().deploy(composePlan(), undefined, progress, {
      autoRebuild: false,
    })
    expect(result.ok).toBe(true)
    // The single formatter source: Auto Rebuild off reads through to the
    // `--pull missing` line, and the spawn-only launch acquires nothing, so
    // it announces no build phase (the pull-guarded docker rule's twin).
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single up --pull missing -d',
    ])
    expect(fx.phases).toEqual([])
  })

  it('runs the card compose arguments verbatim before up -d', async () => {
    resetFixture()
    // The composeArgs arm of the formatter replaces the --pull clause: the
    // card's docker-tag field spells the flags the up step runs.
    const result = await new ComposeAdapter().deploy(
      composePlan({ composeFile: 'compose.yml', composeArgs: '--profile batch' }),
      undefined,
      progress,
    )
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['run docker compose -f compose.yml --profile batch up -d'])
    expect(fx.phases).toEqual(['build'])
  })

  it('fails with the up detail and the unknown fallback', async () => {
    resetFixture()
    fx.runOutcome = { ok: false, detail: 'daemon not running' }
    expect(await new ComposeAdapter().deploy(composePlan())).toEqual({
      ok: false,
      detail: 'compose up failed: daemon not running',
    })
    resetFixture()
    fx.runOutcome = { ok: false }
    expect(await new ComposeAdapter().deploy(composePlan())).toEqual({
      ok: false,
      detail: 'compose up failed: unknown',
    })
  })

  it('fails a plan the formatter carries no command for', async () => {
    resetFixture()
    // The dispatcher only routes compose plans, which always format; the seam
    // prices the guard itself with the one plan shape the formatter answers
    // undefined for: no argv and no compose fields.
    const bare: LaunchPlan = {
      engineId: 'comp',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    expect(await new ComposeAdapter().startComposePlan(bare)).toEqual({
      ok: false,
      detail: 'compose plan carries no command',
    })
    expect(fx.calls).toEqual([])
    expect(fx.phases).toEqual([])
  })
})

describe('the platform dockerTag stamps the plan compose arguments', () => {
  it('applies a declared dockerTag to the up line and to the plan', async () => {
    resetFixture()
    const plan = composePlan()
    const result = await new ComposeAdapter().deploy(plan, {
      engineId: 'comp',
      dockerTag: '--profile batch',
    })
    expect(result.ok).toBe(true)
    // The stamp keeps the up line and the card's Logs section agreeing: the
    // plan is the record the stop step later renders its down line from.
    expect(plan.composeArgs).toBe('--profile batch')
    expect(fx.calls).toEqual(['run docker compose -f docker-compose.yml --profile batch up -d'])
  })

  it('leaves the plan arguments untouched without a dockerTag', async () => {
    resetFixture()
    // No platform config, and a platform that declares no dockerTag: the plan
    // keeps the arguments renderLaunch left on it (absent here, so the
    // default-profile line).
    const plan = composePlan()
    expect((await new ComposeAdapter().deploy(plan)).ok).toBe(true)
    expect(plan.composeArgs).toBeUndefined()
    const declared = composePlan({ composeArgs: '--profile keep' })
    expect(
      (await new ComposeAdapter().deploy(declared, { engineId: 'comp' })).ok,
    ).toBe(true)
    expect(declared.composeArgs).toBe('--profile keep')
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single up --pull always -d',
      'run docker compose -f docker-compose.yml --profile keep up -d',
    ])
  })
})

describe('composeDownCommand renders the down line from the plan', () => {
  it('falls back to the plan profile when the plan carries no compose arguments', () => {
    const adapter = new ComposeAdapter()
    // An absent composeArgs (the empty card field) reads as the engine's
    // default profile; an empty or whitespace-only field drops to nothing and
    // takes the same fallback.
    expect(adapter.downCommand(composePlan({ composeArgs: undefined }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
    expect(adapter.downCommand(composePlan({ composeArgs: '' }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
    expect(adapter.downCommand(composePlan({ composeArgs: '   ' }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
  })

  it('joins the plan compose arguments verbatim when it carries them', () => {
    const adapter = new ComposeAdapter()
    // The down step runs the same flags the up step selected.
    expect(adapter.downCommand(composePlan({ composeArgs: ' --profile  batch ' }))).toBe(
      'docker compose -f docker-compose.yml --profile batch down',
    )
  })

  it('falls back to the default compose file and profile when the plan names neither', () => {
    const adapter = new ComposeAdapter()
    expect(
      adapter.downCommand(
        composePlan({ composeFile: undefined, profile: undefined, composeArgs: undefined }),
      ),
    ).toBe('docker compose -f docker-compose.yml --profile single down')
  })

  it('reads a declared compose file and an explicit profile', () => {
    const adapter = new ComposeAdapter()
    expect(
      adapter.downCommand(composePlan({ composeFile: '/src/hq/compose.yml', profile: 'batch' })),
    ).toBe('docker compose -f /src/hq/compose.yml --profile batch down')
  })
})

describe('the base stop runs the compose down before the handle and pid tail', () => {
  it('signals the plan pid after the down line for an untracked compose plan', async () => {
    resetFixture()
    // Finding 7's order binds the compose head too: the down runs first and
    // the stop continues into the pid tail, reaching a process this adapter
    // instance did not spawn (an engine a DSH restart re-adopted).
    await new ComposeAdapter().stop(composePlan({ pid: 4321 }))
    expect(fx.calls).toEqual([
      'run docker compose -f docker-compose.yml --profile single down',
      'run kill 4321',
    ])
  })

  it('kills a tracked handle after the down line and skips the pid tail', async () => {
    resetFixture()
    const adapter = new ComposeAdapter()
    const plan = composePlan({ pid: 4321 })
    let kills = 0
    adapter.trackHandle(plan, { pid: 999, kill: () => { kills += 1 } })
    await adapter.stop(plan)
    expect(kills).toBe(1)
    expect(adapter.trackedHandle(plan)).toBeUndefined()
    expect(fx.calls).toEqual(['run docker compose -f docker-compose.yml --profile single down'])
  })

  it('runs only the down line when the plan names nothing else to signal', async () => {
    resetFixture()
    await new ComposeAdapter().stop(composePlan({ composeArgs: '--profile batch' }))
    expect(fx.calls).toEqual(['run docker compose -f docker-compose.yml --profile batch down'])
  })

  it('leaves a process plan untouched by the compose head', async () => {
    resetFixture()
    await new ComposeAdapter().stop(
      composePlan({ kind: 'process', pid: 4321, composeArgs: '--profile batch' }),
    )
    // The rule is gated on plan.kind, so an engine that never renders a
    // compose plan never sees a compose down.
    expect(fx.calls).toEqual(['run kill 4321'])
  })
})
