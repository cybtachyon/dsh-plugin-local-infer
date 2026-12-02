# TASK-004 - Update the pinned spec expectations

The specs pin the full `var()` strings; re-point them to the new constant
values (assert the same structure, never delete a case).

- `packages/client/tests/render-styles.spec.ts`: fill-error/warning/
  quaternary, label-error/warning, accent-chip background, DANGER_GHOST color,
  TOKEN_BG_TERTIARY / TOKEN_FILL_LAYER_1 / TOKEN_FILL_ACCENT exact-string
  cases, and the "--dsw-alias-background-tertiary single spelling" comment.
- `packages/client/tests/primitives.spec.ts` (~135, ~177, ~352): label-error
  color and TOKEN_ACCENT backgrounds.
- `packages/client/tests/card.spec.ts` (~1182): label-warning expectation.
- `packages/client/tests/logspanel.spec.ts` (~462-503): tag-tone pins for
  success/accent/error/tertiary chips.
- Add one small spec (render-styles.spec.ts fits) asserting the invariant: no
  file outside `00-global/tokens.ts` under `packages/client/src/render`
  contains a `var(--d` spelling (read the tier directories from disk).
- Update any other spec that greps the lifted strings (`grep -rn "settings-card\|
  surface-secondary\|stroke-secondary\|border-warning\|fill-quaternary\|
  interactive-bg-hover\|bg-module-platform" packages/client/tests`).
- Prefer importing the TOKEN_* constants in the specs over restating literals
  where the assertion is about which constant a style reads; keep at least the
  existing exact-string pins on the constant values themselves so a later
  edit to a constant fails loudly.

**Definition of Done:** `pnpm test` exits 0 with the updated pins; every old
`--dsw-alias-(fill|label-warning|label-error|label-success|accent|background-|
stroke-|surface-|border-warning|border-secondary|font-mono)` expected string is
gone from `packages/client/tests/` (`grep -rn` zero matches).

## Dependencies

- TASK-003 (the new values must exist to be pinned).
