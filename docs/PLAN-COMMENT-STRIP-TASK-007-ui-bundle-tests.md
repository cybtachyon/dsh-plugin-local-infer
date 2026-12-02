# TASK-007 ui-bundle-tests

Strip plan/task artifact references from comments in `packages/ui/tests/`:

- `launch.spec.ts`, `get.spec.ts`, `deps.spec.ts`, `model.spec.ts`,
  `logs.spec.ts`, `handlers.spec.ts`, `summary.spec.ts`, `form.spec.ts`,
  `fixtures.ts`

and in:

- `packages/bundle/tests/bundle.spec.ts`

Notes:

- Headers like "(Split from route.spec.ts by describe, TASK-012.)" are pure
  plan history: R3 delete; the file's own scope statement remains.
- `launch.spec.ts` cites "PLAN-DRAFT-LAUNCH TASK-01" as pinning the
  draft-aware launch contract: rewrite to state the contract (R2).
- `get.spec.ts` "TASK-005 moved the run text to the hub" narratives become
  present-tense statements of what the answer carries (R2).
- `bundle.spec.ts` "The Phase 0 exit criterion, five rows since TASK-006"
  becomes a statement of what the spec asserts (R2/R3).

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.
