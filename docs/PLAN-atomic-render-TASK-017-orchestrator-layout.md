# TASK-017 - Move the Orchestrator card into the layout tier

Move `packages/client/src/OrchestratorCard.tsx` to
`packages/client/src/render/03-layouts/OrchestratorCard.tsx`.

- `FIELD_LABEL_STYLE` and `PROMPT_TEXTAREA_STYLE` stay declared in this file (they are read nowhere
  else).
- `CARD_STYLE` now comes from `03-layouts/Card.tsx`; `FOOTER_STYLE` from `02-components/Footer.tsx`.
  If the orchestrator card reads `FOOTER_STYLE` only to right-align its Save button, reuse the
  `Footer` component instead of the raw style, and say so in the commit message.
- Update `plugin.ts` and the specs that name the module path.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests` green; `pnpm build` output committed.

**Follow-up (from TASK-001 review):** `OrchestratorCard.tsx` (about lines 50-58) re-declares the
`INPUT_STYLE` field-token composite inline. Decide in this task whether the textarea keeps its own
composite (it differs by font and size) or derives from the token constants; a deliberate difference
gains a comment.

**Follow-up (from the TASK-007 split):** this file's subject still imports its renderers
(`renderButton`, `renderSelect`, `renderCheckbox`, `renderStateDot`, `renderPill`, `renderTag`,
`renderTextShimmer`) from the `render/primitives.tsx` shim. Repoint them at the atoms in `01-atoms/`
in this task; TASK-018 deletes the shim and can only do so once no tier imports it.
