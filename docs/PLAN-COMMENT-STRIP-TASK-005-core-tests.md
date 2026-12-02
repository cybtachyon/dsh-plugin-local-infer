# TASK-005 core-tests

Strip plan/task artifact references from comments and `describe`/`it` titles
in `packages/core/tests/`:

- `core.spec.ts`, `config-file.spec.ts`, `deploy-process.spec.ts`,
  `deploy-compose.spec.ts`, `deploy-steps.spec.ts`,
  `launch-command.spec.ts`, `launch-signature.spec.ts`,
  `launch-record.spec.ts`, `model-download.spec.ts`, `models.spec.ts`,
  `plan-pieces.spec.ts`, `spec-render.spec.ts`, `estimator.spec.ts`,
  `guideline.spec.ts`, `deps.spec.ts`, `registrar.spec.ts`

Notes:

- Header doc comments like "pins the base compose-plan lifecycle (TASK-013)"
  are R3 deletions: the header already states what the spec pins.
- Historical narratives ("Strata's pre-TASK-012 hard-fail", "TASK-004
  finding 12", "since TASK-017 moved it off the base") become present-tense
  contract statements (R2) or disappear (R3).
- Titles such as `describe('deploy target migration (TASK 005)')` and
  `it('reports the status-0 initializer ... (TASK-004 finding 12)')` lose
  the parenthetical (R5).

Follow Editing rules R1-R7 and the strict grep gate in
`PLAN-COMMENT-STRIP.md` (repo root). Only edit the files listed above.

Definition of Done: the strict gate is empty for these files; rules held; the
exact paths committed; `git status --porcelain` empty for them.
