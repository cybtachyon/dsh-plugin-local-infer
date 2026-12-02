# TASK-009: Build the composer Orchestrator-mode control

Compose the seat the browser shows in the composer tool row: it reads the chat's
mode from the new route, offers None / In Repo / In Temp / In Override with their
glyphs, and posts a pick back.

# Read first

- `packages/client/src/render/03-layouts/OrchestratorCard.tsx` for the layout
  factory shape (`(react, localeRef) => Component`) and the `dirModeItems` list
  that names the three dir ids.
- `packages/client/src/render/01-atoms/IconSelectPill.tsx` (TASK-008),
  `packages/client/src/render/01-atoms/Select.tsx` (the native fallback),
  `packages/client/src/render/primitives-seam.ts`, `render/react.ts`,
  `render/locale.ts`, and the keys TASK-006 added.
- `packages/client/src/api/routes.ts` (TASK-007).
- The seat's standard props in the fixed-facts section of
  [PLAN-orchestrator-composer.md](../PLAN-orchestrator-composer.md), and answer A1
  in
  [TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md) for what the
  trigger shows before this chat has a pick.

# Steps

1. Create `packages/client/src/render/03-layouts/OrchestrationModeControl.tsx`
   exporting `orchestrationModeControl(react, localeRef)` that returns the
   component. It is a third mount entry beside `card()` and `orchestratorCard()`,
   so it resolves primitives through the seam and reads the locale through
   `localeStores`, exactly the way the other layouts do.
2. The component reads `sessionId` from the slot props. It renders `null` while
   `sessionId` is undefined or the model has not answered, so the composer never
   shows a placeholder chip. A read that fails renders `null` too and writes the
   `console.error` line: the configured default keeps applying, so a quiet absence
   is honest where a stuck control is not.
3. Keep one fetch per session: an effect keyed on `sessionId` calls
   `fetchOrchestratorSessionMode`, and an epoch counter captured per effect run
   drops an answer that arrived after the session changed or after unmount.
4. Build the option list in the host's `ORCHESTRATION_SESSION_MODES` order (None
   first), spelled as one local table of id, label key, and glyph, mapped through
   `getPrimitivesComponent`. Spell the order locally: this bundle must not
   value-import `dsh-plugin-local-infer/orchestrator`, whose module graph pulls
   `node:fs` and `node:path` into the browser artifact; the existing pattern is a
   comment naming the host declaration the local list mirrors (the same way
   `OrchestratorCard.tsx` spells `dirModeItems`). A mode whose glyph the host seed
   lacks renders without an icon, which is also what stops its label collapsing.
   Carry the glyph into each `Menu` row through the item's `icon` field: a `Menu`
   item takes `icon?: ReactNode` and `MenuItemButton` renders it (installed
   `lib/index.js:3903`, drawn at :3917), which is how the permission control's
   rows get their glyphs. There is no `artwork` row prop.
5. The trigger value is the pending pick while a save is in flight, else
   `sessionMode` when it is not the `''` sentinel, else `configuredMode`. Comment
   that last step: a chat with no pick of its own shows the plug-in setting, and no
   other chat's pick ever reaches it. Disable the control while a pick is pending.
6. The trigger draws the dimmed `quiet` state exactly when the model's
   `injected` is false. Its `ariaLabel` composes `orchestratorModeAria` with the
   shown option name. Its `title` composes `orchestratorModeOffNote` when
   `injected` is false, and otherwise `orchestratorModeDirNote` with the resolved
   `orchestrationDir`, adding `orchestratorModeFromSettings` when the shown value
   came from the settings rather than this chat.
7. A pick calls `postOrchestratorSessionMode({ session, mode })`, keeps the pending
   marker until the answer lands, and replaces the whole model from that answer
   rather than patching one field, so the shown value, `injected`, and the resolved
   directory all move together.
8. When `getPrimitivesComponent('Menu')` answers null, render the existing
   `renderSelect` native branch with the same items, value, and handler. Comment
   that this is the repo's standing "a missing seed is a fallback, not an error"
   rule.
9. Add `packages/client/tests/orchestratormodecontrol.spec.ts` in the voice of
   `selectpill.spec.ts` (stub react hooks) with a stubbed `fetch`: no session
   renders nothing; a pending read renders nothing; a settled read shows the
   chat's own pick; a read whose `sessionMode` is `''` shows the configured mode;
   a `none` pick posts `{ session, mode: 'none' }`, and the settled answer renders
   the quiet state; a second session id refetches and an answer for the previous
   session cannot land; a failed read renders nothing and logs; a primitives-free
   host renders the native select with the four options.

# Definition of Done

