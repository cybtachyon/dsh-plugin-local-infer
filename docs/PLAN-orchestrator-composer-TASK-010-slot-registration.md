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
