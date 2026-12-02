# TASK-014: Document the per-chat mode control

The Orchestrator section of the user-facing docs names only the configuration
card today. Add the composer seat and the inheritance rule.

# Read first

- The Orchestrator sections of `README.md` and `docs/zh/README.md` (keep the two
  in step, same order, same claims).
- The card copy TASK-006 settled, so the docs use the names users see.

# Steps

1. In `README.md`, under the Orchestrator component's section: say that while the
   component is enabled the chat composer carries a drop-down beside the permission
   control with "None", "In Repo", "In Temp", and "In Override"; that a pick
   applies to that chat only, from the turn submitted after it onward, and
   replaces the configured default for that chat; that each chat's pick is
   remembered per chat in `~/.dsh/local-infer/orchestrator-sessions.json` and
   survives a restart; that a chat which never picked shows the configuration
   card's setting and no chat inherits another's pick; that "None" leaves that chat
   with no Orchestrator instructions at all; and that the control collapses to its
   glyph and caret in a narrow composer.
2. State the boundary the tests enforce: the pick changes which directory the
   Orchestrator prompt names for that chat, or removes the section entirely for a
   chat set to None; sub-agent prompt assemblies still receive no Orchestrator
   prompt whatever the chat is set to.
3. Mirror both steps in `docs/zh/README.md`.
4. If the README carries a feature list or a table for the Orchestrator
   component, add the seat there too; do not add screenshots.
5. Bring `AGENTS.md` in step with the render tree: its `00-global` bullet names
   `tokens.ts` and `keyframes.ts`, and the client half now also carries
   `inject-style.ts` (the one style-injection helper) and `session-modes.ts` (the
   four-entry session table the composer seat renders). One line, same voice.

# Definition of Done

- Both READMEs describe the seat, the inheritance rule, the configured-default
  fallback, and the sub-agent boundary, in matching wording.
- `git diff` shows only `README.md`, `docs/zh/README.md`, and `AGENTS.md`.
- The change is committed.

# Dependencies

- Depends on: TASK-012.
- Gates: nothing.
