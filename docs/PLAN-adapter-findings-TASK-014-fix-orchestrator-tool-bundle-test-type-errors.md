# TASK-014: Fix the orchestrator tests and confirm tool and bundle clean

Finding C5, the three small packages. Baselines under the configs TASK-008
adds: `packages/orchestrator/tests` 5, `packages/tool/tests` 0,
`packages/bundle/tests` 0.

## Baseline groups (orchestrator)

- `orchestrator-seam.spec.ts` "This expression is not callable" (TS2349, 3): a
  stub or a `vi.fn()` shape that no longer matches the seam signature. Read the
  seam's current signature in `packages/orchestrator/src` and fix the stub.
- `orchestrator-routes.spec.ts` a self-referential `const res` (TS7022, 1) and
  an `undefined` index read (TS2538, 1).

## tool and bundle

Both are already clean, so this task only proves it: `tsc -b` on both configs
exits 0 and they stay in the `typecheck:tests` list. A `dsh-plugin-local-infer/
orchestrator` import in `packages/bundle/tests/bundle.spec.ts` is why bundle's
config must carry the `../orchestrator` reference (TASK-008); without it the
bundle program reports six `TS6307`/`TS6059` config errors that are not test
errors.

## Measured state at `ef7b503` (TASK-013 landed)

Five errors remain repo-wide, all here:

- `orchestrator-routes.spec.ts:31` TS7022, the self-referential `const res`. The
  client and ui passes fixed the two of these by dropping the `typeof res`
  annotation and letting inference land.
- `orchestrator-seam.spec.ts:78` TS2538, an `undefined` index read.
- `orchestrator-seam.spec.ts:170`, `:178`, `:180` TS2349, `.string()` reads on a
  possibly-undefined value; optional-chain or guard at the read.

`orchestrator-seam.spec.ts:155` is `mod.apply({} as Context)`. It typechecks
today; the sibling conversions are the client `applyCtx` helper and
`packages/ui/tests/bootstrap.spec.ts:127`, and the underlying signature is
follow-up finding 5. Leave the cast in place here.

## Rules

Task-009 rules apply: fixtures and stubs get fixed, assertions and the test
count stay put, no suppression.

## Definition of Done

- `pnpm typecheck:tests` exits 0 for all eight package projects.
- `pnpm test` green with the same test counts; `pnpm lint` green.

## Question answer

- Question 4: all eight packages enter the gate; every error gets a real fix, no
  suppressions.
