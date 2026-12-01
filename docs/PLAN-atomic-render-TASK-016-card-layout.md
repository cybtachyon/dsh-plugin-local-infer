# TASK-016 - Move the card composer into the layout tier

Move `packages/client/src/Card.tsx` to `packages/client/src/render/03-layouts/Card.tsx`.

- The layout keeps only what a layout owns: the store binding, the effects, the field-edit and action
  callbacks, and the panel composition. Everything the earlier tasks extracted stays in its tier.
- `CARD_STYLE` moves out of `styles.ts` into `Card.tsx` itself (the layout is its only reader).
- Update `plugin.ts` (it imports `card`), `mount-e2e.spec.ts`, `plugin.spec.ts`, `card.spec.ts`, and
  `carrier.spec.ts` or `index.spec.ts` where they name the module path. The locale types come from
  `render/locale.ts` (TASK-002).
- Keep the `@module` header accurate for the new path, and keep the file's hook-order comments.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests/card.spec.ts packages/client/tests/mount-e2e.spec.ts
packages/client/tests/plugin.spec.ts` green; `pnpm build` output committed.

**Follow-up (from TASK-004 review):** a bare `borderRadius: 6` is read by five files with no shared
name. This task moves its owner's site; a later tier refactor task (008, 015, or 019) promotes it to
a named radius token in `00-global/tokens.ts` if two or more final-tier owners remain.
