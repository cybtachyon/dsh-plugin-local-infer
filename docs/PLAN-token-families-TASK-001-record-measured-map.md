# TASK-001 - Record the measured token map

Transcribe the host measurement into this file so the rewrite has a written
source, then close the two open literal checks.

- Confirm the inventory: `grep -rn -- "--dsw-" packages/client/src/` lists the
  spelling sites: `00-global/tokens.ts`, `01-atoms/SelectPill.tsx`,
  `03-layouts/Card.tsx`, `02-components/Meter.tsx`, `02-components/
  UnsureBanner.tsx`, `02-components/GuidelineBanner.tsx` (plus the comment-only
  mention in `01-atoms/Button.tsx` and `02-components/LifecycleControl.tsx`).
- Read the exact legacy fallback literals inside SelectPill's style string
  (platform-hover background chain, hover chain, focus chain) and record them
  so TASK-003 copies them verbatim into TOKEN_BG_MODULE / TOKEN_BG_HOVER /
  TOKEN_FOCUS_RING_*.
- Copy into this file the measured facts and settled mapping tables from
  PLAN-token-families.md (they are the single source; reference, do not fork)
  and note any literal that contradicts the plan; if one does, fix the plan
  row before closing this task.

**Definition of Done:** this file carries the full inventory, the verbatim
fallback literals, and a statement that the plan's settled mapping matches (or
its corrected rows). No source changes.

## Dependencies

- None (feeds TASK-003).
