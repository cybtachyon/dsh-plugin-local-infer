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
