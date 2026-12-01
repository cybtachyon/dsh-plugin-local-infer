# TASK-011 Base deploy dispatcher and docker plan deploy

**Phase 3. Goal:** `deploy` becomes one base dispatcher; the gated
`docker pull` + spawn + track rule exists once.

Steps (resequenced so no abstract member lands while adapters still carry a
full `deploy` override; the dispatcher itself arrives with TASK-012):
1. Add `protected dockerImage(): string | undefined` to `EngineAdapter`
   (the engine declares the image it pulls and runs; absent means no docker
   route).
2. Add `protected async deployDockerPlan(plan, onProgress?, options?)`
   implementing the current shared rule exactly: when
   `autoRebuildEnabled(options?.autoRebuild)` it reports `onProgress?.('build')`
   and runs `auditRun(this.host, \`docker pull ${image}\`, options?.onLog)`,
   returning `{ ok: false, detail: 'docker pull failed: ...' }` on failure;
   then `spawn(plan.argv ?? [], plan.env ?? {})` through `this.track`. A
   missing `dockerImage()` reads as `{ ok: false, detail: ... }`, never a
   silent no-op spawn.
3. NInfer, llama.cpp, and Strata keep their `deploy` override for now (the
   process branch is still theirs) but replace the body of their docker branch
   with `return this.deployDockerPlan(plan, onProgress, options)`, and declare
   `dockerImage()` returning their existing `<ENGINE>_DOCKER_IMAGE` constant.
   Hyper-Qwen, Infernix, and Basalt declare no image.
4. Un-skip the `adapter-parity.spec.ts` docker blocks only if they already
   pass unchanged; they pin the pull gating, which is behavior-preserving, so
   no un-skip is expected in this task.

Definition of Done: one pull-gating rule; the three docker-capable adapters
delegate their docker branch to `deployDockerPlan` and declare their image
through `dockerImage()`; `pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Pull and start docker plans from the adapter base (TASK-011)`.
