# TASK-008 - Refactor: atom tier

Review the files touched by the previous 3 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Scope note: restrict fixes to `render/01-atoms/**`. An atom may import `00-global` only, never
`02-components` or `03-layouts`; report and fix an upward import. Keep the primitives seed access
going through `00-global/primitives-seam.ts` so no atom requires the seed directly.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this
file with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

**Follow-up (from TASK-001 review):** `render/primitives.tsx:188` and `:264` read
`--dsw-alias-label-primary` with the `#1d1d1f` fallback where `tokens.ts` declares
`rgba(0,0,0,0.85)`. Do not fold them here: record them for TASK-022 and note the atom that now owns
each read.

**Correction (from the TASK-005 split):** the follow-up above cites `render/primitives.tsx:188` and
`:264`. Those coordinates are dead. The two `--dsw-alias-label-primary` `#1d1d1f` reads moved
verbatim into `01-atoms/Throbber.tsx` (`borderTopColor`) and `01-atoms/TextShimmer.tsx`
(`SHIMMER_TEXT_STYLE` gradient); hand those names, not the old paths, to TASK-022. The same split left
`progressStripFillStyle` exported from `01-atoms/ProgressStrip.tsx` with no reader outside the atom:
make it module-private here, or record why the export stays.

**Wording note:** the scope note above says the seam lives at `00-global/primitives-seam.ts`. It does
not: per Questionnaire Q6 the seam is `render/primitives-seam.ts`. Read it as that path and create no
second seam.

**Follow-up (from the TASK-006 move):** `packages/client/tests/numberfield.spec.ts` and
`selectpill.spec.ts` still open with `describe('... (render/NumberField.tsx)')` style labels naming
paths that no longer exist. Fix the labels here (labels only, no assertion change).

**Follow-ups (from the TASK-007 split):** bless or restructure `InlineWarning.tsx`'s type-only import
from `dsh-plugin-local-infer/ui` against the tier rule (a type-only ui read is not a runtime
dependency, so recording it as allowed is likely right); pick one optional-prop spelling across the
atoms (`?: T | undefined` with a default absorbing undefined, versus the older call-site conditional
spread); drop or justify `IconRefreshOutlineRegular` in `render/primitives-seam.ts`'s
`PrimitivesModule`, which no renderer reads.

## Resolution (TASK-008)

**Tier-rule audit:** every `01-atoms` file imports only `../00-global/*`, the seams
(`../react.ts`, `../primitives-seam.ts`), and same-tier siblings (`ProcessButton` -> Button +
Throbber; `Select` -> SelectPill). The store reads are type-only (ProgressStrip's `GetProgressState`,
Tag's `StepTone`) and the ui read is type-only (InlineWarning). No atom imports a `render/` root
file, `Card.tsx`, `styles.ts`, or the seed itself. No upward import found; nothing to fix.

**Duplicate code, seed guards:** the nine copies of
`primitives && typeof primitives.<Member> === 'function'` fold into a new
`getPrimitivesComponent(name)` accessor on `render/primitives-seam.ts` (the one place a seed member
is proven callable; null draws the native control). The scope note restricts fixes to `01-atoms`,
but the scope note also routes all seed access through the seam, so the accessor belongs there; the
follow-ups already directed two seam edits. `getPrimitivesModule` stays (the tests pin it).

**Duplicate code, Checkbox:** the two native fallbacks shared a near-identical `<input>`; a
module-local `nativeBox(style?)` draws both, preserving each element's shape (only the field-level
box carries `style`).

