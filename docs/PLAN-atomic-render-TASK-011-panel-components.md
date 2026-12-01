# TASK-011 - Move the three store panels into the component tier

Move into `packages/client/src/render/02-components/`, each owning its own styles (Questionnaire
Q2b) and each keeping the `store` prop contract (Questionnaire Q3):

- `DepsPanel.tsx`, with `DEPS_ROW_STYLE` and `INSTALL_BLOCK_STYLE` relocated out of `styles.ts` into
  the file.
- `CustomArgsPanel.tsx`, with `CUSTOM_ARGS_GRID_STYLE`, `CUSTOM_ARGS_HEADER_STYLE`, and
  `CUSTOM_ARGS_BUTTONS_STYLE` relocated into the file.
- `LogsPanel.tsx`, with the log-pane styles it declares inline relocated into named constants in the
  file.

Update `Card.tsx` and the three specs' import paths.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests/depspanel.spec.ts packages/client/tests/customargs.spec.ts
packages/client/tests/logspanel.spec.ts` green; `pnpm build` output committed.

**Follow-up (from TASK-004 review):** a bare `borderRadius: 6` is read by five files with no shared
name. This task moves its owner's site; a later tier refactor task (008, 015, or 019) promotes it to
a named radius token in `00-global/tokens.ts` if two or more final-tier owners remain. After the
TASK-011 move the unnamed reads are all component-tier: `02-components/DepsPanel.tsx`
`INSTALL_BLOCK_STYLE`, `02-components/LogsPanel.tsx` `LOGS_TEXTAREA_STYLE`,
`02-components/ProviderList.tsx` `ENTRY_ROW_STYLE`, and `02-components/Meter.tsx`
`METER_BAR_STYLE` / `UNKNOWN_ENGINES_STYLE` (`tokens.ts` `BUTTON_BASE` declares the value under a
name already).

**Follow-up (from the TASK-007 split):** this file's subject still imports its renderers
(`renderButton`, `renderSelect`, `renderCheckbox`, `renderStateDot`, `renderPill`, `renderTag`,
`renderTextShimmer`) from the `render/primitives.tsx` shim. Repoint them at the atoms in `01-atoms/`
in this task; TASK-018 deletes the shim and can only do so once no tier imports it. Landed in
TASK-011: DepsPanel reads the Button, Checkbox, and StateDot atoms, CustomArgsPanel the Button atom,
and LogsPanel the Pill, Tag, and TextShimmer atoms. `Card.tsx`, `ChatTemplateField.tsx`, and
`OrchestratorCard.tsx` remain the shim's consumers.
