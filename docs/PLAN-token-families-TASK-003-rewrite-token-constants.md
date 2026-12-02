# TASK-003 - Rewrite the token constants

Rewrite the constant values in `packages/client/src/render/00-global/tokens.ts`
exactly as the settled mapping table in PLAN-token-families.md states, and add
the new TOKEN_* constants (TOKEN_BG_MODULE, TOKEN_STROKE_CARD, TOKEN_FILL_CARD,
TOKEN_STROKE_WARN, TOKEN_STROKE_QUIET, TOKEN_BG_HOVER,
TOKEN_FOCUS_RING_WIDTH, TOKEN_FOCUS_RING_COLOR).

- Lift the inline `var(--dsw-*)` spellings out of `01-atoms/SelectPill.tsx`,
  `03-layouts/Card.tsx`, `02-components/Meter.tsx`,
  `02-components/UnsureBanner.tsx`, and `02-components/GuidelineBanner.tsx`
  into those new constants; the components import the constants and their
  style objects keep their shape (only which constant supplies each value
  changes). Copy each site's legacy fallback literal verbatim into the new
  constant's nested fallback.
- Update the doc comments whose claims go stale (TOKEN_BG_TERTIARY's "0.12
  alpha matches every other fill" clause; TOKEN_RADIUS_MD's decision that the
  host's 12px wins because the primitives Input atom is --dsw-radius-md; the
  module header's "every token carries a legacy fallback" wording where
  color-mix entries carry a mode-derived value instead).
- Do not change SUDO_STATE_LABEL_COLOR, the label-primary/secondary/tertiary,
  TOKEN_STROKE_L4, TOKEN_FILL_LAYER_1, the two radii constants' token names,
  COMPACT_RADIUS, or DISABLED_OPACITY.

**Definition of Done:**
`grep -rn "var(--d" packages/client/src/render/01-atoms
packages/client/src/render/02-components packages/client/src/render/03-layouts`
reports no matches (all var() spellings live in 00-global/tokens.ts; comments
naming families are fine); `pnpm typecheck` exits 0. Commit is not required
here (TASK-006 commits).

## Dependencies

- TASK-001 (settled map).
