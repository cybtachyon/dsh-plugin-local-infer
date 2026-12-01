# TASK-007 Base host and child-tracking plumbing

**Phase 3. Goal:** the `host` handle and the children map exist once, in
`packages/core/src/adapter.ts`, with one tracking rule for every engine.

Base API established here (later Phase 3 tasks extend it; keep these names):

```ts
export abstract class EngineAdapter {
  protected readonly host: LifecycleHost
  protected readonly children: Map<string, ProcessHandle>
  protected constructor(host: LifecycleHost)
  protected track(plan: LaunchPlan, handle: ProcessHandle): void   // trackChild(this.children, this.planKey(plan), handle)
  protected tracked(plan: LaunchPlan): ProcessHandle | undefined
  protected untrack(plan: LaunchPlan): void                        // delete this.children.get(planKey(plan)) entry
}
```

Steps:
1. Add the members above to `EngineAdapter`. `track` calls the core `trackChild`
   (TASK-004) so the map entry dies with the child everywhere.
2. Delete the `private readonly host`, `private readonly children`, and the
   constructor bodies from all six adapters; each keeps
   `constructor(host: LifecycleHost = nodeLifecycleHost) { super(host) }`.
3. Replace every `trackChild(this.children, this.planKey(plan), handle)` and
   `this.children.set(this.planKey(plan), handle)` call site with
   `this.track(plan, handle)`, and every `this.children.get/delete` pair with
   `this.tracked`/`this.untrack`.
4. Drift unification (drift row 2): Infernix now tracks through `trackChild`
   so its entry drops when the child ends, the same rule the other engines
   follow. Un-skip the matching `adapter-parity.spec.ts` block and add a case
   pinning the drop-on-exit behavior for Infernix.

Definition of Done: no adapter declares `host` or `children`; one tracking
path; parity spec un-skipped block green; `pnpm build`, `pnpm test`,
`pnpm lint` green; commit
`refactor(core): Track engine children through the adapter base (TASK-007)`.
