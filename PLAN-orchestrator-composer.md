# Orchestrator per-chat mode drop-down in the composer

While the Orchestrator component is enabled, contribute one compact drop-down to
the DeepSeek Harness chat composer, seated beside the existing
`conversation.input.permission` control. The drop-down offers "None", "In Repo",
"In Temp", and "In Override". A pick is a per-chat-session override: it replaces
the configured default for that chat alone, it is remembered per chat in
`~/.dsh/local-infer/orchestrator-sessions.json`, and it survives a restart. The
Orchestrator prompt a chat receives expands `{{orchestration-dir}}` and
`{{orchestration-commit-rule}}` from that chat's mode, and a chat set to "None"
receives no Orchestrator prompt at all. A chat that has never been picked shows
the mode selected in the plugin's package configuration settings; one chat's pick
never changes what another chat shows. Each option carries a glyph from the
DeepSeek Harness UI library, and the control collapses to glyph-only on narrow
composer rows, the way the permission control does.

The settled behavior, in the user's own walkthrough: a fresh chat shows the
package setting; picking "In Temp" rewrites that chat's prompt to `/tmp` and
leaves every other chat alone; picking "None" stops injection for that chat; a
restart leaves each chat showing its own pick.

## Fixed surfaces and facts (measured, not assumed)

- Composer seat: `conversation.input.left` (kind `list`, scope `session`,
  "Compact controls at the left of the composer tool row"). In the host's
  `InputBar` the tools row renders `+`, then `conversation.input.permission`
  and `conversation.input.plan` inside `.modes`, then this list slot, so a new
  entry lands immediately after the permission control. Registration keys:
  `id` (required, our own), `order` (optional, ascending), `label` (optional).
  `ownerProps` is empty; the standard props include `sessionId: SessionId`.
  The row `.row` is the anonymous `container-type: inline-size` container the
  permission control's `@container (width<=460px)` rule queries, so the same
  threshold and the same collapse rule work for a plugin entry.
- Reference implementation to mirror: `PermissionSelect` in the installed
  `@deepseek-ai/dsh-client-ui-permission-presets/lib/client.js`: a `Menu`
  primitive with `open`, `items`, `selectedId`, `onSelect`, `onClose`,
  `side: 'top'`, `portal: true`, and an `anchor` button of
  icon + label + `IconChevronDownOutlineRegular`; its CSS collapses the label at
  `@container (width<=460px)` with a `:has(.triggerIcon)` guard, which keeps the
  label when no glyph is available.
- Glyphs available in the installed `@deepseek-ai/dsh-client-ui-primitives`
  icon set, confirmed against the export list in its built `lib/index.js`:
  `IconBranchOutlineRegular`, `IconClockOutlineRegular`,
  `IconFolderOpenOutlineRegular`, `IconCloseCircleFillRegular` (each also with a
  `Medium` weight). There is no `IconCloseCircleOutlineRegular` in the runtime
  exports, only the `Fill` pair. The shell's frozen platform module table carries
  the whole primitives package (`staticLinked`, listed in
  `packages/client/web/src/platform.ts`), so these glyphs reach a plugin card, and
  this repo's card already draws `IconChevronDownOutlineRegular` through that
  seam.
- Menu row glyphs: a `Menu` item takes `icon?: ReactNode` and `MenuItemButton`
  renders it (installed `lib/index.js:3903`, drawn at :3917), which is how the
  permission control's rows carry their glyphs. There is no `artwork` row prop.
- Host per-assembly context: `AssembleContext` carries `scope?: ScopeKey` only;
  `assembleContextFor(agent)` passes the Agent itself as the scope, and the
  public `Agent` type carries `readonly id: SessionId`. `ctx.agents` answers
  `get(id)` and `list()`, so a scope maps back to its session id through the
  live registry.
- The orchestrator component already owns `~/.dsh/local-infer/orchestrator.json`
  (`orchestratorConfigPath()`), the sanitize-on-read store, the effective-config
  holder, the `{{orchestration-dir}}` / `{{orchestration-commit-rule}}`
  expansion, and the two routes `GET /local-infer/orchestrator` and
  `POST /local-infer/orchestrator/save`. Its client card is mounted only when
  the `/local-infer/orchestrator` probe answers, which is exactly when the
  component is enabled; the composer control rides that same probe. The
  per-chat map in `~/.dsh/local-infer/orchestrator-sessions.json` is this plan's
  addition, built on the same sanitize-on-read and holder shape.

# Verification guidelines

- Repo gates: `pnpm build`, `pnpm typecheck`, `pnpm typecheck:tests`,
  `pnpm test`, `pnpm lint`, then `prek run --files <staged paths>`.
- `pnpm build` first when typechecking tests: the `tsconfig.tests.json`
  projects typecheck against the committed `lib/`, not `src/`.
- `packages/orchestrator/lib/**`, `packages/client/lib/**`, and `dsh/client.js`
  are tracked; commit the regenerated emit in the same commit as the `src`
  change it belongs to.
- A client `src` edit is not done until `dsh/client.js` is rebuilt:
  `packages/client/tests/bundle.spec.ts` fails when the committed bundle is
  older than `packages/client/src`. Rebuild with
  `node scripts/build-client.mjs && node scripts/build-format.mjs`. Never
  `touch` the bundle to fake freshness.
