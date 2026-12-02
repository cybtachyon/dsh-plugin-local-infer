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

Run at HEAD `28cd50a` on a clean tree (branch `main`). Everything this task did
was read-only: GET probes, inspect queries, `plugin_manager list_plugins`, file
reads, and one HTTP fetch of the running host's card artifact. No install, no
toggle, no restart, no POST, and no user-state write. Steps 3 through 7 stop at
the gap step 3 names, so the page checks stay open; the exact remaining actions
and their expected answers are listed under Hand-off.

**This task's checkbox in `PLAN-orchestrator-composer.md` stays unchecked.** The
Definition of Done asks for the slot occupant lists and what the page showed;
none of that was obtainable without the host reload that step 3 waits on, so the
box would claim a GUI verification that never ran.

## 1. Profile install state (re-measured, plan's 2026-12-01 numbers hold)

```
$ readlink -f ~/.dsh/profiles/web/node_modules/dsh-plugin-local-infer
/home/derek/src/dsh-plugin-local-infer
$ grep -n 'dsh-plugin-local-infer' ~/.dsh/profiles/web/package.json
8:    "dsh-plugin-local-infer": "link:/home/derek/src/dsh-plugin-local-infer",
18:        "dsh-plugin-local-infer",
```

The live host rows from `plugin_manager list_plugins` (204 entries):
`include:local-infer` `enabled: true, fiberPhase: "active"`, and
`include:local-infer-orchestrator` `enabled: true, fiberPhase: "active"`. The
component is on, so nothing was left disabled by the user. The package's Config
directory answers one entry only (`id: include:local-infer`,
`status: "absent"`); the Orchestrator settings are not Cordis Config entries,
they are the plugin's own `~/.dsh/local-infer/orchestrator.json` (see 6).

## 2. Before-state route probes plus the physical process start time

`1c3c95c2-10e6-4b48-a741-dd6a18cf7221` is the newest live chat under
`~/.dsh/sessions/--home-derek-src-dsh-plugin-local-infer--`.

```
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3080/local-infer/orchestrator
200
$ curl -s -o /dev/null -w '%{http_code}\n' \
    'http://127.0.0.1:3080/local-infer/orchestrator/session-mode?session=1c3c95c2-10e6-4b48-a741-dd6a18cf7221'
404
$ ps -o pid=,lstart=,etime= -p 2527446
2527446 Tue Dec  1 22:10:47 2026    02:36:56
```

`2527446` is the `dsh web --no-open` process that owns
`127.0.0.1:3080` (`ss -ltnp` shows it as the listener).

## 3. The toggle did not happen: the host holds pre-TASK-001 modules

The process booted at 22:10:47; this plan's first host commit `6539f4c` is
22:42:42 and the two session-mode routes landed at `85f3297` 23:01:17. The disk
emit the symlink exposes is current, so the 404 is the stale in-memory module,
not a wrong path and not a missing artifact:

```
$ stat -c '%y %s %n' packages/orchestrator/lib/session-mode.js dsh/client.js
2026-12-02 00:39:09.783401886 -0800 8896 packages/orchestrator/lib/session-mode.js
2026-12-02 00:39:09.747402308 -0800 173045 dsh/client.js
$ grep -c session-mode ~/.dsh/profiles/web/node_modules/dsh-plugin-local-infer/packages/orchestrator/lib/route.js
14
```

Per step 3 this ends the dependent page checks. A full restart would also clear
it and would end this agent session; a toggle of `local-infer-orchestrator`
does not, and this agent must not perform either.

## 4. The card half is already live in the running host (measured)

The running host serves this plan's `dsh/client.js`, so the toggle is needed for
the host lib only; a browser refresh already reaches the new composer control.
Measured by asking the running host for the exact revision the on-disk artifact
hashes to, using `@deepseek-ai/dsh-client-modules`' own
`framedHash("plugin-artifact", [mtimeMs, ctimeMs, size])`:

```
diskRev 0865cfb05c42  (mtimeMs 1796200749747.4023, size 173045)
GET /plugins/??dsh-plugin-local-infer/client.js&rev=0865cfb05c42 -> 200
served bytes 173124; contains IconBranchOutlineRegular: yes,
IconClockOutlineRegular: yes, conversation.input.left: yes
```

An unadvertised revision answers 404, so the 200 proves the graph entry's
revision equals the current file metadata. `@deepseek-ai/dsh-client-hmr` is
`enabled: true, fiberPhase: "active"` and polls every graph entry's artifact
stat, and `clientModules.rebuilt()` is the only path that republishes a card
generation. That watch is why the refresh is enough here, and it is the thing to
suspect on any machine where it is off.

## 5. Slot occupant list: not obtained (gap)

The client `Slots` provider never answered. Two attempts at
`listSubTree` with `root: "conversation.input.left"` each failed with
`Client inspect query Slots.listSubTree timed out after 10000ms. Open or
reconnect the Harness page, then retry.`, and `GET http://127.0.0.1:3080/`
answers `401` (68 bytes) without a browser session, so no page could be reached
from this agent session at all. The before-and-after occupant lists in the
Definition of Done remain unmeasured.

