# TASK-000: Questionnaire

Record the decisions the request left open. They are the source of truth for the
tasks named in the dependency list of
[PLAN-orchestrator-composer.md](../PLAN-orchestrator-composer.md).

# Answers

Asked and answered on 2026-12-01 over three rounds.

## A1: Whose last pick seeds a chat with no pick of its own

No global inheritance. Memory is per chat, keyed by chat id in
`~/.dsh/local-infer/orchestrator-sessions.json`. A chat that has never been
picked shows the mode selected in the package configuration settings. One chat's
pick never changes what another chat shows.

The first request's "last-remembered setting" is therefore the **chat's own**
last pick, not the most recent pick made anywhere. No global last-picked field is
added to `orchestrator.json`.

## A2: Where a chat's pick lives

`~/.dsh/local-infer/orchestrator-sessions.json`, a file the orchestrator package
owns. Recording a chat's pick inside the session log was considered and rejected:
Harness accepts an unknown stored event only when its envelope is marked
ignorable, `Session.append()` cannot set that marker, the append API that can
(`appendPluginRecord`) is reserved for DSH's own experimental packages and keeps
those records only best effort across a Session-format upgrade. A side file also
keeps the choice independent of harness version increments.

## A3: What "None" does

`None` is a fourth option in the drop-down. A chat set to `None` receives **no
Orchestrator prompt at all**: the section's text provider answers empty text for
that chat's assemblies, exactly as it already does for sub-agents. `None` is a
stored value for that chat, not a display artifact, and it survives a restart.

## A4: When a pick takes effect and how long it lasts

A pick is recorded for the chat as soon as it is made, so the turn the user then
submits from that composer already carries it and every later turn keeps it until
the user picks again. No turn-boundary tracking: the host's prompt section
re-evaluates its text at every assembly, so "this turn and any future turns" is
what the existing mechanism already gives.

## A5: Glyphs

Best judgement, on the instruction to use judgement and on the note that this
plugin's Orchestrator row icon is a circle carrying three dots. All four are
already exported by the installed
`@deepseek-ai/dsh-client-ui-primitives` icon set, rendered at the permission
control's 14px:

| Option | Glyph |
| --- | --- |
| None | `IconCloseCircleFillRegular` (a filled circle with a knocked-out cross: nothing injected) |
| In Repo | `IconBranchOutlineRegular` (version control) |
| In Temp | `IconClockOutlineRegular` (short-lived) |
| In Override | `IconFolderOpenOutlineRegular` (a dedicated directory) |

The four names were re-checked against the runtime export list in the installed
package's built `lib/index.js`. The name first written here for the None row,
`IconCloseCircleOutlineRegular`, does not exist in the runtime exports (only the
`Fill` pair does), so `IconCloseCircleFillRegular` stands. The glyphs do reach a
plugin card: the shell's frozen platform module table carries the whole
primitives package (`staticLinked`), and this repo's card already draws
`IconChevronDownOutlineRegular` through that seam. A `Menu` row takes its glyph
through the item's `icon` field, which `MenuItemButton` renders.

The `None` glyph is the "inactive" mark: the control draws it in the dimmed label
token so a chat with orchestration off reads as off.

## A6: Narrow-width collapse

Under the composer row's 460px container threshold the trigger drops its text and
keeps the glyph, the same rule the permission control uses. The caret stays, as it
does on the permission control, so the trigger still reads as a menu. The label
only collapses when a glyph actually rendered, the `:has()` guard the permission
control relies on.

## A7: Sub-agents

No change. A sub-agent assembly keeps receiving no Orchestrator prompt, which is
the existing primary-agent gate; a chat-level `None` adds a second reason for one
specific chat's primary agent to receive nothing.

# Definition of Done

- All answers above are recorded, and every task the dependency list names reads
  them from this file.
