# TASK-005 - Refactor review of the migration commits

Review:

Review the files touched by the previous 2 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Notes specific to this migration:

- The color-mix fill family must read as one recipe per state, differing only
  in the state token and the host Tag's percentages; express that with one
  shared builder only if it removes duplication rather than adding a layer.
- TOKEN_BG_MODULE is read by three files; TOKEN_STROKE_* must stay distinct
  when the modes' values genuinely differ (l2 vs l3 vs l4) and merge when they
  do not.
- The new-token chain plus nested legacy chain in each constant is deliberate
  (pre-family hosts); that is not duplication to collapse.

**Definition of Done:** each listed risk is answered with either "not present"
or the commit that resolves it, recorded in this file. `pnpm typecheck` and
`pnpm test` exit 0.

## Dependencies

- TASK-003 and TASK-004 (their commits are the review subject).

## Adopted adjustments (parent scope, 2026-12-01)

- The five "keep-inline" comment retirements are already in d10d888; that
  follow-up left this task's scope.
- Adjudicated candidate: SUDO_STATE_LABEL_COLOR. d10d888 composed it as
  `'var(--dsw-alias-state-warn-primary, ' + TOKEN_LABEL_WARNING + ')'`, and
  since the rewritten TOKEN_LABEL_WARNING itself leads with that token the
  inner copy can never resolve (the outer `var()` only evaluates its
  fallback when the same token name failed). Flattened to
  `= TOKEN_LABEL_WARNING`; this also restores the exact value the plan's
  settled map row promised ("unchanged, already leads with
  state-warn-primary"). TASK-003 had frozen the constant, which is why the
  inert nesting shipped; the parent approved the flattening here. The
  render-styles.spec.ts pin of the composed shape was re-pointed to the
  constant identity in the same commit.
- Held as deliberate (not collapsed): the new-token chains with nested
  legacy fallbacks (pre-family hosts); TOKEN_STROKE_* distinctness (l2,
  l3, l4, settings-card-stroke, and the warn mix are five genuinely
  different host reads); TOKEN_FOCUS_RING_COLOR keeps its own
  focus-ring-color → business-primary → #0a84ff chain rather than
  nesting TOKEN_ACCENT, per the settled map and because nesting would
  inject the legacy `--dsw-alias-accent` alias into the ring's fallback.
- `dsh/client.js` stayed unstaged (TASK-006 commits it); the working-tree
  bundle was rebuilt with `node scripts/build-client.mjs &&
  node scripts/build-format.mjs` after the src edit so the freshness pin in
  bundle.spec.ts holds, and rebuilt once more after the commit for the
  same reason.

## Results (each listed risk, in order)

1. Multiple Sources of Truth: one finding, resolved by this task's commit
   `refactor(client): Flatten the sudo label color to the shared warning
   chain` (SUDO_STATE_LABEL_COLOR, with the spec pin re-pointed beside it).
   Everything else in tokens.ts composes without repeating a chain: each
   of TOKEN_STROKE_L4, TOKEN_STROKE_CARD, TOKEN_BG_MODULE, and
   TOKEN_FILL_LAYER_1 nests a distinct inner constant, and the legacy
   `--dsw-alias-background-tertiary` spelling appears exactly once
   (TOKEN_BG_TERTIARY, pinned exact in the vocabulary spec).
2. Duplicate Code: not present. The five color-mix declarations (four state
   fills plus TOKEN_STROKE_WARN) share only the host Tag recipe's shape,
   differing in state token and percent; a builder would add a layer and
   hide the exact strings the vocabulary spec pins (the plan's note allows
   one only if it removes duplication). TOKEN_STROKE_* members read five
   different host steps and merge with nothing.
3. Bloaters: not present. tokens.ts is flat data (constants and style
   objects, no methods or classes) in its deliberate scope as the render
   tier's vocabulary file.
4. Data Clumps: not present. The only traveling pair, TOKEN_FOCUS_RING_
   WIDTH + TOKEN_FOCUS_RING_COLOR, is composed together in exactly one
   place (SelectPill's focus-visible rule); a record would add indirection
   over two already-single-sourced strings.
5. Shotgun Edits: not present. Both subject commits are single-purpose
   (`git show --stat`): d10d888 is the one migration whose six source files
   the plan's Q1/A1 answer pre-declared, e223437 re-points only its own
   test contract. No unrelated change rides in either.
6. Feature Envy: not present. The migration moved style data only; no
   component's render logic grew a foreign-object read.
7. Magic Numbers: not present. The 10/12/40% mixes carry the host Tag
   recipe provenance in their comments; the 2 px ring and the hex literals
   inside the chains are the measured theme pairs' pre-family fallbacks;
   COMPACT_RADIUS and DISABLED_OPACITY are named constants with the why.
8. Overengineering: not present. The seven lifted constants are the
   single-spelling invariant's mechanism (plan A1, pinned by the invariant
   spec added in e223437); TOKEN_BG_MODULE serves three files, and the
   single-consumer members exist because tokens.ts must be the only var()
   spelling site, not as speculative API.

**Gates:** `pnpm test` exit 0 (101 files, 1964 tests) and `pnpm lint` exit
0 after the flattening (the parent's gate replaces this file's
`pnpm typecheck` line; the full typecheck gate belongs to TASK-006).
