# TASK-001: Persist the orchestration-dir setting in the orchestrator config store

`packages/orchestrator/src/config.ts` persists only `{ prompt }` today. Extend
the store with the artifact-location setting, keeping the existing
sanitize-on-read discipline (a by-hand edit never throws and never poisons the
injected prompt).

## Changes

- `packages/orchestrator/src/config.ts`
  - Declare the mode domain once, as the single source of truth every consumer
    reads: `export const ORCHESTRATION_DIR_MODES = ['repo', 'temp', 'override'] as const`
    and `export type OrchestratorDirMode = (typeof ORCHESTRATION_DIR_MODES)[number]`.
  - Extend `StoredOrchestratorConfig` with `orchestrationDirMode: OrchestratorDirMode`
    and `orchestrationDirOverride: string`.
  - `readOrchestratorConfig` sanitizes both new fields: a mode outside the
    domain or missing reads `'repo'`; a non-string or missing override reads `''`.
    Keep the existing prompt rule (a non-string reads `''`).
  - `writeOrchestratorConfig` persists all three fields.
  - Replace the single-value `effectivePrompt` holder with one holder of the
    effective stored config so the prompt and the new setting share one refresh
    path. Keep the exported surface the routes, the seam, and the tests use:
    `getOrchestratorPrompt`, `setOrchestratorPrompt`,
    `hasSavedOrchestratorPrompt`. Add `getOrchestratorConfig()` (the effective
    config: defaulted prompt, sanitized mode and override) and
    `setOrchestratorDirSettings(mode, override)` which persists through the one
    write and refreshes the holder.
  - Re-export the new names from `packages/orchestrator/src/index.ts` and keep
    the `export type` list complete.
- `packages/orchestrator/tests/orchestrator-config.spec.ts`
  - Keep every existing expectation working (the store shape gained defaults:
    `{ prompt: '', orchestrationDirMode: 'repo', orchestrationDirOverride: '' }`).
- `packages/orchestrator/lib/**`: regenerate with `pnpm build` (the emit is
  tracked). Unrelated `lib` churn the forced build leaves behind gets
  `node scripts/build-format.mjs`, not a commit.

## Definition of Done

- `pnpm test packages/orchestrator` is green.
- New specs cover: the defaults of a missing file; the round-trip of all three
  fields; an off-domain mode reading `'repo'`; a non-string override reading
  `''`; `setOrchestratorDirSettings` landing in the file and in
  `getOrchestratorConfig()` without a re-read.
- `pnpm typecheck` clean.

## Dependencies

None (first task). Constrains TASK-002, TASK-004, TASK-005, TASK-007.
