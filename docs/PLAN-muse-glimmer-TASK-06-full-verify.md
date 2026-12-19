# TASK-06: full gates, emit lib outputs, final commit

Depends on TASK-01 through TASK-05. From the repo root, in order:

1. `pnpm build` (forces the emit into the tracked `packages/*/lib`, rebuilds
   `dsh/client.js`, normalizes newlines, and runs `scripts/verify-emit.mjs`).
   The Basalt surface and facts changes land in
   `packages/providers/lib/engines/basalt/basalt.js`,
   `basalt.d.ts` (`BasaltModelId` gains `'muse-glimmer-15-30b'`),
   `packages/providers/lib/vram.js`, and their maps.
2. `pnpm typecheck:tests`.
3. `pnpm test` (full vitest suite; coverage thresholds in `vitest.config.ts`
   must clear).
4. `pnpm lint`.
5. Stage every changed file (src, tests, READMEs, gap doc, emitted `lib/`
   outputs) and run `prek run --files <staged paths>`; fix what it reports.
6. Commit the emitted outputs with the source commit already landed if the
   build left only `lib/` churn: message `chore(providers): emit the Muse
   Glimmer lib outputs`. If the build produced no diff (outputs already
   committed by earlier tasks' staging), skip the commit and say so.
7. `git status --short` must end clean (tracked files; `tsconfig.tsbuildinfo`
   is git-ignored).

DoD: all gates green; `git status --short` clean; report the vitest totals.
If a gate fails for a reason outside the Muse Glimmer change, do not fix
unrelated code; report it as a pre-existing issue.
