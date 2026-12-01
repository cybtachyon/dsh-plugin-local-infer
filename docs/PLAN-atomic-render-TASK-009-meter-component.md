# TASK-009 - Move the Meter into the component tier

Move `packages/client/src/render/Meter.tsx` to `packages/client/src/render/02-components/Meter.tsx`.

- `SEGMENT_COLORS` and the `SegmentKey` alias move out of `styles.ts` into `Meter.tsx` itself: the
  meter is their only reader (Questionnaire Q2b).
- Move the meter's inline style literals (the bar, the segment strip, the legend rows) into named
  constants inside `Meter.tsx`; a literal used twice stops being a literal.
- Update `Card.tsx`, `meter.spec.ts`, `styles.spec.ts` (the palette pin travels with the palette), and
  `card.spec.ts`.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests/meter.spec.ts packages/client/tests/styles.spec.ts` green; `pnpm build` output
committed.

**Follow-up (from TASK-001 review):** the `SegmentKey` type alias still exported from `styles.ts` is
read only by `SEGMENT_COLORS`, so this task takes it to `Meter.tsx` too. The meter's
`fill-warning rgba(255,199,0,0.12)` and `label-warning #b45309` diverge from `tokens.ts`: leave the
values as they render and hand the divergence to TASK-022.

**Follow-up (from TASK-004 review):** a bare `borderRadius: 6` is read by five files with no shared
name. This task moves its owner's site; a later tier refactor task (008, 015, or 019) promotes it to
a named radius token in `00-global/tokens.ts` if two or more final-tier owners remain.
