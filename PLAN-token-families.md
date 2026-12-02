# PLAN-token-families: Migrate the card to the host's defined token families

Migrate every `--dsw-*` name the client card spells from legacy aliases the
installed host does not define (so their fallback literals are the live render)
to the families the installed `@deepseek-ai/dsh-client-ui-theme@0.2.1-alpha.3`
actually declares. Rewrite `packages/client/src/render/00-global/tokens.ts`
constant values; keep the atoms/components/layouts reading `TOKEN_*` constants.
Deliver: per-constant before/after values, committed `pnpm build` artifacts,
and screenshots of the engine card and the prompt editor at
http://127.0.0.1:3080 after a host restart.

## Verification guidelines

- Run the AGENTS.md gate verbatim: `pnpm build`, `pnpm typecheck`,
  `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage`, `pnpm lint`,
  `prek run --files <changed>`. Never lower a threshold or delete an assertion.
- `dsh/client.js` keeps exactly two runtime `require` calls (`react`,
  `@deepseek-ai/dsh-client-ui-primitives`) and the `window.__ModuleLoader__.load`
  wrapper.
- Commit messages carry no external-assistant attribution (commit-msg hook).
- Do not restate AGENTS.md dev-env tips (lib churn, symlink install, restart
  semantics) here; they govern as written.

## Measured host token facts (re-measured 2026-12-01 against the running host's
`@deepseek-ai/dsh-client-ui-theme@0.2.1-alpha.3` `lib/client.js`, md5
`16782f2a...`; both global installs identical)

- Defined families the card may target: `--dsw-alias-label-primary/secondary/
  tertiary`; `--dsw-alias-bg-layer-1/2/3`; `--dsw-alias-bg-module-platform`;
  `--dsw-alias-border-l1..l4`; `--dsw-alias-state-{error,warn,success,business,
  idle}-*` (warn has primary/secondary/tertiary/label, error has primary/
  secondary only, no error-tertiary, success primary/secondary/tertiary,
  business primary/tertiary); `--dsw-alias-interactive-bg-hover(+accent,
  +danger, +solid, -active)`; `--dsw-focus-ring-width:2px`,
  `--dsw-focus-ring-color:transparent`; `--dsh-font-family-code-default`;
  `--dsw-radius-*` = xs 4, sm 8, md 12, lg 16, xl 20, panel 28 px.
- Undefined (every fallback literal today renders): `--dsw-alias-accent`,
  `label-error/warning/success`, `fill-error/warning/success/accent/
  quaternary`, `background-secondary/tertiary`, `border-secondary`,
  `border-warning`, `surface-secondary`, `stroke-secondary`, `font-mono`.
- Defined and already live: `--dsw-alias-settings-card-fill` (= bg-layer-2),
  `--dsw-alias-settings-card-stroke` (= border-l4).
- Primitives evidence (`@deepseek-ai/dsh-client-ui-primitives@0.2.1-alpha.3`
  `lib/*.module.css`): `Input.module.css` = 32px, `0 8px`,
  `border-radius: var(--dsw-radius-md)`, `0.5px solid var(--dsw-alias-border-l4)`,
  `background: var(--dsw-alias-bg-layer-1)`. `Tag.module.css` quiet background =
  `var(--dsw-alias-bg-module-platform)`; Tag state tones =
  `color-mix(in srgb, var(--dsw-alias-state-{error,success,business}-primary)
  10%, transparent)` and warn at 12%; Tag border = l4. Button ghost border =
  `0.5px solid var(--dsw-alias-border-l3)`; ghost hover bg =
  `var(--dsw-alias-interactive-bg-hover)`. RiskConfirmation focus ring =
  `var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,
  var(--dsw-alias-state-business-primary))`.

## Settled mapping (before: effective value is the legacy fallback literal, the
token being undefined; light/dark noted where the theme pairs them)

