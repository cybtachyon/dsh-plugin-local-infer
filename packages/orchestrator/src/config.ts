/**
 * The Orchestrator prompt store: the saved settings file under
 * ~/.dsh/local-infer/orchestrator.json, the shipped prompt.md default, and
 * the in-memory holder the system-prompt section and the settings routes
 * share. Every read sanitizes the file, so a by-hand edit never poisons the
 * injected prompt. Mirrors the sanitize-on-read discipline of
 * packages/ui/src/config.ts.
 * @module dsh-plugin-local-infer/orchestrator/config
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

/**
 * orchestratorConfigPath names the file this package owns. It sits in the
 * shared local-infer dir beside the ui config so one place holds everything
 * the plugin persists.
 */
export function orchestratorConfigPath(): string {
  return join(homedir(), '.dsh', 'local-infer', 'orchestrator.json')
}

/**
 * ORCHESTRATION_DIR_MODES is the artifact-location domain: 'repo' writes the
 * plan artifacts in the repository, 'temp' writes them under the system temp
 * dir, and 'override' writes them under the user's override directory. The
 * domain is declared once; the resolvers, the routes, and the card binding
 * all read this array.
 */
export const ORCHESTRATION_DIR_MODES = ['repo', 'temp', 'override'] as const

/** OrchestratorDirMode is one member of ORCHESTRATION_DIR_MODES. */
export type OrchestratorDirMode = (typeof ORCHESTRATION_DIR_MODES)[number]

/**
 * ORCHESTRATION_DIR_IN_REPO is the literal the 'repo' mode expands to: the
 * workspace root the agent's tools already resolve against.
 */
export const ORCHESTRATION_DIR_IN_REPO = '.'

/**
 * ORCHESTRATION_COMMIT_RULES holds the two sentences the
 * {{orchestration-commit-rule}} prompt token expands to. The keys name the
 * rule, not the mode: 'temp' and 'override' share 'outside-repo'.
 */
export const ORCHESTRATION_COMMIT_RULES: Record<'in-repo' | 'outside-repo', string> = {
  'in-repo': 'Commit them to repository version control.',
  'outside-repo':
    'Leave them out of version control: they live outside the repository.',
}

/**
 * resolveOrchestrationDir maps a stored setting to the directory text the
 * prompt receives: 'repo' gets ORCHESTRATION_DIR_IN_REPO, 'temp' gets
 * tmpdir() read at call time (so a spec can point TMPDIR at a scratch dir),
 * and 'override' gets the trimmed override, or tmpdir() when it is blank.
 * Pure: it resolves text and never touches the file system.
 */
export function resolveOrchestrationDir(config: StoredOrchestratorConfig): string {
  switch (config.orchestrationDirMode) {
    case 'repo':
      return ORCHESTRATION_DIR_IN_REPO
    case 'temp':
      return tmpdir()
    case 'override': {
      const dir = config.orchestrationDirOverride.trim()
      // Blank Override falls back to /tmp, the drop-down help text's rule.
      return dir === '' ? tmpdir() : dir
    }
  }
}

/**
 * resolveOrchestrationCommitRule maps a stored setting to the commit-rule
 * sentence. Only mode 'repo' picks 'in-repo'; the mode decides, so an
 * Override the user pointed inside a repository still reads as outside
 * version control (TASK-000 Q4).
 */
export function resolveOrchestrationCommitRule(config: StoredOrchestratorConfig): string {
  return config.orchestrationDirMode === 'repo'
    ? ORCHESTRATION_COMMIT_RULES['in-repo']
    : ORCHESTRATION_COMMIT_RULES['outside-repo']
}

/**
 * ORCHESTRATION_TOKENS is the single source of truth for the prompt tokens
 * this package expands: each key is the literal as written in the prompt,
 * paired with the resolver computing its value, so a third token is one
 * row. The commit rule expands before the directory: only the directory
 * value can carry arbitrary user text, and each token expands in a single
 * pass, so a token literal inside a value is left as written.
 */
