# TASK-018 - Retire the legacy modules and shims

Delete the migration scaffolding now that every tier reads the new tree:

- `packages/client/src/styles.ts` (the shim) once no file imports it.
- `packages/client/src/render/primitives.tsx` (the shim) once no file imports it.
- Any other leftover in `packages/client/src/render/` root: the tree must contain only
  `00-global/`, `01-atoms/`, `02-components/`, `03-layouts/`.
- Delete the matching dead emit under `packages/client/lib/**` for every source file that moved or
  disappeared, then run `pnpm build` so the tree re-emits from `src` (`scripts/verify-emit.mjs`
  derives expectations from `src`, so stale emit is dead weight, not a failure).
- Grep for the retired module paths across `packages/`, `scripts/`, and `*.md` and clear the hits.

**Definition of Done:** `grep -rn "client/styles.ts\|render/primitives" packages scripts` reports
only intentional hits; `pnpm build`, `pnpm lint` green; `git status` shows no untracked stale `lib`
paths; `npx vitest run packages/client/tests` green.

**Scope shrunk by TASK-016:** `packages/client/src/styles.ts` and its `lib` emit are already gone
(the last reader, `CARD_STYLE`, moved with the card composer). What remains here: delete
`packages/client/src/render/primitives.tsx` (the re-export shim) once `OrchestratorCard.tsx` reads the
atoms, clear any other file left at the `render/` root besides the three seams, and run the grep sweep.
