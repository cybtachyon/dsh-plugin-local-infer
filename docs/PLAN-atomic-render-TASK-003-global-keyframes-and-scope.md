# TASK-003 - Global keyframes and the 00-global scope line

Move the card's global CSS animation into `00-global`, and record the tier's boundary.

- The `@keyframes dsh-local-infer-spin` / `dsh-local-infer-shimmer` string the card injects inline in
  `Card.tsx` -> `render/00-global/keyframes.ts` exporting a `Keyframes` element (or a constant plus a
  render helper) that the card layout renders in place of the inline `<style>`. Both animations are
  read by more than one atom (the Throbber, the TextShimmer), so they are global CSS.
- Confirm `00-global` contains nothing but design tokens and broadly-applied CSS. The label tables
  stay at `packages/client/src/text.ts`: they are copy, not CSS (Questionnaire Q1).
- The `@module` headers of the touched files carry the new paths.

**Definition of Done:** `pnpm typecheck` green; `npx vitest run packages/client/tests` green; the
keyframe names stay identical so the atoms' `animation:` strings keep resolving; `pnpm build` output
committed.
