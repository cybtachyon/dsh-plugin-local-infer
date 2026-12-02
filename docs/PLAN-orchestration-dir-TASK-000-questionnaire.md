# TASK-000: Questionnaire

The four open questions were asked with `ask_user_question` on 2026-12-01 and
answered. The answers below are the decisions every later task follows.

## Q1 In-Repo expansion of `{{orchestration-dir}}`

Asked: what literal text does `{{orchestration-dir}}` become when the mode is
`repo`?

Answer: **the literal `.`** (the workspace root the agent's tools already
resolve against). Portable across machines and usable in commands the agent
builds from the prompt.

## Q2 Task-file paths in `prompt.md`

Asked: should the `docs/PLAN-*-TASK-*.md` paths rebase onto the token?

Answer: **yes**. The rule every path mention follows:

- `prompt.md` names a plan artifact path with the `{{orchestration-dir}}/`
  prefix, except Step 1 item 3, whose sentence already carries
  "in `{{orchestration-dir}}`" and leaves the file name bare.
- Concretely: Step 3 Branch A items 2 and 3, Step 4 item 4, Step 5 item 1, and
  Step 6 item 1 all gain the prefix.
- In-Repo mode therefore renders `./PLAN-x.md` and `./docs/PLAN-x-TASK-y.md`.

## Q3 Temp target

Asked: what do `temp` and an unset `override` resolve to?

Answer: **`os.tmpdir()`**, read at call time so a spec can point `TMPDIR` at a
scratch dir. The drop-down and help copy still read `/tmp`, the request's text.

## Q4 Commit steps in `prompt.md`

Asked: what happens to "Commit Blueprint" and "Commit Cleanup" under Temp or an
outside Override?

Answer: **a second token**. `prompt.md` Step 4 item 6 and Step 6 item 2 name
`{{orchestration-commit-rule}}`, expanded by the package per mode:

- `repo`: `Commit them to repository version control.`
- `temp` and `override`: `Leave them out of version control: they live outside
  the repository.`

The mode decides the rule, not a filesystem test: an Override the user pointed
inside a repo still reads as outside version control, which is the user's own
choice of mode.

Consequence for the card copy: the line after the text area lists both supported
tokens, `Supported tokens: {{orchestration-dir}}, {{orchestration-commit-rule}}`.
The request fixed the line for one token; the chosen Q4 answer adds the second.

## Definition of Done

- All four questions asked and answered. (Done 2026-12-01.)
- Answers written here, in `PLAN-orchestration-dir.md`, and into the constrained
  task files TASK-002, TASK-003, TASK-004, TASK-006, and TASK-009.