export const ORCHESTRATION_TOKENS = {
  '{{orchestration-commit-rule}}': resolveOrchestrationCommitRule,
  '{{orchestration-dir}}': resolveOrchestrationDir,
} as const

/**
 * withOrchestrationTokens returns prompt with every occurrence of each
 * token literal in ORCHESTRATION_TOKENS replaced by its resolved value.
 * Applied to the effective prompt when the system-prompt section is
 * assembled; the saved text and the routes keep the tokens unexpanded.
 * Each token is split on the literal and rejoined once, never a regular
 * expression (the literals carry braces a pattern would escape) and never
 * a recursive pass, so a resolved value that itself contains a token
 * literal stays as written.
 */
export function withOrchestrationTokens(
  prompt: string,
  config: StoredOrchestratorConfig,
): string {
  let expanded = prompt
  for (const [token, resolveValue] of Object.entries(ORCHESTRATION_TOKENS)) {
    expanded = expanded.split(token).join(resolveValue(config))
  }
  return expanded
}

/**
 * StoredOrchestratorConfig is the whole persisted shape: the saved prompt
 * (empty string carries "no saved prompt" so the holder falls back to the
 * shipped default), plus the orchestration artifact-location setting.
 */
export interface StoredOrchestratorConfig {
  prompt: string
  orchestrationDirMode: OrchestratorDirMode
  orchestrationDirOverride: string
}

/**
 * EffectiveOrchestratorConfig is the holder's view of the store: the prompt
 * resolved against the shipped default, with the mode and override carried
 * through the read sanitizer.
 */
export interface EffectiveOrchestratorConfig {
  prompt: string
  orchestrationDirMode: OrchestratorDirMode
  orchestrationDirOverride: string
}

/** defaultStoredConfig answers a missing or broken file: defaults for all
 * three fields, 'repo' mode leading. */
function defaultStoredConfig(): StoredOrchestratorConfig {
  return { prompt: '', orchestrationDirMode: 'repo', orchestrationDirOverride: '' }
}

/**
 * sanitizeDirMode maps a read value into the domain: an off-domain or
 * missing value reads 'repo', the mode that keeps the shipped behavior.
 */
function sanitizeDirMode(value: unknown): OrchestratorDirMode {
  return ORCHESTRATION_DIR_MODES.includes(value as OrchestratorDirMode)
    ? (value as OrchestratorDirMode)
    : 'repo'
}

/**
 * readOrchestratorConfig reads the saved settings. A missing or broken file,
 * or an off-type field, reads as that field's default (empty prompt, 'repo'
 * mode, empty override), so a first open, an older file that predates the
 * directory fields, and a by-hand edit all land on the defaults instead of
 * throwing.
 */
export function readOrchestratorConfig(): StoredOrchestratorConfig {
  const path = orchestratorConfigPath()
  if (!existsSync(path)) {
    return defaultStoredConfig()
  }
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as {
      prompt?: unknown
      orchestrationDirMode?: unknown
      orchestrationDirOverride?: unknown
    }
    return {
      prompt: typeof parsed.prompt === 'string' ? parsed.prompt : '',
      orchestrationDirMode: sanitizeDirMode(parsed.orchestrationDirMode),
      orchestrationDirOverride:
        typeof parsed.orchestrationDirOverride === 'string'
          ? parsed.orchestrationDirOverride
          : '',
    }
  } catch {
    return defaultStoredConfig()
  }
}

/**
 * writeOrchestratorConfig persists all three fields, creating the directory
 * tree on first write the same way the ui config write does.
 */
export function writeOrchestratorConfig(config: StoredOrchestratorConfig): void {
  const path = orchestratorConfigPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(
    path,
    JSON.stringify(
      {
        prompt: config.prompt,
        orchestrationDirMode: config.orchestrationDirMode,
        orchestrationDirOverride: config.orchestrationDirOverride,
      },
      null,
      2,
    ),
  )
}

