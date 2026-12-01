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

## Completed state at `2e3951b`

- `AGENTS.md` Testing Instructions gained one bullet covering `pnpm typecheck`
  and `pnpm typecheck:tests`: the eight-package `packages/*/tests` coverage and
  the `pnpm build`-first ordering (the tests projects typecheck against the
  committed `lib`).
- `.github/workflows/ci.yml` runs install, build, typecheck:tests, test, and
  lint on ubuntu-latest with publish.yml's pinned Setup pnpm 12.11.2 and
  Node 24 steps (no `registry-url`: CI never publishes). The task said "on
  `push` and `pull_request`"; `jactionlint` then required three changes, all
  kept: `push` limited to `main` (duplicate-triggers: with an unfiltered push,
  a branch that has a pull request ran the commit twice), a top-level
  `concurrency` group per pull request or ref with `cancel-in-progress: true`
  (concurrency-limits), and `persist-credentials: false` on checkout
  (artipacked: no step pushes).
- Gates measured green at this head: `pnpm build`, `pnpm typecheck:tests`
  (exit 0), `pnpm test` (101 files / 1952 tests), `pnpm lint`, and
  `jactionlint` over both workflows (exit 0).
- Red-then-green probe: a scratch `LaunchPlan` literal without `engineId` in
  `packages/core/tests/launch-command.spec.ts` made `pnpm typecheck:tests`
  report TS2741 and exit 1; the scratch was reverted (not committed) and the
  script is exit 0 again.