| Constant | New value | Visible change (today → after) |
| --- | --- | --- |
| TOKEN_ACCENT | `var(--dsw-alias-state-business-primary, var(--dsw-alias-accent, #0a84ff))` | #0a84ff → #4176e6 light / #7aaaff dark (TASK-001: modes of the earlier note were swapped) |
| TOKEN_LABEL_PRIMARY / _INHERIT / _SECONDARY / _TERTIARY | unchanged (defined already) | none |
| TOKEN_LABEL_ERROR | `var(--dsw-alias-state-error-primary, var(--dsw-alias-label-error, #ff3b30))` | #ff3b30 → #ec1313 light / #f25a5a dark (TASK-001: modes of the earlier note were swapped) |
| TOKEN_LABEL_WARNING | `var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-warning, #ff9f0a))` | #ff9f0a → #f59e0b |
| TOKEN_LABEL_SUCCESS | `var(--dsw-alias-state-success-primary, var(--dsw-alias-label-success, #34c38f))` | #34c38f → #22c55e |
| TOKEN_FILL_ERROR | `color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent)` | rgba(255,59,48,.12) → 10% of mode's error-primary (host Tag recipe) |
| TOKEN_FILL_WARNING | `color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent)` | rgba(255,159,10,.12) → 12% of #f59e0b (host Tag recipe) |
| TOKEN_FILL_SUCCESS | `color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent)` | rgba(52,195,143,.12) → 10% of #22c55e (host Tag recipe) |
| TOKEN_FILL_ACCENT | `color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent)` | rgba(10,132,255,.12) → 10% of mode's business-primary (host Tag recipe) |
| TOKEN_STROKE | `var(--dsw-alias-border-l3, var(--dsw-alias-border-secondary, rgba(128,128,128,0.24)))` | 24% gray → l3 (light #0000001f / dark #ffffff29); matches Button ghost border |
| TOKEN_STROKE_L4 | unchanged (defined) | none |
| TOKEN_BG_TERTIARY | `var(--dsw-alias-bg-layer-3, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))` | gray 12% tint → opaque layer (light #ffffff / dark #353638); drop the stale "0.12 alpha matches every fill" comment clause |
| TOKEN_FILL_LAYER_1 | structure unchanged; nested fallback picks up BG_TERTIARY | none while bg-layer-1 defined |
| TOKEN_FONT_MONO | `var(--dsh-font-family-code, var(--dsh-font-family-code-default, ui-monospace, monospace))` | generic monospace → SF Mono/JetBrains Mono/Fira Code/... |
| TOKEN_RADIUS_MD | unchanged `var(--dsw-radius-md, 8px)`; comment records the decision | none: host defines md = 12px and the primitives `Input` atom itself is `--dsw-radius-md`, so the host's 12px wins (it already renders; the 8px literal is inert except on pre-scale hosts) |
| TOKEN_RADIUS_XL | unchanged (defined; 20px already renders) | none; comment notes the token is live, the 12px fallback inert |
| SUDO_STATE_LABEL_COLOR | unchanged (already leads with state-warn-primary) | none |
| DISABLED_OPACITY, COMPACT_RADIUS | unchanged (deliberate bare values) | none |

New constants lifted into `00-global/tokens.ts` so it stays the only file
spelling a `--dsw-*` name (today five files break that scope invariant):

| New constant | Value | Replaces inline spelling in |
| --- | --- | --- |
| TOKEN_BG_MODULE | `var(--dsw-alias-bg-module-platform, ` + TOKEN_BG_TERTIARY + `)` (TASK-001: SelectPill's verbatim nested fallback; the row's earlier `rgba(128,128,128,0.16)` was the hover chain's literal and no site's) | SelectPill platform fill; GuidelineBanner `--dsw-alias-fill-quaternary` neutral tone; UnsureBanner `--dsw-alias-surface-secondary` (the banners' 0.08 gray and 0.04 black pre-family fallbacks unify onto the shared chain, the deliberate cost of one constant for three sites) |
| TOKEN_STROKE_CARD | `var(--dsw-alias-settings-card-stroke, ` + TOKEN_STROKE + `)` | Card.tsx frame border |
| TOKEN_FILL_CARD | `var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.06)))` | Card.tsx frame fill (its dead `--dsw-alias-background-secondary` chain becomes bg-layer-2, the token settings-card-fill is defined as) |
| TOKEN_STROKE_WARN | `color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent)` | Meter.tsx `--dsw-alias-border-warning` (mirrors the current rgba(255,159,10,0.4) alpha) |
| TOKEN_STROKE_QUIET | `var(--dsw-alias-border-l2, var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08)))` | UnsureBanner `--dsw-alias-stroke-secondary` (l2 light = #0000001a ≈ its 8% black) |
| TOKEN_BG_HOVER | `var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))` | SelectPill hover |
| TOKEN_FOCUS_RING_WIDTH / TOKEN_FOCUS_RING_COLOR | `var(--dsw-focus-ring-width, 2px)` / `var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #0a84ff))` | SelectPill focus outline (same chain the primitives' RiskConfirmation uses) |

Button.tsx only names `--dsw-alias-button-*` in a comment; comments may name
families; only `var()` spellings must live in tokens.ts.

## Open questions (answers land below as they arrive)

1. Q1 lift-invariant: lift the five components' inline `var(--dsw-*)` spellings
   into `TOKEN_*` constants in tokens.ts (scope invariant), or touch only
   tokens.ts and leave those spellings?
2. Q2 ship timing: the running host serves `dsh/client.js` from its
   boot-composed graph (memory-verified), and restarting the host also restarts
   this session's host process. Who restarts and when for the live screenshots?

- A1 (2026-12-01): Yes. Lift the five components' inline `var(--dsw-*)`
  spellings into the new TOKEN_* constants; the single-spelling invariant in
  `00-global/tokens.ts` holds after the migration.
- A2 (2026-12-01): At TASK-007 the agent pings the user with the exact restart
  command; the user restarts `dsh web` and resumes this session; the agent
  then verifies the new pid and takes the after-screenshots.

## Tasks

Phase 1 - Record and baseline

- [x] [TASK-001-record-measured-map](docs/PLAN-token-families-TASK-001-record-measured-map.md)
- [x] [TASK-002-capture-baseline-screens](docs/PLAN-token-families-TASK-002-capture-baseline-screens.md)

Phase 2 - Rewrite

- [x] [TASK-003-rewrite-token-constants](docs/PLAN-token-families-TASK-003-rewrite-token-constants.md)
- [x] [TASK-004-update-pinned-specs](docs/PLAN-token-families-TASK-004-update-pinned-specs.md)
- [ ] [TASK-005-refactor-token-tier](docs/PLAN-token-families-TASK-005-refactor-token-tier.md)

Phase 3 - Gate and ship

- [ ] [TASK-006-verification-gate](docs/PLAN-token-families-TASK-006-verification-gate.md)
- [ ] [TASK-007-ship-and-after-screens](docs/PLAN-token-families-TASK-007-ship-and-after-screens.md)

## Task dependencies

- TASK-001 → TASK-003 (the settled map feeds the rewrite).
- TASK-002 is independent (screenshots the pre-change render; needs no code).
- TASK-003 → TASK-004 → TASK-005 → TASK-006 → TASK-007 (sequential).
- TASK-002 → TASK-007 (before/after pair).

## Environment facts for the ship and screenshot tasks

- Profile install is a repo symlink (`~/.dsh/profiles/web/node_modules/
  dsh-plugin-local-infer` → this repo): no bundle reinstall step.
- Web auth (measured in `@deepseek-ai/dsh-client-connection@0.2.1-alpha.3`):
  index requests authenticate via the per-process in-memory launch token
  (`?token=`, not on disk) or a signed browser-session cookie:
  name `dsh-auth-` + base64url(sha256(authority)); value `v1.` +
  base64url(JSON `{version:1,authority,issuedAt,expiresAt}`) + `.` +
  base64url(HMAC-SHA256(secret, body)); secret = base64url-decoded
  `payload.secret` of the `client-connection/browser-session` record in
  `~/.dsh/.credentials.yaml`; http authority form = host:port (`127.0.0.1:3080`).
  A headless browser can mint this cookie from the on-disk secret.
- Screenshots: `npx playwright@1.65.2` (npm registry reachable; cached chromium
  exists in `~/.cache/ms-playwright`). Card lives on the Plugins page:
  the bundle row's config slot (engine card) and the orchestrator component
  row's config slot (prompt editor).
- Never print the cookie secret in outputs or commit it.
