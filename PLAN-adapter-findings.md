# EngineAdapter Findings Close-Out

Close the six findings left open by the `EngineAdapter` base-migration work
(`dde7cbf..c6830cb`, base plan retired in `609bae2`): two behavior changes, two
data-model duplications, and two verification gaps. Repo
`/home/derek/src/dsh-plugin-local-infer`, starting head `609bae2`.

## Verification guidelines

Repo-wide gates live in `AGENTS.md` (build, test, coverage, lint, prek). These
plan-specific details sit beside them:

- `packages/*/lib` is committed: run `pnpm build` and land the emitted `lib` in
  the same commit as the `src` change (`pnpm typecheck` can report "up to date"
  over missing outputs; `pnpm build` cannot).
- `pnpm test` runs whole, never per package: `packages/ui/tests/client.spec.ts`
  pins compiled fragments of `dsh/client.js`.
- Two gates arrive with this plan: `pnpm typecheck:tests` (TASK-008, green from
  TASK-014) and `.github/workflows/ci.yml` (TASK-015). Every task that edits
  `packages/*/tests` runs the per-package `tsc -b` once that package enters the
  gate.
- Coverage verdicts (TASK-016) are judged against a fresh `pnpm test:coverage`
  run, not the checked-out `coverage/` directory.
- A red-then-green probe over a `packages/core/src` rule must patch the
  committed `packages/core/lib` copy (or rebuild) and revert it: `providers` and
  `service` sources import core through `core/lib`, so a `src`-only edit reads
  green in vain. Recorded by the TASK-002 probe.
- The "Verified baseline evidence" section is historical by design: it records
  the state at `609bae2` for the tasks to cite, and a later task leaves a line
  as measured even after its own change invalidates it.
- Commit messages carry no assistant attribution
  (`scripts/check_commit_msg_attribution.py`).

## Decisions (answered 2026-12-01)

1. Scope: all six findings, 17 tasks.
2. Finding 3: each adapter declares its model-file extension sets and the two
   core scans take that data; no engine id stays in `packages/core`.
3. Finding 4: `composeArgs` rides the stored launch record, so compose down names
   the stack compose up started. See TASK-006 for the pid-less-record constraint
   this uncovers.
4. Finding 5: all eight packages enter the typecheck gate; every one of the 408
   existing errors gets a real fixture fix, no suppressions.
5. Finding 5 wiring: the `typecheck:tests` script, the `AGENTS.md` gate list, and
   a new `.github/workflows/ci.yml` test job. No `prek` hook.
6. Finding 6: every coverage partial reachable by data gets a test; only a site
   proven unreachable-by-construction gets an ignore annotation.

## Tasks

### Phase 1: Behavior changes

 - [x] [TASK-001-gate-ninfer-download-beat](docs/PLAN-adapter-findings-TASK-001-gate-ninfer-download-beat.md)
 - [x] [TASK-002-pin-strata-directory-gate](docs/PLAN-adapter-findings-TASK-002-pin-strata-directory-gate.md)
 - [x] [TASK-003-pin-hyperqwen-untracked-health](docs/PLAN-adapter-findings-TASK-003-pin-hyperqwen-untracked-health.md)

### Phase 2: Data-model duplication

 - [x] [TASK-004-declare-adapter-model-extensions](docs/PLAN-adapter-findings-TASK-004-declare-adapter-model-extensions.md)
 - [x] [TASK-005-consume-extensions-in-core-readers](docs/PLAN-adapter-findings-TASK-005-consume-extensions-in-core-readers.md)
 - [x] [TASK-006-unify-compose-dockertag-stamp](docs/PLAN-adapter-findings-TASK-006-unify-compose-dockertag-stamp.md)
 - [x] [TASK-007-refactor-phase1-2](docs/PLAN-adapter-findings-TASK-007-refactor-phase1-2.md)

