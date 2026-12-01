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
