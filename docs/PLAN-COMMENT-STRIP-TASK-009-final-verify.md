# TASK-009 final-verify

Verify the whole strip:

1. `pnpm typecheck`
2. `pnpm typecheck:tests`
3. `pnpm test`
4. `pnpm lint`
5. `prek run --files` over every path touched since the blueprint commit
   (`git diff --name-only <blueprint-commit>..HEAD`).
6. Re-run the strict grep gate from `PLAN-COMMENT-STRIP.md`; expect empty
   output after its two Questionnaire exemptions.
7. `git status --porcelain` must be empty.

If any gate fails, fix the offending comment (same Editing rules R1-R7),
re-run the gate, and commit the fix.

Definition of Done: every gate above green; strict gate CLEAN; tree clean.