### Phase 3: Verification gaps

 - [x] [TASK-008-add-tests-typecheck-configs](docs/PLAN-adapter-findings-TASK-008-add-tests-typecheck-configs.md)
 - [x] [TASK-009-fix-core-test-type-errors](docs/PLAN-adapter-findings-TASK-009-fix-core-test-type-errors.md)
 - [x] [TASK-010-fix-service-test-type-errors](docs/PLAN-adapter-findings-TASK-010-fix-service-test-type-errors.md)
 - [x] [TASK-011-fix-providers-test-type-errors](docs/PLAN-adapter-findings-TASK-011-fix-providers-test-type-errors.md)
 - [x] [TASK-012-fix-ui-test-type-errors](docs/PLAN-adapter-findings-TASK-012-fix-ui-test-type-errors.md)
 - [x] [TASK-013-fix-client-test-type-errors](docs/PLAN-adapter-findings-TASK-013-fix-client-test-type-errors.md)
 - [x] [TASK-014-fix-orchestrator-tool-bundle-test-type-errors](docs/PLAN-adapter-findings-TASK-014-fix-orchestrator-tool-bundle-test-type-errors.md)
 - [x] [TASK-015-wire-tests-typecheck-gate](docs/PLAN-adapter-findings-TASK-015-wire-tests-typecheck-gate.md)
 - [x] [TASK-016-confirm-coverage-verdicts](docs/PLAN-adapter-findings-TASK-016-confirm-coverage-verdicts.md)
 - [x] [TASK-017-refactor-phase3](docs/PLAN-adapter-findings-TASK-017-refactor-phase3.md)

## Dependencies

- TASK-001, TASK-002, TASK-003 are independent of each other and of Phase 2; all
  three share `packages/providers/tests` with TASK-011, so Phase 3 runs after
  Phase 1.
- TASK-005 requires TASK-004.
- TASK-006 is independent of TASK-004 and TASK-005.
- TASK-007 reviews the TASK-001 to TASK-006 commits.
- TASK-009 to TASK-014 each require TASK-008 and are independent of one another.
- TASK-015 requires TASK-009 through TASK-014 (the script is green).
- TASK-016 requires TASK-015 (its new cases must satisfy the gate) and runs last
  in Phase 3 so coverage runs once over the settled suite.
- TASK-017 reviews the TASK-008 to TASK-016 commits.

## Verified baseline evidence

Measured at head `609bae2` on 2026-12-01 with the TASK-008 config shape; the task
files cite these numbers.

- Tests typecheck per package: client 260, providers 57, service 36, core 27,
  ui 23, orchestrator 5, tool 0, bundle 0. Total 408, all inside
  `packages/*/tests/**`.
- Current counts for the fix tasks, measured at `1800364` once the eight configs
  landed: client 260, providers 57, service 36, core 28, ui 31, orchestrator 5,
  tool 0, bundle 0, total 417, still zero `src` errors. The nine-error rise is
  fixture material this plan added (eight `ui/tests/summary.spec.ts` calls into
  the scan `Pick` from TASK-004 and TASK-005, one
  `core/tests/launch-record.spec.ts` pid-less fixture from TASK-006), so
  TASK-009 through TASK-014 cite these numbers rather than the table above.
- An emitted directory under the repo root needs an ESLint `ignores` entry in
  `eslint.config.mjs`: ESLint reads no `.gitignore`, so `.typecheck-tests/**` had
  to join the new output directory. `pnpm clean` also cannot reach the eight
  tests projects by design, so a forced rebuild means deleting
  `.typecheck-tests/` by hand.
- The per-code group tables in the fix tasks are indicative prose, not measured
  counts: the TASK-009 table mis-split two groups (TS2379 and TS2345) while
  still summing to its 28, and the TASK-010 table files the ProcessLine pid trio
  under `run-logs.spec.ts` where it measures in `local-infer.spec.ts`. Each fix
  task works from its measured total and records the measured split in its
  commit body. TASK-009 landed at `1ed3712` and TASK-010 at `b8f2871`, so core
  and service are 64 of 417 cleared.
- A `tsconfig.tests.json` that omits `references` (extends does not carry them)
  produces phantom errors instead of real ones: six `TS2379` `EngineAdapter`
  errors in `providers/src/index.ts`, six `TS6307`/`TS6059` in
  `bundle/tests/bundle.spec.ts`. Every config repeats its full reference list.
