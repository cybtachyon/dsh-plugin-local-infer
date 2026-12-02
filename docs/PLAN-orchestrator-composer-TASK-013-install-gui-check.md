# TASK-013: Install the bundle and check the seat in the running GUI

Move the change from the workspace into the profile the Web GUI serves, and
record what the page proves and what it cannot.

# Profile install state (measured 2026-12-01, no action needed)

`~/.dsh/profiles/web/node_modules/dsh-plugin-local-infer` is a symlink to
`/home/derek/src/dsh-plugin-local-infer`, and the profile lists the bundle as
`source: link:/home/derek/src/dsh-plugin-local-infer`. There is therefore no
bundle-reinstall step: a rebuild plus the committed `lib/` and `dsh/client.js`
already puts the change in front of the host, a page refresh serves the new
`dsh/client.js`, and only the host process needs a restart (or an
off/on toggle of `local-infer-orchestrator`) to load the new `lib/`.
`GET /local-infer/orchestrator` answers 200 on the live host today, which proves
the component is enabled; `GET /local-infer/orchestrator/session-mode?session=x`
answers 404, which proves the running process still holds the pre-TASK-004
emit. Restart evidence must be physical: the `dsh web` process start time
(`ps -o lstart= -p <pid>`), not a claim.

# Steps

1. Confirm the profile's current state first: `cordis_inspect_query` on the host
   `Config` provider with `name` `dsh-plugin-local-infer` to list the component
   rows, and on the client `Slots` provider with
   `root: "conversation.input.left"` to see the seat's occupants before the
   change.
2. Skip any install: the symlink install above means the workspace already is the
   installed bundle. Record the two probes above (settings route 200, session-mode
   route 404) as the before-state.
3. The parent agent will have already asked the user to toggle the
   `local-infer-orchestrator` component off and on from the Plugins page, which
   loads the new `lib/` into the running process. Prefer that to a process restart:
   this agent session runs inside the `dsh web` process, so a restart ends it.
   Never restart or toggle anything yourself, and do not call `plugin_manager`: the
   profile is a symlink install, so there is nothing to install, and approvals are
   disabled in this session. Re-probe
   `GET /local-infer/orchestrator/session-mode?session=<a live chat id>` against
   the GUI origin, and record the answer plus the `dsh web` process start time
   (`ps -o lstart= -p <pid>`) as the physical evidence. If the route still answers
   404, the toggle did not happen: write that as a gap, skip the page checks that
   depend on it, and stop there.
4. Refresh the page and check the composer: the new drop-down sits beside the
   permission control; the four options carry their glyphs; a chat with no pick
   shows the package setting. Narrow the window until the composer row is under
   460px and confirm both the permission control and this one collapse to the
   glyph plus caret.
5. Pick "In Override" (or "In Temp"), watch the trigger update, then open a second
   chat and confirm it still shows the package setting: no chat inherits another's
   pick. Confirm the Orchestrator component's configuration card still shows the
   configured default, unchanged by a chat pick.
6. Drive the "None" check on throwaway chats the check opens itself, never inside
   one of the user's chats: pick "None" in one scratch chat and confirm the
   trigger shows the dimmed glyph, send one short message in it and one in a
   scratch chat left on a mode, then read both sessions' system-prompt records:
   the None chat carries no Orchestrator section, the other carries it.
7. Restart the harness (or reload after a component toggle) and reopen the chats:
   each still shows its own pick, read back from
   `~/.dsh/local-infer/orchestrator-sessions.json`.
8. Restore user state: archive the scratch chats the check opened, delete the
   entries it wrote from `orchestrator-sessions.json`, and put the Orchestrator
   component's configuration back the way the check found them, noting the
   originals in Results.

# Definition of Done

- Results records: the slot occupant list before and after, the two route probes
  with the host process start time, what the page showed at full and narrow width,
  the no-inheritance check, the "None" injection check, and the restore done.
- Any gap (no restart obtained, no live page, the component left disabled by the
  user) is written as a gap, not described as verified.

# Dependencies

- Depends on: TASK-012.
- Gates: nothing.

# Results
