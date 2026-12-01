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
