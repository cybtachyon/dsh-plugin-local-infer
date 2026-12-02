# TASK-009: Cover the new controls in the client specs

Two client specs stub the orchestrator routes by hand and pin the exact request
body, so both need the new fields, and the card's new controls need their own
assertions.

## Changes

- `packages/client/tests/routes.spec.ts` (the
  `orchestratorRouteExists, fetchOrchestrator, and postOrchestratorSave` group)
  - `ORCHESTRATOR` fixture gains `orchestrationDirMode`, `orchestrationDirOverride`,
    and `orchestrationDir`.
  - The "posts the edited prompt" spec sends and expects the two new request
    fields.
- `packages/client/tests/mount-e2e.spec.ts` (the
  `the DSH mount E2E (the Orchestrator card under real React)` group)
  - `ORCHESTRATOR_MODEL` fixture gains the three fields.
  - The save-body `toEqual` now names `prompt`, `orchestrationDirMode`, and
    `orchestrationDirOverride`.
  - Add specs: the drop-down renders the three requested option labels and
    selects the mode the GET answered; `TEXT.en.orchestratorDirHelp` and
    `TEXT.en.orchestratorPromptTokensHelp` both appear in
    `container.textContent`; choosing another option and pressing Save posts
    that mode; typing in the override input posts the typed path. Drive the
    control through the native `select` fallback the atom renders when the host
    seeds no primitives (the mocked host in this spec does not), using the
    native value setter plus an `input`/`change` event the way the textarea spec
    already does.
- `packages/client/tests/card.spec.ts`: no change unless the orchestrator card
  joins the render walk; the new controls are the atoms the engine card already
  uses.

## Definition of Done

- `pnpm test packages/client` is green.
- A spec fails when the card posts a save without the mode field (the pin that
  keeps the wire contract honest).
- No spec asserts on the resolved `orchestrationDir` beyond the fixture echo.

## Dependencies

TASK-008.
