# TASK-022 - Reconcile the divergent token fallbacks

TASK-001 found token spellings that a later fold cannot absorb silently: the same `--dsw-*` token is
written with different legacy fallbacks in different files, so a value depends on which file renders
it (Multiple Sources of Truth). Decide each case deliberately, then express it through the named
token constant in `render/00-global/tokens.ts`.

- `01-atoms/Throbber.tsx` `borderTopColor` and `01-atoms/TextShimmer.tsx` `SHIMMER_TEXT_STYLE`
  gradient (were `render/primitives.tsx:188` and `:264`) use `--dsw-alias-label-primary` with
  `#1d1d1f`; `03-layouts/Card.tsx` (was `Card.tsx:685`) uses `rgba(0,0,0,0.8)`; `tokens.ts` declares
  `rgba(0,0,0,0.85)`.
- `02-components/ProviderList.tsx` `NEW_PROVIDER_LABEL_STYLE` (was `render/ProviderList.tsx:160`)
  pairs `--dsw-alias-label-secondary` with the tertiary fallback `rgba(127,127,127,0.8)`: either the
  token name or the fallback is wrong. The site carries a comment saying so.
- `02-components/Meter.tsx` `UNKNOWN_ENGINES_STYLE` (was `render/Meter.tsx:133` and `:135`) uses
  `fill-warning` `rgba(255,199,0,0.12)` and `label-warning` `#b45309` where `tokens.ts` declares
  `rgba(255,159,10,0.12)` and `#ff9f0a`. The site carries a comment saying so.
- `02-components/UnsureBanner.tsx` `KILL_COMMANDS_STYLE` (was `Card.tsx:700`) uses `font-mono` with
  the bare `monospace` fallback. The `:837`-family reads (the model-status and chat-template status
  command lines) landed on `TOKEN_FONT_MONO` with the TASK-015 fold into `COMMAND_TEXT_STYLE`.
- `--dsw-alias-background-tertiary` reads two fallback values (found in the TASK-004 review): the
  layer-1 composites nest it with `rgba(128,128,128,0.12)` (`00-global/tokens.ts`
  `TOKEN_FILL_LAYER_1`, `01-atoms/NumberField.tsx` was `:106`, `03-layouts/OrchestratorCard.tsx` was
  `:56`, `01-atoms/SelectPill.tsx` was `:51`), while the direct reads use `rgba(128,128,128,0.08)`
  (`02-components/DepsPanel.tsx` carrying `INSTALL_BLOCK_STYLE`, was `styles.ts:145`, and the
  `01-atoms/Tag.tsx` `TAG_TONE_STYLES.quiet` fill, was `render/primitives.tsx:208`).
- The hand-duplicated `var(--dsw-alias-label-error, #ff3b30)` (was `Card.tsx:382` and
  `render/ProviderList.tsx:343`) becomes the named token. Both halves landed on `TOKEN_LABEL_ERROR`
  (the provider-list half in TASK-010; the title-bar twin, since TASK-014 in
  `02-components/LifecycleControl.tsx`, in TASK-015 through `DANGER_GHOST_BUTTON`). What is left for
  here is the spread-order paint defect named in the TASK-010 addendum below.
- Where a divergence turns out to be intentional, keep it and say why in a one-line comment at the
  site; the point is that no divergence is left unexplained.

**Definition of Done:** every `--dsw-*` read in `packages/client/src` either goes through a
`tokens.ts` constant or carries a comment naming the reason it does not; `pnpm typecheck` and
`npx vitest run packages/client/tests` green; `pnpm build` output committed.

**Added by the TASK-006 review:** `01-atoms/SelectPill.tsx` injects a CSS string that reads
`--dsw-alias-bg-module-platform` with the `--dsw-alias-background-tertiary` 0.12 inner fallback, a
different spelling from `TOKEN_FILL_LAYER_1`. Decide here whether an injected CSS text string joins
the token vocabulary (a small string helper) or stays a literal with a comment.

**Added by the TASK-008 review:** the two `#1d1d1f` reads confirmed at their atoms
(`01-atoms/Throbber.tsx` `borderTopColor`; `01-atoms/TextShimmer.tsx` `SHIMMER_TEXT_STYLE` gradient);
the atom tier left both values verbatim. TASK-008 renamed the remaining atom fallback reads into the
identical-string `tokens.ts` constants (zero DOM change), so three atom literals are left for this
task to decide: `Tag.tsx` `TAG_TONE_STYLES.info` background `--dsw-alias-fill-accent` (no `tokens.ts`
member exists yet), the quiet 0.08 fill already listed above, and `StateDot.tsx`'s `done` glyph
painted with the bare `#34c38f` (no `--dsw` read at all, while `TOKEN_LABEL_SUCCESS` and Tag's
success tone read `--dsw-alias-label-success`). `SelectPill.tsx`'s injected CSS also spells the
`--dsw-alias-label-primary` read as `rgba(0,0,0,0.85)` and the disabled opacity as `0.5` in string
form; the atoms' numeric dim constant is now `DISABLED_OPACITY`.

