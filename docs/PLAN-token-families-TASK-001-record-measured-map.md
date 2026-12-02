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

## Results (2026-12-01)

### Inventory (grep-confirmed)

`grep -rn -- "--dsw-" packages/client/src/` returns exactly the seven files
the plan lists. Line numbers are from commit c76d07e. Six files carry `var()`
spellings; excluding `00-global/tokens.ts` that is the five files the plan
counts against the single-spelling invariant.

- `00-global/tokens.ts` lines 22-82 and 204: the TOKEN_* vocabulary plus
  `SUDO_STATE_LABEL_COLOR`.
- `01-atoms/SelectPill.tsx` lines 66-72: the injected selector style, three
  chains, transcribed verbatim below.
- `03-layouts/Card.tsx` lines 91-94: settings-card-stroke over TOKEN_STROKE;
  settings-card-fill nesting
  `var(--dsw-alias-background-secondary, rgba(128,128,128,0.06))`.
- `02-components/GuidelineBanner.tsx` line 36:
  `var(--dsw-alias-fill-quaternary, rgba(128,128,128,0.08))` (neutral tone).
- `02-components/Meter.tsx` line 134:
  `var(--dsw-alias-border-warning, rgba(255,159,10,0.4))`.
- `02-components/UnsureBanner.tsx` lines 22-23:
  `var(--dsw-alias-surface-secondary, rgba(0,0,0,0.04))` and
  `var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08))`.

Comment-only mentions, not `var()` spellings, as the plan expects:
`01-atoms/Button.tsx` line 21 (`--dsw-alias-button-*`) and
`02-components/LifecycleControl.tsx` line 63 (`--dsw-alias-label-error`).

### Verbatim SelectPill chains (`01-atoms/SelectPill.tsx:63-72`)

The style array composes the three chains TASK-003 copies as-is.

1. Platform fill: `';background:var(--dsw-alias-bg-module-platform,' +`
   `TOKEN_BG_TERTIARY + ');...'`. The nested fallback is TOKEN_BG_TERTIARY,
   today `'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12))'`
   (tokens.ts:70), so the site expands to
   `var(--dsw-alias-bg-module-platform,var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))`.
2. Hover chain:
   `.dsh-li-selector:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,0.16))}`
3. Focus chain:
   `.dsh-li-selector:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#0a84ff));outline-offset:2px}`

The plan's TOKEN_BG_HOVER and TOKEN_FOCUS_RING_* literals match chains 2 and 3
except for spaces the plan inserts after commas. The plan's TOKEN_BG_MODULE
literal did not match chain 1; see the correction below.

### Host re-verification (2026-12-01)

`@deepseek-ai/dsh-client-ui-theme@0.2.1-alpha.3` `lib/client.js` md5
`16782f2a629a706ca7c5e5bad536661e`, the plan's fingerprint (global install at
`~/.local/share/pnpm/global/v11/35ef-…`). Light values live in the plain
`body{}` alias block; dark values in `body[data-ds-dark-theme]{}`; neither is
inside a `@media` wrapper. Every measured fact re-reproduced:

- Defined families, including `--dsw-alias-state-*` variant lists exactly as
  the plan states (error primary/secondary only; warn primary/secondary/
  tertiary/label; success primary/secondary/tertiary; business primary/
  tertiary).
- Undefined legacy aliases (0 definitions): `alias-accent`, `label-error/
  warning/success`, `fill-error/warning/success/accent/quaternary`,
  `background-secondary/tertiary`, `border-secondary`, `border-warning`,
  `surface-secondary`, `stroke-secondary`, `font-mono`.
- Radius scale xs 4, sm 8, md 12, lg 16, xl 20, panel 28;
  `--dsw-focus-ring-width:2px`; `--dsw-focus-ring-color:transparent`;
  settings-card-fill = `var(--dsw-alias-bg-layer-2)`; settings-card-stroke =
  `var(--dsw-alias-border-l4)`; `--dsh-font-family-code-default` =
  SF Mono, JetBrains Mono, Fira Code, Consolas, …
