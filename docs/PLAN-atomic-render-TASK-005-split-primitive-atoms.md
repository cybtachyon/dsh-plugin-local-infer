# TASK-005 - Split the primitive renderers into atoms

Split `packages/client/src/render/primitives.tsx` into one atom per file under
`packages/client/src/render/01-atoms/`, keeping each renderer's seed-guard fallback semantics
verbatim. Styles only one atom reads move into that atom's file (Questionnaire Q2b):

- `Button.tsx`: `renderButton`, `ButtonVariant`.
- `Checkbox.tsx`: `renderCheckbox`, `CheckboxProps`.
- `StateDot.tsx`: `renderStateDot`, `StateDotState`.
- `Throbber.tsx`: `renderThrobber`.
- `ProgressStrip.tsx`: `renderProgressStrip` plus `PROGRESS_STRIP_TRACK`, `clampPercent`,
  `progressStripFillStyle` (out of `styles.ts`).
- `Tag.tsx`: `renderTag` plus `TAG_BASE_STYLE` and `TAG_TONE_STYLES`.
- `TextShimmer.tsx`: `renderTextShimmer` plus `SHIMMER_TEXT_STYLE`.
- `Pill.tsx`: `renderPill` plus `PILL_BUTTON_STYLE`.
- `Select.tsx`: `renderSelect`, `SelectOpts`.

No barrel file: importers name the atom they use. Leave `render/primitives.tsx` as a re-export shim
for the callers that have not moved yet (deleted by TASK-018). Keep the spec files flat and whole
(Questionnaire Q5): update `packages/client/tests/primitives.spec.ts` import paths and leave its
assertions in place; `styles.spec.ts` keeps the pins whose constants travelled, with its imports
pointing at the atoms.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests` green with no assertion deleted; `pnpm build` output committed.
