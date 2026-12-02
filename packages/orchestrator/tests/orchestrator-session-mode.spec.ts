/**
 * The per-chat orchestration-mode store tests: sanitize-on-read for
 * orchestrator-sessions.json, the module-scope holder, the setter's
 * validation, the eviction cap, the effective-mode resolver's precedence
 * over the package setting, and the config view that folds one chat's pick
 * into the orchestration-token expansion. os.homedir() keys the saved file,
 * so each test points HOME at a scratch dir and never touches the real one.
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_TRACKED_SESSION_MODES,
  ORCHESTRATION_NONE,
  ORCHESTRATION_SESSION_MODES,
  orchestratorSessionModePath,
  readOrchestratorSessionModes,
  withOrchestratorSessionMode,
} from '../src/session-mode.ts'
import type { OrchestratorSessionMode } from '../src/session-mode.ts'
import {
  ORCHESTRATION_COMMIT_RULES,
  ORCHESTRATION_DIR_MODES,
  withOrchestrationTokens,
  writeOrchestratorConfig,
} from '../src/config.ts'
import type {
  EffectiveOrchestratorConfig,
  OrchestratorDirMode,
} from '../src/config.ts'

/**
 * writeModes plants raw text at the store path, creating the parent
 * directory, so each case can hand the reader a by-edit file.
 */
