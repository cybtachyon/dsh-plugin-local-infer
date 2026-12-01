# TASK-015: Wire typecheck:tests into the gate list and add a CI test job

Finding C5, the last step. `pnpm typecheck:tests` (TASK-008) is green from
TASK-014 on; this task makes it a gate so a base-class contract change cannot
again pass with a broken fixture.

## Decision (Question 5)

Script plus `AGENTS.md` gate list plus a new CI test job.

## Change

- `AGENTS.md`, "Testing Instructions": add `pnpm typecheck:tests` next to
  `pnpm typecheck`, with one sentence on coverage (`packages/*/tests` of all
  eight packages) and one on ordering (`pnpm build` first: the projects typecheck
  against the committed `lib`).
- New workflow `.github/workflows/ci.yml` on `push` and `pull_request`: checkout,
  `pnpm install --frozen-lockfile`, `pnpm run build`, `pnpm run typecheck:tests`,
  `pnpm test`, `pnpm lint`. Mirror the setup steps (`Setup pnpm`, `Setup Node.js`)
  already in `.github/workflows/publish.yml` so the two workflows resolve the
  same package manager and Node versions. `publish.yml` stays publish-only.
- Do not add a `prek` hook: three `tsc -b` programs per commit was declined.

## Definition of Done

- The workflow passes `jactionlint` (`mise x jactionlint@2.3.0 -- jactionlint`,
  or the `prek` hook by staging the workflow file).
- The job's commands run green locally from a clean tree: `pnpm build` then
  `pnpm typecheck:tests`, `pnpm test`, `pnpm lint`.
- Breaking a fixture on purpose (a scratch `LaunchPlan` literal without
  `engineId` in a test file) makes `pnpm typecheck:tests` fail; the scratch edit
  is reverted and not committed.
- `AGENTS.md` wording matches the script names in `package.json` exactly.

## Question answer

- Question 5: script, `AGENTS.md`, and a new CI test job.
