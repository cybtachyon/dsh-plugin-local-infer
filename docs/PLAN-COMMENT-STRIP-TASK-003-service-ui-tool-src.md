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

Gate widening addendum (2026-12-01): also strip bare plan-phase narrative
here, known hits: `service/src/index.ts` header ("filled in by Phase 2 over
the core estimator", Phases 3-7 in the same sentence; "(the Phase 10
order:"; "runs the Phase 10 OS-reserve probes"; "the Phase 10 resolution
over the probes"), `tool/src/index.ts` ("Phase 8 registers the four tools";
"tool registrations land in Phase 8"), and `ui/src/{form,index,meter,
warnings}.ts` ("panel (Phase 8)", "Phase 8 wires them", "in Phase 8").
Delete the phase clauses when the sentence already names what wires or
renders what (R3); keep any real ordering fact (R2).