**Added by the TASK-010 move:** both Logs buttons spread `GHOST_BUTTON` after their `color`, so
`color: 'inherit'` wins and the error paint never renders. Fixing it is a visible change, so settle
it here and say which host token the control reads. TASK-015 folded the two hand-duplicated spellings
(the provider entry row and the title-bar control, the latter now in
`02-components/LifecycleControl.tsx`) into one `DANGER_GHOST_BUTTON` in `tokens.ts` with the defect
rendered verbatim; the spread-order decision is all that remains. The
`'1px solid rgba(127,127,127,0.25)'` hairline read by `02-components/ProviderList.tsx`
`ENTRY_ROW_STYLE` and `02-components/LogsPanel.tsx` `LOGS_TEXTAREA_STYLE` is named `BOX_HAIRLINE` in
`00-global/tokens.ts` since TASK-015 (values unchanged); decide here whether it folds into
`TOKEN_STROKE`'s `rgba(128,128,128,0.24)` read or keeps its own name as the vocabulary's sub-box
stroke. The bare `borderRadius: 6` reads the tier shares are named `COMPACT_RADIUS` since TASK-015
(`BUTTON_BASE`, `ENTRY_ROW_STYLE`, `LOGS_TEXTAREA_STYLE`, `METER_BAR_STYLE`, `UNKNOWN_ENGINES_STYLE`,
`INSTALL_BLOCK_STYLE`); decide here whether a `--dsw-radius-*` member replaces the literal.

**Added by the TASK-012 split:** `02-components/ChatTemplateStatusRow.tsx` `COMMAND_TEXT_STYLE`
hand-wrote the `--dsw-alias-font-mono` read (the spelling is the identical string `TOKEN_FONT_MONO`
declares) and the model-status link hand-wrote the `--dsw-alias-accent` read, identical to
`TOKEN_ACCENT`. Both identical spellings folded into the vocabulary in TASK-015: the command lines
share the `tokens.ts` `COMMAND_TEXT_STYLE` (reading `TOKEN_FONT_MONO`) and
`02-components/ModelStatusRow.tsx` `LINK_STYLE` reads `TOKEN_ACCENT`. The remaining font-mono and
label-primary divergences (the `UnsureBanner` reads above) stay decided here.

**Added by the TASK-015 refactor:** the component tier's `--dsw-*` reads that were byte-identical to
a `tokens.ts` constant now read it (`Field.tsx`'s disabled-reason and unit-label, `MeasureHint.tsx`,
`LogsPanel.tsx`'s resize handle, `DepsPanel.tsx`'s purpose / pmUnknown / template / note colors, the
command pair and the accent above). What is left for this task is the genuinely divergent set
enumerated above, plus the two named candidates from the TASK-010 addendum (`BOX_HAIRLINE` versus
`TOKEN_STROKE`, `COMPACT_RADIUS` versus a radius token). `GuidelineBanner.tsx`'s
`--dsw-alias-fill-quaternary` read keeps a site comment (the vocabulary's only such read: no member
warranted for one site); `OrchestratorCard.tsx` keeps its identical literals for TASK-017 to fold
with the layout tier.

**Added by the TASK-019 pass:**
- `02-components/LogsPanel.tsx` carries a bare `monospace` fallback and `02-components/UnsureBanner.tsx`
  carries `rgba(0,0,0,0.8)` for `--dsw-alias-label-primary` plus a bare `monospace` `font-mono`
  fallback. Both are the last unowned hand-spellings from the TASK-001 review.
- The Logs-button `GHOST_BUTTON` spread-order defect is yours to settle and fix: the author's intent is
  the error paint (the comment and the `aria-label` both say so), so reorder the spread so the error
  color wins, in both `02-components/LifecycleControl.tsx` and
  `02-components/ProviderList.tsx` (`ENTRY_LOGS_BUTTON_STYLE`), and name the host token each reads.
- `02-components/RegisterRow.tsx` composes its register-failed note the way the download note used to:
  it prefixes `t.registerFailed` onto a cell detail `performRegister` already prefixed, so a refusal
  renders "Register failed: Register failed: ...", and it gates the timeout on the `'timeout'`
  literal instead of `ACTION_TIMEOUT_DETAIL`. Fix it to the ack-note rule TASK-019 settled.
