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

# Results

Committed as `9981655` ("docs(readme): Document the per-chat Orchestrator mode
seat in both READMEs"); `git diff` over that commit shows only `README.md`,
`docs/zh/README.md`, and `AGENTS.md`.

**Steps 1 and 2 (`README.md`).** A new bullet **Pick a mode for one chat** sits
between the card's directory bullet and the injection bullet, so the package
default reads first and the per-chat override second. It names the four options,
the accessible name, the per-chat scope from the submitted turn onward, the
per-chat persistence, the never-picked fallback with the "from the plug-in
settings" tooltip marker, the no-inheritance rule, what the three directory modes
change, the dimmed "None" trigger, the directory the tooltip names, and the
narrow-composer collapse. The existing **It injects while enabled** bullet now
carries the sub-agent boundary step 2 asked for: one chat's pick never changes
that a sub-agent assembly gets no Orchestrator prompt. The closing persistence
sentence names `~/.dsh/local-infer/orchestrator-sessions.json` beside
`orchestrator.json`.

**Step 3 (`docs/zh/README.md`).** Mirrored in the same order with the same
claims. The four options are given by the strings the zh card actually renders
(`无` / `仓库内` / `临时目录` / `覆盖目录`, `packages/client/src/text.ts:366-369`),
with the zh aria name `此聊天的编排器模式` and the zh tooltip marker
`(来自插件设置)` (`text.ts:370-373`).

**Step 4: no-op.** The README carries no feature list or table for the
Orchestrator component; the section is bullets only. Nothing to add, and no
screenshots were added.

**Step 5 (`AGENTS.md`).** The `00-global` bullet now names all four members:
`tokens.ts`, `keyframes.ts`, `inject-style.ts` (the once-per-document
style-element write the CSS-owning atoms share), and `session-modes.ts` (the
four-row per-chat table). Three more lines in the same section were stale for the
same reason and were fixed as part of "in step with the render tree"; they are
this task's deliberate extension beyond step 5's single line:

- `03-layouts` named two files and there are three; it now names
  `OrchestrationModeControl.tsx`.
- The `src`-root bullet said `plugin.ts` "reads the two layouts"; it imports
  three (`packages/client/src/plugin.ts:37-39`).
- The **orchestrator** architecture paragraph described only the prompt store; it
  now names the per-chat override, its file, and the `none` meaning, so the new
  persisted file is discoverable from the architecture map.

**Claims checked against the code, not from the plan.** The four rows and their
glyphs come from `render/00-global/session-modes.ts`. The trigger builds its
tooltip from the host's `injected` answer, names itself with the aria string plus
the shown label, and takes its quiet state from `injected` too
(`render/03-layouts/OrchestrationModeControl.tsx:154-190`). The collapse rule
hides the label only, keeps glyph and caret, and keeps the label outright when no
glyph rendered (`render/01-atoms/IconSelectPill.tsx:112-123`). The sub-agent
boundary is the `isPrimaryAssembly` gate that runs before the mode check
(`packages/orchestrator/src/index.ts:185`). The never-picked display falls back to
`configuredMode` in the payload (`packages/orchestrator/src/route.ts:266-273`) and
in the resolver (`packages/orchestrator/src/session-mode.ts:211-217`).

**Gates.** No source changed, so `pnpm build`, `pnpm typecheck`, and the suite are
unaffected; TASK-012 ran them green at `4445b95` and this commit touches no file
they read. No test reads either README's Orchestrator section (the only
`README`-naming specs assert engine build steps and the Strata summary seed, not
README text). `prek run --files README.md docs/zh/README.md AGENTS.md`: exit 0,
all hooks Passed, and the `commit-msg` attribution hook Passed.

**Corroboration.** TASK-013 run 2 (`e6200f8`) measured every claim this task put
in prose on the live page: the seat immediately after the permission control, the
four rows with their glyphs, the never-picked trigger showing `In Repo` with the
"(from the plug-in settings)" tooltip, the 460 px collapse of both triggers'
labels with glyph and caret kept, the quiet `None` trigger with its own tooltip,
the no-inheritance pair, and the unchanged configuration card. The one claim that
rests on specs rather than a live reload is the harness-restart read-back, which
run 2 recorded as a gap of its own.

**Left open by choice.** Two wording drifts the plan did not own and this task
did not fix: the zh README's directory bullet quotes the English card labels
while the zh card renders `仓库内:` / `临时目录:` / `覆盖目录:` strings
(`text.ts:360-362`), and the en card's settings marker spells "plug-in" where the
README says "plugin" elsewhere. Both are pre-existing.
