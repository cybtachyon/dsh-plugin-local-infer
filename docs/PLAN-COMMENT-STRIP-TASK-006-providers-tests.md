# TASK-006 providers-tests

Strip plan/task artifact references from comments and `describe`/`it` titles
in `packages/providers/tests/`:

- `adapter-parity.spec.ts` (heaviest: a 20+ line header narrative of
  TASK-001/002/003/007/010/012/013/017 history plus inline "Drift row 5
  closed. TASK-012's verdict: ..." blocks),
- `adapters.spec.ts`, `spec-render-pins.spec.ts`, `strata.spec.ts`,
  `sudo.spec.ts`, `engine-os.spec.ts`, `providers.spec.ts`,
  `ninfer.spec.ts`, `llamacpp.spec.ts`, `infernix.spec.ts`,
  `basalt.spec.ts`

Notes:

- Parity-spec header: keep the parity contract the spec enforces (which
  behaviors every engine pins and why drift fails here) in present tense;
  delete the task-by-task closure history. "Drift row N" ids only exist in a
  plan file, so name the behavior instead (e.g. "the wrapper-join rule") or
  drop the id when the block is self-evident.
- Dates like "(2026-11-30)" stay only when the date carries meaning;
  otherwise drop with the verdict narrative (R2).
- Titles like `describe('deploy target migration (TASK 005)')` lose the
  parenthetical (R5).

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.

Gate widening addendum (2026-12-01): the widened gate now also catches bare
`Phase N` narrative and `drift row N`/`finding N` ids, known hits:
`adapters.spec.ts:2879` ("the Phase 10 process-match data" in a describe
title), `providers.spec.ts:29` ("Phase 7 registers the built-in presets"),
and ~13 `drift row`/`finding` ids in `adapter-parity.spec.ts` plus
`strata.spec.ts`. Name the behavior instead of the id (R2) or drop it (R3).

Case addendum (2026-12-01): the gate now matches both cases; in
`adapter-parity.spec.ts` some ids are sentence-initial ("Drift row 5
closed.", "(Drift row 8, ...)"). Strip every one, titles included
("... (drift row 5)" and "(drift row 8)" describe suffixes lose the
parenthetical per R5).
