# TASK-008 regenerate-mirrors

Regenerate the tracked generated mirrors after TASK-001..007 have stripped
the `src` comments:

1. `git status --porcelain` must be empty (all source tasks committed).
2. `pnpm build` (forces `tsc -b --force`, rebuilding every tracked
   `packages/*/lib` mirror, then the client bundle and format steps).
3. `pnpm typecheck:tests` to refresh the git-ignored `.typecheck-tests`
   declaration outputs.
4. Review `git diff --stat`: expect comment-text-only changes under
   `packages/*/lib`. If any code line changed in a lib mirror, stop and
   report (a src edit went too far).
5. Commit the regenerated `packages/*/lib` changes (paths under `lib/`
   only, plus any `dsh/client.js` change if the bundle re-emitted stripped
   comments; per repo history a comment-only strip can re-emit into
   `dsh/client.js`, and that artifact is committed).

Definition of Done: the strict grep gate in `PLAN-COMMENT-STRIP.md` is empty
after its two Questionnaire exemptions over tracked files;
`git status --porcelain` empty; the regenerated artifacts committed.
