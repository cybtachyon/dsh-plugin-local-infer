# TASK-010: Register the control in the composer's left slot

Mount the control only while the Orchestrator component is enabled, beside the
host's permission control.

# Read first

- `packages/client/src/plugin.ts`: `registerCard`, `mountWhenRouteExists`,
  `requireRuntimeModules`, `mountOrchestratorCard`, and the two slot constants.
- `packages/client/tests/plugin.spec.ts` (`stubRoutes` drives the two probes) and
  `packages/client/tests/mount-e2e.spec.ts`.

# Steps

1. Add the seat's slot name and the control's own registration id as named
   constants beside the existing ones, with the comment voice the current
   constants use: the id must be the plugin's own so a shipped entry is never
   replaced.
2. In the existing `mountWhenRouteExists('orchestrator settings card',
   orchestratorRouteExists, ...)` callback, mount the control next to the card:
   the same probe already proves the component is enabled, so one probe keeps the
   card, the seat, and the component's enablement in lockstep. Name the new
   mount function in the same voice as `mountOrchestratorCard`.
3. The mount function calls `requireRuntimeModules()`, builds the component
   through `orchestrationModeControl`, and registers it inside
   `ctx.slots.inject('conversation.input.left', ...)` with `{ name, id, order }`.
   A react-absent host keeps rethrowing into `mountWhenRouteExists`, which logs
   the skip line.
4. Extend the module doc comment: the Orchestrator half is now two registrations
   (the component's configuration cell and the composer seat) behind one probe.
5. Extend `plugin.spec.ts`: with the orchestrator probe answering, the captured
   registrations include the new seat id; with the probe answering 404, neither
   the orchestrator card nor the seat is registered while the Engine card still
   is; with the probe rejecting, nothing orchestrator-side is registered.
6. If `mount-e2e.spec.ts` walks every registration, add a real-React case that
   the seat's component mounts and unmounts through `createRoot` without a hook
   order error.

# Definition of Done

- `npx vitest run packages/client/tests/plugin.spec.ts`
  `npx vitest run packages/client/tests/mount-e2e.spec.ts`
  `npx vitest run packages/client/tests/bundle.spec.ts` are green.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js` are
  committed with the change, and any `packages/ui/tests/client.spec.ts` pin the
  rebuild moved is synced with a comment naming the behavior it guards.
- No host file changed.

# Dependencies

- Depends on: TASK-009.
- Gates: TASK-011, TASK-012.

# Results

- `packages/client/src/plugin.ts` adds the seat slot constant
  `COMPOSER_LEFT_SLOT` (`conversation.input.left`) and the plugin's own
  registration id `ORCHESTRATION_MODE_CONTROL_ID`
  (`local-infer-orchestration-mode`) beside the existing constants, and
  `mountOrchestrationModeControl` beside `mountOrchestratorCard`: it resolves
  the two runtime externals, builds the control through
  `orchestrationModeControl`, and registers `{ name, id, order: 100 }` inside
  `ctx.slots.inject('conversation.input.left', ...)`. The order follows the
  host's documented example for this slot (the
  `dsh-cordis-client-runner` inspect declarations, which register a list
  entry as `{ name, id, order: 100, label }`; the slot itself is a kind
  `list`, scope `session` entry the host InputBar renders after the `.modes`
  span holding permission and plan). A react-absent host keeps rethrowing
  into `mountWhenRouteExists`, which logs the skip line.
- The seat mounts inside the existing `mountWhenRouteExists('orchestrator
  settings card', orchestratorRouteExists, ...)` callback, so one probe keeps
  the card, the seat, and the component's enablement in lockstep; a disabled
  component registers neither. The module doc comment now reads the
  Orchestrator half as two registrations behind one probe.
- `plugin.spec.ts`: with the orchestrator probe answering, the captured
  registrations pin as the Engine card's pair plus `plugins.row.config` plus
  `conversation.input.left`, and the seat registration carries its own id and
  `order: 100`. A 404 probe and a rejecting probe pin the Engine card's two
  alone (exact equality proves card and seat both absent). With the main
  route absent, the two orchestrator-side entries still mount alone.
- `mount-e2e.spec.ts` adds a third describe (3 cases) that mounts the
  `conversation.input.left` registration's component through `createRoot`
  with the chat props the session-scoped slot hands it (the registration's id
  and order re-pin at the mount-path level): the primitives-free host draws
  the native select with the four mode rows in host order and the chat's own
  pick selected; picking In Temp posts `{ session: 'chat-1', mode: 'temp' }`
  and the save answer settles the seat to the pick; a chat with no pick of
  its own (the `''` sentinel) shows the configured mode; no seated chat
  renders nothing. All cases ride mount, model-swap, pick, and unmount under
  react-dom act, so a hook-count change would throw.
- `carrier.spec.ts` (the built-artifact suite, outside the task's read list
  but pinned to the same mounts): both slot-name arrays grow
  `conversation.input.left`, and the primitives-seed require walk grows to
  the three mounts.
- Seen red before green, whole-change revert with the bundle rebuilt: three
  plugin.spec, three carrier.spec, and all three mount-e2e seat cases fail
  (9 failed / 19 passed). The 404 and rejection cases are absence pins that
  pass both ways on their own; the positive exact-equality cases in the same
  files carry the presence witness.
- Gates: `pnpm build` clean, and the bundle grows 163282 to 172893 bytes:
  the control enters the artifact, ending the tree-shake freshness condition
  TASK-008 and TASK-009 recorded. `pnpm typecheck`, `pnpm typecheck:tests`,
  and `pnpm lint` clean; `pnpm test` 104 files / 2067 tests passed;
  `verify-emit` 776 artifacts intact.
- No host file changed.
