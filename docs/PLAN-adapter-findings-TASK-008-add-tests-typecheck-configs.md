# TASK-008: Add the per-package tests typecheck configs and script

Finding C5, the gate itself. No gate type-checks `packages/*/tests`: the root
`tsconfig.json` references only `include: ["src"]` projects, Vitest transpiles
specs without checking types, and `eslint.config.mjs` uses the non-type-aware
preset. A base-class contract change therefore passed CI with a broken fixture
throughout the base-migration plan.

## Decision (Question 4)

All eight packages enter the gate and every existing error gets a real fix,
across TASK-009 to TASK-014.

## Shape (verified at head `609bae2`)

One config per package, `packages/<p>/tsconfig.tests.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "rootDir": ".",
    "outDir": "../../.typecheck-tests/<p>",
    "emitDeclarationOnly": true,
    "declarationMap": false
  },
  "include": ["src", "tests"],
  "references": [ /* the package's references, repeated */ ]
}
```

Four constraints the probes established:

- `composite` projects may not set `noEmit` (TS6304), hence
  `emitDeclarationOnly` into the gitignored `.typecheck-tests/`.
- `references` must be repeated in each `tsconfig.tests.json` (`extends` does not
  carry them): without a complete list the project-reference redirect does not
  fire, `packages/*/src` enters the program twice (source plus `lib/*.d.ts`),
  and the run reports phantom errors, six `TS2379` `EngineAdapter` errors in
  `providers/src/index.ts` for a missing `../core`, and six `TS6307`/`TS6059` in
  `bundle/tests/bundle.spec.ts` for a missing `../orchestrator`.
- `packages/bundle` has no `tsconfig.json`, so its config extends
  `../../tsconfig.base.json` directly and repeats all six project references
  (`../core`, `../service`, `../providers`, `../tool`, `../ui`,
  `../orchestrator`).
- The eight test projects stay out of the root `tsconfig.json` references, so
  `pnpm build` and `pnpm typecheck` keep compiling `src` only.

Reference lists: `core` none; `service` `../core`; `providers` `../core`,
`../service`; `tool` `../core`, `../service`; `ui` `../core`, `../service`,
`../providers`; `client` `../ui`; `orchestrator` none; `bundle` all six others.

## Change

- Add the eight `packages/*/tsconfig.tests.json`.
- Add the root script `typecheck:tests`: `tsc -b` over the eight configs.
- Add `.typecheck-tests/` to `.gitignore`.
- Do not wire the script into a gate list (TASK-015) and do not touch any test
  file (TASK-009 to TASK-014).

## Baseline to record in the commit message

| package        | errors |
| -------------- | ------ |
| client         | 260    |
| providers      | 57     |
| service        | 36     |
| core           | 27     |
| ui             | 23     |
| orchestrator   | 5      |
| tool           | 0      |
| bundle         | 0      |
| total          | 408    |

## Definition of Done

- `pnpm typecheck:tests` runs and fails with exactly the table's errors, all
  inside `packages/*/tests/**` (no `src` errors).
- `pnpm build`, `pnpm typecheck`, and `pnpm test` are unaffected: the new files
  must not change how `resolve.tsconfigPaths` resolves a bare specifier in a
  test. If they do, point `resolve.tsconfigPaths` at an explicit project in
  `vitest.config.ts` and record the change in the commit body.
- `git status` is clean after `pnpm build` and `pnpm typecheck:tests`
  (`.typecheck-tests/` ignored, `packages/*/src` free of stray `.d.ts`). A probe
  run whose file list reaches `src` can leave a tracked `packages/*/lib` carrier
  rewritten in raw emit form; `node scripts/build-format.mjs` restores the
  canonical bytes, and `node scripts/verify-emit.mjs` confirms the count. Never
  stage a raw-emitted carrier.

## Landed

The eight configs, the `typecheck:tests` script, and the `.typecheck-tests/`
ignore entry follow the shape above with the reference lists as recorded. The
script exits nonzero by design until TASK-009 to TASK-014 clear it.

The counts at this head sit nine above the `609bae2` table, because Phase 1 and
Phase 2 landed after that measurement:

| package      | baseline | measured |
| ------------ | -------- | -------- |
| client       | 260      | 260      |
| providers    | 57       | 57       |
| service      | 36       | 36       |
| core         | 27       | 28       |
| ui           | 23       | 31       |
| orchestrator | 5        | 5        |
| tool         | 0        | 0        |
| bundle       | 0        | 0        |
| total        | 408      | 417      |

All 417 land inside `packages/*/tests/**`; the run reports no `src` error and
leaves no declaration under `packages/*/src`. The nine new ones trace to the
later commits, confirmed by re-running these eight configs over a throwaway
worktree at `609bae2`, which reproduced the table exactly: eight `TS2345` in
`ui/tests/summary.spec.ts` where TASK-004 and TASK-005 added
`modelScanRepoDirectories` to the `Pick<EngineAdapter, ...>` that spec calls,
and one `TS2379` in `core/tests/launch-record.spec.ts` at the fixture TASK-006
added.

One change beyond the plan's list: `eslint.config.mjs` now ignores
`.typecheck-tests/**`. ESLint reads no `.gitignore` and skips no dot-directory
by default, so the new declaration output was linted and `pnpm lint` failed on
`.typecheck-tests/client/src/text.d.ts`.

Verified here: `pnpm build` (620 artifacts verified), `pnpm typecheck`,
`pnpm test` (101 files, 1952 tests), and `pnpm lint` all green, and `git status`
clean after a `pnpm build` followed by `pnpm typecheck:tests`.

## Pre-existing issues discovered (for the parent agent)

- The plan's baseline table is stale for the two fix tasks that follow: TASK-009
  owns 28 core errors, not 27, and TASK-012 owns 31 ui errors, not 23. The
  section stays as measured by design; this is the current count.
- `pnpm clean` (`tsc -b --clean` over the root `tsconfig.json`) cannot reach the
  eight tests projects, since the root references exclude them by design.
  `.typecheck-tests/` is gitignored but never cleaned, so a forced rebuild of a
  stale declaration output needs the directory deleted by hand.

## Question answer

- Question 4 (scope): all eight packages, every error fixed.
