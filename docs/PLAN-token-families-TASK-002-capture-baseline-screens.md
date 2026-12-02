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
