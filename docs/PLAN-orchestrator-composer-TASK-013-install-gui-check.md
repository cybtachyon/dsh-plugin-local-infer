# TASK-013: Install the bundle and check the seat in the running GUI

Move the change from the workspace into the profile the Web GUI serves, and
record what the page proves and what it cannot.

# Steps

1. Confirm the profile's current state first: `cordis_inspect_query` on the host
   `Config` provider with `name` `dsh-plugin-local-infer` to list the component
   rows, and on the client `Slots` provider with
   `root: "conversation.input.left"` to see the seat's occupants before the
   change.
2. Install the workspace bundle with `plugin_manager` `action: install_bundle`
   and `target` set to the absolute workspace directory
   `/home/derek/src/dsh-plugin-local-infer`. Read `application` and `warnings`
   from the result. If the call is refused for lack of approval, stop here and
   write that outcome in Results: the Vitest suites stay the proof of record and
   no GUI claim is made.
3. The host half loads at process start: restart the host or toggle the
   `local-infer-orchestrator` component off and on, so the new routes and the new
   prompt resolution are the ones in memory. Confirm the two new routes answer
   (`GET /local-infer/orchestrator/session-mode?session=<a live chat id>`) through
   a direct HTTP check against the GUI origin.
4. Refresh the page and check the composer: the new drop-down sits beside the
   permission control; the four options carry their glyphs; a chat with no pick
   shows the package setting. Narrow the window until the composer row is under
   460px and confirm both the permission control and this one collapse to the
   glyph plus caret.
5. Pick "In Override" (or "In Temp"), watch the trigger update, then open a second
   chat and confirm it still shows the package setting: no chat inherits another's
   pick. Confirm the Orchestrator component's configuration card still shows the
   configured default, unchanged by a chat pick.
6. Pick "None" in one chat and confirm the trigger shows the dimmed glyph, then
   send a short message in that chat and in a chat left on a mode, and read both
   session logs' system-prompt entries: the None chat carries no Orchestrator
   section, the other carries it.
7. Restart the harness (or reload after a component toggle) and reopen the chats:
   each still shows its own pick, read back from
   `~/.dsh/local-infer/orchestrator-sessions.json`.
8. Restore user state: delete the entries the check wrote from
   `orchestrator-sessions.json` and put the Orchestrator component's configuration
   back the way the check found them, noting the originals in Results.

# Definition of Done

- Results records: the slot occupant list before and after, the route answers,
  what the page showed at full and narrow width, the inheritance check, and the
  restore that was done.
- Any gap (an approval refusal, no live page, a component left disabled by the
  user) is written as a gap, not described as verified.

# Dependencies

- Depends on: TASK-012.
- Gates: nothing.

# Results
