# TASK-011 Base deploy dispatcher and docker plan deploy

**Phase 3. Goal:** `deploy` becomes one base dispatcher; the gated
`docker pull` + spawn + track rule exists once.

Steps:
1. Add to `EngineAdapter` a concrete
   `deploy(plan, platform?, onProgress?, options?)` that dispatches on
   `plan.kind`: `docker` to `deployDockerPlan`, `compose` to
   `deployComposePlan`, otherwise `deployProcessPlan`. Add the three protected
   methods; in this task `deployProcessPlan` and `deployComposePlan` stay
   `abstract` (TASK-012, TASK-013 fill them).
2. Add `protected dockerImage(): string | undefined` (engine declares the
   image it pulls and runs).
3. `deployDockerPlan` implements the current shared rule exactly: when
   `autoRebuildEnabled(options?.autoRebuild)` it reports `onProgress?.('build')`
   and runs `auditRun(this.host, \`docker pull ${image}\`, options?.onLog)`,
   returning `{ ok: false, detail: 'docker pull failed: ...' }` on failure;
   then `spawn(plan.argv ?? [], plan.env ?? {})` through `this.track`.
4. Delete the docker branches of NInfer, llama.cpp, and Strata.
5. Un-skip the `adapter-parity.spec.ts` docker blocks.

Definition of Done: one pull-gating rule; three adapters no longer hand-roll
the docker branch; `pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Dispatch deploy and pull images from the adapter base (TASK-011)`.
