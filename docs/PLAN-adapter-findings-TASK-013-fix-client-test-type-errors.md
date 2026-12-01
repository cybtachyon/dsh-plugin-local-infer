# TASK-013: Fix the client test type errors

Finding C5, `packages/client/tests`. Baseline: 260 errors under
`packages/client/tsconfig.tests.json` (TASK-008), the largest block in the repo.

## Baseline groups

- Helper-return narrowing (TS2345 `El | undefined` not assignable to `El`,
  TS2532 `Object is possibly 'undefined'`, TS18047/TS18048): `card.spec.ts`
  (`'store' is possibly 'null'`, 51), `logs-stream.spec.ts` (35),
  `depspanel.spec.ts` (25), `meter.spec.ts` (16), `customargs.spec.ts` (13).
  The driver is a shared DOM-query helper (and store-creation helpers) typed
  with `noUncheckedIndexedAccess` optionals. Fix the helper once (return `El`
  with a runtime assertion that names the missing selector) rather than
  narrowing at 200 call sites; call sites that genuinely read an optional keep
  their own guard.
- Stale render-model fixtures (TS2741, 11): `providerlist.spec.ts` engine rows
  missing `defaultEngineDirectory` (10 instances of one shape). The type grew a
  required field the fixture never got. Add the field with the value the engine
  actually declares; if the field should not be required, that is a
  `packages/client/src` decision for the commit body, not a cast.
- TS2352 (8) conversions and TS2538 (6) `undefined` index reads: fix the
  expression, do not widen with `as`.

- Partial error matchers: `grep -rn "objectContaining<" packages/client/tests`.
  Vitest 5 types the argument as `DeeplyAllowMatchers<T>`, demanding every
  `Error` member; the fix is a `<Partial<XError>>` type argument with no runtime
  change (`b8f2871`).

## Rules

- Task-009 rules apply: fix fixtures and helpers, never assertions; the
  per-file test count in `pnpm test` output stays identical; no
  `@ts-expect-error`.
- Keep `packages/client/src` untouched. If a fix requires a `src` change, the
  task stops and reports it: `packages/ui/tests/client.spec.ts` pins compiled
  fragments of `dsh/client.js`, so a client `src` edit needs a rebuild and a pin
  sync that this plan does not budget.

## Definition of Done

- `tsc -b packages/client/tsconfig.tests.json` exits 0.
- `pnpm test` green with the same client test count; `pnpm lint` green.
- The commit body reports how many of the 260 fell to the helper fix versus
  per-site guards.

## Question answer

- Question 4: all eight packages enter the gate; every error gets a real fix, no
  suppressions.
