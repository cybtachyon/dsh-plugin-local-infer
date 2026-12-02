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
