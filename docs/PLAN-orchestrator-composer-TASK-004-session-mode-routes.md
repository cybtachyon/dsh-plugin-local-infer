# TASK-004: Serve one chat's mode over two routes

The composer control needs one read and one write for the chat it belongs to. Add
both to the orchestrator's existing route module so the HTTP plumbing (method
guard, bounded body, JSON answer, effect-owned registration) stays in one file.

# Read first

- `packages/orchestrator/src/route.ts`: `defineRoute`, `RouteSpec`, `RouteError`,
  `readDirMode`, `orchestratorPayload`, `registerOrchestratorRoutes`.
- `packages/orchestrator/src/session-mode.ts` (after TASK-002).
- `packages/orchestrator/tests/orchestrator-routes.spec.ts` for the harness the
  existing two routes are driven through.

# Steps

1. Define `OrchestratorSessionModePayload` with these fields and document each
   one's `''` meaning: `sessionId`; `sessionMode` (that chat's stored mode, or
   `''` when the chat has none); `configuredMode` (the package setting);
   `effectiveMode` (what `resolveOrchestratorSessionMode` answers for this chat,
   so it can be `none`); `injected` (false exactly when `effectiveMode` is
   `ORCHESTRATION_NONE`, the one place the "is anything injected for this chat"
   answer is computed); `orchestrationDir`; and `orchestrationDirOverride`.
   `orchestrationDir` is `''` when `injected` is false, and otherwise
   `resolveOrchestrationDir` over `withOrchestratorSessionMode`, never a second
   resolver.
2. Add `GET /local-infer/orchestrator/session-mode`, name
   `local-infer-orchestrator-session-mode`: a non-empty `session` query parameter
   is required and the answer is the payload at 200; a missing or empty parameter
   is a 400 carrying the route's own message through the existing `RouteError`
   path.
3. Add `POST /local-infer/orchestrator/session-mode`, name
   `local-infer-orchestrator-session-mode-save`: read `session` (non-empty string,
   else 400) and `mode` against `ORCHESTRATION_SESSION_MODES` (the four-entry
   domain, so `none` is a legal write; reject an off-domain value with 400 and
   store nothing), call `setOrchestratorSessionMode`, and answer the fresh
   payload so the control re-renders from one response.
4. Keep `readDirMode` as the three-entry validator for the settings save and add a
   sibling `readSessionMode` for the four-entry domain; say in a comment why the
   two domains differ, so nobody merges them.
5. Register both routes in `registerOrchestratorRoutes` so they leave with the
   component, and extend that module's doc comment with the two paths.
6. Extend `orchestrator-routes.spec.ts`: the GET answers the stored-then-configured
   precedence for a named chat and reports `injected: false` for a chat stored
   `none`; the GET rejects a missing and an empty `session`; the POST accepts
   `none`, persists it, and answers the payload with `orchestrationDir` empty; the
   POST rejects an off-domain mode with 400 and stores nothing; the POST rejects a
   missing `session`; both routes answer 405 on the wrong method.

# Definition of Done

- `npx vitest run packages/orchestrator/tests` is green.
- `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean and the
  regenerated emit is committed with the `src` change.
- The client is untouched: this task fixes the wire shape TASK-007 mirrors.

# Dependencies

- Depends on: TASK-001, TASK-002.
- Gates: TASK-007, TASK-009.

# Results

- The POST seats at `/local-infer/orchestrator/session-mode/save`, not at the
  GET path the step 3 header shorthand suggested: the installed
  `@deepseek-ai/dsh-host-webserver` table holds one handler per exact path and
  `register()` throws `webserver: duplicate exact route` on a second
  registration at one path, so the two methods cannot share a seat. The
  `/save` suffix matches the `local-infer-orchestrator-session-mode-save`
  name the same step gives and the existing
  `local-infer-orchestrator-save` convention. TASK-007 must post to
  `/local-infer/orchestrator/session-mode/save`, not to "the same path" as
  its GET.
- The spec's fake webServer now mirrors the host's duplicate-seat throw, so a
  two-methods-one-path registration fails the suite instead of only a live
  host.
- Gates run: the new specs seen red before the implementation (8 failures),
  then `npx vitest run packages/orchestrator/tests` 99 passed; `npx tsc -b
  packages/orchestrator/tsconfig.json --force` clean with the regenerated
  `lib/route.*` committed; `npx tsc -b packages/orchestrator/tsconfig.tests.json`
  clean; `pnpm lint` clean.
