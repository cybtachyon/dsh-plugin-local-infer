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
