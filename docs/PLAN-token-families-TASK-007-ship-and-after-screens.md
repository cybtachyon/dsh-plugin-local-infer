# TASK-007 - Ship the rebuilt card and capture the after screenshots

The running host serves `dsh/client.js` from its boot-composed graph, so the
rebuilt artifact reaches the GUI only after the host process restarts (the
parent agent coordinates the user's restart; this task runs after it).

- Verify the restart physically: the new `dsh web` pid start time post-dates
  the commit (`ps -eo pid,lstart,cmd | grep "dsh/lib/bin.js web"`), and
  `grep -c -- "--dsw-alias-state-error-primary" ~/.dsh/profiles/web/node_modules/dsh-plugin-local-infer/dsh/client.js`
  is ≥ 1 through the symlink.
- Re-run the TASK-002 scratch harness: mint the cookie, open the Plugins page,
  save `after-engine-card.png` and `after-prompt-editor.png`.
- Compose the per-constant before/after report: for every changed constant
  name the old effective literal, the new effective token (light and dark
  values from the measured theme facts), and point at the before/after PNG
  pair.

**Definition of Done:** both after-PNGs exist, the restart evidence is quoted,
and the report is written into this file for the parent agent to present.

## Dependencies

- TASK-002 (before pair), TASK-006 (committed artifact), user host restart.

## Results

Captured 2026-12-01 18:25 against the live host (light theme, served artifact
from commit `912678f`).

### Restart and served-artifact verification

The host process post-dates the artifact commit (18:19:16):

```
$ ps -eo pid,lstart,cmd | grep "dsh/lib/bin.js web" | grep -v grep
2326035 Tue Dec  1 18:22:46 2026 node .../@deepseek-ai/dsh/lib/bin.js web --no-open
```

The served artifact through the profile symlink
(`~/.dsh/profiles/web/node_modules/dsh-plugin-local-infer` → this repo) carries
the new families: `grep -c 'color-mix' dsh/client.js` = 5,
`grep -c -- "--dsw-alias-state-error-primary"` = 2. The legacy
`--dsw-alias-fill-error` appears nowhere in the artifact (count 0), so it is
neither at a head position nor nested: the four `TOKEN_FILL_*` constants are
pure `color-mix` expressions and no longer chain the legacy alias at all.
The head-position probe `"background":"var(--dsw-alias-fill-error` counts 0.

### Screenshots

`capture-after.mjs` is byte-identical to `capture.mjs` except the two output
file names (same nav path, light theme, 1600px viewport,
deviceScaleFactor 2); the 18:22-minted cookie curl-verified 200 before the
run. The after pair sits next to the before pair and is pixel-comparable
(identical 1920x758 / 1920x586 dimensions):

- `/tmp/local-infer-token-screens/after-engine-card.png`
- `/tmp/local-infer-token-screens/after-prompt-editor.png`

### Per-constant before/after (old effective → new effective)

Light/dark values measured from the running host's
`@deepseek-ai/dsh-client-ui-theme@0.2.1-alpha.3` `lib/client.js`
(`body` = light, `body[data-ds-dark-theme]` = dark). "Old effective" is what
rendered before the migration (the legacy name being undefined, so its
fallback literal was live).

| Constant | Old effective | New effective token → measured value |
| --- | --- | --- |
| TOKEN_ACCENT | `#0a84ff` | `--dsw-alias-state-business-primary` = static deepseek-500 `#4176e6` light / deepseek-400 `#7aaaff` dark |
| TOKEN_LABEL_ERROR | `#ff3b30` | `--dsw-alias-state-error-primary` = red-600 `#ec1313` light / red-400 `#f25a5a` dark |
| TOKEN_LABEL_WARNING | `#ff9f0a` | `--dsw-alias-state-warn-primary` = amber-500 `#f59e0b` both modes |
| TOKEN_LABEL_SUCCESS | `#34c38f` | `--dsw-alias-state-success-primary` = green-500 `#22c55e` both modes |
| TOKEN_FILL_ERROR | `rgba(255,59,48,0.12)` | `color-mix(… state-error-primary 10%, transparent)` = 10% of `#ec1313` / `#f25a5a` |
| TOKEN_FILL_WARNING | `rgba(255,159,10,0.12)` | `color-mix(… state-warn-primary 12%, transparent)` = 12% of `#f59e0b` |
| TOKEN_FILL_SUCCESS | `rgba(52,195,143,0.12)` | `color-mix(… state-success-primary 10%, transparent)` = 10% of `#22c55e` |
| TOKEN_FILL_ACCENT | `rgba(10,132,255,0.12)` | `color-mix(… state-business-primary 10%, transparent)` = 10% of `#4176e6` / `#7aaaff` |
| TOKEN_STROKE | `rgba(128,128,128,0.24)` | `--dsw-alias-border-l3` = `#0000001f` light / `#ffffff29` dark |
| TOKEN_BG_TERTIARY | `rgba(128,128,128,0.12)` | `--dsw-alias-bg-layer-3` = `#ffffff` light / `#353638` dark |
| TOKEN_FONT_MONO | generic `ui-monospace, monospace` | `--dsh-font-family-code(-default)` = `"SF Mono", "JetBrains Mono", "Fira Code", Consolas, "Liberation Mono", Menlo, Courier, "PingFang SC", "Microsoft YaHei"` |

Unchanged by decision:

- `SUDO_STATE_LABEL_COLOR`: was `var(--dsw-alias-state-warn-primary, TOKEN_
  LABEL_WARNING)`, effective `#f59e0b` both modes; flattened to
  `TOKEN_LABEL_WARNING`, whose chain now leads with the same defined
  `state-warn-primary`, so the effective value is identical.
- `TOKEN_RADIUS_MD`: keeps the `var(--dsw-radius-md, 8px)` spelling; the host
  defines `--dsw-radius-md: 12px` and it already rendered, so the 8px literal
  stays inert by decision.
- `TOKEN_RADIUS_XL`: keeps the `var(--dsw-radius-xl, 12px)` spelling; the host
  defines `--dsw-radius-xl: 20px`, already live, 12px literal inert.

### Lifted sites (inline spellings moved into tokens.ts constants)

| Site | Old effective | New constant → effective | Visible in the pair? |
| --- | --- | --- | --- |
| Card frame border | already `--dsw-alias-settings-card-stroke` (= border-l4 `#00000029` / `#ffffff33`) | `TOKEN_STROKE_CARD`, same leading token | No, pixel-identical (the lift corrects only the inert nested fallback) |
| Card frame fill | already `--dsw-alias-settings-card-fill` (= bg-layer-2 `#ffffff` / `#2c2c2e`) | `TOKEN_FILL_CARD`, same leading token | No, pixel-identical |
| Meter warning border | `rgba(255,159,10,0.4)` (border-warning undefined) | `TOKEN_STROKE_WARN` = color-mix 40% of `#f59e0b` | No (expanded edit form only) |
| UnsureBanner surface | `rgba(0,0,0,0.04)` (surface-secondary undefined) | `TOKEN_BG_MODULE` = bg-module-platform `#f5f6f7` / `#353638` (the deliberate unify cost) | No (guidelines view only) |
| UnsureBanner stroke | `rgba(0,0,0,0.08)` (stroke-secondary undefined) | `TOKEN_STROKE_QUIET` = border-l2 `#0000001a` light (within a hair of 8% black) / `#ffffff1f` dark | No |
| GuidelineBanner neutral fill | `rgba(128,128,128,0.08)` (fill-quaternary undefined) | `TOKEN_BG_MODULE` = `#f5f6f7` / `#353638` | No |
| SelectPill platform fill | already `--dsw-alias-bg-module-platform` (`#f5f6f7` / `#353638`) | `TOKEN_BG_MODULE`, same leading token | No (pill not in view) |
| SelectPill hover | already `--dsw-alias-interactive-bg-hover` = `#2631480f` light / `#ffffff14` dark | `TOKEN_BG_HOVER`, same leading token | No |
| SelectPill focus ring | already `--dsw-focus-ring-width` = 2px; color `transparent` | `TOKEN_FOCUS_RING_WIDTH` / `TOKEN_FOCUS_RING_COLOR`, same leading tokens | No |

Focus-ring note: the focus-ring stays colorless on this host by host design.
`--dsw-focus-ring-color: transparent` is declared in the
`html[data-input-modality=pointer] body :focus-visible:not(:read-write)`
scope, identical before and after; the `TOKEN_FOCUS_RING_COLOR` business-
primary fallback only ever resolves on hosts that omit the declaration.

### What visibly differs (pixel evidence from the pair)

Engine card (`before-engine-card.png` ↔ `after-engine-card.png`, 64,984 of
1,455,360 pixels differ at all, 7,292 by ≥30):

- The Save button solid fill and the "?" help chip shift accent:
  `srgb(10,132,255)` → `srgb(65,118,230)` (`#0a84ff` → `#4176e6`). This is
  the only ≥30-delta change on this screen.
- Every `TOKEN_STROKE` hairline (five provider-row frames, the
  Edit/Delete/Launch/Stop row buttons, the Discard and refresh ghost buttons)
  composites one 8-bit level lighter: gray 225 → 224 (`rgba(128,128,128,
  0.24)` → `#0000001f`). Imperceptible side by side.
- The outer card frame (213 = border-l4), both fills (`#ffffff`), the title
  and row text, and the green/amber status dots are pixel-identical. The
  frame pair did not shift because the pre-migration Card already led with
  the defined settings-card-stroke/fill; the plan's expectation that the
  frame "subtly shifts" was only true of the TOKEN_STROKE hairlines.
- Status dots are unchanged because they carry the host primitives' StateDot
  colors, not the card's `TOKEN_LABEL_*` constants.

Prompt editor (`before-prompt-editor.png` ↔ `after-prompt-editor.png`,
37,170 pixels differ at all, 34,907 by ≥30):

- The Save button shows the same accent shift `#0a84ff` → `#4176e6`.
- Every textarea line re-renders: the mono font moved from the generic
  `monospace` fallback to the host's code family, visibly changing glyph
  shapes and advances (zoomed crops compare side by side), and the changed
  line box lifts the clipped last visible row a few pixel-rows. The prompt
  text content itself is identical.
- Nothing else differs.

Dark theme: this host profile serves the light theme, so the dark column
above is the measured theme declaration, not a captured pixel.

**Definition of Done met:** both after-PNGs exist next to the before pair, the
restart evidence is quoted above, and this per-constant report is in this file
for the parent agent to present.
