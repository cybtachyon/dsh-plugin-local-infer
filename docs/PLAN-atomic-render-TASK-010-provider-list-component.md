# TASK-010 - Move the ProviderList into the component tier

Move `packages/client/src/render/ProviderList.tsx` to
`packages/client/src/render/02-components/ProviderList.tsx`.

- The style literals it declares inline (entry rows, status labels, the per-entry action row) become
  named constants inside `ProviderList.tsx` (Questionnaire Q2b). A literal used twice stops being a
  literal.
- Update `Card.tsx` and `packages/client/tests/providerlist.spec.ts`. Keep the `store` prop contract
  (Questionnaire Q3).

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests/providerlist.spec.ts` green; `pnpm build` output committed.

**Follow-up (from TASK-004 review):** a bare `borderRadius: 6` is read by five files with no shared
name. This task moves its owner's site; a later tier refactor task (008, 015, or 019) promotes it to
a named radius token in `00-global/tokens.ts` if two or more final-tier owners remain.

**Follow-up (from the TASK-007 split):** this file's subject still imports its renderers
(`renderButton`, `renderSelect`, `renderCheckbox`, `renderStateDot`, `renderPill`, `renderTag`,
`renderTextShimmer`) from the `render/primitives.tsx` shim. Repoint them at the atoms in `01-atoms/`
in this task; TASK-018 deletes the shim and can only do so once no tier imports it.
