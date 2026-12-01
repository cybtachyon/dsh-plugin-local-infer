# TASK-002: Pin the Strata engine-directory gate as behavior

Finding A2, first half. `packages/providers/tests/adapter-parity.spec.ts`
`describe.skip('strata drift: the source deploy gates the engine directory
(drift row 5)')` is a closed verdict, not a to-do: the TASK-012 comment records
that the second case's premise is rejected because Strata declares
`requiresEngineDirectory`, whose base rule in `packages/core/src/adapter.ts`
`deployProcessPlan` returns the hard-fail detail, and a source build's launch
command is a bare wrapper name that `spawn` resolves against `PATH`, never the
cwd.

## Change

- Delete the `describe.skip` block.
- Add an enabled case in the same file that states the behavior the block now
  proves: a Strata process plan deployed with no `platform.engineDirectory`
  returns `ok: false` with the exact base detail (`the source build needs an
  engine directory (the Get step checkout) to run the OS wrapper`), runs no
  command, and spawns nothing.
- Confirm the surviving half of the old block (the engine-directory-joined
  wrapper argv) is already covered by the shared `RESOLVING_CASES` table; if a
  Strata wrapper row is missing there, add it rather than restoring the block.
- Update the file header's reading rules: the skip convention no longer applies
  to drift row 5, and every remaining `describe.skip` in the file is listed by
  name with its closed verdict (TASK-003 removes the other one).

## Definition of Done

- `packages/providers/tests/adapter-parity.spec.ts` contains zero
  `describe.skip` after TASK-003 lands; this task removes the strata one and
  its header text.
- The new case fails when the base `requiresEngineDirectory` gate is removed
  (verify by temporarily reading the gate; do not commit the probe).
- `pnpm test`, `pnpm build`, `pnpm lint` green.

## Question answers

- Question 1 (scope): all six findings run in this plan.
