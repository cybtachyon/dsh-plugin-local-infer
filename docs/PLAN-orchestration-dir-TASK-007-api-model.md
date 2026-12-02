# TASK-007: Extend the client route model with the setting

The client mirrors the host payload by hand (`packages/client/src/api/routes.ts`
documents that the orchestrator package is not importable from the bundle). Keep
the two mirror shapes in step with TASK-005.

## Changes

- `packages/client/src/api/routes.ts`
  - `OrchestratorModel` gains `orchestrationDirMode: string`,
    `orchestrationDirOverride: string`, and `orchestrationDir: string`. Keep the
    mode typed as `string` (the client renders what the host answers; it does
    not duplicate the host's mode union) and update the doc comment that names
    the mirrored fields.
  - `OrchestratorSaveRequest` gains `orchestrationDirMode: string` and
    `orchestrationDirOverride: string`.
  - `fetchOrchestrator` and `postOrchestratorSave` keep their signatures; they
    already pass the request body through unchanged.

## Definition of Done

- `pnpm typecheck` is clean.
- The comment above the two interfaces still states why the shape is a hand
  mirror, and now names the new fields.

## Dependencies

TASK-005. Gates TASK-008.
