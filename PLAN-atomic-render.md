# PLAN-atomic-render

Refactor `packages/client/src/` into an atomic-design tree under `packages/client/src/render/`:
`00-global` (design tokens and broadly-applied CSS), `01-atoms` (the guarded primitives, inputs,
buttons), `02-components` (panels, fields, banners, rows), `03-layouts` (the two cards).
`Card.tsx` and `styles.ts` stop being monoliths: every element `Card.tsx` draws becomes its own
component, and every style constant lands in the file that reads it, with the shared vocabulary in
`00-global/tokens.ts`. The store contract and the two esbuild runtime requires stay as they are.

## Verification guidelines

Per-task gate (run after every task, before its commit):

- `pnpm typecheck` for any `src/` move; add `pnpm typecheck:tests` when a spec's import path moved.
- `npx vitest run packages/client/tests/<the specs this task touched>` before the commit;
  `pnpm test` in full at the phase gates and at TASK-020.
- `npx vitest run packages/ui/tests/client.spec.ts` in every task that rebuilds `dsh/client.js`.
  That spec greps the shipped bundle for the identifiers the card's behavior contract names, so a
  rename or a move that drops one goes red outside the client suite (TASK-007 landed red this way:
  the `renderHelpRow` and `renderProcessButton` pins outlived the renderers). Sync a pin to the new
  symbol in the commit that renames it, and keep the comment describing the behavior it guards.
- `pnpm build` before any commit that changes `packages/client/src`: `tests/bundle.spec.ts` fails a
  commit whose `dsh/client.js` is older than its source. Commit the regenerated `dsh/client.js`
  and the `packages/client/lib/**` emit with the source change.
- `prek run --files <paths>` before each commit.

Rules this refactor adds to the AGENTS.md baseline:

- `pnpm build` runs `tsc -b --force` over every package, which re-emits other packages' `lib`
  without newline normalization. Run `node scripts/build-format.mjs` before staging (AGENTS.md
  Dev Environment Tips), and never `git clean` after a verification build.
- A source file that moves or disappears leaves dead emit behind: delete the matching
  `packages/client/lib/**` paths in the same commit. `scripts/verify-emit.mjs` derives its
  expectations from `src`, so stale `lib` files are dead weight, not a build failure.
- The bundle keeps exactly two runtime `require` calls (`react`,
  `@deepseek-ai/dsh-client-ui-primitives`), both in `plugin.ts`. Nothing new may import `react` or
  the primitives as values; the tiers read them through the seams under `render/`.
- Dependency direction: `01-atoms` reads `00-global` and the seams; `02-components` adds
  `01-atoms`; only `03-layouts` composes other tiers. No barrel files.
- A style constant lives in the one file that reads it. A constant two or more files read lives in
  `00-global/tokens.ts`.
- The test tree stays flat under `packages/client/tests/` (Questionnaire Q5): update import paths,
  keep every spec whole, and keep each spec covering the composed state of what it covers today.
  An element-walk predicate may widen to reach a new component element, never narrow to skip one.
- Every new file carries a `@module dsh-plugin-local-infer/client/render/<tier>/<name>` doc header in
  the existing style, and every moved constant keeps its explanatory comment with it.
- `pnpm test` must stay at or above the `vitest.config.ts` coverage thresholds; moving code does not
  change which statements are covered, so a drop means a spec stopped reaching its module.

## Questionnaire answers

1. `render/00-global` scope: "CSS that applies to broad HTML elements or all components." The design
   tokens plus broadly-applied CSS only. The runtime seams and `text.ts` do not move into it.
2. Style constants: "Constants go into Globals." A style constant that exactly one atom, component,
   or layout reads "goes into the atom/component/layout." So `00-global/tokens.ts` holds the shared
   vocabulary and broadly-applied CSS; a single-owner constant is declared inside its owner file.
3. Panel data flow: "Prefer that they do not [change], unless it greatly eases the refactoring or is
   a marked improvement in component architectural design." Panels keep the `store` prop; a
   props-in / callbacks-out conversion is a judgement call recorded by a Refactor task, not a task of
   its own.
4. Rendered DOM: "No" (not frozen). Duplicated markup collapses into one atom, notably the
   field-level checkbox folding into the Checkbox atom.
5. Test tree: "No, existing tests should cover the composed component states and functionality." No
   tier folders under `tests/`; specs stay whole and keep covering composed behavior.
