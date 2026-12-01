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
