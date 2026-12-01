# TASK-003: Pin the Hyper-Qwen untracked-handle health rule

Finding A2, second half. `packages/providers/tests/adapter-parity.spec.ts`
`describe.skip('hyperqwen drift: the health poll never sees a tracked handle
(drift row 8)')` is a closed TASK-010 verdict: Hyper-Qwen's compose deploy runs
`docker compose up` through `auditRun` (base `deployComposePlan`), never
`host.spawn`, so `this.tracked(plan)` is always `undefined` and the
early-exit rule in `pollHealth` (`packages/core/src/deploy-steps.ts`) is
unreachable on every path for this engine.

## Change

- Delete the `describe.skip` block.
- Add an enabled case in its place that states the rule the engine now proves:
  after a compose deploy, a health poll with `state.spawnExited = true` and
  `state.fetchStatus = 503` still polls the URL the full cap and settles with
  the timeout verdict, never the exit verdict. Read `pollHealth` first and pin
  its real timeout shape (`{ healthy: false, status: 503, detail: 'health check
  did not return 200 within 5 attempts' }`, no `state` key) and that
  `state.fetch` carries all 5 attempts.
- Keep the closed verdict as a comment on the new case: the early-exit branch
  has no code path here, so the shared tracked-handle rule stays pinned by the
  enabled `TRACKED_ENGINES` block and this case pins the compose complement.
- Update the file header's reading rules with TASK-002's change: no
  `describe.skip` remains and the drift-row notes point at the enabled blocks.

## Definition of Done

- The case is enabled and passes; `grep -c "describe.skip" packages/providers/tests/adapter-parity.spec.ts`
  returns 0 (after TASK-002).
- `pnpm test`, `pnpm build`, `pnpm lint` green.

## Question answers

- Question 1 (scope): all six findings run in this plan.
