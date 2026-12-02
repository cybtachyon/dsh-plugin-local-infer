# TASK-003: Swap the literal root wording for the orchestration tokens

The shipped prompt names the repository root literally and hard-codes the commit
directive, so a user who moves the artifacts has to rewrite the prompt. Replace
both with the tokens the package expands at prompt-assembly time (TASK-004 owns
the expansion). The wording decisions come from
[TASK-000](PLAN-orchestration-dir-TASK-000-questionnaire.md): `{{orchestration-dir}}`
renders `.` in In-Repo mode, every named artifact path carries the directory
prefix, and the commit steps become `{{orchestration-commit-rule}}`.

## Changes

### `packages/orchestrator/prompt.md`

Apply the path-prefix rule to every place the prompt names a plan artifact: Step
3 Branch A items 2 and 3, Step 4 item 4, Step 5 item 1, and Step 6 item 1. Step
1 item 3 keeps the bare file name because its sentence names the directory.

- Step 1 item 3, "in the root directory" becomes the token:

  ```text
  3. **Generate Plan File**: Create a Markdown file named `PLAN-{{1OR2WORD-SLUG}}.md` in `{{orchestration-dir}}` containing:
  ```

- Step 3 Branch A item 2:

  ```text
  2. **Create Task Files**: Save each task into its own file using this naming convention: `{{orchestration-dir}}/docs/PLAN-{{1OR2WORD-SLUG}}-TASK-###-{{SHORT-DESC-SLUG}}.md`.
  ```

- Step 3 Branch A item 3, the checklist link target gains the prefix:

  ```text
     ` - [ ] [TASK-###-{{SHORT-DESC-SLUG}}]({{orchestration-dir}}/docs/PLAN-{{1OR2WORD-SLUG}}-TASK-###-{{SHORT-DESC-SLUG}}.md)`
  ```

- Step 4 item 4: `{{orchestration-dir}}/PLAN-{{1OR2WORD-SLUG}}.md`.
- Step 4 item 6, "Commit Blueprint", the directive becomes the token:

  ```text
  6. **Commit Blueprint**: If on Branch A (High-Complexity), apply this rule to the created `PLAN` file and any `docs/` task files: {{orchestration-commit-rule}}
  ```

- Step 5 item 1, the sub-agent prompt's first line: `1. Complete the next Task in @{{orchestration-dir}}/PLAN-{{1OR2WORD-SLUG}}.md .`
- Step 6 item 1, both globs gain the prefix:
  `Delete all generated `{{orchestration-dir}}/PLAN-{{1OR2WORD-SLUG}}.md` and `{{orchestration-dir}}/docs/PLAN-{{1OR2WORD-SLUG}}-TASK*` files.`
- Step 6 item 2, "Commit Cleanup":

  ```text
  2. **Commit Cleanup**: Apply this rule to the deletions: {{orchestration-commit-rule}}
  ```

Touch nothing else. The only new tokens are `{{orchestration-dir}}` and
`{{orchestration-commit-rule}}`; `{{1OR2WORD-SLUG}}`, `{{SHORT-DESC-SLUG}}`, and
`{{N}}` stay the agent's own substitutions.

### `README.md` and `docs/zh/README.md`

In the "Orchestrator package" section (English) and the 编排器包 section
(Chinese), document the new setting:

- The drop-down's three choices and the override field, with the resolved
  directory rule (an empty Override falls back to the temp directory).
- That the setting persists beside the prompt in
  `~/.dsh/local-infer/orchestrator.json`.
- The two tokens the prompt supports, `{{orchestration-dir}}` and
  `{{orchestration-commit-rule}}`, and that the package expands them while the
  other `{{...}}` templates stay the agent's own.

## Definition of Done

- `grep -n "root directory" packages/orchestrator/prompt.md` answers nothing.
- `grep -c "{{orchestration-dir}}" packages/orchestrator/prompt.md` is 6 and
  `grep -c "{{orchestration-commit-rule}}" packages/orchestrator/prompt.md` is
  2, matching the list above.
- The English and Chinese README sections describe the same setting.
- `pnpm test packages/orchestrator` runs; a spec that compares an assembly to
  `prompt.md` verbatim may still fail until TASK-004 lands the expansion, so
  commit this task with `pnpm test packages/orchestrator` failures limited to
  that known seam comparison and say so in the hand-off note.

## Dependencies

TASK-000 (Q1, Q2, Q4).
