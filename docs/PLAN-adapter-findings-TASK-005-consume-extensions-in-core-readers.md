# TASK-005: Read the declared extensions in the core model scans

Finding B3, second half. `packages/core/src/models.ts`
`modelEntriesForEngine` and `modelCacheEntriesForEngine` switch on `engineId`
with their own extension tables. Both are called from exactly one production
site, `packages/ui/src/viewmodels/summary.ts` (the model dropdown scan), which
already holds the engine's adapter.

## Change

- Replace both `engineId` parameters with the declared data from TASK-004 (per
  the Question 2 answer): the functions become engine-neutral filters over a
  listing plus an extension set (plus the directory-repo rule for Hyper-Qwen).
- Update the ui caller to read the declaration off the adapter it already
  resolves, instead of passing `engine.id`.
- Per the Question 2 answer, either keep the two filters in
  `packages/core/src/models.ts` or move them next to the engine data; record
  the choice here with one sentence of rationale.
- Rewrite `packages/core/tests/models.spec.ts` cases to drive the filter with
  explicit extension data (the per-engine behavior stays pinned by the
  providers pin TASK-004 added, so the baseline table is not lost).

## Files

- `packages/core/src/models.ts`, `packages/core/src/index.ts`
- `packages/ui/src/viewmodels/summary.ts`
- `packages/core/tests/models.spec.ts`
- `packages/core/lib/**`, `packages/ui/lib/**`

## Definition of Done

- `grep -n "'ninfer'\|'infernix'\|'llamacpp'\|'hyperqwen'\|'strata'\|'basalt'" packages/core/src/models.ts`
  returns nothing, and the same holds for `packages/core/src/index.ts`.
- The dropdown lists for all six engines are unchanged; proven by the TASK-004
  providers pin plus a ui summary case that a per-engine scan reaches the
  render model unchanged.
- `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm test:coverage` green with the
  thresholds in `vitest.config.ts`.

## Question answers

- Question 2 (data shape and placement): answer A. The two filters stay in
  `packages/core/src/models.ts` as engine-neutral scans over declared data; the
  engine ids leave core entirely.

## Record (implemented at TASK-005)

- The two filters stayed in `packages/core/src/models.ts`: they scan the
  shared directory and hub-cache listings (fs layout knowledge core already
  owns), so moving them next to the engine data would leave core owning the
  listings while providers carried the filter half of the same scan.
- Each function takes the exact declaration fields it reads, typed as
  `Pick<EngineAdapter, ...>` slices (`modelScanExtensions` plus
  `modelScanRepoDirectories` for the flat scan, `modelFileExtensions` for the
  cache scan), so the parameter shape follows the TASK-004 declarations and
  the ui caller passes the resolved adapter itself (a structural subtype, no
  restating).
- The ui caller resolves the selected engine's adapter once through
  `registeredEngines()` and reuses it for the registration-check block (the
  old `resolveAdapter` 404 there becomes the same `undefined` guard). An
  engine id with no registered adapter keeps the old reading: empty scan and
  unregistered.
- `packages/core/src/index.ts` keeps both export names unchanged (the second
  parameter's type change is the whole contract change), and it carries no
  engine id (the DoD grep there passes on the pre-existing file).
- The ui proof covers both scans: the flat-directory case now registers fake
  adapters carrying the per-engine declarations (the
  `model-extensions.spec.ts` table), and a new hub-cache case lists the
  cached repos per declared `modelFileExtensions` (ninfer, infernix, basalt,
  hyperqwen).
