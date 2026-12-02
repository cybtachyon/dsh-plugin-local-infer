# TASK-012: Run the repo-wide gates

Prove the whole tree, not the touched packages.

# Steps

1. `pnpm build` (forces every project's emit, then the client bundle, the newline
   normalization, and `scripts/verify-emit.mjs`).
2. If a client `src` commit left `dsh/client.js` byte-identical (esbuild
   tree-shakes an export no card imports yet), that commit lifts
   `packages/client/src` above both bundle signals and
   `packages/client/tests/bundle.spec.ts` reads red in a clean tree. The remedy is
   the rebuild itself, `node scripts/build-client.mjs && node scripts/build-format.mjs`,
   which lifts the artifact mtime with identical bytes; `touch` stays banned.
   TASK-009 changes the bundle bytes, so this clears there; re-check it here.
2. `pnpm typecheck`.
3. `pnpm typecheck:tests`.
4. `pnpm test` (the full suite, including `packages/ui/tests/client.spec.ts`,
   which pins text fragments of the built `dsh/client.js`; a moved fragment is
   synced by grepping the new fragment in `dsh/client.js`, never by deleting the
   pin).
5. `pnpm test:coverage` against the thresholds in `vitest.config.ts`.
6. `pnpm lint`.
7. `prek run --files <every path this plan touched>`.
8. `node scripts/verify-emit.mjs` already ran inside the build; confirm the tree
   is clean afterwards (`git status --short` shows nothing but the intended
   files).
9. Commit any emit the gates regenerated, with a message naming the gate that
   produced it.

# Definition of Done

- Every command above exits 0, and the coverage thresholds clear.
- `git status --short` is empty after the final commit.
- The command outputs are pasted into the Results section of this file.

# Dependencies

- Depends on: TASK-005, TASK-011.
- Gates: TASK-013, TASK-014.

# Results