6. Runtime seam placement (follow-up): "Leave them directly under render." `render/react.ts`,
   `render/primitives-seam.ts`, and `render/locale.ts` sit outside the numbered tiers.

## Task dependencies

- 001 → 002 → 003 → 004 (the global tier and the seams are the base every later tier imports).
- 004 → 005, 006, 007 (atoms import `00-global` and the seams); 005 → 007 (the Card inline atoms
  reuse the Button and Checkbox atoms); 005, 006, 007 → 008.
- 008 → 009 … 014 (components import `00-global`, `01-atoms`, and the seams); 007 → 013 and 014 (they
  consume the atoms extracted from `Card.tsx`); 009 … 014 → 015.
- 015 → 016 → 017 → 018 → 019 (the layouts import the component tier; the legacy shims may only go
  once no tier imports them).
- 019 → 022 → 020 → 021 (the full gate proves the tree, then the docs describe it).
- TASK-022 was inserted after TASK-019 from the TASK-001 review: divergent `--dsw-*` fallback
  spellings that no single-owner move could fold. TASK-006, 008, 009, 015, 017, and 019 each carry a
  follow-up line naming the site they hand to it.

## Tasks

### Phase 1 - Global tier (`render/00-global`) and the seams under `render/`

- [x] [TASK-001-global-design-tokens](docs/PLAN-atomic-render-TASK-001-global-design-tokens.md)
- [x] [TASK-002-global-runtime-seams](docs/PLAN-atomic-render-TASK-002-global-runtime-seams.md)
- [x] [TASK-003-global-keyframes-and-scope](docs/PLAN-atomic-render-TASK-003-global-keyframes-and-scope.md)
- [x] [TASK-004-refactor-global-tier](docs/PLAN-atomic-render-TASK-004-refactor-global-tier.md)

### Phase 2 - Atom tier (`render/01-atoms`)

- [x] [TASK-005-split-primitive-atoms](docs/PLAN-atomic-render-TASK-005-split-primitive-atoms.md)
- [x] [TASK-006-move-input-atoms](docs/PLAN-atomic-render-TASK-006-move-input-atoms.md)
- [x] [TASK-007-card-inline-atoms](docs/PLAN-atomic-render-TASK-007-card-inline-atoms.md)
- [x] [TASK-008-refactor-atom-tier](docs/PLAN-atomic-render-TASK-008-refactor-atom-tier.md)

### Phase 3 - Component tier (`render/02-components`)

- [x] [TASK-009-meter-component](docs/PLAN-atomic-render-TASK-009-meter-component.md)
- [x] [TASK-010-provider-list-component](docs/PLAN-atomic-render-TASK-010-provider-list-component.md)
- [x] [TASK-011-panel-components](docs/PLAN-atomic-render-TASK-011-panel-components.md)
- [ ] [TASK-012-chat-template-components](docs/PLAN-atomic-render-TASK-012-chat-template-components.md)
- [ ] [TASK-013-field-components](docs/PLAN-atomic-render-TASK-013-field-components.md)
- [ ] [TASK-014-header-action-components](docs/PLAN-atomic-render-TASK-014-header-action-components.md)
- [ ] [TASK-015-refactor-component-tier](docs/PLAN-atomic-render-TASK-015-refactor-component-tier.md)

### Phase 4 - Layout tier (`render/03-layouts`)

- [ ] [TASK-016-card-layout](docs/PLAN-atomic-render-TASK-016-card-layout.md)
- [ ] [TASK-017-orchestrator-layout](docs/PLAN-atomic-render-TASK-017-orchestrator-layout.md)
- [ ] [TASK-018-retire-legacy-styles](docs/PLAN-atomic-render-TASK-018-retire-legacy-styles.md)
- [ ] [TASK-019-refactor-layout-tier](docs/PLAN-atomic-render-TASK-019-refactor-layout-tier.md)
- [ ] [TASK-022-reconcile-token-fallbacks](docs/PLAN-atomic-render-TASK-022-reconcile-token-fallbacks.md)

### Phase 5 - Verification and docs

- [ ] [TASK-020-verification-gate](docs/PLAN-atomic-render-TASK-020-verification-gate.md)
- [ ] [TASK-021-document-render-tiers](docs/PLAN-atomic-render-TASK-021-document-render-tiers.md)
