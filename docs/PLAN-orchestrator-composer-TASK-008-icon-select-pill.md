# TASK-008: Add the icon-leading selector pill atom

The composer seat needs the permission control's shape: a borderless 28px trigger
of glyph + label + chevron that opens the host `Menu` upward, and whose label
disappears at the composer row's narrow width. Add it as a guarded atom so the
card's `SelectPill` keeps its own 36px pill shape untouched.

# Read first

- `packages/client/src/render/01-atoms/SelectPill.tsx` and `Select.tsx`: the
  guarded-`Menu` pattern, `injectStyles`' once-per-document style element, and the
  native fallback.
- `packages/client/src/render/primitives-seam.ts`: `PrimitivesModule`,
  `getPrimitivesComponent`.
- `packages/client/src/render/00-global/tokens.ts`: how every `--dsw-*` token is
  named once there.
- The `PermissionSelect` CSS and markup quoted in the fixed-facts section of
  [PLAN-orchestrator-composer.md](../PLAN-orchestrator-composer.md).
- Answers A5 and A6 in
  [TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md).

# Steps

1. Add the four glyph members the fixed-facts section confirms the runtime export
   list carries (`IconCloseCircleFillRegular` for None,
   `IconBranchOutlineRegular`, `IconClockOutlineRegular`,
   `IconFolderOpenOutlineRegular`) to `PrimitivesModule`, each with the comment
   voice the existing forward-looking entries use: the installed seed exports it,
   a host whose seed does not falls back. Do not name
   `IconCloseCircleOutlineRegular`: it is not in the runtime exports.
2. Add `TOKEN_RADIUS_SM` (`var(--dsw-radius-sm, 6px)`) and a dimmed-label token
   (`--dsw-alias-label-dimmed`, following how `TOKEN_LABEL_TERTIARY` is spelled)
   to `packages/client/src/render/00-global/tokens.ts`; the permission trigger
   uses both and no constant here names them yet.
3. Create `packages/client/src/render/01-atoms/IconSelectPill.tsx`: props carry
   the `Menu` component, the optional chevron and leading glyph components, the
   `items` (reuse `SelectItem` from `SelectPill.tsx`), the `selectedId`, the
   trigger label, an `ariaLabel`, a `title`, `disabled`, a `quiet` flag that draws
   the trigger in the dimmed token, and `onSelect`. It renders the same
   anchor-plus-`Menu` composition SelectPill renders, with `side: 'top'` and
   `portal`, the leading glyph in its own `aria-hidden` span, and the chevron
   rotating on open. A menu item carries its own glyph when one is supplied, the
   way the permission menu's rows do.
4. Give it its own `injectStyles` (a distinct style element id and `dsh-li-` class
   prefix) whose CSS spells the permission trigger's geometry from the token
   constants: `TOKEN_RADIUS_SM`, `TOKEN_BG_HOVER`, `TOKEN_FOCUS_RING_COLOR`,
   `TOKEN_LABEL_SECONDARY`, `TOKEN_LABEL_TERTIARY`, the dimmed token for the
   `quiet` state, plus the collapse rule
   `@container (width<=460px){ .<trigger>:has(.<glyph>) .<label>{display:none} }`
   and the ellipsis plus `min-width:0` guards. Comment why the container is
   anonymous, and why `:has()` is what keeps the label when the host seed has no
   glyph.
5. Add `packages/client/tests/iconselectpill.spec.ts` in the voice of
   `selectpill.spec.ts`: the trigger draws label and glyph; the collapse rule and
   the `:has()` guard are present in the injected CSS; `Menu` receives
   `selectedId`, `side: 'top'`, and `portal`; a pick calls `onSelect` and closes;
   and `quiet` puts the dimmed class on the trigger.

# Definition of Done

- `npx vitest run packages/client/tests/iconselectpill.spec.ts` is green.
- `npx tsc -b packages/client/tsconfig.json --force` is clean.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js` are
  committed with the change.
- `SelectPill.tsx` and the card's drop-down are unchanged.

# Dependencies

- Depends on: TASK-000 (A5, A6).
- Gates: TASK-009.
