/**
 * The Orchestrator settings and session-mode routes tests: the routes
 * register when a webServer seam is present and are skipped silently when
 * absent, and the handlers answer over the fake req/res harness adapted from
 * packages/ui/tests/route.spec.ts (method guard, save-to-get round trip,
 * blank-prompt clearing, the artifact-location setting round trip and its
 * resolved-directory answers, the validation and body-size rejections, the
 * non-404 probe answer the client mount check relies on, and the per-chat
 * session-mode GET/POST precedence, `none` answers, and validation).
 * os.homedir() keys the saved settings and sessions files, so each test
 * points HOME at a scratch dir and never touches the real one.
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { WebAuthPolicy } from '../src/route.ts'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const promptPath = join(packageRoot, 'prompt.md')

/** One route the fake webServer recorded. */
interface RegisteredRoute {
  name: string
  kind: string
  path: string
  auth: WebAuthPolicy
  handler: (req: unknown, res: unknown) => Promise<void>
}

function fakeRes() {
  const res = {
    status: 0,
    body: '',
    writeHead(status: number) {
      res.status = status
      return res
    },
    end(body?: string) {
      if (body !== undefined) {
        res.body = body
      }
      return res
    },
  }
  return res
}

function fakeReq(method: string, url: string, body?: string) {
  const chunks = body === undefined ? [] : [Buffer.from(body)]
  const req = {
    method,
    url,
    destroyed: false,
    destroy(): void {
      // The handler only destroys on an oversize body; the test reads the flag.
      req.destroyed = true
    },
    async *[Symbol.asyncIterator](): AsyncGenerator<Buffer> {
      for (const chunk of chunks) {
        yield chunk
      }
    },
  }
  return req
}

/**
 * mountRoutes applies a fresh copy of the plugin on a context whose fake
 * inject offers the webServer seam only when asked, and (when offered)
 * records the routes its register receives plus the effect disposer. The
 * systemPrompt seam is never offered: these specs price the route half only.
 */
async function mountRoutes(
  options: { offerWebServer?: boolean; throwOnRegister?: boolean } = {},
): Promise<{
  mod: typeof import('../src/index.ts')
  routes: RegisteredRoute[]
  dispose: () => void
}> {
  vi.resetModules()
  const mod = await import('../src/index.ts')
  const routes: RegisteredRoute[] = []
  // The host webServer table throws on a second route at the same (kind,
  // path) seat; the fake mirrors that so a plan-shaped two-methods-one-path
  // registration fails here instead of only on a live host.
  const seats = new Set<string>()
  let disposeEffect: (() => void) | undefined
  const scope = {
    webServer: {
      register(route: RegisteredRoute): () => void {
        if (options.throwOnRegister === true) {
          throw new Error('webServer refuses the route')
        }
        const seat = `${route.kind} ${route.path}`
        if (seats.has(seat)) {
          throw new Error(`fake webServer: duplicate ${seat}`)
        }
        seats.add(seat)
        routes.push(route)
        return () => {
          seats.delete(seat)
          const index = routes.indexOf(route)
          if (index >= 0) {
            routes.splice(index, 1)
          }
        }
      },
    },
    effect(fn: () => unknown): void {
      disposeEffect = fn() as () => void
    },
  }
  const ctx = new Context()
  ;(
    ctx as unknown as { inject: (names: string[], cb: (scope: unknown) => void) => void }
  ).inject = (names, cb) => {
    if (names[0] === 'webServer' && options.offerWebServer !== false) {
      cb(scope)
    }
  }
  mod.apply(ctx)
  return { mod, routes, dispose: () => disposeEffect?.() }
}

function routeByPath(routes: RegisteredRoute[], path: string): RegisteredRoute {
  const route = routes.find((entry) => entry.path === path)
  if (route === undefined) {
    throw new Error(`no route registered at ${path}`)
  }
  return route
}

/**
 * postSave runs one save body through the save route's handler and answers
 * the fake res that carries the status and JSON answer.
 */