// Cache of the shipped prompt.md text: the file never changes while the
// process runs, so only a successful read is kept and a failed read retries
// on the next call instead of locking in the empty fallback.
let defaultPromptCache: string | undefined

/**
 * defaultOrchestratorPrompt returns the shipped prompt.md text read from the
 * package root. The URL hop is relative to this module, so src/ and lib/
 * depths both resolve one level up to the package root. The read is cached;
 * an unreadable file yields '' without throwing.
 */
export function defaultOrchestratorPrompt(): string {
  if (defaultPromptCache === undefined) {
    try {
      defaultPromptCache = readFileSync(new URL('../prompt.md', import.meta.url), 'utf8')
    } catch {
      return ''
    }
  }
  return defaultPromptCache
}

// The effective config holder: null until the first read refreshes it from
// the file, then the effective values until a setter persists new ones. One
// holder so the prompt and the directory setting share the refresh path.
let effectiveConfig: EffectiveOrchestratorConfig | null = null

/**
 * getOrchestratorConfig returns the effective config: the saved values with
 * the prompt resolved against the shipped default. The first call reads the
 * file once and caches, so the system-prompt section pays no per-message
 * disk read.
 */
export function getOrchestratorConfig(): EffectiveOrchestratorConfig {
  if (effectiveConfig === null) {
    effectiveConfig = toEffectiveConfig(readOrchestratorConfig())
  }
  return effectiveConfig
}

/**
 * getOrchestratorPrompt returns the effective prompt: the saved value when a
 * non-empty one exists, otherwise the shipped default.
 */
export function getOrchestratorPrompt(): string {
  return getOrchestratorConfig().prompt
}

/**
 * setOrchestratorPrompt persists the prompt over the current stored settings
 * and refreshes the holder, so the injected section picks the new text up
 * without another file read. An empty save means "no saved prompt" and falls
 * back to the default.
 */
export function setOrchestratorPrompt(prompt: string): void {
  writeOrchestratorConfig({ ...readOrchestratorConfig(), prompt })
  refreshEffectiveConfig()
}

/**
 * setOrchestratorDirSettings persists the artifact-location setting over the
 * current stored prompt and refreshes the holder, so getOrchestratorConfig
 * answers the new values without another file read.
 */
export function setOrchestratorDirSettings(
  mode: OrchestratorDirMode,
  override: string,
): void {
  writeOrchestratorConfig({
    ...readOrchestratorConfig(),
    orchestrationDirMode: mode,
    orchestrationDirOverride: override,
  })
  refreshEffectiveConfig()
}

/**
 * hasSavedOrchestratorPrompt reports whether the file holds a saved prompt
 * override. The empty string is the store's sentinel for "no saved prompt",
 * so the settings routes read the flag through here instead of re-deriving
 * the sentinel rule the holder already applies.
 */
export function hasSavedOrchestratorPrompt(): boolean {
  return readOrchestratorConfig().prompt !== ''
}

/**
 * refreshEffectiveConfig re-reads the file through the sanitizer and installs
 * the result in the holder. Refreshing from the file (not the setter
 * arguments) keeps the holder equal to what any later read returns, even for
 * a value the sanitizer would rewrite.
 */
function refreshEffectiveConfig(): void {
  effectiveConfig = toEffectiveConfig(readOrchestratorConfig())
}

/**
 * toEffectiveConfig resolves one stored config for the holder: an empty
 * saved prompt reads as the shipped default; the mode and override are
 * already sanitized by the read.
 */
function toEffectiveConfig(stored: StoredOrchestratorConfig): EffectiveOrchestratorConfig {
  return {
    prompt: stored.prompt === '' ? defaultOrchestratorPrompt() : stored.prompt,
    orchestrationDirMode: stored.orchestrationDirMode,
    orchestrationDirOverride: stored.orchestrationDirOverride,
  }
}
