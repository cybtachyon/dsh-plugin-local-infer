# TASK-002: Resolve the orchestration directory and commit rule from the setting

Add the pure functions that turn the stored setting into the text the prompt
receives. Every consumer (the prompt-section expansion in TASK-004 and the
settings routes in TASK-005) reads these functions, so the fallback rules have
one home. Decisions from
[TASK-000](PLAN-orchestration-dir-TASK-000-questionnaire.md): In-Repo renders
`.`, temp renders `os.tmpdir()`, and the commit rule is decided by mode, not by
a filesystem probe.

## Changes

- `packages/orchestrator/src/config.ts`
  - `export const ORCHESTRATION_DIR_IN_REPO = '.'`
    The literal the `repo` mode expands to: the workspace root the agent's tools
    already resolve against.
  - `export function resolveOrchestrationDir(config: StoredOrchestratorConfig): string`
    maps the mode:
    - `repo`: `ORCHESTRATION_DIR_IN_REPO`.
    - `temp`: `tmpdir()` from `node:os`, read at call time so a spec can point
      `TMPDIR` at a scratch dir.
    - `override`: `config.orchestrationDirOverride.trim()`; when that is empty,
      `tmpdir()` (the drop-down help text states this fallback).
    Never a file-system effect: the function resolves text, it never creates a
    directory.
  - `export const ORCHESTRATION_COMMIT_RULES: Record<'in-repo' | 'outside-repo', string>`
    holding the two sentences verbatim:
    - `in-repo`: `Commit them to repository version control.`
    - `outside-repo`: `Leave them out of version control: they live outside the repository.`
  - `export function resolveOrchestrationCommitRule(config: StoredOrchestratorConfig): string`
    returns `in-repo` for mode `repo` and `outside-repo` otherwise. The mode
    decides, so an Override the user pointed inside a repo still reads as
    outside version control.
  - Export all four names from `packages/orchestrator/src/index.ts`.
- `packages/orchestrator/tests/orchestrator-config.spec.ts`
  - Spec groups for the two resolvers.

## Definition of Done

- Specs cover: all three modes of `resolveOrchestrationDir`; the blank and
  whitespace-only Override falling back to `tmpdir()`; a padded Override
  arriving trimmed; `resolveOrchestrationCommitRule` for each mode; and that a
  temp resolution follows `process.env.TMPDIR` when the platform honors it.
- Both resolvers are pure: no `mkdirSync`, no `existsSync`, no throw.
- `pnpm test packages/orchestrator` and `pnpm typecheck` are clean.

## Dependencies

TASK-001, TASK-000 (Q1, Q3, Q4). Gates TASK-004 and TASK-005.
