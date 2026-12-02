# TASK-020 - Full verification gate

Prove the refactored tree end to end, then commit the artifacts.

- `pnpm build`, `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage` (the
  `vitest.config.ts` thresholds: lines 90 / functions 93 / branches 78 / statements 90), `pnpm lint`.
- Confirm `dsh/client.js` still declares the two runtime externals and the
  `window.__ModuleLoader__.load` wrapper (`node scripts/build-client.mjs` contract, AGENTS.md).
- `node scripts/build-format.mjs` before staging if a forced tests build churned any `lib`.
- `prek run --files <every changed path>`; commit with a message free of external-assistant
  attribution (the `commit-msg` hook rejects it).
- Fix whatever the gate reports; do not lower a threshold or delete an assertion to pass.

**Definition of Done:** all six commands exit 0 and the working tree is clean after the commit.

## Gate record

Run from a clean tree at `de272c6` (TASK-022 in). All six commands exited 0 and the gate needed no
source fixes: no threshold was lowered, no assertion was deleted, and no spec was skipped.

| Command              | Exit | Note                                                              |
| -------------------- | ---- | ----------------------------------------------------------------- |
| `pnpm build`         | 0    | `wrote dsh/client.js (156482 bytes)`; `verify-emit: 760 tsc artifacts intact across 7 packages` |
| `pnpm typecheck`     | 0    | `tsc -b` over all eight projects                                   |
| `pnpm typecheck:tests` | 0  | the eight `tsconfig.tests.json` projects                           |
| `pnpm test`          | 0    | 101 files, 1963 tests                                              |
| `pnpm test:coverage` | 0    | thresholds met (below)                                             |
| `pnpm lint`          | 0    | `eslint .` silent                                                  |

Coverage, all files, measured over the `vitest.config.ts` threshold: statements 96.29 over 90,
branches 87.75 over 78, functions 96.13 over 93, lines 96.72 over 90. The refactored tiers read
(stmts / branch / funcs / lines): `client/src` 93.75 / 83.33 / 100 / 93.61, `00-global` 100 across,
`01-atoms` 97.12 / 90.69 / 97.14 / 97.12, `02-components` 97.26 / 85.41 / 92 / 97.17, `03-layouts`
84.31 / 74.54 / 69.76 / 84.21. The layout tier sits lowest because `Card.tsx` declares its control
callbacks inline (the build-mode select, the register row, and the footer buttons), and the specs
click the atoms and components rather than the composer's copies of those closures; the config
enforces whole-tree thresholds, not per-file ones.

Bundle invariant on the committed `dsh/client.js`: one `window.__ModuleLoader__.load({ id:
'dsh-plugin-local-infer', factory: (require) => ... })` wrapper, and exactly two runtime `require`
calls (`react`, `@deepseek-ai/dsh-client-ui-primitives`), both in `requireRuntimeModules` in
`packages/client/src/plugin.ts`, the mount bootstrap the card mount path calls. Every other `react`
read under `packages/client/src` is `import type` and so disappears at emit.

`pnpm build`, `pnpm typecheck:tests`, and `node scripts/build-format.mjs` each left the working tree
clean, so the commit carries no regenerated artifacts, only this plan's checkbox.
