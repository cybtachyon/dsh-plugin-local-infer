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
/**
 * orchestratorConfigPath names the file this package owns. It sits in the
 * shared local-infer dir beside the ui config so one place holds everything
 * the plugin persists.
 */
export declare function orchestratorConfigPath(): string;
/**
 * ORCHESTRATION_DIR_MODES is the artifact-location domain: 'repo' writes the
 * plan artifacts in the repository, 'temp' writes them under the system temp
 * dir, and 'override' writes them under the user's override directory. The
 * domain is declared once; the resolvers, the routes, and the card binding
 * all read this array.
 */
export declare const ORCHESTRATION_DIR_MODES: readonly ["repo", "temp", "override"];
/** OrchestratorDirMode is one member of ORCHESTRATION_DIR_MODES. */
export type OrchestratorDirMode = (typeof ORCHESTRATION_DIR_MODES)[number];
/**
 * describeModeDomain joins a mode domain into the "a, b, or c" text a
 * validation rejection names, so every rejection states the list its own
 * domain array holds instead of a hand-copied one.
 */
export declare function describeModeDomain(modes: readonly string[]): string;
/**
 * ORCHESTRATION_DIR_IN_REPO is the literal the 'repo' mode expands to: the
 * workspace root the agent's tools already resolve against.
 */
export declare const ORCHESTRATION_DIR_IN_REPO = ".";
/**
 * ORCHESTRATION_COMMIT_RULES holds the two sentences the
 * {{orchestration-commit-rule}} prompt token expands to. The keys name the
 * rule, not the mode: 'temp' and 'override' share 'outside-repo'.
 */
export declare const ORCHESTRATION_COMMIT_RULES: Record<'in-repo' | 'outside-repo', string>;
/**
 * resolveOrchestrationDir maps a stored setting to the directory text the
 * prompt receives: 'repo' gets ORCHESTRATION_DIR_IN_REPO, 'temp' gets
 * tmpdir() read at call time (so a spec can point TMPDIR at a scratch dir),
 * and 'override' gets the override, or tmpdir() when it is blank. The
 * override arrives already trimmed (readOrchestratorConfig trims it, the
 * one place the field is trimmed), so no trimming happens here.
 * Pure: it resolves text and never touches the file system.
 */
export declare function resolveOrchestrationDir(config: StoredOrchestratorConfig): string;
/**
 * resolveOrchestrationCommitRule maps a stored setting to the commit-rule
 * sentence. Only mode 'repo' picks 'in-repo'; the mode decides, so an
 * Override the user pointed inside a repository still reads as outside
 * version control (TASK-000 Q4).
 */
export declare function resolveOrchestrationCommitRule(config: StoredOrchestratorConfig): string;
/**
 * ORCHESTRATION_TOKENS is the single source of truth for the prompt tokens
 * this package expands: each key is the literal as written in the prompt,
 * paired with the resolver computing its value, so a third token is one
 * row. The commit rule expands before the directory: only the directory
 * value can carry arbitrary user text, and each token expands in a single
 * pass, so a token literal inside a value is left as written.
 */
export declare const ORCHESTRATION_TOKENS: {
    readonly '{{orchestration-commit-rule}}': typeof resolveOrchestrationCommitRule;
    readonly '{{orchestration-dir}}': typeof resolveOrchestrationDir;
};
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
export declare function withOrchestrationTokens(prompt: string, config: StoredOrchestratorConfig): string;
/**
 * StoredOrchestratorConfig is the whole persisted shape: the saved prompt
 * (empty string carries "no saved prompt" so the holder falls back to the
 * shipped default), plus the orchestration artifact-location setting.
 */
export interface StoredOrchestratorConfig {
    prompt: string;
    orchestrationDirMode: OrchestratorDirMode;
    orchestrationDirOverride: string;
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
    saved: boolean;
}
/**
 * readOrchestratorConfig reads the saved settings through the file store: a
 * missing or broken file, or an off-type field, reads as that field's default
 * the way sanitizeStoredConfig describes.
 */
export declare function readOrchestratorConfig(): StoredOrchestratorConfig;
/**
 * writeOrchestratorConfig persists the settings through the file store,
 * creating the directory tree on first write the same way the ui config write
 * does. Only the three stored fields reach the file: a caller holding an
 * EffectiveOrchestratorConfig (structurally assignable here) must not persist
 * the holder's `saved` flag.
 */
export declare function writeOrchestratorConfig(config: StoredOrchestratorConfig): void;
/**
 * defaultOrchestratorPrompt returns the shipped prompt.md text read from the
 * package root. The URL hop is relative to this module, so src/ and lib/
 * depths both resolve one level up to the package root. The read is cached;
 * an unreadable file yields '' without throwing.
 */
export declare function defaultOrchestratorPrompt(): string;
/**
 * getOrchestratorConfig returns the effective config: the saved values with
 * the prompt resolved against the shipped default and the saved flag read
 * alongside. The first call reads the file once and caches, so neither the
 * system-prompt section nor the settings routes pay a per-call disk read;
 * every payload field comes from this one holder, so the routes never
 * answer two reads of the same file that disagree.
 */
export declare function getOrchestratorConfig(): EffectiveOrchestratorConfig;
/**
 * getOrchestratorPrompt returns the effective prompt: the saved value when a
 * non-empty one exists, otherwise the shipped default.
 */
export declare function getOrchestratorPrompt(): string;
/**
 * OrchestratorSettings is one save's partial change to the stored settings:
 * every field is optional and an absent field keeps its stored value, so a
 * client that has not learned a field cannot reset the user's choice.
 */
export interface OrchestratorSettings {
    prompt?: string | undefined;
    orchestrationDirMode?: OrchestratorDirMode | undefined;
    orchestrationDirOverride?: string | undefined;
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
export declare function setOrchestratorSettings(settings: OrchestratorSettings): void;
//# sourceMappingURL=config.d.ts.map
