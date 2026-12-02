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

Gate widening addendum (2026-12-01): scope now also includes
`packages/service/tests/local-infer.spec.ts` (added after the widened gate
surfaced its plan narrative): describe titles "ctx.localInfer launch and
stop (Phase 5)", "model registration (Phase 6)", "OS reserve (Phase 10)"
lose the parenthetical (R5), and comments "Phase 10 live probes", "the
Phase 2 meter", "the Phase 10 probes raising the reserve" rewrite to the
present-tense probe/meter fact (R2/R3). `bundle.spec.ts:37` ("Phase 0 exit
criterion, five rows since TASK-006") was already in scope above.

Section-ref addendum (2026-12-01): `launch.spec.ts` carries two plan-section
refs "platform config (§3.10)" (header line ~4 and the describe title at
line ~1113). Drop the "(§3.10)" parentheticals; the remaining words name
the behavior (R5). `§` is now part of the strict gate regex.