function writeModes(text: string): void {
  const path = orchestratorSessionModePath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

/**
 * seedConfigMode persists one package-settings mode through the prompt
 * store's own writer, so a resolver test's expected fallback differs from
 * the all-defaults 'repo' answer.
 */
function seedConfigMode(mode: OrchestratorDirMode, override = ''): void {
  writeOrchestratorConfig({
    prompt: '',
    orchestrationDirMode: mode,
    orchestrationDirOverride: override,
  })
}

/**
 * loadStore returns a fresh copy of the store module so each holder test
 * starts with a null holder.
 */
async function loadStore(): Promise<typeof import('../src/session-mode.ts')> {
  vi.resetModules()
  return import('../src/session-mode.ts')
}

let home: string

beforeEach(() => {
  // readOrchestratorSessionModes and setOrchestratorSessionMode key the
  // file on homedir(); HOME covers POSIX and USERPROFILE covers Windows.
  home = mkdtempSync(join(tmpdir(), 'orchestrator-session-mode-'))
  process.env.HOME = home
  process.env.USERPROFILE = home
})

afterEach(() => {
  rmSync(home, { recursive: true, force: true })
})

describe('per-chat mode domain', () => {
  it('lists None first, then the three dir modes in config.ts order', () => {
    expect(ORCHESTRATION_NONE).toBe('none')
    expect([...ORCHESTRATION_SESSION_MODES]).toEqual(['none', 'repo', 'temp', 'override'])
  })

  it('names the side file beside the prompt file in the shared dir', () => {
    expect(orchestratorSessionModePath()).toBe(
      join(home, '.dsh', 'local-infer', 'orchestrator-sessions.json'),
    )
  })
})

describe('readOrchestratorSessionModes', () => {
  it('reads a missing file as an empty map', () => {
    expect(readOrchestratorSessionModes()).toEqual({})
  })

  it('drops an off-domain or non-string entry and keeps the rest', () => {
    writeModes(
      '{"kept": "repo", "noneChat": "none", "off": "sideways", "num": 7,' +
        ' "nul": null, "obj": {"a": 1}}',
    )
    expect(readOrchestratorSessionModes()).toEqual({
      kept: 'repo',
      noneChat: 'none',
    })
  })

  it('reads a broken file or a non-object root as an empty map', () => {
    writeModes('{not json')
    expect(readOrchestratorSessionModes()).toEqual({})
    writeModes('null')
    expect(readOrchestratorSessionModes()).toEqual({})
    writeModes('7')
    expect(readOrchestratorSessionModes()).toEqual({})
    writeModes('["repo"]')
    expect(readOrchestratorSessionModes()).toEqual({})
  })
})

describe('session-mode holder and setter', () => {
  it('answers undefined and an empty map while nothing is stored', async () => {
    const store = await loadStore()
    expect(store.getOrchestratorSessionMode('never-picked')).toBeUndefined()
    expect(store.getOrchestratorSessionModes()).toEqual({})
    expect(existsSync(orchestratorSessionModePath())).toBe(false)
  })

  it('reads a planted file into the holder on the first get', async () => {
    writeModes('{"chat-a": "none", "chat-b": "temp"}')
    const store = await loadStore()
    expect(store.getOrchestratorSessionMode('chat-a')).toBe('none')
    expect(store.getOrchestratorSessionModes()).toEqual({ 'chat-a': 'none', 'chat-b': 'temp' })
  })

  it('round-trips a set through the file', async () => {
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'temp')
    const raw = JSON.parse(readFileSync(orchestratorSessionModePath(), 'utf8')) as Record<
      string,
      unknown
    >
    expect(raw).toEqual({ 'chat-a': 'temp' })
    expect(readOrchestratorSessionModes()).toEqual({ 'chat-a': 'temp' })
  })

  it('keeps the first chat entry when a second chat is set', async () => {
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'repo')
    store.setOrchestratorSessionMode('chat-b', 'override')
    expect(store.getOrchestratorSessionModes()).toEqual({
      'chat-a': 'repo',
      'chat-b': 'override',
    })
    expect(readOrchestratorSessionModes()).toEqual({
      'chat-a': 'repo',
      'chat-b': 'override',
    })
  })

  it('refreshes the holder from the file, so later gets never re-read', async () => {
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'none')
    // The setter refreshes the holder, so removing the file changes nothing.
    rmSync(orchestratorSessionModePath())
    expect(store.getOrchestratorSessionMode('chat-a')).toBe('none')
  })

  it('re-sets one chat to a new mode in place', async () => {
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'repo')
    store.setOrchestratorSessionMode('chat-a', 'temp')
    expect(store.getOrchestratorSessionModes()).toEqual({ 'chat-a': 'temp' })
  })

  it('throws a TypeError naming the domain for an off-domain mode', async () => {
    const store = await loadStore()
    expect(() =>
      store.setOrchestratorSessionMode('chat-a', 'sideways' as OrchestratorSessionMode),
    ).toThrow(TypeError)
    expect(() =>
      store.setOrchestratorSessionMode('chat-a', 'sideways' as OrchestratorSessionMode),
    ).toThrow('mode must be none, repo, temp, or override')
    expect(() => store.setOrchestratorSessionMode('chat-a', 7 as unknown as OrchestratorSessionMode)).toThrow(
      TypeError,
    )
    expect(existsSync(orchestratorSessionModePath())).toBe(false)
  })

  it('throws a TypeError and stores nothing for an empty sessionId', async () => {
    const store = await loadStore()
    expect(() => store.setOrchestratorSessionMode('', 'temp')).toThrow(TypeError)
    expect(existsSync(orchestratorSessionModePath())).toBe(false)
  })

  it('evicts the oldest entries beyond the tracked cap', async () => {
    const store = await loadStore()
    for (let i = 0; i <= MAX_TRACKED_SESSION_MODES; i += 1) {
      store.setOrchestratorSessionMode(`chat-${i}`, 'repo')
    }
    const modes = store.getOrchestratorSessionModes()
    expect(Object.keys(modes)).toHaveLength(MAX_TRACKED_SESSION_MODES)
    expect(modes['chat-0']).toBeUndefined()
    expect(modes['chat-1']).toBe('repo')
    expect(modes[`chat-${MAX_TRACKED_SESSION_MODES}`]).toBe('repo')
  })

  it('treats a re-set as the newest entry when the cap evicts', async () => {
    const store = await loadStore()
    for (let i = 0; i < MAX_TRACKED_SESSION_MODES; i += 1) {
      store.setOrchestratorSessionMode(`chat-${i}`, 'repo')
    }
    // Re-setting the oldest chat moves it out of eviction reach, so the next
    // overflow drops the next-oldest key instead.
    store.setOrchestratorSessionMode('chat-0', 'temp')
    store.setOrchestratorSessionMode(`chat-${MAX_TRACKED_SESSION_MODES}`, 'repo')
    const modes = store.getOrchestratorSessionModes()
    expect(Object.keys(modes)).toHaveLength(MAX_TRACKED_SESSION_MODES)
    expect(modes['chat-0']).toBe('temp')
    expect(modes['chat-1']).toBeUndefined()
  })
})

