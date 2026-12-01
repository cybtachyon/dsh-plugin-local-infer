# TASK-012: Fix the ui test type errors

Finding C5, `packages/ui/tests`. Baseline: 31 errors under
`packages/ui/tsconfig.tests.json` (TASK-008). The plan's `609bae2` table said
23; the eight-error rise is the new group below. This package's errors are the
interesting kind: several name render-model fields the fixtures still assert, so
each one is a possible live drift the gate was supposed to catch.

## Baseline groups

- Four `expect.objectContaining<RouteError>({ status: … })` sites in
  `packages/ui/tests/{deps,launch,model,summary}.spec.ts`. Vitest 5 types the
  matcher argument as `DeeplyAllowMatchers<T>`, which demands every `Error`
  member, so the argument type becomes `Partial<RouteError>`. Established fix at
  `b8f2871` (11 identical `LocalInferError` sites in the service suite).
- Model-scan calls into the declaration `Pick` (TS2345, 8) in `summary.spec.ts`:
  since TASK-004 and TASK-005 the scans take
  `Pick<EngineAdapter, 'modelFileExtensions' | 'modelScanExtensions' |
  'modelScanRepoDirectories'>`, so a fixture literal that passes a bare object
  needs the declaration fields. Use the `fakeAdapter` scan parameter the TASK-005
  review noted rather than a per-case literal.

- `FormControl` has no `sliderMax` (TS2339, 5) in `form.spec.ts`: read
  `packages/ui/src/viewmodels/*` and decide which side is stale before editing.
  If the render model intentionally dropped `sliderMax`, the fixture stops
  asserting it and the commit body says so; if a control lost a bound it should
  still carry, record a follow-up finding instead of changing behavior here.
- `GetOutcome` has no `detail` (TS2339, 2) in `get.spec.ts`; same rule.
- `result.logs` possibly undefined (TS18048, 2) and `autoRebuild` read off
  `never` (TS2339, 2) in `launch.spec.ts`: narrow the union the way production
  code does.
- `ui.spec.ts` route-observer signature (TS2322, 1), `summary.spec.ts` a
  self-referential `const res` (TS7022, 1), two `TS2739` stub gaps, two
  `TS2345`, one `TS4114` missing `override`, one `TS2379`
  `exactOptionalPropertyTypes` literal, one `TS7022`.

## Notes from the TASK-005 review

- `packages/ui/tests/fixtures.ts` `fakeAdapter` takes an optional scan parameter
  and `stubService` takes `modelCacheEntries`. Since TASK-005 a model scan
  resolves the adapter from `registeredEngines()`, so a ui test that asserts a
  model list must register a fake adapter carrying that engine's declarations;
  an unregistered engine id now scans empty. Keep that invariant when fixing
  fixtures here.
- `packages/ui/tests/summary.spec.ts` mixes route-handler tests (download
  run-log assertions) inside view-model describes. Splitting it is optional
  scope for this task; record the split as a follow-up instead of doing it
  inside a type-fix commit.

## Rules

- Task-009 rules apply: fixtures and stubs get fixed, assertions and the test
  count stay put, no suppression.
- `packages/ui/tests/fixtures.ts` and `route-paths.ts` are shared helpers: a fix
  there is preferred over per-file copies.
- `packages/ui/tests/client.spec.ts` reads the committed `dsh/client.js`; do not
  touch that file or `packages/client/src` in this task.

## Definition of Done

- `tsc -b packages/ui/tsconfig.tests.json` exits 0.
- `pnpm test` green with the same ui test count; `pnpm lint` green.
- The commit body lists each render-model mismatch found and which side was
  stale, plus any follow-up finding raised.

## Question answer

- Question 4: all eight packages enter the gate; every error gets a real fix, no
  suppressions.