async function postSave(routes: RegisteredRoute[], body: unknown) {
  const res = fakeRes()
  await routeByPath(routes, '/local-infer/orchestrator/save').handler(
    fakeReq('POST', '/local-infer/orchestrator/save', JSON.stringify(body)),
    res,
  )
  return res
}

/**
 * getAnswer runs the GET and answers the fake res that carries the status and
 * JSON answer.
 */
async function getAnswer(routes: RegisteredRoute[]) {
  const res = fakeRes()
  await routeByPath(routes, '/local-infer/orchestrator').handler(
    fakeReq('GET', '/local-infer/orchestrator'),
    res,
  )
  return res
}

/**
 * savedFile reads the settings file the save route wrote under the scratch
 * home, so a spec can pin persistence and not just the answer.
 */
function savedFile(): Record<string, unknown> {
  return JSON.parse(readFileSync(join(home, '.dsh', 'local-infer', 'orchestrator.json'), 'utf8'))
}

/**
 * sessionsFile reads the per-chat mode file the session-mode save route
 * wrote, the same persistence pin savedFile gives the settings route.
 */
function sessionsFile(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(join(home, '.dsh', 'local-infer', 'orchestrator-sessions.json'), 'utf8'),
  )
}

/**
 * getSessionMode runs one session-mode GET (query carries the full
 * `?session=...` text, or '' for the missing-parameter case) and answers the
 * fake res.
 */
async function getSessionMode(routes: RegisteredRoute[], query: string) {
  const res = fakeRes()
  await routeByPath(routes, '/local-infer/orchestrator/session-mode').handler(
    fakeReq('GET', `/local-infer/orchestrator/session-mode${query}`),
    res,
  )
  return res
}

/**
 * postSessionMode runs one session-mode save body through the save route and
 * answers the fake res.
 */
async function postSessionMode(routes: RegisteredRoute[], body: unknown) {
  const res = fakeRes()
  await routeByPath(routes, '/local-infer/orchestrator/session-mode/save').handler(
    fakeReq('POST', '/local-infer/orchestrator/session-mode/save', JSON.stringify(body)),
    res,
  )
  return res
}

let home: string

/** The artifact-location setting a fresh store answers: In-Repo and unset. */
const defaultDirSettings = {
  orchestrationDirMode: 'repo',
  orchestrationDirOverride: '',
  orchestrationDir: '.',
}

beforeEach(() => {
  // The prompt store keys the saved file on homedir(); HOME covers POSIX and
  // USERPROFILE covers Windows.
  home = mkdtempSync(join(tmpdir(), 'orchestrator-routes-'))
  process.env.HOME = home
  process.env.USERPROFILE = home
})

afterEach(() => {
  rmSync(home, { recursive: true, force: true })
})

