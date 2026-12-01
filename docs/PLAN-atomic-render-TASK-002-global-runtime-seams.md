# TASK-002 - Runtime seams directly under render

`00-global` holds CSS and tokens only (Questionnaire Q1). The runtime seams therefore sit directly
under `packages/client/src/render/` (Questionnaire Q2c), each keeping its existing guard semantics
(a missing seed is a fallback, not an error).

- `render/react.ts` stays where it is.
- `PrimitivesModule`, `setPrimitivesModule`, `getPrimitivesModule` out of `render/primitives.tsx` ->
  `render/primitives-seam.ts`.
- `LocaleService`, `LocaleRef`, `localeStores` out of `Card.tsx` -> `render/locale.ts`.
- Update every importer (`plugin.ts`, `Card.tsx`, `OrchestratorCard.tsx`, the render tier, and the
  specs that name these paths). No shim: this set is small enough to rewire in one commit.

**Definition of Done:** `pnpm typecheck` green; `npx vitest run packages/client/tests` green; the
bundle still contains exactly two runtime `require` calls, both in `plugin.ts` (`npx vitest run
packages/client/tests/bundle.spec.ts packages/client/tests/carrier.spec.ts` green); `pnpm build`
output committed.
