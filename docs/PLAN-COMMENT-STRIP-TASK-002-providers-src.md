# TASK-002 providers-src

Strip plan/task artifact references from comments and doc strings in:

- `packages/providers/src/acquire.ts`
- `packages/providers/src/index.ts`
- `packages/providers/src/engines.ts`
- `packages/providers/src/systemDeps.ts`
- `packages/providers/src/deps.ts`
- `packages/providers/src/engines/ninfer/ninferAdapter.ts`
- `packages/providers/src/engines/ninfer/ninfer.ts`
- `packages/providers/src/engines/llamacpp/llamacppAdapter.ts`
- `packages/providers/src/engines/llamacpp/llamacpp.ts`
- `packages/providers/src/engines/infernix/infernixAdapter.ts`
- `packages/providers/src/engines/hyperqwen/hyperqwen.ts`

Note: `acquire.ts` cites "the TASK-007 exec-audit rule" as the origin of a
log-line-ordering rule; rewrite to state the rule (R2). The
`ensureModelDownloads (TASK-014)` doc mentions are R3 deletions: the sentence
already states what the member does.

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.

Gate widening addendum (2026-12-01): also strip bare plan-phase narrative
here, known hits in `engines.ts` ("concrete EngineAdapter (Phase 5)"),
`index.ts` (header "Phase 3 registers... Phase 5... Phase 7"),
`engines/hyperqwen/hyperqwen.ts`, `engines/llamacpp/llamacpp.ts`, and
`engines/ninfer/ninfer.ts` ("(Phase 5)"/"(Phase 9) composes it"). Rewrite
to the present-tense composition fact (R2/R3).
