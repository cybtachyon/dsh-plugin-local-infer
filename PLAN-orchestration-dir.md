# Orchestrator orchestration-dir setting

Add one control set to the Orchestrator component's configuration card and make
the shipped prompt honor it. A drop-down chooses where the orchestration
markdown artifacts (the `PLAN-*.md` index and the `PLAN-*-TASK-*.md` task files)
are written: in the repo, under a temp directory, or under a user-supplied
override directory. The shipped `packages/orchestrator/prompt.md` stops naming
the repository root literally and names the `{{orchestration-dir}}` token
instead; the orchestrator package expands that token when it injects the prompt
section, so the same prompt text follows the setting the user picked.

Drop-down copy (fixed by the request):

```text
Default for storing orchestration markdown artifacts:
 - In Repo: As portable markdown files with docs commits
 - In Temp: /tmp files that do not persist
 - In Override: A dedicated directory:
```

Text field title: `Orchestration Directory Override`

Drop-down help text (fixed by the request):

```text
In Repo is more portable and resumable.
In Temp adds less clutter but is difficult to port or resume.
If Override is not set, but selected, it will fall back to /tmp.
```

Text-area help text: `Supported tokens: {{orchestration-dir}},
{{orchestration-commit-rule}}`. The request fixed this line with one token; the
Q4 answer's second token joins it. Everything above stays the request's copy
verbatim.

# Verification guidelines

- Repo gates: `pnpm build`, `pnpm typecheck`, `pnpm typecheck:tests`,
  `pnpm test`, `pnpm lint`, then `prek run --files <staged paths>`.
- `pnpm build` first: the `tsconfig.tests.json` projects typecheck against the
  committed `lib/`, not `src/`. Run `node scripts/build-format.mjs` before
  staging if a forced tests-project build churned `lib/` newlines.
- `packages/orchestrator/lib/**`, `packages/client/lib/**`, and `dsh/client.js`
  are all tracked; commit the regenerated emit in the same commit as the `src`
  change it belongs to. `packages/bundle` emits no `lib`.
- A client `src` edit is not done until `dsh/client.js` is rebuilt:
  `packages/client/tests/bundle.spec.ts` fails when the committed bundle is
  older than `packages/client/src` (per side, the newer of working-tree mtime
  and the last commit touching the path). Rebuild with
  `node scripts/build-client.mjs && node scripts/build-format.mjs`, once before
  the commit and once after, since the `src` side also reads the just-landed
  commit's timestamp. Never `touch` the bundle to fake freshness.
- A targeted `tsc -b packages/client/tsconfig.tests.json` re-emits roughly
  eighty unnormalized newline diffs across `packages/client/lib/**`; run
  `node scripts/build-format.mjs` before staging so only the real emit lands.
- Repo-wide `pnpm build`, `pnpm typecheck`, and `pnpm typecheck:tests` drag
  every package's project, so they are safe only while one agent owns the whole
  tree. Concurrent tasks use per-package `tsc -b` and `vitest run`, and leave
  the repo-wide gates to TASK-010.
- Host-side behavior (the prompt section, the routes) loads into the host
  process at startup: a page refresh does not prove it. Verification is the
  Vitest specs in `packages/orchestrator/tests/`, not the browser.
- Client-side behavior is verified by `packages/client/tests/` (the render walk
  in `card.spec.ts`, the real-React mount in `mount-e2e.spec.ts`).
- Keep `text.ts` key parity: `zh` is typed against the `en` table, so a missing
  translation is a compile error.
- Do not edit `AGENTS.md` rules into the plan; they already apply.

# Open questions for the user

Asked and answered on 2026-12-01. The decisions, recorded in full in
[TASK-000](docs/PLAN-orchestration-dir-TASK-000-questionnaire.md):

- Q1: `{{orchestration-dir}}` expands to the literal `.` in "In Repo" mode.
- Q2: every plan-artifact path `prompt.md` names carries the
  `{{orchestration-dir}}/` prefix (Step 1 item 3 keeps the bare file name
  because its sentence already names the directory).
- Q3: "In Temp" and an unset Override resolve to `os.tmpdir()`.
- Q4: a second token, `{{orchestration-commit-rule}}`, replaces the commit
  directive in Step 4 item 6 and Step 6 item 2. `repo` expands it to
  `Commit them to repository version control.`; `temp` and `override` expand it
  to `Leave them out of version control: they live outside the repository.` The
  card's supported-tokens line lists both tokens.


# Micro-tasks

## Phase 1: Host (packages/orchestrator)

 - [x] [TASK-001-config-settings](docs/PLAN-orchestration-dir-TASK-001-config-settings.md)
 - [x] [TASK-002-dir-resolver](docs/PLAN-orchestration-dir-TASK-002-dir-resolver.md)
 - [x] [TASK-003-prompt-placeholder](docs/PLAN-orchestration-dir-TASK-003-prompt-placeholder.md)
 - [x] [TASK-004-section-token-expansion](docs/PLAN-orchestration-dir-TASK-004-section-token-expansion.md)
 - [x] [TASK-012-prompt-grammar-fix](docs/PLAN-orchestration-dir-TASK-012-prompt-grammar-fix.md)
 - [x] [TASK-005-settings-routes](docs/PLAN-orchestration-dir-TASK-005-settings-routes.md)

## Phase 2: Client (packages/client)

 - [x] [TASK-006-labels](docs/PLAN-orchestration-dir-TASK-006-labels.md)
 - [x] [TASK-007-api-model](docs/PLAN-orchestration-dir-TASK-007-api-model.md)
 - [ ] [TASK-008-card-ui](docs/PLAN-orchestration-dir-TASK-008-card-ui.md)

## Phase 3: Verification and refactor

 - [ ] [TASK-009-client-tests](docs/PLAN-orchestration-dir-TASK-009-client-tests.md)
 - [ ] [TASK-010-full-verification](docs/PLAN-orchestration-dir-TASK-010-full-verification.md)
 - [ ] [TASK-011-refactor](docs/PLAN-orchestration-dir-TASK-011-refactor.md)

## Questionnaire

 - [x] [TASK-000-questionnaire](docs/PLAN-orchestration-dir-TASK-000-questionnaire.md)

# Task dependencies

- TASK-000 gates TASK-002 (Q3), TASK-003 (Q1, Q2), and TASK-004 (Q1).
- TASK-001 gates TASK-002, TASK-004, TASK-005, and TASK-007.
- TASK-002 gates TASK-004 and TASK-005.
- TASK-003 gates nothing (text-only) but TASK-004's spec asserts against it.
- TASK-005 gates TASK-007 and TASK-008 (the wire shape the card binds to).
- TASK-006 gates TASK-008.
- TASK-008 gates TASK-009 and TASK-010.
- TASK-010 gates TASK-011.
