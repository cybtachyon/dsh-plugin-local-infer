/**
 * The systemPrompt seam tests: a scoped inject whose seam never arrives
 * registers nothing and never throws, and a recording systemPrompt service
 * receives exactly one global `orchestrator` section whose text provider
 * follows the effective-prompt holder and expands the two orchestration
 * tokens, so a Save reaches the next assembly without a restart. The gate
 * tests pin the primary-agent rule: the section text lands for an assembly
 * scoped to a live root agent, and an assembly scoped to anything else lands
 * empty; a registry-free profile and a zero-arg assembly keep receiving the
 * prompt. The per-chat tests pin the mode lookup: one chat's stored pick
 * decides its own expansion, a chat stored 'none' lands empty while its
 * neighbour keeps the prompt, and a chat that never picked expands the
 * package setting. os.homedir() keys the saved files, so each test points
 * HOME at a scratch dir and never touches the real one.
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const promptPath = join(packageRoot, 'prompt.md')
// Shipped prompt.md text: raw, and expanded below into the single
// expectation for every un-saved assembly.
const shippedPrompt = readFileSync(promptPath, 'utf8')
// The two token literals the package expands, and the two default-mode
// values, mirrored as literals here: the expected expansion is computed
// from these, never imported from the module under test.
const DIR_TOKEN = '{{orchestration-dir}}'
const COMMIT_TOKEN = '{{orchestration-commit-rule}}'
const IN_REPO_COMMIT_RULE = 'Commit them to repository version control.'
const OUTSIDE_REPO_COMMIT_RULE =
  'Leave them out of version control: they live outside the repository.'
// The shipped prompt with both tokens expanded for the default repo mode.
const expandedShippedPrompt = shippedPrompt
  .split(COMMIT_TOKEN)
  .join(IN_REPO_COMMIT_RULE)
  .split(DIR_TOKEN)
  .join('.')

/** One section handed to the recording systemPrompt service. */
interface RecordedSection {
  name: string
  order: number
  text: string | ((assembly?: { scope?: object }) => string)
  interpolate?: boolean
}

/**
 * makeSeamScope returns the fake `systemPrompt` service and the sections it
 * recorded. A throwing registry exercises the skipped-section catch.
 */
function makeSeamScope(throwOnSection = false) {
  const sections: RecordedSection[] = []
  const scope = {
    systemPrompt: {
      section(section: RecordedSection): () => void {
        if (throwOnSection) {
          throw new Error('section registry unavailable')
        }
        sections.push(section)
        return () => {
          /* the effect disposer unregisters; the test owns the list */
        }
      },
    },
  }
  return { scope, sections }
}

/**
 * withFakeInject swaps a real Context's inject for `impl`, the way the ui
 * spec fakes the webServer seam: apply() sees a normal context, and the
 * impl decides whether and with what scope the callback runs.
 */
function withFakeInject(
  impl: (names: string[], cb: (scope: unknown) => void) => void,
): Context {
  const ctx = new Context()
  ;(
    ctx as unknown as { inject: (names: string[], cb: (scope: unknown) => void) => void }
  ).inject = impl
  return ctx
}

/**
 * fireForAll returns an inject impl that runs each seam's callback with the
 * scope named for it in `scopes` and leaves every seam that `scopes` does
 * not name absent, so a spec mounts exactly the profile seams it tests.
 */
function fireForAll(scopes: Record<string, unknown>) {
  return (names: string[], cb: (scope: unknown) => void): void => {
    const [name] = names
    const scope = name === undefined ? undefined : scopes[name]
    if (scope !== undefined) {
      cb(scope)
    }
  }
}

/**
 * textFor calls a recorded section's text provider the way
 * dsh-system-prompt does: once per assembly, with that assembly's agent
 * scope object, or with no argument for a global unscoped assembly.
 */
function textFor(section: RecordedSection | undefined, scope?: object): string {
  const text = section?.text
  if (typeof text !== 'function') {
    throw new Error('the test profile registered no text provider')
  }
  return scope === undefined ? text() : text({ scope })
}

/**
 * LiveAgent is one entry the fake registry answers: `id` is the member the
 * per-chat mode lookup reads, `session.header.origin` is the member the
 * primary gate reads (absent for an ordinary live Agent, 'subagent' for a
 * sub-agent child), and the object's identity is the scope a prompt
 * assembly hands over.
 */
interface LiveAgent {
  id: string
  session: { header: { origin?: 'subagent' | 'side' } }
}

/** liveAgent builds one ordinary fake registry entry with the given id. */
function liveAgent(id: string): LiveAgent {
  return { id, session: { header: {} } }
}

/** liveSubAgent builds one sub-agent fake registry entry with the given id. */
function liveSubAgent(id: string): LiveAgent {
  return { id, session: { header: { origin: 'subagent' } } }
}

/**
 * mountGate mounts the plugin in a gate profile: the `agents` and
 * `systemPrompt` seams both arrive, `webServer` stays absent, and the
 * registry answers list() with `primaryAgents` plus `subAgents`, the
 * entries' own `session.header.origin` carrying the classification. Returns
 * the fresh module, the recorded sections, and the mutable primary list.
 */
