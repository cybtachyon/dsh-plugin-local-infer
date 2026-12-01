# TASK-011: Fix the providers test type errors

Finding C5, `packages/providers/tests`. Baseline: 57 errors under
`packages/providers/tsconfig.tests.json` (TASK-008). Largest files:
`deps.spec.ts` 24, `sudo.spec.ts` 12, `adapters.spec.ts` 9.

## Baseline groups

- `ENGINE_DEP_PLANS.<engine>` possibly `undefined` (TS18048, 27) and one
  `TS7053` index over the package-manager map: `noUncheckedIndexedAccess` makes
  every `Record<string, …>` read optional. Fix the read site (a local guard or a
  typed lookup helper next to the plan map), not the map's type.
- `host.runStream` possibly `undefined` (TS18048, 8) and invoked-but-maybe
  (TS2722, 11) in `sudo.spec.ts` and `adapters.spec.ts`: the stub host declares
  the optional member. Type the stub as `LifecycleHost` with `runStream`
  required, or narrow once per case.
- A `LifecycleHost` stub missing `spawn` and `fetch` (TS2739, 1) in
  `acquire.spec.ts:50`.
- `exactOptionalPropertyTypes` argument literals (TS2379, 5): a spawn-options
  literal and `HardwareProfile` literals with explicit `undefined`.
- `vram.spec.ts` `TS2345` (3) and `TS2322` (2) literal mismatches, and one
  `TS2322` runner-signature mismatch.

## Shared idiom from the service pass

`grep -rn "objectContaining<" packages/providers/tests` for partial error
matchers. Vitest 5 types the argument as `DeeplyAllowMatchers<T>`, which demands
every `Error` member; the fix is `<Partial<XError>>` on the type argument, with
no runtime change. `b8f2871` applies it to 11 `LocalInferError` sites.

## Rules

Same as TASK-009: fixtures and read sites get fixed, assertions and the test
count stay put, no suppression unless Question 4 chose it with a named reason.
A shared stub host that needs the same fix in several files gets one helper
rather than per-file copies (note `adapters.spec.ts` keeps its stub module-local
on purpose, per its header).

## Definition of Done

- `tsc -b packages/providers/tsconfig.tests.json` exits 0.
- `pnpm test` green with the same providers test count; `pnpm lint` green.
- No `packages/providers/src` change unless the commit message justifies it.

## Question answers

- Question 4 (fix vs suppress): all eight packages enter the gate; every error
  gets a real fix, no suppressions. `packages/{ui,client,orchestrator,tool,
  bundle}/tests` join the same gate in TASK-012 to TASK-014.
