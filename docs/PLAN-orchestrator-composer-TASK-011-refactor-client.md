# TASK-011: Refactor the client half

Review the files touched by the previous 5 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

# Scope

The files the five client tasks touched: `packages/client/src/text.ts`,
`packages/client/src/api/routes.ts`,
`packages/client/src/render/primitives-seam.ts`,
`packages/client/src/render/00-global/tokens.ts`,
`packages/client/src/render/01-atoms/IconSelectPill.tsx`,
`packages/client/src/render/03-layouts/OrchestrationModeControl.tsx`,
`packages/client/src/plugin.ts`, and their specs.

Carried-in risks to resolve here so they are not raised again in Phase 3:

- The option table (id, label, glyph) and the dir-mode list in
  `OrchestratorCard.tsx` are two spellings of the same three ids. One shared
  declaration for the four-entry session domain that the composer seat reads, with
  the card's three-entry dir domain kept visibly its own.
- The `''` "this chat has no pick" sentinel is tested in the control and named in
  the API model. One named constant.
- `IconSelectPill.tsx` and `SelectPill.tsx` are near-identical `Menu`
  compositions. Lift the shared composition once, or record in writing why the two
  shapes stay separate (a 36px card pill versus a 28px composer trigger).
- The two `injectStyles` functions: one injection helper, or a recorded reason for
  two.
- The `460px` collapse threshold and the `14px` glyph size are magic numbers in
  injected CSS: name them where they are defined.
- The caret tone measured off the neighbor: the host `PermissionSelect` paints its
  chevron with `--dsw-alias-label-caption`, while the new atom used
  `TOKEN_LABEL_TERTIARY`, so the two carets sit one step apart side by side in the
  same row. Either add the caption token to `00-global/tokens.ts` and use it, or
  record why the card's tertiary reads better next to the host control.
- The atom returns `unknown`, so `OrchestrationModeControl.tsx` composes it with
  `react.createElement(IconSelectPill, {...}) as ReactNode` rather than JSX (under
  the client's classic `jsx: react` an `unknown`-returning function is not a JSX
  element type, `TS2786`). That is this repo's settled convention for the guarded
  atoms: `01-atoms/Select.tsx` does the same with `SelectPill`, and the card cannot
  switch to the automatic JSX runtime because `react` is a frozen-table external.
  Keep the convention; do not churn the atom's return type. If a third composition
  appears, factor the shared `h`-style helper instead of repeating the cast.
- `orchestrationModeControl(react, localeRef)` takes a `react` it never reads (the
  component uses the `render/react.ts` seam), kept only for symmetry with `card()`
  and `orchestratorCard()`. Keep the three factory shapes identical or change all
  three; do not leave one outlier.
- The tier rule: `03-layouts/OrchestrationModeControl.tsx` may read `00-global`,
  `01-atoms`, `02-components`, and the seams; nothing under `render` may add a
  runtime `require`, and the bundle keeps exactly two, both in `plugin.ts`.
- Any change to a mount function or a slot registration must land with
  `packages/client/tests/carrier.spec.ts` in the same commit: it drives the BUILT
  `dsh/client.js` and pins every `slots.inject` name by exact array equality plus
  the primitives-seed `require` count, one per mount function. Run it only after
  `node scripts/build-client.mjs`, or it tests the old artifact.

# Definition of Done

- Each risk above is either fixed or recorded as not present, in the Results
  section at the bottom of this file.
- No source or test comment names a plan artifact: the two lines in
  `03-layouts/OrchestrationModeControl.tsx` that read "the mount is TASK-010" and
  "(TASK-000 A4)" are rewritten to state the reason, and
  `grep -rn "TASK-0\|PLAN-" packages/*/src packages/*/tests` answers nothing. A
  reader must not need this plan or the git log to understand a comment.
