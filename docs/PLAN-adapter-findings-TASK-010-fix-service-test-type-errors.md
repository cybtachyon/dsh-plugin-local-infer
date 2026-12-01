# TASK-010: Fix the service test type errors

Finding C5, `packages/service/tests`. Baseline: 36 errors under
`packages/service/tsconfig.tests.json` (TASK-008).

## Baseline groups

- `undefined` used as an index (TS2538, 14) in `local-infer.spec.ts`: reads like
  `map[someOptional]`. Guard the key or read through a local that narrows.
- `expect(...rejects)` shapes against `LocalInferError` (TS2345, 11) in
  `local-infer.spec.ts`: the thrown-value matcher literal does not satisfy the
  error class shape. Decide per case: `rejects.toThrow(/message/)` for a
  message pin, or a typed `catch` that reads `.code`. Do not widen the service
  type to satisfy a fixture.
- `ProcessLine` fixtures missing `pid` (TS2741, 3) and a `RunLogEvent` `text`
  read (TS2339, 2) in `run-logs.spec.ts`.
- `SurfaceAdapter` (defaults.spec.ts): `renderLaunch` returns a literal missing
  `engineId` (TS2416, 1) and the fixture is not assignable to `EngineAdapter`
  under `exactOptionalPropertyTypes` (TS2379, 3).
- `LaunchPlan` fixtures missing `engineId` (TS2741, 2).

## Rules

Same as TASK-009: fix fixtures, keep assertions and the test count, no
suppression unless Question 4 chose it and a comment names the reason.

## Definition of Done

- `tsc -b packages/service/tsconfig.tests.json` exits 0.
- `pnpm test` green with the same service test count; `pnpm lint` green.
- No `packages/service/src` change unless the commit message justifies it.

## Question answers

- Question 4 (fix vs suppress): all eight packages enter the gate; every error
  gets a real fix, no suppressions.
