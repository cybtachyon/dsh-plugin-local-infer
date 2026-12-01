# TASK-015 - Refactor: component tier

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

Scope notes: a `02-components` file imports `00-global`, `01-atoms`, and the seams under `render/`
only; report and fix a component importing a layout. The panels keep the `store` prop (Questionnaire
Q3), so raise a props-in conversion only where it is a marked architectural improvement, and record
the call in this file.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

**Follow-up (from TASK-001 review):** `02-components/ProviderList.tsx` `NEW_PROVIDER_LABEL_STYLE`
(was `render/ProviderList.tsx:160`) pairs `--dsw-alias-label-secondary` with the tertiary fallback
`rgba(127,127,127,0.8)`; it goes to TASK-022 and the site carries a comment. The hand-duplicated
`var(--dsw-alias-label-error, #ff3b30)` (was `:343`) landed in TASK-010:
`ENTRY_LOGS_BUTTON_STYLE` now reads `TOKEN_LABEL_ERROR`, leaving the `03-layouts/Card.tsx` twin
(was `Card.tsx:382`) to TASK-022.

**Follow-up (from the TASK-010 move):** `02-components/ProviderList.tsx` `ENTRY_ROW_STYLE`
contributes a bare `borderRadius: 6` and the `1px solid rgba(127,127,127,0.25)` hairline (LogsPanel
reads the same hairline) to the radius- and stroke-token decisions this tier's refactor owns. The
`ENTRY_LOGS_BUTTON_STYLE` pair (`TOKEN_LABEL_ERROR` over the `GHOST_BUTTON` spread, spread last so
the ghost's `color: 'inherit'` read survives) is hand-duplicated by the title-bar Logs control in
`Card.tsx`; promote one shared danger-ghost constant once the layout tier settles.

**Follow-up (from the TASK-009 move):** `02-components/Meter.tsx` divides by `1024 / 1024 / 1024` and
calls `.toFixed(2)` at three sites (the segment tooltip, the reserve readout, the unknown-engines
body): decide here whether that is one module-private GiB formatter. The same file contributes two of
the bare `borderRadius: 6` reads (`METER_BAR_STYLE` and `UNKNOWN_ENGINES_STYLE`) to the radius-token
promotion TASK-009 hands to this tier's refactor.

**Follow-ups (from the TASK-013 extraction):**
- `ModelDirectoryRow.tsx` and `EnginePlatformSection.tsx` were extracted here beyond the task doc's
  file list, because those five free-text rows had no owner anywhere in the graph and a
  `03-layouts` file may not draw rows (TASK-016). Re-adjudicate their names and housing, or confirm
  them.
- `ChatTemplateField.tsx` still hand-draws its custom-template input with the
  `INPUT_STYLE` + `DISABLED_OPACITY` composite. Convert it to the `01-atoms/TextInput.tsx` atom, or
  record the reason it stays.
- The `fontSize: 12` note line now has three spellings: `StatusNote.tsx`,
  `ChatTemplateStatusRow.tsx`'s module-private `NOTE_STYLE`, and the raw `summaryNote` div still in
  `Card.tsx`. Consolidate onto `StatusNote` where the semantics match, and record any that must stay.

## Resolution (TASK-015)

**Tier-rule audit:** every `02-components` file imports `../00-global/*`, `../01-atoms/*`, the seams
(`../react.ts`, `../primitives-seam.ts`), same-tier siblings (`Field` -> `ChatTemplateField`;
`RegisterRow` -> `StatusNote`, and now `ChatTemplateStatusRow` -> `StatusNote`), and type-only reads
of `../../text.ts`, `../../store/*`, and `dsh-plugin-local-infer/ui` (blessed by the TASK-008
precedent). No component imports a layout, `Card.tsx`, or `styles.ts`. No upward import found;
nothing to fix. The panels (ProviderList, DepsPanel, LogsPanel, CustomArgsPanel) keep the `store`
prop per Questionnaire Q3; no props-in conversion is marked as an improvement here (each panel's
snapshot read plus its own store-module drivers is already the composed contract its specs pin).

**ModelDirectoryRow / EnginePlatformSection, confirmed:** the names and the `02-components` housing
stand. Both are form rows built from `ROW_STYLE` + `LABEL_STYLE` + the `TextInput` atom + `HelpRow`
(the same parts `LabeledSelect` composes for the selects), not full-width card sections: `Section` in
this tier names a `SECTION_STYLE`-headed group (`FormSections`), and `EnginePlatformSection` earns
its name by being exactly that (its header is `SECTION_STYLE`, its rows are the platform overrides).
They stay at these paths and names; TASK-016 draws them as-is.

**ChatTemplateField input, converted:** the custom-template row now draws through
`01-atoms/TextInput.tsx`, which gained an optional `id` prop so the label's `htmlFor` association
survives the conversion. `chattemplate.spec.ts` widens its element walker (`resolveProcess` ->
`resolveAtoms`) to expand `TextInput` and `StatusNote` elements to the native elements they draw, per
the "widen, never narrow" test rule.

**Note-line spellings, consolidated:** `ChatTemplateStatusRow.tsx`'s `NOTE_STYLE` div and the raw
`state.summaryNote` div in `Card.tsx` both became `<StatusNote>`, the third spelling of the
`fontSize: 12` note line gone; rendered DOM unchanged (all three were the same one-line 12 px `div`).
Recorded as staying: `ModelStatusRow.tsx`'s `NOTE_LINE_STYLE` (a `fontSize: 12, marginTop: 4` line
whose child is an anchor element, not the plain text `StatusNote` takes); the `OrchestratorCard.tsx`
`NOTE_STYLE` (a layout-tier file, TASK-017's); `DepsPanel.tsx`'s and `FormSections.tsx`'s
`opacity: 0.7` empty-state lines (a dimmed sentence, not a store-cell status line).

**GiB read, single source:** the `1024 / 1024 / 1024` division with `.toFixed(2)` at the Meter's
segment tooltip, reserve readout, and unknown-engines body is one module-private `formatGib` in
`Meter.tsx` (the read has no second owner, so it does not belong in `tokens.ts`; `derive.ts`'s
`(bytes / 1e9).toFixed(1)` download readout is a decimal-GB read with its own home).

**Shared hairline and radius:** the `1px solid rgba(127,127,127,0.25)` literal read by
`ProviderList.tsx` and `LogsPanel.tsx` is now the named `BOX_HAIRLINE` in `00-global/tokens.ts`, and
the bare `borderRadius: 6` read by six owners (`BUTTON_BASE`, the provider entry row, the logs
pane, the meter bar, the unknown-engines box, the install block) is `COMPACT_RADIUS` there. Values
render unchanged; the token-read decisions (`TOKEN_STROKE`'s near-miss fold, a `--dsw-radius-*`
member) name every `--dsw-*` fallback value, and both candidates are recorded in TASK-022.

**Danger-ghost pair, promoted:** the failed-launch Logs button hand-duplicated between
`ProviderList.tsx` (`ENTRY_LOGS_BUTTON_STYLE`, deleted) and `LifecycleControl.tsx` (the inline
spread, deleted; its identical-string `--dsw-alias-label-error` literal folded) is one
`DANGER_GHOST_BUTTON` in `tokens.ts`. The promotion lands in this tier (the follow-up said "once the
layout tier settles"): TASK-014 already moved the title-bar Logs control into `LifecycleControl`, so
both readers are components and the two-or-more-files rule puts the constant in `00-global`. The
spread-order defect renders verbatim (the error paint still never wins); TASK-022 owns the fix.

**Duplicate code, command-row pair:** `ModelStatusRow.tsx` and `ChatTemplateStatusRow.tsx` each
carried byte-identical `STATUS_ROW_STYLE` and `COMMAND_TEXT_STYLE` module constants; both pairs are
now `COMMAND_ROW_STYLE` / `COMMAND_TEXT_STYLE` in `tokens.ts`, with the mono read going through
`TOKEN_FONT_MONO` (identical string, zero DOM change, the TASK-008 fold precedent).

**Multiple sources of truth, token literals:** the `--dsw-*` reads that were byte-identical to a
`tokens.ts` constant now read it (`Field.tsx`'s disabled-reason and unit-label, `MeasureHint.tsx`,
`LogsPanel.tsx`'s resize-handle, `DepsPanel.tsx`'s purpose/pmUnknown/template/note colors,
`ModelStatusRow.tsx`'s link accent). Literals with no `tokens.ts` member or a divergent value stay
verbatim with comments naming TASK-022: the `NEW_PROVIDER_LABEL_STYLE` mismatched pair, the Meter
warning triple, `UnsureBanner`'s surface/stroke/label-primary/font-mono reads, `DepsPanel`'s
background-tertiary 0.08 fill, and `GuidelineBanner`'s single-site fill-quaternary (comment now at
the site: no vocabulary member is warranted for one reader).

**Pre-existing bug fixed:** `DepsPanel.tsx` (since the original feature commit `f364e84`) carried a
`//` comment as JSX text inside each dep row's purpose span, so the comment copy rendered on the
card. The copy is now a real comment and the sudo hint is a computed `sudoHint`; `depspanel.spec.ts`
asserts with `toContain`, so the removal keeps its pins green.

**TASK-014 nit, resolved inside RegisterRow:** the register-needs-save `HelpRow` moved from
`Card.tsx` into `RegisterRow` (a `help` prop beside `dirty`), restoring the pre-extraction order
row -> help -> status note when both show. The `state.dirty`-shaped bundle pin in
`packages/ui/tests/client.spec.ts` synced to `dirty && help` in the same commit; the behavior
comment travels with it.

**Bloaters, Data Clumps, Feature Envy, Shotgun Edits, Overengineering:** `ProviderList.tsx` (398
lines) is one list plus four already-separated components sharing its row data through props, not
one bloated unit; `Meter.tsx` is one cohesive meter. No method reads another class's state past its
own props or store slice. The six reviewed commits were moves plus one extraction each (the classic
Shotgun-Edit shape the plan accepts per-tier). The slim files (`StatusNote` at 24 lines) are the
plan's deliberate per-element policy. `Footer.tsx`'s exported `FOOTER_STYLE` is read by two files
(`Footer` and `OrchestratorCard`) and should join `tokens.ts` when TASK-017 re-draws the orchestrator
layout; the layout files' identical `--dsw-*` literals are theirs to fold there.

Gates: `pnpm typecheck`, `pnpm typecheck:tests`, `node scripts/build-client.mjs`,
`node scripts/build-format.mjs`, `node scripts/verify-emit.mjs`, 611 client tests, and the 27 bundle
pins green.
