import { describe, expect, it, vi } from 'vitest'
import type {
  CommandOutcome,
  FetchResult,
  HealthResult,
  LaunchPlan,
  LifecycleHost,
  ProcessExitInfo,
  ProcessHandle,
} from '../src/index.ts'
import {
  auditRun,
  configContentWithModelPath,
  delay,
  healthStateFromPoll,
  logHealthPoll,
  pollHealth,
  resolveLaunchArgv,
  stopProcessPlan,
  trackChild,
} from '../src/index.ts'

/**
 * A stub LifecycleHost that records every run and fetch call so the deploy
 * steps can be asserted on without a real shell, child process, or network.
 * `fetchSequence` feeds a per-call status list (shifted off per poll); an
 * exhausted sequence falls back to the constant `fetchStatus`.
 */
function stubHost() {
  const state = {
    run: [] as string[],
    fetch: [] as string[],
    fetchStatus: 200,
    fetchSequence: [] as number[],
    runOk: true,
    // Success output a plain run reports in the outcome (the stdout tail a
    // clean exit carries); undefined keeps the bare { ok: true } shape.
    runStdout: undefined as string | undefined,
    // Failure detail a failed run reports; undefined keeps the bare
    // { ok: false } shape, so the step's own unknown-detail fallback runs.
    runDetail: 'run failed' as string | undefined,
  }
  const host: LifecycleHost = {
    async run(command: string): Promise<CommandOutcome> {
      state.run.push(command)
      if (!state.runOk) {
        return state.runDetail === undefined ? { ok: false } : { ok: false, detail: state.runDetail }
      }
      return state.runStdout === undefined ? { ok: true } : { ok: true, stdout: state.runStdout }
    },
    spawn: () => {
      // The steps under test run, fetch, and kill only: the spawn seam
      // belongs to the adapter deploys this suite does not drive.
      throw new Error('the fixture host is never spawned through')
    },
    async fetch(url: string): Promise<FetchResult> {
      state.fetch.push(url)
      const status =
        state.fetchSequence.length > 0 ? (state.fetchSequence.shift() as number) : state.fetchStatus
      return { status, ok: status === 200 }
    },
  }
  return { host, state }
}

/**
 * A hand-built process plan (the synthetic stand-in for an adapter's rendered
 * plan) carrying the health URL the poll reads and an optional pid.
 */
function processPlan(extra: Partial<LaunchPlan> = {}): LaunchPlan {
  return {
    engineId: 'probe',
    kind: 'process',
    port: 18020,
    healthUrl: 'http://127.0.0.1:18020/health',
    ...extra,
  }
}

/**
 * listenersHandle builds a stub ProcessHandle whose onExit listeners the test
 * fires by hand, the same seam the live host's close/error events reach.
 */
function listenersHandle() {
  const listeners: Array<(exit: ProcessExitInfo) => void> = []
  const handle: ProcessHandle = {
    pid: 1,
    kill: (): void => {},
    onExit: (listener): void => {
      listeners.push(listener)
    },
  }
  return { handle, fire: () => listeners.forEach((listener) => listener({ code: null, signal: null })) }
}

describe('auditRun (the command-then-outcome exec audit)', () => {
  it('lands the success output tail after the command line', async () => {
    const { host, state } = stubHost()
    state.runStdout = 'Status: Downloaded newer image'
    const lines: string[] = []
    const outcome = await auditRun(host, 'docker pull img', (line) => lines.push(line))
    expect(outcome.ok).toBe(true)
    // The append-results half of the rule: `$ <command>` first, the child's
    // success output after, newline-normalized.
    expect(lines).toEqual(['$ docker pull img\n', 'Status: Downloaded newer image\n'])
  })

  it('keeps a trailing newline as-is and stays silent on success with no output', async () => {
    const { host, state } = stubHost()
    state.runStdout = 'downloaded file\n'
    const lines: string[] = []
    await auditRun(host, 'hf download x', (line) => lines.push(line))
    expect(lines).toEqual(['$ hf download x\n', 'downloaded file\n'])
    state.runStdout = undefined
    const quiet: string[] = []
    await auditRun(host, 'kill 123', (line) => quiet.push(line))
    expect(quiet).toEqual(['$ kill 123\n'])
  })

  it('lands no output on failure (the caller names the detail) and runs unlogged without a sink', async () => {
    const { host, state } = stubHost()
    state.runOk = false
    state.runStdout = 'partial pull'
    const lines: string[] = []
    const failed = await auditRun(host, 'docker pull img', (line) => lines.push(line))
    expect(failed.ok).toBe(false)
    expect(lines).toEqual(['$ docker pull img\n'])
    // No sink (a headless stop): the command still runs through the host.
    const headless = await auditRun(host, 'docker stop c')
    expect(headless.ok).toBe(false)
  })
})

