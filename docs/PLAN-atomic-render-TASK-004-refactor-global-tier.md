# TASK-004 - Refactor: global tier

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

Scope notes: restrict fixes to `render/00-global/**` and the two seams under `render/`. `00-global`
holds design tokens and broadly-applied CSS only (Questionnaire Q1), and imports nothing from
`01-atoms`, `02-components`, or `03-layouts`; report and fix any upward import.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

## Outcome

Review covered the files touched by TASK-001, TASK-002, and TASK-003; fixes stayed inside
`render/00-global/**` and the seams under `render/` (scope note). Risk verdicts:

- **Multiple Sources of Truth**: settled. Inside `tokens.ts` the only token spelled twice is
  `--dsw-alias-label-primary` (`TOKEN_LABEL_PRIMARY` and `TOKEN_LABEL_PRIMARY_INHERIT`): kept, the
  split is deliberate (a fixed dark label versus a label over a field fill that must inherit) and is
  documented at the constant. `TOKEN_FILL_LAYER_1`'s nested `--dsw-alias-background-tertiary`
  fallback (0.12) diverges from the direct reads' 0.08; that pair was not on any roster, so it now
  has its own row in TASK-022 and a comment at the `tokens.ts` site. The out-of-scope divergences
  already had owners (follow-up lines on TASK-006, 008, 009, 015, 017, 019 name every site).
- **Duplicate Code**: no action. The three seams share the handed-in-at-bootstrap shape but each
  keeps a different missing-seed semantics (react throws loudly, primitives returns null for the
  native control, the locale handle reads the default table) and a different ref home (react lives
  in `store/useCardStore.ts` because the store hook resolves it too; the primitives ref serves only
  guarded renderers; the locale ref is per card factory). Folding them would erase that split. The
  second `<style>` mechanism, SelectPill's `injectStyles`, is component-scoped CSS (`.dsh-li-*`),
  not a copy of the global keyframe sheet.
- **Bloaters**: none. The four files are 35-157 lines, each with one purpose.
- **Data Clumps**: no action. `localeStores`'s `{subscribeLocale, readLocale}` pair is exactly the
  `useSyncExternalStore` subscribe/getSnapshot contract; wrapping it adds a type, not a behavior.
- **Shotgun Edits**: none. Each Phase 1 commit is one logical move that rewires every reader of what
  it moved in the same commit (the no-shim rule); the repeated `Card.tsx`/`styles.ts` touches are
  those rewires on files Phases 2-4 dismantle.
- **Feature Envy / the seam-import decision (from the TASK-003 review)**: settled, accepted.
  `00-global/keyframes.ts` keeps its value import of the react seam. The scope note forbids imports
  from `01-atoms`, `02-components`, and `03-layouts`; `render/react.ts` is none of them, and the
  seams sit outside the numbered tiers so that any tier, `00-global` included, reads the runtime
  through them (Questionnaire Q6). The `Keyframes` element is the carrier of the global CSS: beside
  `KEYFRAMES_CSS` it keeps the keyframe-name contract in one file, and a layout renders
  `<Keyframes />` without writing a `<style>`. Moving the element into the layouts would have each
  layout hand-write `<style>{KEYFRAMES_CSS}</style>` (new duplicate code) for no dependency gain,
  and the seam is a delegating shim, not a platform require, so the bundle keeps its two requires.
  The reason now stands in the `keyframes.ts` module header too.
- **Magic Numbers**: no action inside scope. The numbers in the `tokens.ts`/`keyframes.ts` style
  data are CSS values whose property name supplies the context. See the follow-up below for the
  shared `borderRadius: 6` literal.
- **Overengineering**: no action. `TOKEN_RADIUS_MD`, `TOKEN_STROKE_L4`, and
  `TOKEN_LABEL_PRIMARY_INHERIT` read only inside `tokens.ts` today, and `TOKEN_LABEL_SUCCESS` and
  `TOKEN_FILL_SUCCESS` have no reader yet: they are the shared vocabulary the Phase 2-4 moves fold
  in (their literal spellings live in `NumberField.tsx`, `OrchestratorCard.tsx`, and
  `primitives.tsx`, whose tasks carry the follow-up lines). Deleting them would re-orphan those
  literals. `Keyframes` is a one-line component, but it is the element contract the layouts render,
  not a slim wrapper.

Follow-ups:

- **Follow-up (from TASK-004 review):** the bare `borderRadius: 6` literal is read by five files
  (`BUTTON_BASE` in `tokens.ts`, `INSTALL_BLOCK_STYLE` in `styles.ts`, `LogsPanel.tsx`,
  `ProviderList.tsx`, `Meter.tsx` twice) with no shared name. TASK-004 cannot re-home the four
  out-of-scope readers. Each owner move (TASK-009 Meter, TASK-010 ProviderList, TASK-011
  LogsPanel/DepsPanel, TASK-016 Card) takes its site; if two or more final-tier owners still read
  6px, the tier refactor task (008, 015, or 019) promotes a named radius into `tokens.ts`.
- **Follow-up (from TASK-004 review):** `--dsw-alias-background-tertiary` nested-0.12 versus
  direct-0.08 goes to TASK-022; its roster row names all five sites and their owning move tasks.
