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

Run on a clean tree at `4445b95` (branch `main`), with no source change needed:
every gate passed as committed, and no emit was regenerated, so this task's
commit carries only the two plan documents.

**1. `pnpm build` (exit 0).**

```
$ tsc -b --force && node scripts/build-client.mjs && node scripts/build-format.mjs && node scripts/verify-emit.mjs
wrote dsh/client.js (173045 bytes)
verify-emit: 784 tsc artifacts intact across 7 packages
```

`git status --porcelain` after the build answered nothing: the committed
`packages/*/lib/**` and `dsh/client.js` are byte-identical to the forced emit.

**2. Bundle freshness (step 2 re-check).** The condition did not hold.
`dsh/client.js` carries bytes through TASK-009, TASK-010, and TASK-011, and the
build rewrote 173045 bytes identical to HEAD, so no rebuild-only commit was
needed. `npx vitest run packages/client/tests/bundle.spec.ts`: 1 passed.
`node scripts/verify-emit.mjs` standalone: `verify-emit: 784 tsc artifacts
intact across 7 packages` (exit 0).

**3. `pnpm typecheck` (exit 0).** `$ tsc -b`, no diagnostics, no emit churn.

**4. `pnpm typecheck:tests` (exit 0).** `$ tsc -b` over the eight
`tsconfig.tests.json` projects (core, service, providers, tool, ui,
orchestrator, client, bundle); unforced, so `lib/` kept its normalized
newlines and the tree stayed clean.

**5. `pnpm test` (exit 0).**

```
 Test Files  104 passed (104)
      Tests  2067 passed (2067)
```

`packages/ui/tests/client.spec.ts` (the built-`dsh/client.js` text pins),
`packages/client/tests/carrier.spec.ts`, and `packages/client/tests/plugin.spec.ts`
were also run alone: 3 files, 44 tests passed.

**6. `pnpm test:coverage` (exit 0, thresholds cleared).** Thresholds are lines
90 / functions 93 / branches 78 / statements 90.

```
Statements   : 96.41% ( 5512/5717 )
Branches     : 87.97% ( 3813/4334 )
Functions    : 96.3% ( 1329/1380 )
Lines        : 96.83% ( 5263/5435 )
```

Per-directory rows for the packages this plan owns:

```
 orchestrator/src  |   99.46 |    96.96 |   100 |   99.45 |
 client/src        |   94.54 |    83.33 |   100 |   94.44 |
 client/src/api    |     100 |    87.93 |   100 |     100 |
 client/src/render |     100 |    66.66 | 92.30 |     100 |
```

The plan's own files: `orchestrator/src/session-mode.ts` and
`orchestrator/src/file-store.ts` 100% on all four measures;
`client/src/render/01-atoms/IconSelectPill.tsx`,
`client/src/render/00-global/session-modes.ts`, and
`client/src/render/00-global/inject-style.ts` 100%;
`client/src/render/03-layouts/OrchestrationModeControl.tsx` 97.95/90.47/100/97.87
(the one uncovered line is the stale-epoch guard in the save rejection).

**7. `pnpm lint` (exit 0).** `$ eslint .` with no findings.

**8. `prek run --files` (exit 0).** Run over all 107 paths
`git diff --name-only 39804ca^..HEAD` lists (the plan's blueprint commit through
HEAD), plus this file and `PLAN-orchestrator-composer.md`:

```
trim trailing whitespace.................................................Passed
fix end of files.........................................................Passed
check for added large files..............................................Passed
jactionlint (GitHub Actions workflows)...............(no files to check)Skipped
```

**9. Tree state.** `git status --porcelain` empty before the gates, after each
gate, and after `prek`; `coverage/` is gitignored (`.gitignore:106`).

**Pre-existing findings (not this plan's, recorded for the parent).**

- Fifteen `packages/providers/src/engines/<engine>/<engine>{Arch,Debian,Fedora}.ts`
  modules report 0/1 lines covered (each is a one-line
  `export const X = Y_LINUX` alias; no spec imports the alias by name). They sit
  below the per-file picture but the aggregate branch threshold (87.97 against
  78) has room. Untouched by this plan.
- `client/src/render` branch coverage (66.66%) is held down by files outside this
  plan: `02-components/EnginePlatformSection.tsx` (16/34 branches),
  `02-components/LifecycleControl.tsx` (70%), `03-layouts/Card.tsx` (72.78%),
  and the `render/locale.ts` seam (50%). The plan's new atom and layout are at
  100% and 90.47% branches.
- TASK-011's structure note still stands for TASK-014: `00-global` now holds
  `tokens.ts`, `keyframes.ts`, `inject-style.ts`, and `session-modes.ts`, while
  the AGENTS.md render-tree sentence names only the first two.
