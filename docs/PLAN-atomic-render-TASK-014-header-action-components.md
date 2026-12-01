# TASK-014 - Extract the header, action, and banner components

Extract into `packages/client/src/render/02-components/`, composed only from `00-global` and
`01-atoms`, each owning the styles only it reads (Questionnaire Q2b):

- `CardHeader.tsx`: the title row (the `t.section` heading plus the refresh and help-toggle
  `CircleButton`s).
- `LifecycleControl.tsx`: `renderTitleBarControl` (the phase throbber, ghost Stop, red Logs, the
  `getting` row with its progress strip and Cancel, and the draft Launch/Stop).
- `RegisterRow.tsx`: the register / register-default / unregister row and its detail line.
- `Footer.tsx`: the Discard and Save row, owning `FOOTER_STYLE` (out of `styles.ts`).
- `UnsureBanner.tsx`: the `unsureBanner` block with its kill-commands textarea, styles inline.
- `GuidelineBanner.tsx`: the `warningsModel.banner` block, owning `WARNING_BANNER_STYLE`.
- `VerdictBanner.tsx`: the over/tight verdict block, owning `BANNER_STYLE`.
- `LoadingNotice.tsx`: the `summary === null` load line the card returns twice today, so the loading
  branch has one home.

Update `Card.tsx` to compose them. `styles.spec.ts` keeps the banner and footer pins with imports
pointing at the components that now own them.

**Definition of Done:** `pnpm typecheck`, `pnpm typecheck:tests` green; `npx vitest run
packages/client/tests` green (`card.spec.ts` walk predicates may widen to reach a component element,
never weaken); `pnpm build` output committed.

**Follow-up (from the TASK-007 split):** this file's subject still imports its renderers
(`renderButton`, `renderSelect`, `renderCheckbox`, `renderStateDot`, `renderPill`, `renderTag`,
`renderTextShimmer`) from the `render/primitives.tsx` shim. Repoint them at the atoms in `01-atoms/`
in this task; TASK-018 deletes the shim and can only do so once no tier imports it.

**Follow-up (from the TASK-010 move):** the title-bar Logs control writes
`{ color: <error>, ...GHOST_BUTTON }`, and `GHOST_BUTTON`'s `color: 'inherit'` is spread after the
`color`, so the intended error paint never wins. ProviderList's Logs button (TASK-010) carries the
same spelling. Extract the control here, keep today's rendered color, and leave a comment at the site
that names the spread-order defect; the paint decision stays with TASK-022.