describe('orchestrator settings routes', () => {
  it('registers all four routes when the webServer seam is present', async () => {
    const { routes } = await mountRoutes()
    // Each entry names the route, its match kind, its path, and the auth
    // posture the webServer gates on (every /local-infer route is
    // 'required'; the decision sits on WebAuthPolicy in src/route.ts).
    expect(routes.map((route) => [route.name, route.kind, route.path, route.auth])).toEqual([
      ['local-infer-orchestrator', 'exact', '/local-infer/orchestrator', 'required'],
      ['local-infer-orchestrator-save', 'exact', '/local-infer/orchestrator/save', 'required'],
      [
        'local-infer-orchestrator-session-mode',
        'exact',
        '/local-infer/orchestrator/session-mode',
        'required',
      ],
      [
        'local-infer-orchestrator-session-mode-save',
        'exact',
        '/local-infer/orchestrator/session-mode/save',
        'required',
      ],
    ])
  })

  it('skips route registration silently when the seam never arrives', async () => {
    const { routes } = await mountRoutes({ offerWebServer: false })
    expect(routes).toEqual([])
  })

  it('swallows a webServer registration failure so the component still loads', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {
      /* the inject catch logs and continues */
    })
    const { routes } = await mountRoutes({ throwOnRegister: true })
    expect(routes).toEqual([])
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('orchestrator settings routes skipped'),
    )
    error.mockRestore()
  })

  it('unregisters all four routes when the effect disposes', async () => {
    const { routes, dispose } = await mountRoutes()
    expect(routes.length).toBe(4)
    dispose()
    expect(routes).toEqual([])
  })

  it('answers 405 for the wrong method on every route', async () => {
    const { routes } = await mountRoutes()
    const getRes = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator').handler(
      fakeReq('POST', '/local-infer/orchestrator', '{}'),
      getRes,
    )
    expect(getRes.status).toBe(405)
    const saveRes = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator/save').handler(
      fakeReq('GET', '/local-infer/orchestrator/save'),
      saveRes,
    )
    expect(saveRes.status).toBe(405)
    const sessionGetRes = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator/session-mode').handler(
      fakeReq('POST', '/local-infer/orchestrator/session-mode?session=chat-a', '{}'),
      sessionGetRes,
    )
    expect(sessionGetRes.status).toBe(405)
    const sessionSaveRes = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator/session-mode/save').handler(
      fakeReq('GET', '/local-infer/orchestrator/session-mode/save'),
      sessionSaveRes,
    )
    expect(sessionSaveRes.status).toBe(405)
  })

  it('answers the GET with the default prompt and saved false before any save', async () => {
    const { routes } = await mountRoutes()
    const res = await getAnswer(routes)
    // Any non-404 answer is proof the route exists: the client's mount probe
    // reads this 200 before the first save.
    expect(res.status).toBe(200)
    const defaultPrompt = readFileSync(promptPath, 'utf8')
    expect(JSON.parse(res.body)).toEqual({
      prompt: defaultPrompt,
      defaultPrompt,
      saved: false,
      ...defaultDirSettings,
    })
  })

  it('round-trips a saved prompt through save into the get', async () => {
    const { mod, routes } = await mountRoutes()
    const saveRes = await postSave(routes, { prompt: 'my orchestrator prompt' })
    expect(saveRes.status).toBe(200)
    const defaultPrompt = readFileSync(promptPath, 'utf8')
    // The save body carried no directory fields, so the answer keeps the
    // In-Repo defaults a fresh store holds.
    expect(JSON.parse(saveRes.body)).toEqual({
      prompt: 'my orchestrator prompt',
      defaultPrompt,
      saved: true,
      ...defaultDirSettings,
    })
    expect(JSON.parse((await getAnswer(routes)).body)).toEqual({
      prompt: 'my orchestrator prompt',
      defaultPrompt,
      saved: true,
      ...defaultDirSettings,
    })
    // The save went through the config setter, so the system-prompt section
    // reads the same holder the routes refreshed.
    expect(mod.getOrchestratorPrompt()).toBe('my orchestrator prompt')
  })

  it('clears the saved override back to the default on a blank save', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, { prompt: 'a saved prompt' })
    const res = await postSave(routes, { prompt: '' })
    expect(res.status).toBe(200)
    const defaultPrompt = readFileSync(promptPath, 'utf8')
    expect(JSON.parse(res.body)).toEqual({
      prompt: defaultPrompt,
      defaultPrompt,
      saved: false,
      ...defaultDirSettings,
    })
  })

  it('round-trips the override mode and directory into the answer and the file', async () => {
    const { routes } = await mountRoutes()
    const saveRes = await postSave(routes, {
      prompt: 'override prompt',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    expect(saveRes.status).toBe(200)
    const saveBody = JSON.parse(saveRes.body)
    expect(saveBody).toMatchObject({
      prompt: 'override prompt',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
      orchestrationDir: '/srv/plans',
    })
    // The prompt write and the setting write both landed in one file.
    expect(savedFile()).toMatchObject({
      prompt: 'override prompt',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    // The save answers the very payload the GET builds.
    expect(JSON.parse((await getAnswer(routes)).body)).toEqual(saveBody)
  })

  it('answers the trimmed override so the answer and the resolved dir agree', async () => {
    const { routes } = await mountRoutes()
    const saveRes = await postSave(routes, {
      prompt: 'trim prompt',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '  /srv/plans  ',
    })
    expect(saveRes.status).toBe(200)
    // The read sanitizer trims, so the payload never shows padding the
    // resolved directory does not carry.
    expect(JSON.parse(saveRes.body)).toMatchObject({
      orchestrationDirOverride: '/srv/plans',
      orchestrationDir: '/srv/plans',
    })
    expect(JSON.parse((await getAnswer(routes)).body)).toMatchObject({
      orchestrationDirOverride: '/srv/plans',
      orchestrationDir: '/srv/plans',
    })
  })

  it('answers orchestrationDir with the temp dir for temp mode', async () => {
    const { routes } = await mountRoutes()
    // os.tmpdir() is read at call time, so TMPDIR steers it on POSIX; win32
    // ignores TMPDIR and the assertion follows what the platform answers.
    const scratch = join(home, 'tmp-scratch')
    const before = tmpdir()
    const savedTmpdir = process.env.TMPDIR
    try {
      process.env.TMPDIR = scratch
      const expected = process.platform === 'win32' ? before : scratch
      const saveRes = await postSave(routes, { prompt: '', orchestrationDirMode: 'temp' })
      expect(JSON.parse(saveRes.body)).toMatchObject({
        orchestrationDirMode: 'temp',
        orchestrationDirOverride: '',
        orchestrationDir: expected,
      })
      expect(savedFile()).toMatchObject({ orchestrationDirMode: 'temp' })
      expect(JSON.parse((await getAnswer(routes)).body)).toMatchObject({
        orchestrationDir: expected,
      })
    } finally {
      if (savedTmpdir === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = savedTmpdir
    }
  })

  it('keeps the stored mode and override when a later save omits them', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, {
      prompt: 'first',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    const res = await postSave(routes, { prompt: 'second' })
    expect(res.status).toBe(200)
    expect(JSON.parse(res.body)).toMatchObject({
      prompt: 'second',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
      orchestrationDir: '/srv/plans',
    })
    expect(savedFile()).toMatchObject({
      prompt: 'second',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
  })

  it('rejects an off-domain orchestrationDirMode with 400 and stores nothing', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, { prompt: 'kept', orchestrationDirMode: 'temp' })
    const res = await postSave(routes, { prompt: 'kept', orchestrationDirMode: 'scratch' })
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain(
      'orchestrationDirMode must be repo, temp, or override',
    )
    expect(savedFile()).toMatchObject({ prompt: 'kept', orchestrationDirMode: 'temp' })
  })

  it('rejects a non-string orchestrationDirMode with 400', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, { prompt: 'kept' })
    const res = await postSave(routes, { prompt: 'dropped', orchestrationDirMode: 7 })
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain(
      'orchestrationDirMode must be repo, temp, or override',
    )
    expect(savedFile()).toMatchObject({ prompt: 'kept', orchestrationDirMode: 'repo' })
  })

  it('rejects a non-string orchestrationDirOverride with 400 and stores nothing', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, { prompt: 'kept', orchestrationDirOverride: '/srv/keep' })
    const res = await postSave(routes, {
      prompt: 'dropped',
      orchestrationDirOverride: ['/srv/plans'],
    })
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain('orchestrationDirOverride must be a string')
    // The rejection lands before either write, so the prompt stays too.
    expect(savedFile()).toMatchObject({ prompt: 'kept', orchestrationDirOverride: '/srv/keep' })
  })

  it('rejects a non-string prompt with 400', async () => {
    const { routes } = await mountRoutes()
    const res = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator/save').handler(
      fakeReq('POST', '/local-infer/orchestrator/save', JSON.stringify({ prompt: 7 })),
      res,
    )
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain('prompt must be a string')
  })

  it('rejects an unparseable save body with the fail status', async () => {
    const { routes } = await mountRoutes()
    const res = fakeRes()
    await routeByPath(routes, '/local-infer/orchestrator/save').handler(
      fakeReq('POST', '/local-infer/orchestrator/save', '{broken'),
      res,
    )
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain('JSON')
  })

  it('rejects an oversized save body with 413 and destroys the request', async () => {
    const { routes } = await mountRoutes()
    const res = fakeRes()
    const req = fakeReq(
      'POST',
      '/local-infer/orchestrator/save',
      JSON.stringify({ prompt: 'x'.repeat(70 * 1024) }),
    )
    await routeByPath(routes, '/local-infer/orchestrator/save').handler(req, res)
    expect(res.status).toBe(413)
    expect(JSON.parse(res.body).error).toContain('too large')
    expect(req.destroyed).toBe(true)
  })

  it('answers the session-mode GET with the stored pick over the configured mode', async () => {
    const { routes } = await mountRoutes()
    // The package setting is Override so the stored pick (repo) and the
    // configured fallback (override) are visibly different values.
    await postSave(routes, {
      prompt: 'p',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    await postSessionMode(routes, { session: 'chat-a', mode: 'repo' })
    expect(JSON.parse((await getSessionMode(routes, '?session=chat-a')).body)).toEqual({
      sessionId: 'chat-a',
      sessionMode: 'repo',
      configuredMode: 'override',
      effectiveMode: 'repo',
      injected: true,
      orchestrationDir: '.',
      orchestrationDirOverride: '/srv/plans',
    })
    // A never-picked chat answers the configured mode with sessionMode ''.
    expect(JSON.parse((await getSessionMode(routes, '?session=chat-b')).body)).toEqual({
      sessionId: 'chat-b',
      sessionMode: '',
      configuredMode: 'override',
      effectiveMode: 'override',
      injected: true,
      orchestrationDir: '/srv/plans',
      orchestrationDirOverride: '/srv/plans',
    })
  })

  it('reports injected false and an empty orchestrationDir for a chat stored none', async () => {
    const { routes } = await mountRoutes()
    await postSave(routes, {
      prompt: 'p',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    const res = await postSessionMode(routes, { session: 'chat-a', mode: 'none' })
    expect(res.status).toBe(200)
    // The save answers the same payload the GET builds, so the control
    // re-renders from the one response.
    const payload = {
      sessionId: 'chat-a',
      sessionMode: 'none',
      configuredMode: 'override',
      effectiveMode: 'none',
      injected: false,
      orchestrationDir: '',
      orchestrationDirOverride: '/srv/plans',
    }
    expect(JSON.parse(res.body)).toEqual(payload)
    expect(JSON.parse((await getSessionMode(routes, '?session=chat-a')).body)).toEqual(payload)
    expect(sessionsFile()).toMatchObject({ 'chat-a': 'none' })
  })

  it('rejects a session-mode GET with a missing or empty session parameter', async () => {
    const { routes } = await mountRoutes()
    const missing = await getSessionMode(routes, '')
    expect(missing.status).toBe(400)
    expect(JSON.parse(missing.body).error).toContain('session query parameter must be a')
    const empty = await getSessionMode(routes, '?session=')
    expect(empty.status).toBe(400)
    expect(JSON.parse(empty.body).error).toContain('session query parameter must be a')
  })

  it('rejects a session-mode save with an off-domain mode and stores nothing', async () => {
    const { routes } = await mountRoutes()
    // Store one valid pick first, so "stores nothing" pins against a file
    // that exists rather than against a missing one.
    await postSessionMode(routes, { session: 'chat-b', mode: 'temp' })
    const res = await postSessionMode(routes, { session: 'chat-a', mode: 'scratch' })
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body).error).toContain('mode must be none, repo, temp, or override')
    expect(sessionsFile()).toEqual({ 'chat-b': 'temp' })
  })

  it('rejects a session-mode save with a missing or empty session', async () => {
    const { routes } = await mountRoutes()
    const missing = await postSessionMode(routes, { mode: 'repo' })
    expect(missing.status).toBe(400)
    expect(JSON.parse(missing.body).error).toContain('session must be a non-empty string')
    const empty = await postSessionMode(routes, { session: '', mode: 'repo' })
    expect(empty.status).toBe(400)
    expect(JSON.parse(empty.body).error).toContain('session must be a non-empty string')
  })
})