describe('trackChild (the children-map entry lifetime)', () => {
  it('drops the tracked entry when the child ends', () => {
    const children = new Map<string, ProcessHandle>()
    const child = listenersHandle()
    trackChild(children, 'ninfer', child.handle)
    expect(children.get('ninfer')).toBe(child.handle)
    child.fire()
    // The ended child's entry goes, so a later stop signals nothing rather
    // than a pid a recycled process may have taken over.
    expect(children.has('ninfer')).toBe(false)
  })

  it('keeps a replaced entry: the ended child drops only its own handle', () => {
    const children = new Map<string, ProcessHandle>()
    const oldChild = listenersHandle()
    trackChild(children, 'ninfer', oldChild.handle)
    // A newer launch replaced the key's entry before the old child ended.
    const newChild = listenersHandle()
    children.set('ninfer', newChild.handle)
    oldChild.fire()
    expect(children.get('ninfer')).toBe(newChild.handle)
  })

  it('keeps a handle whose host cannot watch (onExit absent) until deleted', () => {
    const children = new Map<string, ProcessHandle>()
    const bare: ProcessHandle = { pid: 3, kill: (): void => {} }
    trackChild(children, 'ninfer', bare)
    expect(children.get('ninfer')).toBe(bare)
  })
})

describe('resolveLaunchArgv (the engine-directory argv resolution)', () => {
  it('joins a relative path carrying a separator into the engine directory', () => {
    expect(resolveLaunchArgv('/engine', ['build/bin/ninfer-serve', '-c', 'cfg'])).toEqual([
      '/engine/build/bin/ninfer-serve',
      '-c',
      'cfg',
    ])
    expect(resolveLaunchArgv('/engine', ['build\\bin\\ninfer-serve.exe'])).toEqual([
      '/engine/build\\bin\\ninfer-serve.exe',
    ])
  })

  it('leaves a bare name (a path-resolved binary) and an absolute path as-is', () => {
    expect(resolveLaunchArgv('/engine', ['ninfer-serve'])).toEqual(['ninfer-serve'])
    expect(resolveLaunchArgv('/engine', ['/opt/bin/ninfer-serve'])).toEqual([
      '/opt/bin/ninfer-serve',
    ])
  })

  it('needs an engine directory to resolve, and copies the argv list', () => {
    const argv = ['build/bin/ninfer-serve']
    expect(resolveLaunchArgv(undefined, argv)).toEqual(argv)
    // The returned list is a copy, never the caller's array.
    const resolved = resolveLaunchArgv('/engine', argv)
    expect(resolved).not.toBe(argv)
    expect(argv).toEqual(['build/bin/ninfer-serve'])
  })

  it('reads an absent argv as an empty list', () => {
    expect(resolveLaunchArgv('/engine', undefined)).toEqual([])
  })
})