Static facts measured in place of the live tree, sufficient to prove the
artifact ships the seat but not that a page renders it:

- The seat key is declared by the installed shell:
  `@deepseek-ai/dsh-client-ui-conversation@0.2.1-alpha.3/lib/client.js` carries
  `conversation.input.left` (2 occurrences).
- The registration this bundle performs is
  `{ name: 'conversation.input.left', id: 'local-infer-orchestration-mode', order: 100 }`
  (`packages/client/src/plugin.ts:74`, `:79`, `:282`).
- The served bundle carries the four glyphs and the single `460px` collapse
  rule (`packages/client/src/render/01-atoms/IconSelectPill.tsx:74`). All four
  glyph names exist in the installed
  `@deepseek-ai/dsh-client-ui-primitives/lib/index.js`.

## 6. No user state was touched (step 8 restore is a no-op)

- `~/.dsh/local-infer/orchestrator-sessions.json` does not exist, so no chat has
  a pick and there is nothing to delete.
- `~/.dsh/local-infer/orchestrator.json` is unchanged from before this task:
  keys `['prompt']` only, mtime `2026-11-08 17:22:00`, 5991 bytes. With no
  stored `orchestrationDirMode`, the package setting a never-picked chat must
  show reads the sanitizer default `repo`
  (`packages/orchestrator/src/config.ts:161-165`).
- No `POST /local-infer/orchestrator/save` or
  `POST /local-infer/orchestrator/session-mode/save` was sent, and no chat was
  opened, sent to, or archived.

## 7. Gaps, stated as gaps

- No host reload was obtained, so the session-mode routes were never proven
  live: the 404 is the only answer this task saw.
- No page was reachable, so nothing about the composer seat, the four glyphs on
  screen, the 460px collapse, the no-inheritance behavior, the "None" injection
  decision, or the restart-persistence read-back is verified by this task.
- `plugin_manager` set actions were not attempted; only `list_plugins` (read)
  was used, and it needed no approval in this profile.
- This agent could not request the toggle itself: asking the user returned
  `human interaction is unavailable while the calling agent is owned by another
  live agent`. The request belongs to the parent session.

## Hand-off: the remaining actions, in order

1. Ask the user to toggle `local-infer-orchestrator` off and on from the Plugins
   page. A whole-harness restart works too but ends the agent sessions running
   inside it. Then take a fresh `ps -o lstart= -p <new pid>`.
2. Re-probe with a live chat id and expect `200` with the
   `OrchestratorSessionModePayload` shape (`sessionId`, `sessionMode`,
   `configuredMode`, `effectiveMode`, `injected`, `orchestrationDir`,
   `orchestrationDirOverride`), `sessionMode: ""` for a chat that never picked:

   ```
   curl -s 'http://127.0.0.1:3080/local-infer/orchestrator/session-mode?session=<chat-id>'
   ```

3. In the user's page, run `Slots.listSubTree` with root
   `conversation.input.left` before and after the toggle; the after list should
   carry id `local-infer-orchestration-mode` at order 100 next to the permission
   control. This agent's own client inspect never reached a page, so it has to
   run in a session that owns one.
4. Refresh the page and check the composer at full width and under 460px, the
   no-inheritance pair, the Orchestrator card's unchanged default, and the
   "None" pair on throwaway chats, then read both sessions' system-prompt
   records (steps 4 through 6 of this task).
5. Restart or re-toggle, reopen the chats, and confirm each shows its own pick
   read back from `orchestrator-sessions.json` (step 7).
6. Restore: archive the scratch chats the check opened, delete the entries it
   wrote from `orchestrator-sessions.json`, and leave
   `orchestrator.json` at the state recorded in 6 above.

## Discovered issues for the parent to review

- Plan step 1 names the host `Config` provider as the way to "list the component
  rows". It does not list them: it answers the package's Loader Config entries
  only, here a single `include:local-infer` with `status: "absent"`. The
  component rows come from `plugin_manager list_plugins`. The step wording, and
  the plan's "package configuration settings" phrase for the mode default (which
  lives in `orchestrator.json`, not in Cordis Config), both need that fix.
- The plan's line "a page refresh serves the new `dsh/client.js`" is true here
  only because `dsh-client-hmr` is enabled and republishes the card generation.
  With HMR off, or on a machine where the watch is not installed, a refresh
  serves the boot-time bytes. AGENTS.md states the activation rule for the host
  half only; a TASK-014 line naming the client half's HMR dependency would close
  that gap.
- The client `Slots` inspect provider answers only a session that owns a live
  page. A subagent never does, so every client-topology step in this plan must
  run in the parent session, not in a delegated one.
- `plugin_manager list_plugins` was accepted without approval, while the plan
  says `plugin_manager` needs approval in this profile. The distinction is
  read versus set; the plan's note should say so, since a read is a legitimate
  probe for an agent in an approval-disabled session.