- `npx vitest run packages/client/tests` is green.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js` are
  committed with the refactor, and the require-count rule above is re-checked.
- `pnpm lint` is clean for the touched paths.

# Dependencies

- Depends on: TASK-006 through TASK-010, and TASK-005.
- Gates: TASK-012.

# Results

Commit `d97bc14` (refactor(client): Share the session table, injector, and
pick sentinel). Each carried-in risk, resolved:

- **Shared option table: fixed.** The four-entry session domain moved to
  `render/00-global/session-modes.ts` (`ORCHESTRATION_SESSION_ROWS`: id,
  labelKey, glyph, None first in the host's order); the composer control
  renders from it. `OrchestratorCard.tsx` keeps its own module-level
  `DIR_MODE_ROWS` (three entries, its own label keys), with a comment naming
  the host `ORCHESTRATION_DIR_MODES` owner and the session table as the
  different domain. The control's spec pins the four ids, labels, and glyphs
  through the rendered rows.
- **'' sentinel: fixed.** `api/routes.ts` exports `ORCHESTRATION_NO_PICK`
  (mirrors the host `session-mode.ts` constant of the same name); the control
  compares against it, the model comment names it, and the control spec's
  no-pick fixture uses it.
- **IconSelectPill versus SelectPill: recorded, kept separate.** The reason is
  written in `SelectPill.tsx`'s header (mutual pointers in both headers): a
  36 px filled card pill with a label-only trigger and a right-aligned list
  versus a 28 px borderless composer trigger with a leading glyph, a
  narrow-row-collapsing label, and an upward list; only the four-line Menu
  prop wiring shares lines, and a variant prop would trade two readable
  shapes for one conditional one.
- **Two injectStyles: fixed to one helper.** New
  `render/00-global/inject-style.ts` owns the once-per-document mechanics
  (`injectStyleElement`); each atom keeps its own element id and rule text as
  a module-level CSS constant and its `injectStyles` name (the spec contract).
- **Magic numbers: fixed.** `COLLAPSE_MAX_WIDTH = '460px'` and
  `GLYPH_SIZE = '14px'` are named consts in `IconSelectPill.tsx` with the
  reason for each value.
- **Caret tone: fixed with the caption token.** `TOKEN_LABEL_CAPTION` added
  to `00-global/tokens.ts` (`var(--dsw-alias-label-caption, var(--dsw-alias-label-
  tertiary, rgba(127,127,127,0.8)))`); the composer atom's chevron uses it.
  Verified against the installed `@deepseek-ai/dsh-client-ui-permission-
  presets` (its client.js paints the chevron with `--dsw-alias-label-caption`)
  and the theme (caption pairs neutral-bluish-400 light / 600 dark). The card
  atom's chevron keeps tertiary: it sits in card fields, not beside a host
  trigger. New pins in `iconselectpill.spec.ts` and `render-styles.spec.ts`.
- **createElement convention: kept.** Exactly two guarded-atom compositions
  exist (`renderSelect`→SelectPill, the control→IconSelectPill); no third
  appeared, so no `h`-style helper was factored and no return type churned.
- **Unused `react` factory parameter: not present as an outlier.**
  `orchestrationModeControl(_react, localeRef)` is exactly the
  `orchestratorCard(_react, localeRef)` shape; `card()` carries the third
  `primitives` parameter because it reads it.
- **Bloaters / data clumps / feature envy / shotgun edits / overengineering:
  reviewed, not present** beyond the fixed items above. The control's fetch
  epoch and pending-pick plumbing stays one mechanism; the atom prop bags are
  ordinary JSX props.
- **Plan-artifact comments: fixed.** The two `OrchestrationModeControl.tsx`
  lines state their reasons; `(TASK-000 A1/A2/Q4)` tags left
  `orchestrator/src/session-mode.ts` and `config.ts`; the two `text.spec.ts`
  comments read "settled product copy"; the `orchestrator-seam.spec.ts`
  expansion pin reads `'./docs/'` (the same in-repo expansion witness without
  a plan name). `grep -rn "TASK-0\|PLAN-" packages/*/src packages/*/tests`
  answers nothing.

Gates: `pnpm build` (tsc -b --force, client bundle, format, verify-emit 784
artifacts); `pnpm typecheck` and `pnpm typecheck:tests` clean; `pnpm test`
104 files / 2067 tests green; `npx vitest run packages/client/tests` 652
green; `pnpm lint` clean; `prek run --files` passed. `dsh/client.js` rebuilt
and carries exactly two requires (react, the primitives seed), both in
`plugin.ts`; `carrier.spec.ts` passes against the built artifact.
`packages/client/lib/**`, `packages/orchestrator/lib/**`, and `dsh/client.js`
regenerated in the same commit.

Structure note for TASK-014: `render/00-global` now holds `tokens.ts`,
`keyframes.ts`, `inject-style.ts`, and `session-modes.ts`; the AGENTS.md
render-tree sentence names only the first two.
