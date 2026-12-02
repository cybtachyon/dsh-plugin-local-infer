# TASK-003 service-ui-tool-src

Strip plan/task artifact references from comments and doc strings in:

- `packages/service/src/index.ts`
- `packages/ui/src/index.ts`
- `packages/ui/src/warnings.ts`
- `packages/ui/src/meter.ts`
- `packages/ui/src/form.ts`
- `packages/tool/src/index.ts`

`packages/service/src/index.ts` carries the heaviest narrative (7 strict
hits); rewrite each to the present-tense contract (R2) or drop when the code
states it (R3).

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.
