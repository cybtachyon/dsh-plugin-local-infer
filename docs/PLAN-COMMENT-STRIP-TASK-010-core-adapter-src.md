# TASK-010 core-adapter-src

Added 2026-12-01 after the gate widening (see Verification guidelines in
`PLAN-COMMENT-STRIP.md`): plan shorthand survives in the core adapter base.

Strip plan/task artifact references from comments and doc strings in:

- `packages/core/src/adapter.ts`

Known hits: `drift row 15` and `drift row 17` parentheticals (about lines
~642 and ~679, "the X ten render branches used to carry") and
"finding 7's order" (about line ~1065, the stop-sequence kill order).
Rewrite to the present-tense rule (R2) or drop the parenthetical (R3). Also
strip any other strict-gate match in the file, then verify with the gate.

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the file listed above.

Definition of Done: the strict gate is empty for this file; rules held; the
exact path committed; `git status --porcelain` empty for it.
