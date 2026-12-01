# TASK-006 - Move the input atoms

Move the two input atoms into `packages/client/src/render/01-atoms/`:

- `render/NumberField.tsx` -> `01-atoms/NumberField.tsx`.
- `render/SelectPill.tsx` -> `01-atoms/SelectPill.tsx` (with `injectStyles`, `SelectItem`, and the
  select-pill CSS it injects).

Update importers (`01-atoms/Select.tsx`, `Card.tsx`, the specs) and rename
`packages/client/tests/numberfield.spec.ts` / `selectpill.spec.ts` import paths only; keep the
files flat.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green;
`npx vitest run packages/client/tests/numberfield.spec.ts packages/client/tests/selectpill.spec.ts
packages/client/tests/card.spec.ts` green; `pnpm build` output committed.

**Follow-up (from TASK-001 review):** `NumberField.tsx` (about lines 100-107) re-declares the
`INPUT_STYLE` field-token composite inline. Decide in this task whether it folds into the
`00-global/tokens.ts` constant; a deliberate difference stays and gains a comment.

**Follow-up (from TASK-005 review):** `01-atoms/Select.tsx` currently imports `../SelectPill.tsx`
from the render root. Moving `SelectPill.tsx` into `01-atoms` repoints it to `./SelectPill.tsx`; it is
the only atom import that is not `00-global` or a seam, so the tier check clears once this is done.
