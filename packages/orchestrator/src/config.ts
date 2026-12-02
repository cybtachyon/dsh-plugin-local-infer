/**
 * The Orchestrator prompt store: the saved settings file under
 * ~/.dsh/local-infer/orchestrator.json, the shipped prompt.md default, and
 * the in-memory holder the system-prompt section and the settings routes
 * share. Every read sanitizes the file, so a by-hand edit never poisons the
 * injected prompt. The file mechanics (the path join, the sanitize-on-read
 * file, the holder) come from ./file-store.js, which the per-chat mode store
 * in ./session-mode.js reads the same way. Mirrors the sanitize-on-read
 * discipline of packages/ui/src/config.ts.
 * @module dsh-plugin-local-infer/orchestrator/config
 */

import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { defineHolder, defineJsonFile, jsonRecord, localInferFile } from './file-store.js'

/**
 * orchestratorConfigPath names the file this package owns. It sits in the
 * shared local-infer dir beside the ui config so one place holds everything
 * the plugin persists.
 */
export function orchestratorConfigPath(): string {
  return localInferFile('orchestrator.json')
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
 * describeModeDomain joins a mode domain into the "a, b, or c" text a
 * validation rejection names, so every rejection states the list its own
 * domain array holds instead of a hand-copied one.
 */
export function describeModeDomain(modes: readonly string[]): string {
  const head = modes.slice(0, -1)
  const last = modes.at(-1) ?? ''
  return head.length === 0 ? last : `${head.join(', ')}, or ${last}`
}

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
 * and 'override' gets the override, or tmpdir() when it is blank. The
 * override arrives already trimmed (readOrchestratorConfig trims it, the
 * one place the field is trimmed), so no trimming happens here.
 * Pure: it resolves text and never touches the file system.
 */
export function resolveOrchestrationDir(config: StoredOrchestratorConfig): string {
  switch (config.orchestrationDirMode) {
    case 'repo':
      return ORCHESTRATION_DIR_IN_REPO
    case 'temp':
      return tmpdir()
    case 'override':
      // Blank Override falls back to /tmp, the drop-down help text's rule.
      return config.orchestrationDirOverride === '' ? tmpdir() : config.orchestrationDirOverride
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
 * EffectiveOrchestratorConfig is the holder's view of the store: the three
 * stored fields with the prompt resolved against the shipped default, plus
 * the saved flag read in the same pass. The extension is the documented
 * difference from StoredOrchestratorConfig: a stored prompt carries the ''
 * sentinel for "no saved prompt", the effective prompt never carries the
 * sentinel, and saved records whether the sentinel was set.
 */
export interface EffectiveOrchestratorConfig extends StoredOrchestratorConfig {
  /** True when the file holds a saved prompt override (stored prompt !== ''). */
  saved: boolean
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
 * sanitizeStoredConfig maps any parsed file root into the stored shape. A
 * missing or unparsable file arrives as undefined, and every field falls back
 * to its own default (empty prompt, 'repo' mode, empty override), so a first
 * open, an older file that predates the directory fields, and a by-hand edit
 * all land on the defaults instead of throwing. These are the only defaults
 * the store has. The override is trimmed here, the one place the field is
 * trimmed, so the GET answer and the resolved directory can never disagree
 * about padding.
 */
function sanitizeStoredConfig(json: unknown): StoredOrchestratorConfig {
  const fields = jsonRecord(json)
  return {
    prompt: typeof fields.prompt === 'string' ? fields.prompt : '',
    orchestrationDirMode: sanitizeDirMode(fields.orchestrationDirMode),
    orchestrationDirOverride:
      typeof fields.orchestrationDirOverride === 'string'
        ? fields.orchestrationDirOverride.trim()
        : '',
  }
}

// The settings file this module owns: the sanitizer above is its whole type
// story, and the read, write, and path mechanics are the shared ones the
// per-chat mode store reads too.
const storedConfigFile = defineJsonFile<StoredOrchestratorConfig>({
  path: orchestratorConfigPath,
  sanitize: sanitizeStoredConfig,
})

/**
 * readOrchestratorConfig reads the saved settings through the file store: a
 * missing or broken file, or an off-type field, reads as that field's default
 * the way sanitizeStoredConfig describes.
 */
export function readOrchestratorConfig(): StoredOrchestratorConfig {
  return storedConfigFile.read()
}

/**
 * writeOrchestratorConfig persists the settings through the file store,
 * creating the directory tree on first write the same way the ui config write
 * does. Only the three stored fields reach the file: a caller holding an
 * EffectiveOrchestratorConfig (structurally assignable here) must not persist
 * the holder's `saved` flag.
 */
export function writeOrchestratorConfig(config: StoredOrchestratorConfig): void {
  storedConfigFile.write({
    prompt: config.prompt,
    orchestrationDirMode: config.orchestrationDirMode,
    orchestrationDirOverride: config.orchestrationDirOverride,
  })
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

// The effective config holder: the shared null-until-first-read holder over the
// stored file, with each stored config resolved by toEffectiveConfig. One
// holder so the prompt and the directory setting share the refresh path.
const effectiveConfig = defineHolder<EffectiveOrchestratorConfig>(() =>
  toEffectiveConfig(storedConfigFile.read()),
)

/**
 * getOrchestratorConfig returns the effective config: the saved values with
 * the prompt resolved against the shipped default and the saved flag read
 * alongside. The first call reads the file once and caches, so neither the
 * system-prompt section nor the settings routes pay a per-call disk read;
 * every payload field comes from this one holder, so the routes never
 * answer two reads of the same file that disagree.
 */
export function getOrchestratorConfig(): EffectiveOrchestratorConfig {
  return effectiveConfig.get()
}

/**
 * getOrchestratorPrompt returns the effective prompt: the saved value when a
 * non-empty one exists, otherwise the shipped default.
 */
export function getOrchestratorPrompt(): string {
  return getOrchestratorConfig().prompt
}

/**
 * OrchestratorSettings is one save's partial change to the stored settings:
 * every field is optional and an absent field keeps its stored value, so a
 * client that has not learned a field cannot reset the user's choice.
 */
export interface OrchestratorSettings {
  prompt?: string | undefined
  orchestrationDirMode?: OrchestratorDirMode | undefined
  orchestrationDirOverride?: string | undefined
}

/**
 * setOrchestratorSettings persists one save through a single
 * read-merge-write and refreshes the holder, so the injected section and
 * the routes answer the new values without another file read. Two distinct
 * empty-string rules ride along: an empty prompt is the store's "no saved
 * prompt" sentinel and the holder falls back to the shipped default, while
 * a blank override is an ordinary value that makes override mode resolve to
 * the temp dir.
 */
export function setOrchestratorSettings(settings: OrchestratorSettings): void {
  const stored = storedConfigFile.read()
  storedConfigFile.write({
    prompt: settings.prompt ?? stored.prompt,
    orchestrationDirMode: settings.orchestrationDirMode ?? stored.orchestrationDirMode,
    orchestrationDirOverride: settings.orchestrationDirOverride ?? stored.orchestrationDirOverride,
  })
  effectiveConfig.refresh() // re-reads the file, so a sanitizer rewrite never leaves the holder ahead of it
}

/**
 * toEffectiveConfig resolves one stored config for the holder: an empty
 * saved prompt reads as the shipped default and saved records whether that
 * sentinel was set; the mode and override are already sanitized by the read.
 */
function toEffectiveConfig(stored: StoredOrchestratorConfig): EffectiveOrchestratorConfig {
  // The stored '' is the "no saved prompt" sentinel; it never reaches the
  // effective prompt.
  const saved = stored.prompt !== ''
  return {
    prompt: saved ? stored.prompt : defaultOrchestratorPrompt(),
    saved,
    orchestrationDirMode: stored.orchestrationDirMode,
    orchestrationDirOverride: stored.orchestrationDirOverride,
  }
}
