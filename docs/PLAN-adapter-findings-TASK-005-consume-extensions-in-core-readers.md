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
