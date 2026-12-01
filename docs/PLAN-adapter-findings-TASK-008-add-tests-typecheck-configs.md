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

## Question answer

- Question 4 (scope): all eight packages, every error fixed.
