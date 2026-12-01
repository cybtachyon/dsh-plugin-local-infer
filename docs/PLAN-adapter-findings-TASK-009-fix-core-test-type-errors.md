# TASK-009: Fix the core test type errors

Finding C5, `packages/core/tests`. Baseline: 28 errors under
`packages/core/tsconfig.tests.json` (TASK-008). The plan's `609bae2` table said
27; the extra one is the TASK-006 fixture below.

## Baseline groups

- `LaunchPlan` fixtures missing `engineId` (TS2741, 8): `core.spec.ts`
  (59, 193, 304, 404, 531, 538), `deps.spec.ts` (125, 159).
- Literal-typed fixture members overriding a wider base member (TS2416, 4):
  `config-file.spec.ts` `id` overrides (144, 157, 184) and `core.spec.ts:124`
  `DeclaredAdapter`'s `defaultPort = 18020` over `StubAdapter`'s literal `8080`.
  Widen the declaration (`protected readonly defaultPort: number = 8080`,
  `readonly id: string = 'stub'`) rather than dropping the override.
- `exactOptionalPropertyTypes` keys explicitly set to `undefined` (TS2379, 4,
  TS2375, 1): `deps.spec.ts` `HardwareProfile` with `packageManager: undefined`,
  `launch-record.spec.ts` record and plan partials, a VRAM model literal, and the
  `{ pid: undefined; composeArgs: string }` fixture TASK-006 added at
  `launch-record.spec.ts` (the count rise from 27 to 28).
- `LifecycleHost` stub missing `spawn` (TS2741, 1): `deploy-steps.spec.ts:43`.
- `ParameterSpec` / `HfProgress` literal shapes (TS2345, 4), one `unit` string
  literal, one `spec-render.spec.ts` argument, and a `TS2365` operator and a
  `TS18047` possibly-null `maxCtx` in arithmetic.

## Rules

- Fix the fixture types, not the assertions: no expectation is loosened, no
  case deleted, no `@ts-expect-error` or `@ts-ignore` added unless Question 4
  chose suppressions and the case carries a comment naming the reason.
- The test count in `pnpm test` output stays identical.
- A fixture that needs a field the type does not have is a finding: record it in
  the commit message instead of casting it in.

## Definition of Done

- `tsc -b packages/core/tsconfig.tests.json` exits 0.
- `pnpm test` green with the same core test count; `pnpm lint` green.
- No `packages/core/src` change unless the commit message justifies it.

## Question answers

- Question 4 (fix vs suppress): all eight packages enter the gate; every error
  gets a real fix, no suppressions.
