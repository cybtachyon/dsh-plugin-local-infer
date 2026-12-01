# TASK-019 Final verification and documentation

**Phase 4 close-out. Goal:** prove the refactor is complete and leave the
"adding an engine" story documented so the next engine inherits instead of
copying.

Steps:
1. Full gate: `pnpm build`, `pnpm test`, `pnpm test:coverage` (thresholds in
   `vitest.config.ts`), `pnpm lint`, `jactionlint` if any workflow changed, and
   `prek run --files <every touched path>`.
2. Completeness grep: for each base member added in Phase 3 (`track`,
   `tracked`, `untrack`, `port`, `buildMode`, `deployDockerPlan`,
   `deployProcessPlan`, `deployComposePlan`, `ensureModelDownloads`,
   `renderConfigFile`, `writeConfigFile`, `stopCommands`, `dockerImage`,
   `localBinary`), show that no engine re-implements the rule the member names.
   Paste the grep summary into `PLAN-adapter-base.md`.
3. Line-count report: `wc -l` of the six adapter files and
   `packages/core/src/adapter.ts`, before (from TASK-001) and after. Record it.
4. Docs: extend the `AGENTS.md` "Data-driven invariant" bullet with one
   sentence on what an engine adapter now supplies versus what the base owns
   (deploy, health, stop, download, config file, signature), and make sure
   `packages/core/src/index.ts` module docs plus the adapter module doc
   comments describe the inheritance contract.
5. Confirm the un-skipped `adapter-parity.spec.ts` covers every drift row in
   the plan's drift table, and that each resolved drift row says where it was
   fixed.

Definition of Done: all gates green; the two reports and the doc update land;
commit `docs: Record the engine adapter inheritance contract (TASK-019)`.
