# TASK-009 Base stop template

**Phase 3. Goal:** the stop rule (named container, engine stop commands,
tracked handle, stored-record pid fallback) exists once.

Steps:
1. Add to `EngineAdapter` a concrete `stop(plan, log?)` implementing the order
   every engine already follows: `docker stop <containerName>` for a docker
   plan that names a container, then `this.stopCommands(plan)` lines through
   `auditRun`, then kill + untrack the tracked handle, else
   `stopProcessPlan(this.host, plan, log)`.
2. Add `protected stopCommands(plan: LaunchPlan): readonly string[]` returning
   `[]` by default; Strata overrides it with `['strata launch --stop']` for a
   process plan whose argv[0] is `strata`.
3. Delete the `stop` bodies of NInfer, llama.cpp, Infernix, Strata, and
   Basalt. Hyper-Qwen keeps its override (compose `down` with the plan's
   `composeArgs` or the default profile); TASK-013 moves that body into a
   shared compose helper.
4. Un-skip any `adapter-parity.spec.ts` stop block this makes pass.

Definition of Done: one stop rule for the five engines; Strata's extra command
is one hook; Hyper-Qwen compose stop still green; `pnpm build`, `pnpm test`,
`pnpm lint` green; commit
`refactor(core): Run the stop sequence from the adapter base (TASK-009)`.
