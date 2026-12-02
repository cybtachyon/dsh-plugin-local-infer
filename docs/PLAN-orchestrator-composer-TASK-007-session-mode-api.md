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

# Results

- `packages/client/src/api/routes.ts` gains `OrchestratorSessionModeModel`
  (mirroring route.ts `OrchestratorSessionModePayload` field for field),
  `OrchestratorSessionModeRequest`, `fetchOrchestratorSessionMode`, and
  `postOrchestratorSessionMode`. The mode fields are typed `string` with
  comments naming `ORCHESTRATION_SESSION_MODES` as their host source, `''`
  as the no-pick sentinel, and `none` as the injects-nothing mode. The GET
  sends the id under the `session` query parameter through the existing
  `getJson`; the POST sits at its own `/save` path through the existing
  `postJson`. No new fetch code. The module doc comment's route list names
  both new paths.
- Five cases added to `routes.spec.ts`: the GET path and query, the
  url-encoding of the `session` value, the non-OK GET throw with the host's
  `error` field, the POST path, method, body, and content-type, and the
  non-OK POST throw. The five were seen red against the unmodified `src`
  (5 failed, import-level) and green after.
- Gates run: `npx tsc -b packages/client/tsconfig.json --force` and
  `npx tsc -b packages/client/tsconfig.tests.json` clean; `npx vitest run
  packages/client packages/ui` 43 files / 886 tests passed (covers
  `bundle.spec.ts` freshness and the `packages/ui/tests/client.spec.ts`
  pins, which name no orchestrator fragment); `pnpm lint` clean. The
  regenerated `packages/client/lib/api/routes.*` ship with the `src`
  change. The rebuilt `dsh/client.js` (163282 bytes) is byte-identical to
  the committed one because esbuild tree-shakes the two wrappers until
  TASK-009 imports them, so it stays out of the commit with its freshness
  restored by the rebuild.
- No pre-existing issues discovered.
