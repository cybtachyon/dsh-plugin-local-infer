# TASK-007: Refactor pass over Phase 1 and Phase 2

Review the files touched by the previous 6 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Scope

The commits behind TASK-001 through TASK-006. Files in view:
`packages/providers/src/engines/ninfer/ninferAdapter.ts`,
`packages/providers/tests/adapter-parity.spec.ts`,
`packages/core/src/adapter.ts`, `packages/core/src/models.ts`,
`packages/core/src/index.ts`, `packages/ui/src/viewmodels/summary.ts`,
`packages/ui/src/ops/engine.ts`, `packages/core/src/launch-command.ts`, and the
six adapter files.

## Definition of Done

- Each of the eight risk headings gets a one-line verdict (resolved, or
  not present with the reason) in the commit message body.
- No behavior change: `pnpm test`, `pnpm build`, `pnpm lint`,
  `pnpm test:coverage` green with the `vitest.config.ts` thresholds.
- Any risk deliberately left unresolved gets a code comment naming the reason.

## Record (implemented at TASK-007)

Risk-by-risk verdicts over the TASK-001 to TASK-006 commits (each also stated
line by line in the implementing commit message):

- Multiple Sources of Truth, resolved. The identical extension arrays
  (`['.ninfer']`, `['.ninfer', '.infernix']`, `['.gguf']`) were spelled twice
  per adapter (once on `modelFileExtensions`, once on `modelScanExtensions`);
  each adapter now declares one module-level const that initializes both
  fields, the shape TASK-004's DoD allowed and Basalt already used. The
  "registered adapter for an engine id" lookup was spelled twice (`resolveAdapter`
  and the inline `registeredEngines().find` in `buildSummary`); `findAdapter`
  is now the lookup's one home and `resolveAdapter` composes its 404 on the
  miss.
- Duplicate Code, resolved (pins). `adapter-parity.spec.ts` carried two
  near-clone describes (llamacpp and infernix "the spawn resolves the launch
  binary") and a healthCheck-200 loop whose engine list re-spelled
  `LOCAL_ENGINES` plus a hand-copied Hyper-Qwen body; the five binary cases
  now ride one `RESOLVING_CASES` loop and all six engines ride one
  `HEALTH_CASES` loop (Hyper-Qwen on its compose plan, gaining the fetch-count
  assertion the copy had dropped).
- Bloaters, not present. The six commits add data declarations, guard lines,
  and one-line call sites; no method gained a second job. The pre-existing
  large bodies (`buildSummary`, `launchEngine`, the `EngineAdapter` base) are
  untouched shapes from before the migration, and re-splitting them is outside
  a no-behavior-change pass.
- Data Clumps, resolved upstream and absent now. TASK-001 folded the
  `onLog`/`onProgress` sinks into the `BeforeSpawnOptions` bag already riding
  `beforeSpawn`; `launchRecordFromPlan`'s pid/parentPid/previousPids builder
  signature predates the migration and gains no new clump from the optional
  pid (the callers pass `result.pid` and `result.parentPid` by name).
- Shotgun Edits, not present. TASK-004's per-adapter declarations and
  TASK-006's core/service/ui pid guards are the irreducible file set of those
  one idea each; no commit's singular change could have landed in fewer files.
- Feature Envy, not present. The new core filters take the exact
  `Pick<EngineAdapter, ...>` declaration slices they read, and
  `stampComposeArgs` exists so the plan owner and the platform owner each
  touch only one field of the other's data shape.
- Magic Numbers, not present. New literals are fixture data in specs (ports,
  profile strings) or named constants (`COMPOSE_DEFAULT_*`,
  `DOCKER_SERVE_PORT`); the `slice(-8)` pid-list cap and the per-engine
  `defaultPort` carry their rationale inline.
- Overengineering, not present. `stampComposeArgs` has three live callers and
  `modelScanRepoDirectories` is the boolean TASK-004 recorded as the shape
  that reproduces the baseline table without a second filter arm; no new
  single-line wrappers or thin classes.

## Pre-existing issues discovered (for the parent agent)

- The compose record persist is not gated on the Get steps passing: a
  hyperqwen launch whose Get steps fail (`settleGetFailure`, which runs
  before `stampComposeArgs`) still stores a pid-less, composeArgs-less record
  because `persistLaunchRecord` gates on plan kind, not on deploy. The
  record's consumers are unaffected (stop falls back to the platform lookup,
  re-link answers 'foreign'), so this rides the TASK-006 review posture
  ("persists whatever the health verdict says"); noting it in case the
  posture should name the Get-failure arm too.
- `resolveChatTemplate` mutates the caller's `plan.argv` in place (the
  TASK-006 note already recorded it; unchanged here).