async function mountGate(primaryAgents: LiveAgent[], subAgents: LiveAgent[] = []) {
  const mod = await loadFresh()
  const { scope: promptScope, sections } = makeSeamScope()
  // Fake `agents` service: the registry view reads the caller's arrays live,
  // so a gate test can flip registry membership between section.text() calls.
  const agentsScope = {
    agents: {
      list: () => [...primaryAgents, ...subAgents],
    },
  }
  mod.apply(
    withFakeInject(fireForAll({ agents: agentsScope, systemPrompt: promptScope })),
  )
  return { mod, sections, primaryAgents }
}

/**
 * loadFresh returns a fresh copy of the plugin module (and, with it, of the
 * config holder) so each seam test starts with an empty effective-prompt
 * cache.
 */
async function loadFresh(): Promise<typeof import('../src/index.ts')> {
  vi.resetModules()
  return import('../src/index.ts')
}

let home: string

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'orchestrator-seam-'))
  // HOME covers POSIX and USERPROFILE covers Windows for homedir().
  process.env.HOME = home
  process.env.USERPROFILE = home
})

afterEach(() => {
  rmSync(home, { recursive: true, force: true })
})

describe('systemPrompt seam', () => {
  it('registers nothing when the seam never arrives', async () => {
    const mod = await loadFresh()
    const { sections } = makeSeamScope()
    const requested: string[][] = []
    const ctx = withFakeInject((names, _cb) => {
      requested.push(names)
      // The seam is absent in this profile: cordis never runs the callback.
    })
    expect(() => mod.apply(ctx)).not.toThrow()
    expect(requested).toEqual([['agents'], ['systemPrompt'], ['webServer']])
    expect(sections).toEqual([])
  })

  it('is a no-op on a context without an inject', async () => {
    const mod = await loadFresh()
    expect(() => mod.apply({} as Context)).not.toThrow()
  })

  it('registers one orchestrator section with the default prompt before any save', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    expect(sections.length).toBe(1)
    const [section] = sections
    expect(section?.name).toBe('orchestrator')
    expect(section?.order).toBe(100)
    expect(section?.interpolate).toBe(false)
    // A provider, evaluated per assembly: before any save it resolves to
    // the shipped prompt.md default.
    expect(typeof section?.text).toBe('function')
    expect(textFor(section)).toBe(expandedShippedPrompt)
  })

  it('follows the holder after a setOrchestratorSettings prompt update', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    const [section] = sections
    expect(textFor(section)).toBe(expandedShippedPrompt)
    mod.setOrchestratorSettings({ prompt: 'edited orchestrator prompt' })
    expect(textFor(section)).toBe('edited orchestrator prompt')
  })

  it('swallows a section-registration failure so the component still loads', async () => {
    const mod = await loadFresh()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {
      /* the inject catch logs and continues */
    })
    const { scope } = makeSeamScope(true)
    expect(() =>
      mod.apply(withFakeInject(fireForAll({ systemPrompt: scope }))),
    ).not.toThrow()
    expect(error).toHaveBeenCalledWith(expect.stringContaining('orchestrator prompt section skipped'))
    error.mockRestore()
  })
})

describe('orchestration token expansion', () => {
  it('expands the directory to the in-repo dot and the rule to its sentence', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    const text = textFor(sections[0])
    expect(text).not.toContain(DIR_TOKEN)
    expect(text).not.toContain(COMMIT_TOKEN)
    // The directory token's homes in the shipped text read '.' and './docs'.
    expect(text).toContain('in `.` containing')
    expect(text).toContain('./docs/')
    expect(text).toContain(IN_REPO_COMMIT_RULE)
  })

  it('leaves the other template literals untouched', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    const text = textFor(sections[0])
    expect(text).toContain('{{1OR2WORD-SLUG}}')
    expect(text).toContain('{{SHORT-DESC-SLUG}}')
    expect(text).toContain('{{N}}')
  })

  it('changes both expansions in the next assembly after a dir-settings save', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    expect(textFor(sections[0])).toBe(expandedShippedPrompt)
    mod.setOrchestratorSettings({ orchestrationDirMode: 'temp', orchestrationDirOverride: '' })
    const text = textFor(sections[0])
    expect(text).not.toBe(expandedShippedPrompt)
    expect(text).not.toContain(DIR_TOKEN)
    expect(text).not.toContain(COMMIT_TOKEN)
    expect(text).toContain(tmpdir())
    expect(text).toContain(OUTSIDE_REPO_COMMIT_RULE)
  })

  it('expands a token that appears twice in both places', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    mod.setOrchestratorSettings({ prompt: `first ${DIR_TOKEN} second ${DIR_TOKEN} end` })
    expect(textFor(sections[0])).toBe('first . second . end')
  })

  it('does not re-expand a token literal inside an override path', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    mod.setOrchestratorSettings({ prompt: `x ${DIR_TOKEN} y` })
    mod.setOrchestratorSettings({
      orchestrationDirMode: 'override',
      orchestrationDirOverride: `A${DIR_TOKEN}B`,
    })
    // One pass only: the token inside the resolved value stays as written
    // instead of looping forever.
    expect(textFor(sections[0])).toBe(`x A${DIR_TOKEN}B y`)
  })
})