- Primitives evidence (`@deepseek-ai/dsh-client-ui-primitives@0.2.1-alpha.3`
  `lib/*.module.css`): Input 32px / `0 8px` / radius-md / l4 hairline /
  bg-layer-1; Tag quiet = bg-module-platform with state color-mix tones at
  10% (error, success, business) and 12% (warn); Button ghost l3 border and
  interactive-bg-hover; RiskConfirmation focus chain verbatim as the plan
  quotes it.
- Cited resolved values, with modes attributed by block:
  business-primary #4176e6 light / #7aaaff dark; error-primary #ec1313 light
  / #f25a5a dark; warn-primary #f59e0b; success-primary #22c55e;
  border-l3 #0000001f light / #ffffff29 dark; border-l2 #0000001a light;
  bg-layer-3 #ffffff light / #353638 dark.

### Settled-mapping statement

Every constant's current source value matches the plan table's implied
before-state, checked line by line against tokens.ts and the five site files.
Three plan rows contradicted the evidence and were corrected in
PLAN-token-families.md before closing this task:

1. TOKEN_BG_MODULE fallback: the plan gave `rgba(128,128,128,0.16)` as the
   "exact legacy fallback copied from each site". No replaced site spells
   0.16; that literal belongs to the hover chain (TOKEN_BG_HOVER). The sites
   are: SelectPill nesting TOKEN_BG_TERTIARY (the 0.12 chain),
   GuidelineBanner `rgba(128,128,128,0.08)`, UnsureBanner `rgba(0,0,0,0.04)`.
   Corrected to `var(--dsw-alias-bg-module-platform, ` + TOKEN_BG_TERTIARY +
   `)`, preserving the SelectPill site verbatim. The two banners' pre-family
   fallbacks then unify onto the shared chain; the settled choice of one
   constant for three sites already implied that.
2. TOKEN_ACCENT mode note: business-primary is #4176e6 light / #7aaaff dark
   (deepseek-500 in `body{}`, deepseek-400 in the dark block). The plan row
   had the two modes swapped.
3. TOKEN_LABEL_ERROR mode note: error-primary is #ec1313 light / #f25a5a dark
   (red-600 light, red-400 dark). The plan row had the two modes swapped.

All other rows (label primaries, four fills, TOKEN_STROKE, TOKEN_STROKE_L4,
TOKEN_BG_TERTIARY, TOKEN_FILL_LAYER_1, TOKEN_FONT_MONO, both radii, SUDO,
DISABLED_OPACITY, COMPACT_RADIUS, TOKEN_STROKE_CARD, TOKEN_FILL_CARD,
TOKEN_STROKE_WARN, TOKEN_STROKE_QUIET, TOKEN_BG_HOVER, TOKEN_FOCUS_RING_*)
agree with the source and the theme as written.

### Notes for TASK-003 and TASK-005

- `--dsh-font-family-code` (no `-default` suffix) has 0 definitions in the
  theme. The planned value nests code-default under it, mirroring the theme's
  own `var(--dsh-font-family-text, var(--dsh-font-family-text-default))`
  idiom, so the head token is the user-override slot, not an error.
- The theme defines `--dsw-focus-ring-color: transparent` at body scope.
  SelectPill today spells the identical chain, so lifting it into
  TOKEN_FOCUS_RING_* cannot change the render; whatever scopes a visible
  ring color (the shell) owns it equally before and after.
- The keep-inline comments at SelectPill:57-62, GuidelineBanner:24,
  Meter:126-127, UnsureBanner:14-17, and Card:84-89 argue the literals are
  single-site. The A1 lift supersedes them; TASK-005 must retire each
  comment with its literal.
- The TOKEN_BG_TERTIARY comment clause "The 0.12 alpha matches every other
  fill fallback here" (tokens.ts:66-69) goes stale when the four fills become
  color-mix; the plan's BG_TERTIARY row already orders the clause dropped.

**Definition of Done:** met. This file carries the full inventory, the
verbatim fallback literals, and the mapping statement with the three
corrected plan rows. No source files were changed.
