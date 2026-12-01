# TASK-001 Baseline verification and drift inventory

**Phase 1. Goal:** record the green baseline the refactor must hold, and
complete the drift inventory that drives the rest of the plan.

Steps:
1. Run `pnpm build`, `pnpm test`, `pnpm test:coverage`, `pnpm lint`. Record the
   exact result (pass/fail, coverage percentages) in `PLAN-adapter-base.md`
   under a `## Baseline` heading. A pre-existing red goes in the same section
   as "pre-existing" and is not fixed here unless it blocks a later task.
2. Verify the drift inventory table in `PLAN-adapter-base.md` against the six
   `packages/providers/src/engines/*/*Adapter.ts` files, `acquire.ts`, and
   `adapters.ts`. Correct wrong rows and add missed duplicated mechanics with
   file:line references.
3. Confirm the public surface claim in the plan's verification guidelines by
   grepping every construction site of the six adapters outside
   `packages/providers/src/engines/**`.

Definition of Done: baseline section filled in; drift table corrected with
references; build/test/lint results recorded; commit `docs(plan): Record the
adapter-base baseline and drift inventory`.
