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
- `03-layouts/Card.tsx` (was `Card.tsx:700`) uses `font-mono` with the bare `monospace` fallback;
  `:837` matches `TOKEN_FONT_MONO`.
- `--dsw-alias-background-tertiary` reads two fallback values (found in the TASK-004 review): the
  layer-1 composites nest it with `rgba(128,128,128,0.12)` (`00-global/tokens.ts`
  `TOKEN_FILL_LAYER_1`, `01-atoms/NumberField.tsx` was `:106`, `03-layouts/OrchestratorCard.tsx` was
  `:56`, `01-atoms/SelectPill.tsx` was `:51`), while the direct reads use `rgba(128,128,128,0.08)`
  (`02-components/DepsPanel.tsx` carrying `INSTALL_BLOCK_STYLE`, was `styles.ts:145`, and the
  `01-atoms/Tag.tsx` `TAG_TONE_STYLES.quiet` fill, was `render/primitives.tsx:208`).
- The hand-duplicated `var(--dsw-alias-label-error, #ff3b30)` (was `Card.tsx:382` and
  `render/ProviderList.tsx:343`) becomes the named token. The provider-list half landed in TASK-010
  (`02-components/ProviderList.tsx` `ENTRY_LOGS_BUTTON_STYLE` reads `TOKEN_LABEL_ERROR`); the
  `03-layouts/Card.tsx` Logs-control twin remains here.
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

**Added by the TASK-010 move:** both Logs buttons (the title-bar control and the provider entry row)
spread `GHOST_BUTTON` after their `color`, so `color: 'inherit'` wins and the error paint never
renders. Fixing it is a visible change, so settle it here and say which host token the control reads.
Also decide the `'1px solid rgba(127,127,127,0.25)'` hairline read by
`02-components/ProviderList.tsx` `ENTRY_ROW_STYLE` and `02-components/LogsPanel.tsx`
`LOGS_TEXTAREA_STYLE` (hoisted into the named constant in TASK-011, where the site carries a
comment), a near-miss for `TOKEN_STROKE`'s `rgba(128,128,128,0.24)`.

**Added by the TASK-012 split:** `02-components/ChatTemplateStatusRow.tsx` `COMMAND_TEXT_STYLE`
hand-writes the `--dsw-alias-font-mono` read (the spelling is the identical string
`TOKEN_FONT_MONO` declares, so folding it is a zero-DOM rename); the site carries a comment. The
`03-layouts/Card.tsx` model-status link beside the status row (still `Card.tsx` until TASK-016)
hand-writes the `--dsw-alias-accent` read, identical to `TOKEN_ACCENT`. Decide whether the
identical hand-spellings join the vocabulary with the rest of the font-mono and accent reads listed
above.