describe('stopProcessPlan (the pid-tail stop signal)', () => {
  it('signals kill for a pid-bearing plan and logs the command line first', async () => {
    const { host, state } = stubHost()
    const lines: string[] = []
    await stopProcessPlan(host, processPlan({ pid: 4321 }), (line) => lines.push(line))
    expect(state.run).toEqual(['kill 4321'])
    expect(lines).toEqual(['$ kill 4321\n'])
  })

  it('spells taskkill for a Windows plan', async () => {
    const { host, state } = stubHost()
    await stopProcessPlan(host, processPlan({ pid: 4321, os: 'windows' }))
    expect(state.run).toEqual(['taskkill /PID 4321 /T'])
  })

  it('runs nothing for a plan that names no pid', async () => {
    const { host, state } = stubHost()
    await stopProcessPlan(host, processPlan({}))
    expect(state.run).toEqual([])
  })

  it('throws with the host detail when the signal fails', async () => {
    const { host, state } = stubHost()
    state.runOk = false
    state.runDetail = 'kill: (4321): No such process'
    await expect(stopProcessPlan(host, processPlan({ pid: 4321 }))).rejects.toThrow(
      'stop: signal pid 4321 failed: kill: (4321): No such process',
    )
  })

  it('names the failure unknown when the host reports no detail', async () => {
    const { host, state } = stubHost()
    state.runOk = false
    state.runDetail = undefined
    await expect(stopProcessPlan(host, processPlan({ pid: 9 }))).rejects.toThrow(
      'stop: signal pid 9 failed: unknown',
    )
  })
})

describe('logHealthPoll (the URL-query logging bracket)', () => {
  const url = 'http://127.0.0.1:18020/health'

  it('brackets the poll with the GET line and the ready verdict', async () => {
    const lines: string[] = []
    const result = await logHealthPoll((line) => lines.push(line), url, async () => ({
      healthy: true,
      status: 200,
    }))
    expect(result.healthy).toBe(true)
    expect(lines).toEqual([`> GET ${url}\n`, `> GET ${url} ready\n`])
  })

  it('spells the still-downloading verdict with and without the detail', async () => {
    const withDetail: string[] = []
    const downloading: HealthResult = {
      healthy: false,
      state: 'downloading',
      detail: '42% of 12 GiB',
    }
    await logHealthPoll((line) => withDetail.push(line), url, async () => downloading)
    expect(withDetail).toEqual([
      `> GET ${url}\n`,
      `> GET ${url} still downloading: 42% of 12 GiB\n`,
    ])
    const bare: string[] = []
    await logHealthPoll(
      (line) => bare.push(line),
      url,
      async () => ({ healthy: false, state: 'downloading' }),
    )
    expect(bare).toEqual([`> GET ${url}\n`, `> GET ${url} still downloading\n`])
  })

  it('names the last detail or the last status in the failed verdict', async () => {
    const lines: string[] = []
    await logHealthPoll((line) => lines.push(line), url, async () => ({
      healthy: false,
      status: 503,
      detail: 'gave up',
    }))
    expect(lines[1]).toBe(`!! health check failed for ${url}: gave up\n`)
    const statusOnly: string[] = []
    await logHealthPoll((line) => statusOnly.push(line), url, async () => ({
      healthy: false,
      status: 404,
    }))
    expect(statusOnly[1]).toBe(`!! health check failed for ${url}: last status 404\n`)
    const bare: string[] = []
    await logHealthPoll((line) => bare.push(line), url, async () => ({ healthy: false }))
    expect(bare[1]).toBe(`!! health check failed for ${url}: last status unknown\n`)
  })

  it('runs the poll unlogged without a sink', async () => {
    const result = await logHealthPoll(undefined, url, async () => ({ healthy: true, status: 200 }))
    expect(result.healthy).toBe(true)
  })
})

