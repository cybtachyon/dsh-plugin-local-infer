# TASK-006 - Full verification gate

Prove the migrated tree end to end, then commit everything.

- From a clean-intent tree run the six AGENTS.md gate commands: `pnpm build`,
  `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage`,
  `pnpm lint`. Fix whatever the gate reports; do not lower a threshold or
  delete an assertion to pass.
- Confirm on the rebuilt `dsh/client.js`: one `window.__ModuleLoader__.load`
  wrapper, exactly two runtime `require` calls, and (new) that every migrated
  token string from TASK-003's map is present in the artifact (`grep -c` each
  new `--dsw-alias-state-*` / `--dsw-alias-bg-layer-3` / color-mix recipe).
- `node scripts/build-format.mjs` before staging if a forced tests build
  churned any `lib`.
- `prek run --files <every changed path>`; commit the src, lib, tests,
  `dsh/client.js`, and the plan-file checkboxes in one commit with a message
  free of external-assistant attribution.

**Definition of Done:** all six commands exit 0, the greps pass, the working
tree is clean after the commit. Record the gate table (command, exit, note) in
this file.

## Dependencies

- TASK-005.

## Gate record (2026-12-01)

Six AGENTS.md gate commands, run in order after the three migration commits
(`d10d888`, `e223437`, `451c1e6`, which shipped src and tests without emit):

| Command | Exit | Note |
| --- | --- | --- |
| pnpm build | 0 | `tsc -b --force`; `dsh/client.js` written 156986 bytes; verify-emit: 760 tsc artifacts intact across 7 packages. A second build added zero further diff |
| pnpm typecheck | 0 | `tsc -b`, no output |
| pnpm typecheck:tests | 0 | the eight `tsconfig.tests.json` projects; unforced, so no `lib` churn beyond the build emit; build already ran `scripts/build-format.mjs` |
| pnpm test | 0 | 101 files, 1964 tests passed |
| pnpm test:coverage | 0 | All files 96.29 stmts / 87.75 branch / 96.13 funcs / 96.73 lines, above the 90/78/93/90 thresholds |
| pnpm lint | 0 | `eslint .`, no output |

`grep -c` counts on the committed `dsh/client.js`, all required > 0:
`color-mix` 5, `--dsw-alias-state-error-primary` 2,
`--dsw-alias-state-warn-primary` 3, `--dsw-alias-state-success-primary` 2,
`--dsw-alias-state-business-primary` 3, `--dsw-alias-bg-layer-3` 1,
`--dsw-alias-bg-module-platform` 1, `--dsh-font-family-code` 1,
`--dsw-alias-border-l3` 1.

Legacy aliases leading a `var()` (`"var(--dsw-alias-…` head-position grep): 0
for every one of accent, label-error/warning/success,
fill-error/warning/success/accent/quaternary, background-secondary/tertiary,
border-secondary, border-warning, surface-secondary, stroke-secondary. Raw
survivors accent, label-error, label-warning, label-success,
background-tertiary, border-secondary, stroke-secondary occur once each,
always nested after a defined state/border family name in the fallback chain;
fill-*, background-secondary, border-warning, and surface-secondary are
absent. The bundle carries one `window.__ModuleLoader__.load` call and
exactly two require call sites (`require("react")`,
`require("@deepseek-ai/dsh-client-ui-primitives")`). `carrier.spec.ts` pins
the loader contract and `bundle.spec.ts` the src/bundle freshness.

The emit commit regenerates 19 `packages/client/lib` files. Five one-line
`.d.ts.map` diffs (SelectPill, GuidelineBanner, Meter, UnsureBanner, Card)
correct map positions for unchanged `.d.ts` text: the migration commits moved
source lines without a rebuild, so the committed maps went stale.
