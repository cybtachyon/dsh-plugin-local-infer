# TASK-013 Run the repo gate and land the change

## Definition of done

- `pnpm build` passes, including `scripts/verify-emit.mjs`.
- `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage`, and
  `pnpm lint` all pass, with the coverage thresholds in `vitest.config.ts` met.
- `git status --porcelain` is clean after the build's emit and the
  `scripts/build-format.mjs` newline normalization, with no phantom `lib` diff left
  unstaged.
- `prek run --files <the touched paths>` passes, and each commit message carries no
  external assistant attribution.
- A final read of `git log --oneline` for this plan's commits shows each one naming
  the upstream reason, the first being
  `fix(providers): drop the removed Basalt parallel slot flag`.