describe('pollHealth', () => {
  it('reads a connection failure (status 0) as not-ready and keeps polling', async () => {
    const { host, state } = stubHost()
    state.fetchSequence = [0, 0, 200]
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    const result = await pollHealth(host, plan, { pollMs: 0, maxAttempts: 5 })
    expect(result.healthy).toBe(true)
    expect(state.fetch).toHaveLength(3)
  })

  it('ends immediately with a failed result when the tracked handle has exited', async () => {
    const { host, state } = stubHost()
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    // A handle that reports the child settled: the poll must not fetch at all
    // and must return the failed result naming the exit, not the full
    // attempt cap.
    const handle: ProcessHandle = {
      pid: 1234,
      kill: (): void => {},
      hasExited: (): boolean => true,
    }
    const result = await pollHealth(host, plan, { pollMs: 0, maxAttempts: 5 }, handle)
    expect(result).toEqual({
      healthy: false,
      state: 'failed',
      detail: 'the engine process exited before it reported ready',
    })
    expect(state.fetch).toHaveLength(0)
  })

  it('keeps polling while the tracked handle reports the child is live', async () => {
    const { host, state } = stubHost()
    state.fetchSequence = [503, 503, 200]
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    // A handle that reports the child is live: the state read never trips the
    // early exit, so the poll runs its loop until the 200.
    const handle: ProcessHandle = {
      pid: 1234,
      kill: (): void => {},
      hasExited: (): boolean => false,
    }
    const result = await pollHealth(host, plan, { pollMs: 0, maxAttempts: 5 }, handle)
    expect(result.healthy).toBe(true)
    expect(result.status).toBe(200)
    expect(state.fetch).toHaveLength(3)
  })

  it('keeps the full poll for a handle that cannot report its exit state', async () => {
    const { host, state } = stubHost()
    state.fetchStatus = 503
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    // A stub handle without hasExited: the poll cannot read the child's state,
    // so it runs the full attempt cap and times out.
    const handle: ProcessHandle = { pid: 1234, kill: (): void => {} }
    const result = await pollHealth(host, plan, { pollMs: 0, maxAttempts: 3 }, handle)
    expect(result.healthy).toBe(false)
    expect(result.status).toBe(503)
    expect(state.fetch).toHaveLength(3)
  })

  it('logs the URL line once before the first request and the ready verdict after', async () => {
    const { host, state } = stubHost()
    state.fetchSequence = [503, 503, 200]
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    const lines: string[] = []
    const result = await pollHealth(host, plan, {
      pollMs: 0,
      maxAttempts: 5,
      onLog: (line) => lines.push(line),
    })
    expect(result.healthy).toBe(true)
    // The URL-query rule: one `> GET` line leads the run (the two retried
    // 503s log nothing), the settled verdict follows the attempts.
    expect(lines).toEqual([
      '> GET http://127.0.0.1:18020/health\n',
      '> GET http://127.0.0.1:18020/health ready\n',
    ])
  })

  it('appends the failed verdict with the last detail and no per-retry URL lines', async () => {
    const { host, state } = stubHost()
    state.fetchStatus = 503
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    const lines: string[] = []
    const result = await pollHealth(host, plan, {
      pollMs: 0,
      maxAttempts: 3,
      onLog: (line) => lines.push(line),
    })
    expect(result.healthy).toBe(false)
    // Three attempts, still one URL line: retries stay silent until the
    // settled `!!` verdict names the last failure detail.
    expect(lines).toEqual([
      '> GET http://127.0.0.1:18020/health\n',
      '!! health check failed for http://127.0.0.1:18020/health: health check did not return 200 within 3 attempts\n',
    ])
  })

  it('logs nothing without a run log sink', async () => {
    const { host, state } = stubHost()
    const plan: LaunchPlan = {
      engineId: 'ninfer',
      kind: 'process',
      port: 18020,
      healthUrl: 'http://127.0.0.1:18020/health',
    }
    // The headless poll (no onLog): the loop runs unchanged, the URL rule
    // writes nothing.
    const result = await pollHealth(host, plan, { pollMs: 0, maxAttempts: 1 })
    expect(result.healthy).toBe(true)
    expect(state.fetch).toHaveLength(1)
  })

  it('reports the status-0 initializer for a maxAttempts of 0 (TASK-004 finding 12)', async () => {
    const { host, state } = stubHost()
    // A zero cap never enters the loop, so the { status: 0, ok: false }
    // initializer is the whole answer: the verdict a caller of maxAttempts 0
    // gets, which the consolidated health step must keep.
    const result = await pollHealth(host, processPlan({}), { pollMs: 0, maxAttempts: 0 })
    expect(result).toEqual({
      healthy: false,
      status: 0,
      detail: 'health check did not return 200 within 0 attempts',
    })
    expect(state.fetch).toHaveLength(0)
  })

  it('waits the poll interval between attempts', async () => {
    // Fake timers price the delay between attempts without a real sleep: the
    // loop only proceeds when the interval's timer actually fires.
    vi.useFakeTimers()
    try {
      const { host, state } = stubHost()
      state.fetchSequence = [503, 503, 200]
      const polling = pollHealth(host, processPlan({}), { pollMs: 1_000, maxAttempts: 4 })
      await vi.advanceTimersByTimeAsync(0)
      expect(state.fetch).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(999)
      expect(state.fetch).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(state.fetch).toHaveLength(2)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(await polling).toEqual({ healthy: true, status: 200 })
      expect(state.fetch).toHaveLength(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reads the HEALTH_POLL defaults for the interval and the attempt cap', async () => {
    // No options: the poll arms the default 1000 ms interval and, once no 200
    // arrives, ends at the default 120-attempt cap.
    vi.useFakeTimers()
    try {
      const { host, state } = stubHost()
      state.fetchSequence = [503, 200]
      const polling = pollHealth(host, processPlan({}), {})
      await vi.advanceTimersByTimeAsync(999)
      expect(state.fetch).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(await polling).toEqual({ healthy: true, status: 200 })

      const capped = stubHost()
      capped.state.fetchStatus = 503
      const cappedPolling = pollHealth(capped.host, processPlan({}))
      // 119 default-interval timers fit the 120-attempt cap: running the fake
      // clock past them lets the capped poll settle without a real sleep.
      await vi.advanceTimersByTimeAsync(120 * 1_000)
      const capResult = await cappedPolling
      expect(capResult.healthy).toBe(false)
      expect(capResult.detail).toBe('health check did not return 200 within 120 attempts')
      expect(capped.state.fetch).toHaveLength(120)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('healthStateFromPoll (the poll-to-start-phase map)', () => {
  // The Basalt post-map rule lifted to core (TASK-010), so a fifth engine
  // reading the phase gets the same four verdicts from one home.
  const liveHandle = (logs?: string): ProcessHandle => ({
    pid: 1,
    kill: (): void => {},
    ...(logs === undefined ? {} : { logs }),
  })
  const timedOut: HealthResult = {
    healthy: false,
    status: 503,
    detail: 'health check did not return 200 within 2 attempts',
  }

  it('reads a healthy poll as ready, handle or not', () => {
    expect(healthStateFromPoll({ healthy: true, status: 200 }, liveHandle())).toBe('ready')
    expect(healthStateFromPoll({ healthy: true, status: 200 })).toBe('ready')
  })

  it('passes the poll-stamped failed verdict through ahead of the log read', () => {
    // The early-exit result: the tracked child exited, so the start reads
    // failed even though the dead handle's buffer still carries output.
    expect(
      healthStateFromPoll(
        { healthy: false, state: 'failed', detail: 'the engine process exited before it reported ready' },
        liveHandle('partial output'),
      ),
    ).toBe('failed')
  })

  it('reads a timed-out poll with a log-bearing live handle as starting', () => {
    // The engine is coming up: the health endpoint stays down but the
    // process produced output.
    expect(healthStateFromPoll(timedOut, liveHandle('loading model shards'))).toBe('starting')
  })

  it('reads a timed-out poll with a silent or missing handle as failed', () => {
    expect(healthStateFromPoll(timedOut, liveHandle(''))).toBe('failed')
    // A handle whose host captures no logs reads like a silent one.
    expect(healthStateFromPoll(timedOut, liveHandle())).toBe('failed')
    // No handle (no deploy tracked one): the start never began.
    expect(healthStateFromPoll(timedOut)).toBe('failed')
  })
})

describe('delay', () => {
  it('waits for the timer before resolving', async () => {
    vi.useFakeTimers()
    try {
      let settled = false
      const waiting = delay(250).then(() => {
        settled = true
      })
      await vi.advanceTimersByTimeAsync(249)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      await waiting
      expect(settled).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('resolves with undefined', async () => {
    await expect(delay(1)).resolves.toBeUndefined()
  })
})

describe('configContentWithModelPath (the config model-path stamp)', () => {
  // A rendered Basalt v2 envelope shape: the version stamp, the single
  // models entry (with its alias and the placeholder model path), and the
  // sibling blocks the stamp must carry through untouched.
  const envelope = {
    version: 2,
    models: [
      { model: '/placeholder/dir/model.basalt', alias: 'Qwen3.8-Flash-Next', max_len: 4096 },
    ],
    engine: { threads: 8 },
    server: { port: 8080 },
  }
  const artifact = '/home/user/.cache/huggingface/hub/snapshots/abc/model.basalt'

  it('stamps the concrete artifact path into the default models[0].model entry', () => {
    const stamped = JSON.parse(
      configContentWithModelPath(JSON.stringify(envelope, null, 2), artifact),
    ) as typeof envelope
    // The entry's other keys (the alias, max_len) and the sibling blocks
    // carry through; the replaced key keeps its position in the entry.
    expect(stamped).toEqual({
      version: 2,
      models: [{ model: artifact, alias: 'Qwen3.8-Flash-Next', max_len: 4096 }],
      engine: { threads: 8 },
      server: { port: 8080 },
    })
    expect(Object.keys(stamped.models[0] ?? {})).toEqual(['model', 'alias', 'max_len'])
  })

  it('reserializes the whole payload with the 2-space indent deploy writes', () => {
    const stamped = configContentWithModelPath(JSON.stringify(envelope, null, 2), artifact)
    expect(stamped).toBe(
      JSON.stringify({ ...envelope, models: [{ ...envelope.models[0], model: artifact }] }, null, 2),
    )
  })

  it('passes through a payload with no models array', () => {
    const content = '{\n  "version": 2,\n  "engine": {}\n}'
    expect(configContentWithModelPath(content, artifact)).toBe(content)
  })

  it('passes through an empty models array', () => {
    const content = '{\n  "models": []\n}'
    expect(configContentWithModelPath(content, artifact)).toBe(content)
  })

  it('passes through a non-object first entry (null or a scalar)', () => {
    const nul = '{\n  "models": [null]\n}'
    expect(configContentWithModelPath(nul, artifact)).toBe(nul)
    const scalar = '{\n  "models": ["model.basalt"]\n}'
    expect(configContentWithModelPath(scalar, artifact)).toBe(scalar)
  })

  it('passes through a payload whose root is not an object', () => {
    const nul = 'null'
    expect(configContentWithModelPath(nul, artifact)).toBe(nul)
    const list = '[\n  "model.basalt"\n]'
    expect(configContentWithModelPath(list, artifact)).toBe(list)
    const text = '"just text"'
    expect(configContentWithModelPath(text, artifact)).toBe(text)
  })

  it('passes through content that is not JSON (a hand-built plan)', () => {
    const content = 'not json at all'
    expect(configContentWithModelPath(content, artifact)).toBe(content)
  })

  it('stamps a non-default envelope named by fields (arrayField plus entryKey)', () => {
    const content = JSON.stringify({ artifacts: [{ path: '/placeholder.gguf', quant: 'q8' }] }, null, 2)
    const stamped = JSON.parse(
      configContentWithModelPath(content, artifact, { arrayField: 'artifacts', entryKey: 'path' }),
    ) as { artifacts: Record<string, unknown>[] }
    expect(stamped.artifacts[0]).toEqual({ path: artifact, quant: 'q8' })
  })

  it('defaults the field the entry names when only arrayField is given', () => {
    const content = JSON.stringify({ checkpoints: [{ model: '/old/path' }] }, null, 2)
    const stamped = JSON.parse(
      configContentWithModelPath(content, artifact, { arrayField: 'checkpoints' }),
    ) as { checkpoints: Record<string, unknown>[] }
    expect(stamped.checkpoints[0]).toEqual({ model: artifact })
  })
})
