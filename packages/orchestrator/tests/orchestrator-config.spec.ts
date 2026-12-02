/**
 * The Orchestrator prompt store tests: saved-file persistence of the prompt
 * and the orchestration-dir setting, the pure dir and commit-rule resolvers,
 * the shipped prompt.md default resolved from both the source depth and the
 * emitted lib/ depth, and the effective-config holder. os.homedir() keys the
 * saved file, so each test points HOME at a scratch dir and never touches
 * the real one.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ORCHESTRATION_COMMIT_RULES,
  ORCHESTRATION_DIR_IN_REPO,
  orchestratorConfigPath,
  readOrchestratorConfig,
  resolveOrchestrationCommitRule,
  resolveOrchestrationDir,
  writeOrchestratorConfig,
} from '../src/config.ts'
import type { OrchestratorDirMode, StoredOrchestratorConfig } from '../src/config.ts'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const promptPath = join(packageRoot, 'prompt.md')
const libConfigEntry = join(packageRoot, 'lib/config.js')

/** storedConfig builds a whole stored row for the resolvers; the prompt
 * field is blank because no resolver reads it. */
function storedConfig(
  orchestrationDirMode: OrchestratorDirMode,
  orchestrationDirOverride = '',
): StoredOrchestratorConfig {
  return { prompt: '', orchestrationDirMode, orchestrationDirOverride }
}

/**
 * ensureBuilt runs an incremental tsc -b when the orchestrator lib/ is
 * absent, so the emitted-depth tests work on a fresh checkout where pnpm
 * build has not run yet.
 */
function ensureBuilt(): void {
  if (existsSync(libConfigEntry)) return
  const repoRoot = resolve(packageRoot, '..', '..')
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
  execFileSync(process.execPath, [tsc, '-b', repoRoot], { stdio: 'inherit' })
}

/**
 * strayCopy writes one emitted lib module into `dir` plus every sibling lib
 * module it imports by a relative './name.js' specifier, each with its
 * sourcemap pointer stripped so vite does not chase a map beside the copy.
 * The copy is the whole module graph a bare `import` of it needs, so the
 * stray-depth test keeps working as the package gains internal modules.
 */
function strayCopy(dir: string, moduleName: string): void {
  const source = readFileSync(join(packageRoot, 'lib', moduleName), 'utf8').replace(
    /^\/\/# sourceMappingURL=.*$/m,
    '',
  )
  writeFileSync(join(dir, moduleName), source)
  for (const match of source.matchAll(/from '(\.\/[^']+\.js)'/g)) {
    const sibling = match[1]?.slice(2)
    if (sibling !== undefined && !existsSync(join(dir, sibling))) {
      strayCopy(dir, sibling)
    }
  }
}

/**
 * loadStore returns a fresh copy of the store module so each holder test
 * starts with an empty effective-prompt cache.
 */
async function loadStore(): Promise<typeof import('../src/config.ts')> {
  vi.resetModules()
  return import('../src/config.ts')
}

beforeAll(ensureBuilt)

let home: string

beforeEach(() => {
  // readOrchestratorConfig and writeOrchestratorConfig key the file on
  // homedir(); HOME covers POSIX and USERPROFILE covers Windows.
  home = mkdtempSync(join(tmpdir(), 'orchestrator-config-'))
  process.env.HOME = home
  process.env.USERPROFILE = home
})

afterEach(() => {
  rmSync(home, { recursive: true, force: true })
})