describe('primary-agent gate', () => {
  it('returns the prompt for an assembly scoped to a primary agent', async () => {
    const rootAgent = liveAgent('chat-primary')
    const { sections } = await mountGate([rootAgent])
    expect(textFor(sections[0], rootAgent)).toBe(expandedShippedPrompt)
  })

  it('returns an empty text for an assembly scoped to a sub-agent', async () => {
    const subAgent = liveSubAgent('chat-sub')
    const { sections } = await mountGate([liveAgent('chat-primary')], [subAgent])
    expect(textFor(sections[0], subAgent)).toBe('')
  })

  it('keeps injecting for any scope when the agents seam never arrives', async () => {
    const mod = await loadFresh()
    const { scope, sections } = makeSeamScope()
    mod.apply(withFakeInject(fireForAll({ systemPrompt: scope })))
    expect(textFor(sections[0], { agent: 'unregistered' })).toBe(expandedShippedPrompt)
  })

  it('returns the prompt for a zero-arg assembly while the registry is present', async () => {
    const { sections } = await mountGate([liveAgent('chat-primary')])
    expect(textFor(sections[0])).toBe(expandedShippedPrompt)
  })

  it('re-reads list() per assembly instead of caching the first answer', async () => {
    const lateAgent = liveAgent('chat-late')
    const { sections, primaryAgents } = await mountGate([])
    expect(textFor(sections[0], lateAgent)).toBe('')
    primaryAgents.push(lateAgent)
    expect(textFor(sections[0], lateAgent)).toBe(expandedShippedPrompt)
  })
})

describe('per-chat orchestration mode', () => {
  it('expands a chat stored temp to the temp dir and the outside-repo rule', async () => {
    const chat = liveAgent('chat-temp')
    const { mod, sections } = await mountGate([chat])
    mod.setOrchestratorSessionMode(chat.id, 'temp')
    const text = textFor(sections[0], chat)
    expect(text).not.toContain(DIR_TOKEN)
    expect(text).not.toContain(COMMIT_TOKEN)
    expect(text).toContain(tmpdir())
    expect(text).toContain(OUTSIDE_REPO_COMMIT_RULE)
  })

  it('answers the empty text for a chat stored none while its neighbour keeps the prompt', async () => {
    const quiet = liveAgent('chat-none')
    const loud = liveAgent('chat-open')
    const { mod, sections } = await mountGate([quiet, loud])
    mod.setOrchestratorSessionMode(quiet.id, 'none')
    expect(textFor(sections[0], quiet)).toBe('')
    // Positive witness: the same mount still expands the unpicked chat, so
    // the empty answer is that pick's doing and not a dead provider.
    expect(textFor(sections[0], loud)).toBe(expandedShippedPrompt)
  })

  it('keeps expanding the package setting for a chat that never picked', async () => {
    const chat = liveAgent('chat-unpicked')
    const { mod, sections } = await mountGate([chat])
    mod.setOrchestratorSettings({ orchestrationDirMode: 'temp', orchestrationDirOverride: '' })
    const text = textFor(sections[0], chat)
    expect(text).toContain(tmpdir())
    expect(text).toContain(OUTSIDE_REPO_COMMIT_RULE)
  })

  it('gives each of two chats in one profile its own expansion', async () => {
    const repoChat = liveAgent('chat-repo')
    const tempChat = liveAgent('chat-temp')
    const { mod, sections } = await mountGate([repoChat, tempChat])
    mod.setOrchestratorSessionMode(tempChat.id, 'temp')
    mod.setOrchestratorSessionMode(repoChat.id, 'repo')
    const tempText = textFor(sections[0], tempChat)
    const repoText = textFor(sections[0], repoChat)
    expect(tempText).toContain(tmpdir())
    expect(tempText).toContain(OUTSIDE_REPO_COMMIT_RULE)
    expect(repoText).toContain('in `.` containing')
    expect(repoText).toContain(IN_REPO_COMMIT_RULE)
    expect(repoText).not.toContain(tmpdir())
  })

  it('keeps a sub-agent assembly empty even when its own id carries a pick', async () => {
    const subAgent = liveSubAgent('chat-sub')
    const { mod, sections } = await mountGate([liveAgent('chat-primary')], [subAgent])
    mod.setOrchestratorSessionMode(subAgent.id, 'temp')
    // The primary-agent gate outranks a stored mode: the pick is real, so a
    // mode-only check would expand here.
    expect(textFor(sections[0], subAgent)).toBe('')
  })

  it('never lets one chat pick leak into another chat that has no entry', async () => {
    const chat = liveAgent('chat-mine')
    const { mod, sections } = await mountGate([chat])
    mod.setOrchestratorSessionMode('chat-other', 'temp')
    // Only this chat's own id can decide its expansion, so it still reads
    // the configured 'repo' default.
    const text = textFor(sections[0], chat)
    expect(text).toBe(expandedShippedPrompt)
    expect(text).not.toContain(tmpdir())
  })
})
