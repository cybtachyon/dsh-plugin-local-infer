# TASK-012 - Split and move the chat-template family

Split `packages/client/src/render/ChatTemplateField.tsx` (three exports in 232 lines) into its own
files under `packages/client/src/render/02-components/`, each owning its own styles:

- `ChatTemplateField.tsx`: the preset dropdown plus custom-text field.
- `ChatTemplateStatusRow.tsx`: the absent-template row with its download button.
- `useChatTemplateAutoDownload.ts`: the store hook (a hook is not a component, so it gets its own
  file and keeps its name).

Update `Card.tsx` and `packages/client/tests/chattemplate.spec.ts` import paths; keep the spec's
coverage of both components' composed states.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests/chattemplate.spec.ts packages/client/tests/card.spec.ts` green; `pnpm build`
output committed.

**Follow-up (from the TASK-007 split):** this file's subject still imports its renderers
(`renderButton`, `renderSelect`, `renderCheckbox`, `renderStateDot`, `renderPill`, `renderTag`,
`renderTextShimmer`) from the `render/primitives.tsx` shim. Repoint them at the atoms in `01-atoms/`
in this task; TASK-018 deletes the shim and can only do so once no tier imports it. Landed in
TASK-012: `02-components/ChatTemplateField.tsx` reads the Select atom (it was the family's only
shim import; the status row's button was already the ProcessButton atom). `Card.tsx` and
`OrchestratorCard.tsx` remain the shim's consumers.
