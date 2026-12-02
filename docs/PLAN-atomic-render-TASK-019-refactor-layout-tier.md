# TASK-019 - Refactor: layout tier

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

Scope notes: `03-layouts` is the only tier allowed to compose other tiers; report and fix a component
that imports a layout. A layout that derives a value a component already derives (a repeated
`buildModes` computation, a second `derive*` read) hands the derivation down instead of repeating it.

**Definition of Done:** the risks above are either fixed or recorded as a follow-up line in this file
with a reason; `pnpm typecheck` and `npx vitest run packages/client/tests` green; build output
committed.

**Follow-up (from TASK-001 review):** `Card.tsx:382`, `:685`, and `:700` diverge from `tokens.ts`
(label-error duplicated by hand, label-primary `rgba(0,0,0,0.8)`, font-mono bare `monospace`).
Hand them to TASK-022, which runs next.

**Follow-ups (from the TASK-018 sweep):**
- `packages/client/tests/styles.spec.ts` is named after the deleted `src/styles.ts`, and its `describe`
  label still lists that module. Rename the file for what it now pins (the `00-global` token and style
  surface) and sync the label; the test tree stays flat.
- `00-global/tokens.ts` keeps a "formerly styles.ts" provenance comment. Drop it here or leave it for
  the TASK-021 docs pass, and say which.

## Resolutions (the TASK-019 pass)

Tier rule verified by grep: the only importers of `03-layouts` are `plugin.ts` (the bootstrap, not a
render tier) and, within the tier, `OrchestratorCard.tsx` reading `CARD_STYLE` from `Card.tsx`. No
`00-global`, `01-atoms`, or `02-components` file imports a layout. The two cards duplicate no
derivation: the Orchestrator card's route state and save note are its own, and `CARD_STYLE` has one
declaring module.

- **`engineEntry`/`buildModes`/`buildMode`: kept in the layout (recorded).** One derivation feeds
  two sibling consumers (the Build `LabeledSelect` and `EnginePlatformSection`); no component can own
  it without a component-to-component hand or a second `find`. Fixed the one real duplicate found
  here: the engine `LabeledSelect`'s `selectedLabel` re-ran the `engines` `find` the layout had
  already assigned to `engineEntry`; it now reads `engineEntry?.label`.
- **`modelItems`: kept in the layout (recorded).** It feeds only the generic `LabeledSelect`. A
  `ModelSelect` component owning the auto-entry prefix would be a slim pass-through of one
  `LabeledSelect` call (Overengineering), and the tier's prop rule keeps derivations in the layout:
  components take values (`EnginePlatformSection` takes `engineEntry` and `buildMode`, not the
  engines list).
- **Download status-note text: fixed.** `performDownload` composes the localized line into the cell
  detail itself (`t.downloaded` ack, `t.downloadFailed + ': ' + reason` failure, the way the launch
  driver does), so the card's composition re-prefixed failures ("Download failed: Download failed:
  ...") and rendered the raw `timeout` marker ("Download failed: timeout"). The note now follows the
  launch/stop ack-note rule in the same file: `ACTION_TIMEOUT_DETAIL` reads `t.downloadFailed`, any
  other detail renders whole. The `ACTION_TIMEOUT_DETAIL` constant from `store/reducer.ts` replaces
  the `'timeout'` literals in the card's launch and stop notes too. Ok-path text is unchanged; only
  the two defect paths change.
- **Spec rename: fixed.** `git mv` `styles.spec.ts` to `tests/render-styles.spec.ts`, `describe`
  label now names `render/00-global/tokens.ts`, `render/01-atoms`, and `render/02-components`; the
  tree stays flat. One src doc comment named the old file (`01-atoms/ProgressStrip.tsx`, the
  `clampPercent` export note); it names the new file now.
- **`tokens.ts` provenance: dropped here** (not held for TASK-021). The "formerly styles.ts" clause
  named a deleted module; the `TOKEN_FILL_LAYER_1` comment now lists only the two live 0.08 sites
  (`DepsPanel.tsx INSTALL_BLOCK_STYLE`, `Tag.tsx TAG_TONE_STYLES.quiet`), still pointing the fold at
  TASK-022.
- **TASK-001 hand-off: unchanged, still TASK-022's.** The three divergent spellings the hand-off
  line names have since moved with their owners: bare `fontFamily: 'monospace'` sits at
  `02-components/LogsPanel.tsx`, and the `rgba(0,0,0,0.8)` label-primary and bare-`monospace` font-mono
  fallbacks at `02-components/UnsureBanner.tsx`. No `--dsw-*` fallback value changed here.

**Follow-up (from TASK-019):** `02-components/RegisterRow.tsx` composes its register-failed note the
way the card's download note did: it prefixes `t.registerFailed` onto a cell detail the
`performRegister` driver already prefixed, so a refusal renders "Register failed: Register failed:
...", and it gates the timeout on the `'timeout'` literal instead of `ACTION_TIMEOUT_DETAIL`. The
component tier is closed, so this lands with the parent (candidate for the TASK-022 pass).