- Coverage at head marks these partials: `packages/core/src/adapter.ts`
  `934:cond-expr`; `packages/core/src/models.ts` statement `302`;
  `packages/core/src/spec-render.ts` statements 73, 120, 123, 148 plus branches
  `73:if`, `120:if`, `123:if`, `148:if`, `199:binary-expr`. `spec-render.ts:73`
  is a fourth partial the finding did not list.
- `packages/providers/tests/adapter-parity.spec.ts` holds exactly two
  `describe.skip` blocks, both closed verdicts (TASK-002, TASK-003).
- Two NInfer phase pins carry the phantom download beat:
  `adapters.spec.ts` `['download', 'build', 'download', 'download']` and
  `['download', 'download', 'download']`; neither plan argv carries a
  `--chat-template` flag, so the last beat is the phantom (TASK-001).

## Follow-up findings (out of this plan's scope)

Reported by task reviews, deliberately not scheduled here. TASK-017 may confirm
they are still open; the final report carries them to the user.

1. `packages/ui/tests/summary.spec.ts` (1223 lines) carries two full
   route-handler download describes inside its view-model describes (TASK-005,
   TASK-012 reviews).
2. The minimal `fakeRes` fixture is byte-identical in
   `packages/ui/tests/handlers.spec.ts` and `summary.spec.ts`; hoist it to
   `packages/ui/tests/fixtures.ts` or share one typed `FakeRes` (TASK-012).
3. `NInferAdapter.resolveChatTemplate` rewrites `plan.argv` in place, so a chat
   template rewrite reaches whatever the caller stores from the plan
   (TASK-001, TASK-006, TASK-007).
4. `pnpm clean` cannot reach the eight tests projects by design, so
   `.typecheck-tests/` needs manual deletion before a forced rebuild (TASK-008).
5. `packages/client/src/plugin.ts` `apply(ctx: Context)` types the whole cordis
   `Context` though the bootstrap reads only `ctx.inject`, so three suites carry
   a conversion (client `applyCtx`, `ui/tests/bootstrap.spec.ts:127`,
   `orchestrator-seam.spec.ts:155`). A narrow structural parameter removes all
   three and needs a `dsh/client.js` rebuild plus a `client.spec.ts` pin sync
   (TASK-013).
6. `LocalInferSummary['engines'][number]` declares `defaultEngineDirectory`
   required while the sibling `defaultBuildCommand` and `defaultDockerTag` are
   optional, though all three derive the same way in
   `packages/ui/src/viewmodels/summary.ts:64-71, 426-430`; eleven client fixtures
   grew the field at once because of it (TASK-013).
7. Client test fixture duplication: five near-identical route-table fetch stubs,
   three host-scope mocks, and eight spec files hand-copying the `El` element
   helpers. `packages/client/tests/nth.ts` is the first shared extraction
   (TASK-013).
8. Latent undefined-hiding idioms still in the client specs: `selectOf` ends in a
   `children(row).find(...) as El`, `tagTone` uses `children(chip)[0]!`,
   `cancelButton!.props.onClick`, and `renderRow` reads `.find()` results through
   `?.` (TASK-013). In TASK-017's scope: fold them into the `nth` idiom. Closed:
   folded at TASK-017's commit into the `nth` / new `first` guard idiom
   (chattemplate `selectOf` and the status-row describe, logspanel `tagTone`,
   depspanel `cancelButton`); the remaining client `!` reads (`actions.spec`,
   `logspanel` chips and pill, `mount-e2e` DOM queries) stay with item 7.
9. `AGENTS.md` Architecture opens with the six-package brace list
   `packages/{core,service,providers,tool,ui,bundle}`; the workspace has eight, so
   `client` and `orchestrator` are missing from the list even though prose
   elsewhere covers the client (TASK-015). In TASK-017's scope. Closed: the
   brace list names the eight packages at TASK-017's commit, with an added
   **orchestrator** Architecture bullet.
10. `packages/service/src/index.ts` branch coverage measured 79.13 percent against
    the 78 threshold, the tightest margin in the repo, and these data-reachable
    partials stay open beyond the ten scheduled sites: `models.ts:142` and `:311`
    (an equal-mtime snapshot pair would close 311), `ninferAdapter.ts:232, 278,
    306, 320`, and `watchAdoptedEngine`'s poll liveness arm at 1071 with its
    `modelId` arm at 1075 (TASK-016).
