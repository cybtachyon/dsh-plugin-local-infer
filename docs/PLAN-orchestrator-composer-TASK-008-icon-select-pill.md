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

# Results

- `PrimitivesModule` gains `IconCloseCircleFillRegular`,
  `IconBranchOutlineRegular`, `IconClockOutlineRegular`, and
  `IconFolderOpenOutlineRegular`, each proven a member of the installed seed's
  `lib/index.js` export list. `IconCloseCircleOutlineRegular` is not named (the
  runtime exports carry only the `Fill` pair).
- `tokens.ts` gains `TOKEN_LABEL_DIMMED`
  (`var(--dsw-alias-label-dimmed, rgba(127,127,127,0.45))`) and
  `TOKEN_RADIUS_SM` (`var(--dsw-radius-sm, 6px)`). Measured on the installed
  theme: `--dsw-alias-label-dimmed` is `neutral-bluish-200` (light) paired with
  `750` (dark), and `--dsw-radius-sm` is 8 px, so the theme value wins on a
  seeded host and each literal is the card's pre-family fallback.
- `packages/client/src/render/01-atoms/IconSelectPill.tsx` adds
  `IconSelectItem` (extends `SelectItem` with an optional `Glyph` component),
  `IconSelectPillProps` (`Menu`, `Chevron`, `Glyph`, `items`, `selectedId`,
  `label`, `ariaLabel`, `title`, `disabled`, `quiet`, `onSelect`), its own
  `injectStyles` (`dsh-local-infer-icon-select-styles`, `dsh-li-icon-select-*`
  classes), and the anchor-plus-`Menu` composition with `side: 'top'` and
  `portal`. Rows carry their glyph through the `Menu` item's `icon` prop, spread
  in only when a `Glyph` was supplied. The focus ring is a `box-shadow` on
  `:focus-visible` (the host control's shape; the row already owns the outline
  slot). `injectStyles` runs from the component body: no guarded wrapper sits
  between the composer layouts and this atom, and the injection is
  once-per-document. `SelectPill.tsx` and the card's drop-down are untouched.
- `packages/client/tests/iconselectpill.spec.ts` adds 11 cases: the anchor
  handed to `Menu` with `selectedId`, `side: 'top'`, and `portal`; the glyph
  box plus label drawn in the trigger; no glyph box when the seed has none; the
  row `icon` key present only when a `Glyph` was supplied; the open toggle plus
  the chevron rotation class; `quiet` on the trigger; a pick calling `onSelect`
  and closing; `onClose`; the disabled guard; the no-document injection no-op;
  and the injected CSS carrying the `@container (width<=460px)` rule with its
  `:has()` guard, the dimmed `quiet` rule, and the ellipsis guard.
  Seen red before green: dropping the `:has(...)` clause reddens the CSS case;
  making `quiet` a no-op and always emitting the row `icon` key redden their
  two cases.
- Gates run: `npx tsc -b packages/client/tsconfig.json --force` and
  `npx tsc -b packages/client/tsconfig.tests.json --force` clean; `npx vitest
  run packages/client packages/ui` 44 files / 897 tests passed (covers
  `bundle.spec.ts` freshness and the `packages/ui/tests/client.spec.ts` pins,
  which name no composer-control fragment); `node scripts/verify-emit.mjs`
  intact; `pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint` clean. The
  regenerated `packages/client/lib/**` ship with the `src` change. The rebuilt
  `dsh/client.js` (163282 bytes) is byte-identical to the committed one because
  esbuild tree-shakes the atom until TASK-009 imports it, so nothing of it
  enters the commit.
- Pre-existing gate gap measured while closing this task (not caused by it):
  when a client `src` commit leaves `dsh/client.js` byte-identical, that commit
  lifts `packages/client/src`'s commit timestamp above the bundle's working-tree
  mtime and above the bundle's own last commit, so `bundle.spec.ts` reads red
  in the working tree right after the commit (`expected 1796198110546 to be
  greater than or equal to 1796198169000`). TASK-007's `47c8fd6` left the same
  state (`dsh/client.js` was last committed by `08a3d6b`). A post-commit
  `node scripts/build-client.mjs` lifts the mtime and greens it, which is the
  gate's own documented signal ("a rebuild always lifts the bundle mtime"); no
  `touch` is involved. TASK-009 imports the atom, changes the bundle bytes, and
  ends the condition. A fresh checkout never sees it (both sides read checkout
  mtimes).
- One measured note for the next reader: the host permission control paints its
  chevron with `--dsw-alias-label-caption`, one step lighter than the
  `TOKEN_LABEL_TERTIARY` this task specifies.
