# TASK-011: Refactor: review the plan's commits for code risks

Refactor:

Review the files touched by the previous 10 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Places this change is most likely to have planted a risk

- The `{{orchestration-dir}}` token literal: it appears in `prompt.md`, in the
  host expansion function, and in the card's `Supported tokens:` copy. One
  exported constant in the host; the client copy is a label and stays a string.
- The mode domain: `ORCHESTRATION_DIR_MODES` must be the only place the three
  ids are written on the host. The drop-down items in the card are the client's
  own rendering of the same three ids; say in a comment which side owns them.
- `orchestrationDirMode` plus `orchestrationDirOverride` travel together through
  the config holder, the routes, the API types, and the card state. If they move
  as a pair everywhere, name the pair once (the stored config type) instead of
  threading two arguments.
- The default/`''` sentinels: the prompt's "empty means default" rule and the
  override's "empty means fall back" rule are different rules that both read an
  empty string; keep the two comments distinct so a later edit does not merge
  them.
- `packages/orchestrator/src/route.ts` deliberately copies the ui package's
  route template. Do not "fix" that duplication by importing ui; the comment
  above the copy states why.

## Definition of Done

- Each risk above is either resolved or named with a one-line reason it stays.
- `pnpm test`, `pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint` are
  green after the refactor, with the regenerated emit committed.

## Dependencies

TASK-010.