- `packages/ui/tests/client.spec.ts` pins fragments of the built `dsh/client.js`
  text. Grep the fragments a move or rename touches before staging, and run the
  full `pnpm test` (not one package's suite) so a pin that went red is caught.
- A forced tests-project build re-emits `lib/` without newline normalization:
  run `node scripts/build-format.mjs` before staging.
- Repo-wide gates are safe only while one agent owns the whole tree. Concurrent
  tasks use per-package `tsc -b` plus `vitest run` and leave the repo-wide gates
  to TASK-011.
- Host-side behavior (the prompt section, the routes) is proven by Vitest specs
  in `packages/orchestrator/tests/`: the host keeps its in-memory modules until
  a restart, so a page refresh proves nothing there.
- Client-side behavior is proven by `packages/client/tests/`: the guarded-renderer
  walk (`card.spec.ts` style), the real-React mount (`mount-e2e.spec.ts`), and
  the bootstrap registration capture (`plugin.spec.ts`).
- Keep `text.ts` key parity: `zh` is typed against the `en` table, so a missing
  translation is a compile error.
- `plugin_manager` needs approval in this profile; if the call is refused, record
  the gap in the task's Results instead of claiming a GUI check.
- Do not edit `AGENTS.md` rules into the plan; they already apply.

# Questions for the user

Asked and answered on 2026-12-01 in three rounds. Every answer, including the
per-chat storage decision, the "None" semantics, the glyph picks, and the
narrow-width rule, is recorded in full in
[TASK-000](docs/PLAN-orchestrator-composer-TASK-000-questionnaire.md):

- A1: a chat with no pick of its own shows the package setting; no global
  last-pick inheritance.
- A2: picks live in `~/.dsh/local-infer/orchestrator-sessions.json`, not in the
  session log (plugin-written session events risk a session that cannot reopen
  and are dropped best effort across a Session-format upgrade).
- A3: "None" removes the whole Orchestrator section for that chat.
- A4: a pick lands when it is made, so the turn submitted after it already uses
  it, and later turns keep it.
- A5: `IconCloseCircleOutlineRegular`, `IconBranchOutlineRegular`,
  `IconClockOutlineRegular`, `IconFolderOpenOutlineRegular`, at 14px.
- A6: glyph-only under 460px, caret kept.
- A7: sub-agent assemblies are unchanged.

# Micro-tasks

## Phase 1: Host (packages/orchestrator)

 - [x] [TASK-001-session-mode-file-store](docs/PLAN-orchestrator-composer-TASK-001-session-mode-file-store.md)
 - [x] [TASK-002-session-mode-resolution](docs/PLAN-orchestrator-composer-TASK-002-session-mode-resolution.md)
 - [x] [TASK-003-prompt-scope-mode](docs/PLAN-orchestrator-composer-TASK-003-prompt-scope-mode.md)
 - [x] [TASK-004-session-mode-routes](docs/PLAN-orchestrator-composer-TASK-004-session-mode-routes.md)
 - [x] [TASK-005-refactor-host](docs/PLAN-orchestrator-composer-TASK-005-refactor-host.md)

## Phase 2: Client (packages/client)

 - [x] [TASK-006-labels](docs/PLAN-orchestrator-composer-TASK-006-labels.md)
 - [x] [TASK-007-session-mode-api](docs/PLAN-orchestrator-composer-TASK-007-session-mode-api.md)
 - [x] [TASK-008-icon-select-pill](docs/PLAN-orchestrator-composer-TASK-008-icon-select-pill.md)
 - [x] [TASK-009-composer-control](docs/PLAN-orchestrator-composer-TASK-009-composer-control.md)
 - [x] [TASK-010-slot-registration](docs/PLAN-orchestrator-composer-TASK-010-slot-registration.md)
 - [x] [TASK-011-refactor-client](docs/PLAN-orchestrator-composer-TASK-011-refactor-client.md)

## Phase 3: Verification and docs

 - [x] [TASK-012-full-verification](docs/PLAN-orchestrator-composer-TASK-012-full-verification.md)
 - [ ] [TASK-013-install-gui-check](docs/PLAN-orchestrator-composer-TASK-013-install-gui-check.md)
   (open: the host reload never happened, so the page checks were not run; see
   that task's Results and Hand-off)
 - [ ] [TASK-014-docs](docs/PLAN-orchestrator-composer-TASK-014-docs.md)

## Questionnaire

 - [x] [TASK-000-questionnaire](docs/PLAN-orchestrator-composer-TASK-000-questionnaire.md)

# Task dependencies

- TASK-000 gates TASK-003 (A3, A7), TASK-006 (A5, A6), and TASK-008 (A5).
- TASK-001 gates TASK-002, TASK-004, and TASK-009.
- TASK-002 gates TASK-003, TASK-004, and TASK-009.
- TASK-003 gates nothing later; its spec pins the per-assembly expansion.
- TASK-004 gates TASK-007 (the wire shape) and TASK-009.
- TASK-005 gates TASK-011 (a client refactor over settled host names).
- TASK-006 gates TASK-009.
- TASK-007 gates TASK-009.
- TASK-008 gates TASK-009.
- TASK-009 gates TASK-010, TASK-011, and TASK-012.
- TASK-010 gates TASK-011.
- TASK-011 gates TASK-012.
- TASK-012 gates TASK-013 and TASK-014.