**Multiple sources of truth, disabled dim:** the 0.5 disabled opacity read by Checkbox, NumberField,
and TextInput is now `DISABLED_OPACITY` in `00-global/tokens.ts` (the two-or-more-files rule).
`ChatTemplateField.tsx` (TASK-013's file) and SelectPill's injected-CSS `:disabled{opacity:0.5}`
string keep their literals (the injected-string question is already recorded in TASK-022).

**Multiple sources of truth, fallback literals:** `Tag.tsx`'s tone map and `StateDot.tsx`'s color map
now read the `tokens.ts` constants whose strings they duplicated (identical spellings, zero DOM
change). Literals with no `tokens.ts` member stay verbatim for TASK-022: Tag's `fill-accent` and
quiet `background-tertiary` 0.08 fills, StateDot's bare `done: '#34c38f'` (a green with no `--dsw`
read; comment at the site).

**Data clump, CircleButton:** `title` and `ariaLabel` traveled as an identical pair at both call
sites. `ariaLabel` is now optional and defaults to `title`; the Card call sites are unchanged and
TASK-016 can drop the redundant `ariaLabel` props when it draws the title row.

**Magic numbers:** the disabled dim is the shared constant above. Remaining numbers are context
through their property names plus the carried comments (the 128px help-row indent arithmetic, the 1e6
float-noise killer). `ProcessButton`'s busy-control 0.7 is a busy dim, a different meaning, left
alone.

**Dead code:** `progressStripFillStyle` is now module-private (no reader outside the atom). The
exports `clampPercent`, `PROGRESS_STRIP_TRACK`, `HELP_BUTTON_STYLE`, and `INLINE_WARNING_STYLE`
stay: each is read by a spec pin (`tests/styles.spec.ts`, `tests/primitives.spec.ts`); their
comments now say so. The `renderSelect` native fallback's top-level `opacity` prop (a card-era
carry-over React drew as an ignored `opacity` HTML attribute) is dropped with a comment at the site.
`IconRefreshOutlineRegular` is deleted from `PrimitivesModule`: no renderer read it after TASK-007's
refresh `CircleButton`.

**Bloaters, Overengineering:** NumberField's 140 lines are one cohesive text/commit state machine
(local text, outside resync, snap, clamp, commit); splitting it scatters that state. The one-element
atoms (HelpRow, InlineWarning) are the plan's deliberate per-element policy, not slim-class noise.
No Feature Envy or Shotgun Edits found in the tier (the three source commits were moves).

**Stale spec labels (from TASK-006):** fixed: `numberfield.spec.ts` and the two `selectpill.spec.ts`
describe labels now read `render/01-atoms/NumberField.tsx` / `render/01-atoms/SelectPill.tsx`.
Labels only; no assertion changed.

**InlineWarning's ui import, blessed:** `import type { WarningModel, WarningTone } from
'dsh-plugin-local-infer/ui'` is erased at compile time (the bundle still carries exactly the two
runtime requires), `tsconfig.base.json` `paths` resolves the bare specifier for typecheck and
vitest, and it is the repo-wide pattern for the ui render models (styles.ts, Card.tsx, store/*, and
the other render files all read ui types the same way). A type-only store or ui read is not a tier
upward dependency; this atom keeps it.

**Optional-prop spelling, settled:** all atom prop interfaces declare optionals as
`?: T | undefined`, the RangeInput/TextInput spelling that accepts an explicit undefined under
`exactOptionalPropertyTypes`. Consumption keeps its two mechanisms, each where it is correct: `??`
defaults absorb undefined where the DOM always carries a value (RangeInput, TextInput), and the
conditional spread stays where attribute omission is the semantic (Select/NumberField/SelectPill
`id`, CircleButton `aria-pressed`), because the specs pin the element-prop shape
(`'id' in e.props` is false when no id is given).

**`#1d1d1f` reads (for TASK-022):** the two `--dsw-alias-label-primary` `#1d1d1f` reads sit in
`01-atoms/Throbber.tsx` (`borderTopColor`) and `01-atoms/TextShimmer.tsx` (`SHIMMER_TEXT_STYLE`
gradient). Neither fallback value was touched here; the TASK-022 doc's first bullet now names these
tier paths and read names (replacing the dead `render/primitives.tsx:188`/`:264` coordinates) and
gains the StateDot/Tag findings above.