- `npx vitest run packages/client/tests/orchestratormodecontrol.spec.ts` is green.
- `npx tsc -b packages/client/tsconfig.json --force` and
  `npx tsc -b packages/client/tsconfig.tests.json --force` are clean; run
  `node scripts/build-format.mjs` before staging.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js` are
  committed with the change.
- Nothing registers the control yet: the slot mount is TASK-010.

# Dependencies

- Depends on: TASK-006, TASK-007, TASK-008.
- Gates: TASK-010, TASK-011.

# Results

- `packages/client/src/render/03-layouts/OrchestrationModeControl.tsx` adds
  `orchestrationModeControl(react, localeRef)`: the locale pair comes from
  `localeStores` and every host component from the primitives seam, the same
  shape as `card()` and `orchestratorCard()`. Props carry `sessionId`; with no
  session, no answer, or an answer that names another chat, the control
  renders `null` and the composer shows no chip.
- State is three hooks: the settled `OrchestratorSessionModeModel`, the
  `PendingPick` marker (which names its chat, so a chat switch retires it by
  itself), and a `useRef` epoch bumped once per effect run and once per
  cleanup. Both the read answer and the save answer compare the epoch they
  captured against the live one, so an answer that lands after a chat switch
  or an unmount is dropped. A failed read logs
  `[local-infer] orchestrator session mode read failed: ...` and leaves the
  seat absent; a failed save clears the marker (the trigger falls back to the
  stored view) and logs the save line.
- The four rows are one local `MODE_ROWS` table (id, label key, glyph name) in
  `ORCHESTRATION_SESSION_MODES` order, commented with the host declaration it
  mirrors and the reason it is not value-imported. Glyphs resolve through
  `getPrimitivesComponent`, so a host seed without one renders that row and
  its trigger label without a glyph. A pick replaces the whole model from the
  save answer.
- The shown value is the pending pick, else `sessionMode` when it is not the
  `''` sentinel, else `configuredMode` (a chat with no pick of its own shows
  the plug-in setting, TASK-000 A1). `quiet` is `!injected`; the `ariaLabel`
  composes `orchestratorModeAria` with the shown option name; the `title` is
  `orchestratorModeOffNote`, else `orchestratorModeDirNote` + the resolved
  directory, plus `orchestratorModeFromSettings` when the shown value came
  from the settings.
- One deviation from step 8's wording, worth a reader: `IconSelectPill`
  returns `unknown` (the card's atom convention), so under `jsx: react` it is
  not a valid JSX element type. The control composes it through
  `react.createElement(IconSelectPill, {...})`, exactly the way
  `01-atoms/Select.tsx` hands `SelectPill` to the host `Menu`. The
  primitives-free branch still calls `renderSelect`, which draws its native
  `select` because the `Menu` seed is the null the control just tested.
- `packages/client/tests/orchestratormodecontrol.spec.ts` adds 13 cases: no
  session (no render, no read); a read in flight; the settled pick with its
  row order, labels, glyphs, aria name, and dir tooltip; the settings value
  with its marker; a `none` pick posting `{ session, mode: 'none' }` and
  settling to the quiet state; a save failure falling back and logging; a
  retired read failing without logging; a second session refetching while the
  first answer cannot land; an answer dropped after the seat retired; a save
  answer dropped after a chat switch; an answer naming another chat; a failed
  read rendering nothing and logging once; and the primitives-free native
  select with the four options. Seen red before green, one mutation each:
  dropping the `configuredMode` fallback, the read epoch guard, the save epoch
  guard, the `sessionId` match, the `quiet` derivation, the pending-pick
  trigger value, the `setPending(null)` on save failure, the settings marker,
  the native branch, the `disabled` guard, and a repo/temp glyph swap each
  reddened at least one case (the glyph swap reddened three).
- Gates run: `npx tsc -b packages/client/tsconfig.json --force` and
  `npx tsc -b packages/client/tsconfig.tests.json --force` clean; `npx vitest
  run packages/client packages/ui` 45 files / 910 tests passed; `pnpm test`
  104 files / 2062 tests passed; `pnpm typecheck`, `pnpm typecheck:tests`, and
  `pnpm lint` clean; `node scripts/verify-emit.mjs` 776 artifacts intact.
  Per-file coverage of the new layout: 98 statements / 90.47 branches / 100
  functions (the one uncovered branch is the epoch-mismatch return inside the
  save's failure handler). The regenerated `packages/client/lib/**` ship with
  the `src` change.
- `dsh/client.js` is byte-identical after the rebuild (163282 bytes): nothing
  registers the control yet, so esbuild tree-shakes the module out of the
  artifact. TASK-010's import is what puts it in the bundle.
- Pre-existing gap re-measured, not caused here: a client `src` commit whose
  rebuild leaves `dsh/client.js` byte-identical lifts `packages/client/src`'s
  commit time above both bundle freshness signals, so `bundle.spec.ts` reads
  red in the working tree right after such a commit (recorded in
  [TASK-008](PLAN-orchestrator-composer-TASK-008-icon-select-pill.md)
  Results). This commit repeats that state; the gate's own documented signal
  (a post-commit `node scripts/build-client.mjs` rebuild, no `touch`) greens
  it, and TASK-010 ends the condition by changing the bundle bytes.