describe('orchestrator config persistence', () => {
  it('reads a missing file as all defaults', () => {
    expect(readOrchestratorConfig()).toEqual({
      prompt: '',
      orchestrationDirMode: 'repo',
      orchestrationDirOverride: '',
    })
  })

  it('round-trips all three fields through the file', () => {
    writeOrchestratorConfig({
      prompt: 'first line\nsecond line',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    const raw = JSON.parse(readFileSync(orchestratorConfigPath(), 'utf8')) as Record<
      string,
      unknown
    >
    expect(raw).toEqual({
      prompt: 'first line\nsecond line',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    expect(readOrchestratorConfig()).toEqual({
      prompt: 'first line\nsecond line',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
  })

  it('falls back to no saved prompt on a broken file or an off-type field', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{not json')
    expect(readOrchestratorConfig().prompt).toBe('')
    writeFileSync(path, '{"prompt": 7}')
    expect(readOrchestratorConfig().prompt).toBe('')
    writeFileSync(path, 'null')
    expect(readOrchestratorConfig().prompt).toBe('')
  })

  it('reads every field default from a broken file', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{not json')
    expect(readOrchestratorConfig()).toEqual({
      prompt: '',
      orchestrationDirMode: 'repo',
      orchestrationDirOverride: '',
    })
    // A file that parses but is not an object is a by-hand edit too, and
    // reads the same all-defaults answer.
    for (const root of ['null', '7', '"text"', '["repo"]', '{"prompt": 7}']) {
      writeFileSync(path, root)
      expect(readOrchestratorConfig()).toEqual({
        prompt: '',
        orchestrationDirMode: 'repo',
        orchestrationDirOverride: '',
      })
    }
  })

  it('reads a file that predates the dir fields with the dir defaults', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{"prompt": "older save"}')
    expect(readOrchestratorConfig()).toEqual({
      prompt: 'older save',
      orchestrationDirMode: 'repo',
      orchestrationDirOverride: '',
    })
  })

  it('reads an off-domain mode as repo', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{"orchestrationDirMode": "nowhere"}')
    expect(readOrchestratorConfig().orchestrationDirMode).toBe('repo')
    writeFileSync(path, '{"orchestrationDirMode": 7}')
    expect(readOrchestratorConfig().orchestrationDirMode).toBe('repo')
    writeFileSync(path, '{"orchestrationDirMode": null}')
    expect(readOrchestratorConfig().orchestrationDirMode).toBe('repo')
  })

  it('reads a non-string override as the empty string', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{"orchestrationDirOverride": 7}')
    expect(readOrchestratorConfig().orchestrationDirOverride).toBe('')
    writeFileSync(path, '{"orchestrationDirOverride": {"a": 1}}')
    expect(readOrchestratorConfig().orchestrationDirOverride).toBe('')
  })

  it('reads the override trimmed, the one place the field is trimmed', () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{"orchestrationDirOverride": "  /srv/plans  "}')
    expect(readOrchestratorConfig().orchestrationDirOverride).toBe('/srv/plans')
    writeFileSync(path, '{"orchestrationDirOverride": "   "}')
    expect(readOrchestratorConfig().orchestrationDirOverride).toBe('')
  })
})

describe('resolveOrchestrationDir', () => {
  it('maps repo mode to the in-repo literal, ignoring a set override', () => {
    expect(ORCHESTRATION_DIR_IN_REPO).toBe('.')
    expect(resolveOrchestrationDir(storedConfig('repo'))).toBe('.')
    expect(resolveOrchestrationDir(storedConfig('repo', '/srv/plans'))).toBe('.')
  })

  it('maps temp mode to the OS temp dir', () => {
    expect(resolveOrchestrationDir(storedConfig('temp'))).toBe(tmpdir())
  })

  it('maps override mode to the override it is given', () => {
    // The read sanitizer trims (pinned in the persistence block), so the
    // resolver takes the stored text as-is.
    expect(resolveOrchestrationDir(storedConfig('override', '/srv/plans'))).toBe(
      '/srv/plans',
    )
  })

  it('falls back to the temp dir when the override is blank', () => {
    expect(resolveOrchestrationDir(storedConfig('override', ''))).toBe(tmpdir())
  })

  it('reads the temp dir at call time, honoring TMPDIR when the platform does', () => {
    // win32 os.tmpdir() ignores TMPDIR, so the assertion follows what the
    // platform itself answers instead of pinning POSIX behavior everywhere.
    const scratch = join(home, 'tmp-scratch')
    const before = tmpdir()
    const savedTmpdir = process.env.TMPDIR
    try {
      process.env.TMPDIR = scratch
      const expected = process.platform === 'win32' ? before : scratch
      expect(resolveOrchestrationDir(storedConfig('temp'))).toBe(expected)
      expect(resolveOrchestrationDir(storedConfig('override', ''))).toBe(expected)
    } finally {
      if (savedTmpdir === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = savedTmpdir
    }
  })

  it('creates nothing on disk while resolving an override path', () => {
    const target = join(home, 'plans-not-made')
    expect(resolveOrchestrationDir(storedConfig('override', target))).toBe(target)
    expect(existsSync(target)).toBe(false)
  })
})

describe('resolveOrchestrationCommitRule', () => {
  it('picks the in-repo sentence for repo mode', () => {
    expect(ORCHESTRATION_COMMIT_RULES['in-repo']).toBe(
      'Commit them to repository version control.',
    )
    expect(resolveOrchestrationCommitRule(storedConfig('repo', '/srv/plans'))).toBe(
      'Commit them to repository version control.',
    )
  })

  it('picks the outside-repo sentence for temp and override modes', () => {
    const outside =
      'Leave them out of version control: they live outside the repository.'
    expect(ORCHESTRATION_COMMIT_RULES['outside-repo']).toBe(outside)
    expect(resolveOrchestrationCommitRule(storedConfig('temp'))).toBe(outside)
    expect(resolveOrchestrationCommitRule(storedConfig('override', '/srv/plans'))).toBe(outside)
    expect(resolveOrchestrationCommitRule(storedConfig('override', ''))).toBe(outside)
  })

  it('lets mode decide for an override pointed inside a repository', () => {
    expect(
      resolveOrchestrationCommitRule(storedConfig('override', '/home/me/project/docs')),
    ).toBe(ORCHESTRATION_COMMIT_RULES['outside-repo'])
  })
})

describe('effective prompt holder', () => {
  it('uses the shipped prompt.md while nothing is saved', async () => {
    const store = await loadStore()
    expect(store.getOrchestratorPrompt()).toBe(readFileSync(promptPath, 'utf8'))
    expect(existsSync(orchestratorConfigPath())).toBe(false)
  })

  it('persists and refreshes on set', async () => {
    const store = await loadStore()
    store.setOrchestratorSettings({ prompt: 'edited prompt' })
    const raw = JSON.parse(readFileSync(orchestratorConfigPath(), 'utf8')) as { prompt?: unknown }
    expect(raw.prompt).toBe('edited prompt')
    expect(store.getOrchestratorPrompt()).toBe('edited prompt')
    expect(store.getOrchestratorConfig().saved).toBe(true)
    expect(readOrchestratorConfig().prompt).toBe('edited prompt')
  })

  it('reads a saved prompt from the file on the first get', async () => {
    writeOrchestratorConfig({
      prompt: 'saved before mount',
      orchestrationDirMode: 'repo',
      orchestrationDirOverride: '',
    })
    const store = await loadStore()
    expect(store.getOrchestratorPrompt()).toBe('saved before mount')
  })

  it('falls back to the shipped default when the save is empty', async () => {
    const store = await loadStore()
    store.setOrchestratorSettings({ prompt: '' })
    expect(store.getOrchestratorPrompt()).toBe(readFileSync(promptPath, 'utf8'))
    expect(store.getOrchestratorConfig().saved).toBe(false)
  })
})

describe('effective config holder', () => {
  it('answers the defaults on a fresh store', async () => {
    const store = await loadStore()
    expect(store.getOrchestratorConfig()).toEqual({
      prompt: readFileSync(promptPath, 'utf8'),
      saved: false,
      orchestrationDirMode: 'repo',
      orchestrationDirOverride: '',
    })
  })

  it('sanitizes a by-hand file into the holder', async () => {
    const path = orchestratorConfigPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, '{"orchestrationDirMode": "sideways", "orchestrationDirOverride": 9}')
    const store = await loadStore()
    expect(store.getOrchestratorConfig().orchestrationDirMode).toBe('repo')
    expect(store.getOrchestratorConfig().orchestrationDirOverride).toBe('')
  })

  it('carries a stored mode and override into the holder on the first get', async () => {
    writeOrchestratorConfig({
      prompt: '',
      orchestrationDirMode: 'temp',
      orchestrationDirOverride: '/srv/plans',
    })
    const store = await loadStore()
    expect(store.getOrchestratorConfig()).toEqual({
      prompt: readFileSync(promptPath, 'utf8'),
      saved: false,
      orchestrationDirMode: 'temp',
      orchestrationDirOverride: '/srv/plans',
    })
  })

  it('persists dir settings to the file and the holder without a re-read', async () => {
    const store = await loadStore()
    store.setOrchestratorSettings({
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    const raw = JSON.parse(readFileSync(orchestratorConfigPath(), 'utf8')) as Record<
      string,
      unknown
    >
    expect(raw.orchestrationDirMode).toBe('override')
    expect(raw.orchestrationDirOverride).toBe('/srv/plans')
    // The setter refreshes the holder, so later gets never touch the file.
    rmSync(orchestratorConfigPath())
    expect(store.getOrchestratorConfig().orchestrationDirMode).toBe('override')
    expect(store.getOrchestratorConfig().orchestrationDirOverride).toBe('/srv/plans')
  })

  it('keeps the saved prompt when saving dir settings', async () => {
    const store = await loadStore()
    store.setOrchestratorSettings({ prompt: 'keep me' })
    store.setOrchestratorSettings({ orchestrationDirMode: 'temp', orchestrationDirOverride: '' })
    expect(readOrchestratorConfig().prompt).toBe('keep me')
    expect(store.getOrchestratorPrompt()).toBe('keep me')
    expect(store.getOrchestratorConfig().orchestrationDirMode).toBe('temp')
  })

  it('keeps the stored dir setting when saving the prompt', async () => {
    writeOrchestratorConfig({
      prompt: '',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    const store = await loadStore()
    store.setOrchestratorSettings({ prompt: 'new prompt' })
    expect(readOrchestratorConfig()).toEqual({
      prompt: 'new prompt',
      orchestrationDirMode: 'override',
      orchestrationDirOverride: '/srv/plans',
    })
    expect(store.getOrchestratorConfig().orchestrationDirOverride).toBe('/srv/plans')
  })
})

describe('defaultOrchestratorPrompt', () => {
  it('resolves the package prompt.md from the source depth', async () => {
    const store = await loadStore()
    const expected = readFileSync(promptPath, 'utf8')
    expect(store.defaultOrchestratorPrompt()).toBe(expected)
    // The read is cached: the second call returns the same text.
    expect(store.defaultOrchestratorPrompt()).toBe(expected)
  })

  it('resolves the package prompt.md from the emitted lib entry', async () => {
    const emitted = await import('../lib/index.js')
    expect(emitted.defaultOrchestratorPrompt()).toBe(readFileSync(promptPath, 'utf8'))
  })

  it('yields the empty string when prompt.md is unreadable', async () => {
    // A package copy one dir deep has no ../prompt.md beside it, exercising
    // the no-throw fallback from a foreign depth.
    const scratch = mkdtempSync(join(tmpdir(), 'orchestrator-stray-'))
    const strayDir = join(scratch, 'pkg')
    mkdirSync(strayDir)
    strayCopy(strayDir, 'config.js')
    const stray = await import(pathToFileURL(join(strayDir, 'config.js')).href)
    expect(stray.defaultOrchestratorPrompt()).toBe('')
    rmSync(scratch, { recursive: true, force: true })
  })
})
