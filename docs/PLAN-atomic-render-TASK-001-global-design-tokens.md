# TASK-001 - Global design tokens

Create `packages/client/src/render/00-global/tokens.ts` as the single home for the design-token
vocabulary and the broadly-applied CSS the card tree reads (Questionnaire Q1: `00-global` holds CSS
that applies to broad HTML elements or to all components).

- Move out of `packages/client/src/styles.ts` the constants two or more owners read: `ROW_STYLE`,
  `LABEL_STYLE`, `SECTION_STYLE`, `INPUT_STYLE`, `BUTTON_BASE`, `GHOST_BUTTON`, `PRIMARY_BUTTON`,
  `SUDO_STATE_LABEL_COLOR`.
- Express the repeated `--dsw-*` token strings (accent, label primary/secondary/tertiary, error,
  warning, success, stroke, layer-1 fill, mono font, radius) once as named token constants and build
  the style objects from them, so a token string appears in one place.
- Leave the single-owner constants (`CARD_STYLE`, `FOOTER_STYLE`, `SEGMENT_COLORS`, the banner and
  panel styles) in `styles.ts` for the tasks that move their owners.

**Definition of Done:** `pnpm typecheck` green; `npx vitest run packages/client/tests/styles.spec.ts
packages/client/tests/primitives.spec.ts packages/client/tests/meter.spec.ts` green; `pnpm build` run
and its `dsh/client.js` plus `packages/client/lib/**` emit committed.
