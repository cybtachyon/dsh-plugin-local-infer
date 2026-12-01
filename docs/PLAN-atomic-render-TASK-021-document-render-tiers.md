# TASK-021 - Document the render tiers

Update the `**client**` bullet in `AGENTS.md`'s Architecture section so the tree a future agent finds
matches the code:

- Name the four tiers under `packages/client/src/render/` and what lives in each: `00-global` (design
  tokens and broadly-applied CSS), `01-atoms` (the guarded primitives and inputs), `02-components`
  (panels, fields, banners, rows), `03-layouts` (the Engine and Orchestrator cards).
- Name the seams that stay directly under `render/` (`react.ts`, `primitives-seam.ts`, `locale.ts`).
- State the rules this refactor set: atoms read `00-global` and the seams only, components add
  `01-atoms`, only `03-layouts` composes other tiers, a style constant lives in the one file that
  reads it, and a constant two or more files read lives in `00-global/tokens.ts`.
- Restate the bundle constraint the tiers must not break: the two runtime `require` calls stay in
  `plugin.ts`.

**Definition of Done:** `AGENTS.md` describes the tree that exists; `prek run --files AGENTS.md`
green; committed.

**Follow-up (from the TASK-008 review):** `tsconfig.base.json`'s `exactOptionalPropertyTypes` comment
still says the sources "build optional fields with conditional spreads and never assign
`key: undefined`". TASK-008 settled the atom tier on `?: T | undefined` declarations, keeping
conditional spreads only where a spec pins attribute omission. Reword that comment to match the code
you are documenting.
