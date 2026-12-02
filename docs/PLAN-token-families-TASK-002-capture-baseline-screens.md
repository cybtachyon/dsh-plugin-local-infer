# TASK-002 - Capture baseline screenshots of the live card

Screenshot the current (pre-migration) render of the engine card and the
prompt editor so TASK-007 can publish a before/after pair. Work entirely from
the environment facts in PLAN-token-families.md; never print the cookie secret.

- Build a scratch toolchain under `/tmp/local-infer-token-screens/` (a local
  `npm i playwright@1.65.2` + `npx playwright install chromium`). Nothing
  enters the repo.
- Mint the browser-session cookie from `~/.dsh/.credentials.yaml` with the
  documented scheme; verify with `curl -H "Cookie: ..."  http://127.0.0.1:3080/`
  that the index answers 200 (401 means the mint is wrong).
- With Playwright (addCookies, then goto), open the Plugins page, reveal the
  local-infer bundle row's configuration (the engine card) and the orchestrator
  component row's configuration (the prompt editor).
- Save `before-engine-card.png` and `before-prompt-editor.png` under the
  scratch dir.

**Definition of Done:** both PNGs exist and visibly contain the card / editor;
the file paths are reported. No repo changes, nothing committed.

## Dependencies

- Independent of code tasks (screenshots the currently served artifact).

## Results

Captured 2026-12-01 against the live host (light theme, served artifact
`v0.1.5`):

- `/tmp/local-infer-token-screens/before-engine-card.png` (1920x758 px,
  element screenshot of the Engine settings card frame, 960x379 css px:
  five provider rows, New provider, Discard/Save, refresh and help).
- `/tmp/local-infer-token-screens/before-prompt-editor.png` (1920x586 px,
  element screenshot of the Orchestrator prompt editor card frame,
  960x292 css px: mono textarea, restore-default line, Save).

Recipe, all under `/tmp/local-infer-token-screens/` (nothing in the repo):

- `npm i playwright@1.65.2`; `npx playwright install chromium` pulled
  `chromium_headless_shell-1255` (the cache only held build 1248).
- `mint-cookie.mjs` mints the `dsh-auth-` cookie from the
  `client-connection/browser-session` record (7-day lifetime, inside the
  host's 30-day default); `curl` with it returns 200 on `/`.
- `capture.mjs` (headless chromium, `addCookies`, 1600px viewport,
  deviceScaleFactor 2): Plugins nav -> button "View dsh-plugin-local-infer"
  -> wait "Engine settings" -> element screenshot; then component row
  button with accessible name "Configure Orchestrator" -> wait
  "Orchestrator Prompt" -> element screenshot. TASK-007 should reuse the
  same path, theme, viewport, and scale, and re-run `mint-cookie.mjs`
  before capturing.

No repo source changes; only this file and the plan checkbox committed.
