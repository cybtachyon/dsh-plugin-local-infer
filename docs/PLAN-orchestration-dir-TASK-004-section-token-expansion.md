# TASK-004: Expand the orchestration tokens in the injected prompt section

The prompt section registers with `interpolate: false` because the prompt is
user-editable text and a stray `{{var}}` must stay literal. So the package owns
the expansion of the two tokens it defines: `{{orchestration-dir}}` and
`{{orchestration-commit-rule}}`, applied to whatever text is effective (the
saved prompt or the shipped default).

## Changes

- `packages/orchestrator/src/config.ts`
  - Declare the token map as the single source of truth, keyed by the literal
    token text:

      ```ts
      export const ORCHESTRATION_TOKENS = {
        '{{orchestration-dir}}': resolveOrchestrationDir,
        '{{orchestration-commit-rule}}': resolveOrchestrationCommitRule,
      } as const
      ```

    The shape is the package's choice as long as one table pairs each literal
    with its resolver, so adding a third token is one row.
  - `export function withOrchestrationTokens(prompt: string, config: StoredOrchestratorConfig): string`
    replaces every occurrence of each token literal with its resolved value.
    Split on the literal and rejoin, never a regular expression (the tokens
    carry braces a pattern must escape) and never a recursive pass: a resolved
    value that itself contains a token literal stays as written.
  - Export it from `packages/orchestrator/src/index.ts`.
- `packages/orchestrator/src/index.ts`
  - The section's `text` provider returns
    `withOrchestrationTokens(getOrchestratorPrompt(), getOrchestratorConfig())`
    for a primary assembly and `''` otherwise, exactly as it does today.
  - Keep `interpolate: false`; the comment above it now names the two tokens the
    package expands, so the flag still means "dsh-system-prompt interpolates
    nothing here".
- `packages/orchestrator/tests/orchestrator-seam.spec.ts`
  - The specs that compare an assembly to the shipped `prompt.md` verbatim
    compare against the shipped text with both tokens expanded, the expansion
    computed in the spec (`split`/`join` on the literals with `.` and the
    In-Repo commit sentence), not imported from the module under test.

## Definition of Done

- Specs prove: no `{{orchestration-dir}}` or `{{orchestration-commit-rule}}`
  literal survives in a default assembly's text; the directory reads `.` and the
  commit rule reads the In-Repo sentence for the default mode;
  `{{1OR2WORD-SLUG}}`, `{{SHORT-DESC-SLUG}}`, and `{{N}}` survive untouched; a
  `setOrchestratorDirSettings('temp', '')` between assemblies changes both
  expansions in the next assembly with no restart; a token that appears twice in
  the text expands in both places; and an override path containing
  `{{orchestration-dir}}` is not re-expanded.
- `pnpm test packages/orchestrator` and `pnpm typecheck` are clean, including
  the seam comparisons TASK-003 left failing.

## Dependencies

TASK-001, TASK-002, TASK-003. Gates TASK-005's payload expectations.
