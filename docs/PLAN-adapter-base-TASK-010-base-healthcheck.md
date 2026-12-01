# TASK-010 Base health-check poll

**Phase 3. Goal:** the default poll (tracked handle rides in, early failed
exit, `> GET` logging) exists once; engines only override the phase reading.

Steps:
1. Add to `EngineAdapter` a concrete
   `healthCheck(plan, options?)` returning
   `pollHealth(this.host, plan, options, this.tracked(plan))`.
2. NInfer, llama.cpp, Infernix, and Hyper-Qwen delete their `healthCheck`.
3. Basalt keeps a thin override that maps the poll verdict to the start phase
   (`ready`, `failed` on early exit, `starting` when the handle has output,
   `failed` when it does not). Move that mapping rule itself into core as
   `healthStateFromPoll(result, handle)` (in `packages/core/src/deploy-steps.ts`)
   and have Basalt call it, so a fifth engine reads the same phase rule.
4. Strata keeps its download-phase poll as an override (the log-reading
   `strataPreReadyState` loop is engine-specific).
5. Un-skip the `adapter-parity.spec.ts` health blocks this covers.

Definition of Done: four adapters carry no `healthCheck`; the phase-mapping
rule has one home in core; `pnpm build`, `pnpm test`, `pnpm lint` green;
commit `refactor(core): Poll health from the adapter base (TASK-010)`.