describe('resolveOrchestratorSessionMode', () => {
  it('answers the configured mode for a never-picked chat and an absent id', async () => {
    seedConfigMode('override', '/seed/dir')
    const store = await loadStore()
    expect(store.resolveOrchestratorSessionMode('never-picked')).toBe('override')
    expect(store.resolveOrchestratorSessionMode(undefined)).toBe('override')
  })

  it('answers the file default repo mode when no config file exists', async () => {
    const store = await loadStore()
    expect(store.resolveOrchestratorSessionMode('chat-a')).toBe('repo')
    expect(store.resolveOrchestratorSessionMode(undefined)).toBe('repo')
  })

  it('lets one chat pick win while other chats keep the configured mode', async () => {
    seedConfigMode('override', '/seed/dir')
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'temp')
    expect(store.resolveOrchestratorSessionMode('chat-a')).toBe('temp')
    expect(store.resolveOrchestratorSessionMode('chat-b')).toBe('override')
    expect(store.resolveOrchestratorSessionMode(undefined)).toBe('override')
  })

  it('answers a stored none over the configured mode', async () => {
    seedConfigMode('override')
    const store = await loadStore()
    store.setOrchestratorSessionMode('chat-a', 'none')
    expect(store.resolveOrchestratorSessionMode('chat-a')).toBe(ORCHESTRATION_NONE)
  })
})

describe('withOrchestratorSessionMode', () => {
  // A holder-shaped view with a token-bearing prompt, a stored repo mode,
  // and a planted override, so each fold answer names the chat mode. The
  // token sits at the string end: repo expands to '.', and a trailing
  // sentence period would read like part of the directory.
  const config: EffectiveOrchestratorConfig = {
    prompt: 'Write to {{orchestration-dir}}',
    orchestrationDirMode: 'repo',
    orchestrationDirOverride: '/custom/orchestration',
    saved: true,
  }

  /** expand folds one chat mode into the view and resolves the dir token. */
  function expand(mode: OrchestratorSessionMode, override = config.orchestrationDirOverride) {
    return withOrchestrationTokens(
      config.prompt,
      withOrchestratorSessionMode({ ...config, orchestrationDirOverride: override }, mode),
    )
  }

  it('expands {{orchestration-dir}} from the chat mode', () => {
    expect(expand('repo')).toBe('Write to .')
    expect(expand('temp')).toBe(`Write to ${tmpdir()}`)
    expect(expand('override')).toBe('Write to /custom/orchestration')
    // A blank Override falls back to the temp dir through the fold too.
    expect(expand('override', '')).toBe(`Write to ${tmpdir()}`)
  })

  it('expands the commit rule from the chat mode too', () => {
    const expandRule = (mode: OrchestratorSessionMode) =>
      withOrchestrationTokens(
        '{{orchestration-commit-rule}}',
        withOrchestratorSessionMode(config, mode),
      )
    expect(expandRule('repo')).toBe(ORCHESTRATION_COMMIT_RULES['in-repo'])
    expect(expandRule('temp')).toBe(ORCHESTRATION_COMMIT_RULES['outside-repo'])
    expect(expandRule('override')).toBe(ORCHESTRATION_COMMIT_RULES['outside-repo'])
  })

  it('folds the mode in and keeps prompt and override untouched', () => {
    for (const mode of ORCHESTRATION_SESSION_MODES) {
      const view = withOrchestratorSessionMode(config, mode)
      expect(view.prompt).toBe(config.prompt)
      expect(view.orchestrationDirOverride).toBe('/custom/orchestration')
      if (mode !== ORCHESTRATION_NONE) {
        expect(view.orchestrationDirMode).toBe(mode)
      }
    }
  })

  it('keeps a well-formed view for none: the stored mode survives', () => {
    const view = withOrchestratorSessionMode(config, ORCHESTRATION_NONE)
    expect(view.orchestrationDirMode).toBe('repo')
    expect(ORCHESTRATION_DIR_MODES).toContain(view.orchestrationDirMode)
    expect(withOrchestrationTokens(config.prompt, view)).toBe('Write to .')
  })
})
