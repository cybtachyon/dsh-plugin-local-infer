# TASK-007: Mirror the chat-mode wire shape in the client API layer

Add the two typed fetch wrappers the composer control calls, following the
existing mirror-the-host-shape rule: the browser bundle cannot import the
node-side orchestrator package, so the payload interface is spelled here and the
two copies change together by hand.

# Read first

- `packages/client/src/api/routes.ts`: `OrchestratorModel`, `getJson`, `postJson`,
  `withQuery`, `fetchOrchestrator`, and the module doc comment that lists the
  routes.
- The payload TASK-004 settled in `packages/orchestrator/src/route.ts`.

# Steps

1. Add `OrchestratorSessionModeModel` mirroring the host payload field for field:
   `sessionId`, `sessionMode`, `configuredMode`, `effectiveMode`, `injected`,
   `orchestrationDir`, `orchestrationDirOverride`. Type the mode fields as
   `string` the way `OrchestratorModel.orchestrationDirMode` already does, with a
   comment naming the host's `ORCHESTRATION_SESSION_MODES` union as their source,
   that `''` is the host's "this chat has no pick yet" sentinel, and that `none`
   means the chat injects nothing.
2. Add `OrchestratorSessionModeRequest` (`session`, `mode`) and the two wrappers:
   `fetchOrchestratorSessionMode(sessionId)` reading
   `/local-infer/orchestrator/session-mode` with the id under a `session` query
   parameter, and `postOrchestratorSessionMode(request)` posting to
   `/local-infer/orchestrator/session-mode/save`. The write sits at its own path
   because the host web server keys its exact-route table by pathname alone and
   refuses a second route at one path (TASK-004's finding); it follows the
   `orchestrator/save` convention the settings routes already use. Reuse the
   existing helpers; no new fetch code.
3. Extend the module doc comment's route list with both new paths.
4. Add cases to `packages/client/tests/routes.spec.ts`: the path and query the GET
   builds, the path and body the POST sends, and that a non-OK answer throws with
   the host's `error` field.

# Definition of Done

- `npx vitest run packages/client/tests/routes.spec.ts` is green.
- `npx tsc -b packages/client/tsconfig.json --force` is clean.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js` are
  committed with the change.

# Dependencies

- Depends on: TASK-004.
- Gates: TASK-009.
