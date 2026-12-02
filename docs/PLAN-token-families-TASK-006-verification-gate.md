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
