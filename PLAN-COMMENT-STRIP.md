# PLAN-COMMENT-STRIP

Goal: remove every reference to past plan/task artifacts (`TASK-0xx`,
`PLAN-*`, plan-phase narrative such as "Phase 0 exit criterion", "finding N",
"drift row N", "the TASK-0xx verdict") from comments, doc strings, and test
titles in this repo's tracked sources. A reader must not need `git log` to
understand why an edit is safe. Definition of Done: the strict grep gate
(below) is empty over tracked files.

## Verification guidelines

Task-specific gates (repo gates like `pnpm build` / `pnpm test` / `pnpm lint`
are in AGENTS.md and are not restated here).

Strict grep gate (run from repo root; empty output after the exemptions is
the pass):

```bash
git ls-files -z | xargs -0 grep -nIE 'TASK-[0-9]|TASK [0-9]|\bTASK\b|PLAN-[A-Z]|PLAN_|\bPhase [0-9]+|[Dd]rift row [0-9]+|[Ff]inding [0-9]+|§' | grep -v 'orchestrator/prompt.md' | grep -v 'PLAN_POLICY' | grep -v 'PLAN-COMMENT-STRIP'
```

Gate exemptions (2026-12-01 rulings): the Questionnaire two (`prompt.md`
content, the `PLAN_POLICY` identifier) plus the plan artifacts themselves,
which Finalize deletes. Gate widened on 2026-12-01 after TASK-001: bare
plan-phase narrative and `drift row`/`finding` ids now match. "Verdict" is a
domain word in this codebase (`VerdictBanner`, estimator verdicts) and is
not gated; only verdict sentences that name a TASK id match.

- Generated mirrors are never hand-edited: `packages/*/lib/**`,
  `.typecheck-tests/**` (git-ignored), `dsh/client.js`, and `*.map` files.
  They regenerate from `src/` via `pnpm build` and `pnpm typecheck:tests`.
- The lowercase word "plan" in its deploy/launch/compose-plan domain sense is
  correct vocabulary and stays. `packages/core/tests/plan-pieces.spec.ts` is
  a domain filename and stays. Exception (2026-12-01, TASK-002 finding): a
  lowercase "plan" that names this repo's retired build plan is in scope;
  `llamacpp.ts` "the specified set the plan names" was fixed to "the
  specified set declared here". TASK-009 gives every surviving `the plan`
  reading one editorial pass to confirm each denotes a deploy/launch/compose
  plan.

## Editing rules (apply to every task)

- R1 Target: uppercase artifact references in comments, JSDoc blocks, and
  `describe`/`it` titles: `TASK-007`, `TASK 005`, `PLAN-DRAFT-LAUNCH`, bare
  plan-phase narrative (`Phase 5 adapters`, `the Phase 10 probes`, `Phase 0
  exit criterion`), and plan shorthand that only makes sense with a task
  file ("finding 17", "drift row 8", "TASK-012's verdict"), and
  plan-document section refs (`§3.10`).
- R2 Preserve the claim: when a comment cites a task as the origin of a rule,
  rewrite it to state the rule itself in the present tense. Keep dates only
  when the date carries meaning.
- R3 Delete when redundant: if the surrounding code or comment already states
  the contract, drop the reference and its parenthetical outright.
- R4 No renames: never rename identifiers, files, fixtures, or domain words.
  Do not reflow unrelated lines.
- R5 Titles: `describe`/`it` strings keep the behavior description and lose
  the task id (`'deploy target migration (TASK 005)'` becomes
  `'deploy target migration'`).
- R6 House style per AGENTS.md: terse comments, ~80-column wrap, no em dashes,
  explain why not what, state facts directly.
- R7 Git discipline: `git add` only the exact paths you edited, then commit.
  A concurrent session may share this git index; never stage directories or
  run builds. `git status --porcelain` must be empty for your paths after
  the commit.

## Questionnaire (answers)

- Q1 `packages/orchestrator/prompt.md` (functional prompt text naming the
  PLAN/TASK workflow): answered 2026-12-01, exclude the file. Its PLAN/TASK
  mentions are the functional text of the workflow it defines, not stale
  references. The strict gate exempts this path.
- Q2 `PLAN_POLICY` mention in `packages/orchestrator/src/index.ts:71`
  (external section name justifying section order 100): answered 2026-12-01,
  keep as-is. It names a live external dsh-system-prompt section identifier,
  not a plan artifact of this repo. The strict gate exempts the token.
  Consequence: TASK-004 has no file changes; it is closed by decision.

## Tasks

### Phase A: src packages (disjoint files, one task per package group)

 - [x] [TASK-001-core-src](docs/PLAN-COMMENT-STRIP-TASK-001-core-src.md)
 - [x] [TASK-010-core-adapter-src](docs/PLAN-COMMENT-STRIP-TASK-010-core-adapter-src.md)
 - [x] [TASK-002-providers-src](docs/PLAN-COMMENT-STRIP-TASK-002-providers-src.md)
 - [x] [TASK-003-service-ui-tool-src](docs/PLAN-COMMENT-STRIP-TASK-003-service-ui-tool-src.md)
 - [x] [TASK-004-orchestrator](docs/PLAN-COMMENT-STRIP-TASK-004-orchestrator.md) (closed by Questionnaire: no changes)

### Phase B: test trees

 - [x] [TASK-005-core-tests](docs/PLAN-COMMENT-STRIP-TASK-005-core-tests.md)
 - [x] [TASK-006-providers-tests](docs/PLAN-COMMENT-STRIP-TASK-006-providers-tests.md)
 - [x] [TASK-007-ui-bundle-tests](docs/PLAN-COMMENT-STRIP-TASK-007-ui-bundle-tests.md)

### Phase C: regenerate and verify

 - [ ] [TASK-008-regenerate-mirrors](docs/PLAN-COMMENT-STRIP-TASK-008-regenerate-mirrors.md)
 - [ ] [TASK-009-final-verify](docs/PLAN-COMMENT-STRIP-TASK-009-final-verify.md)

## Task dependencies

- TASK-001, 002, 003, 005, 006, 007, and 010 are pairwise file-disjoint but
  run sequentially: they share one git index and each commits its own paths.
  (TASK-010 was added 2026-12-01 after the gate widening surfaced
  `drift row`/`finding` ids in `packages/core/src/adapter.ts`.)
- TASK-008 depends on all other open tasks.
- TASK-009 depends on TASK-008.

Note: no `Refactor:` tasks are injected. Every commit in this plan changes
comment text only; no code paths, calculations, or structures are touched,
so the code-risk review has no surface to act on.
