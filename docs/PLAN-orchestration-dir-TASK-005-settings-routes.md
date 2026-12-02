# TASK-005: Carry the setting through the orchestrator settings routes

`GET /local-infer/orchestrator` and `POST /local-infer/orchestrator/save` carry
only the prompt today. Both answers gain the setting so the card renders from
one response, and the save route validates and persists it.

## Changes

- `packages/orchestrator/src/route.ts`
  - `OrchestratorPayload` gains `orchestrationDirMode`,
    `orchestrationDirOverride` (the stored values the form binds to), and
    `orchestrationDir` (the `resolveOrchestrationDir` result, informational so
    the card can show what a selection means).
  - `orchestratorPayload()` reads the effective config through
    `getOrchestratorConfig()` instead of three separate getters, keeping the
    existing `prompt`, `defaultPrompt`, and `saved` fields unchanged.
  - The save handler keeps the `prompt` string guard, then persists the
    setting with `setOrchestratorDirSettings`:
    - a `orchestrationDirMode` outside `ORCHESTRATION_DIR_MODES`, or present but
      not a string, answers 400 `orchestrationDirMode must be repo, temp, or
      override`;
    - an absent mode keeps the stored mode (a client that has not learned the
      field yet does not reset the user's choice);
    - a non-string `orchestrationDirOverride` answers 400
      `orchestrationDirOverride must be a string`; an absent one keeps the
      stored override.
    - Both saves happen before the answer, and the answer is the same
      `orchestratorPayload()` the GET builds.
- `packages/orchestrator/tests/orchestrator-routes.spec.ts`
  - Extend the existing save-to-GET round-trip specs and add the validation
    cases.

## Definition of Done

- Specs prove: the GET payload carries all three new fields with the In-Repo
  defaults on a fresh store; a save of `override` plus a path round-trips into
  the file and the answer; `orchestrationDir` in the answer tracks the mode
  (`/tmp` target for temp, the override for override, the In-Repo expansion for
  repo); the two 400 rejections; an absent field preserving the stored value.
- `pnpm test packages/orchestrator` and `pnpm typecheck` are clean.

## Dependencies

TASK-001, TASK-002. Gates TASK-007 and TASK-008.
