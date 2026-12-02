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

## Findings the implementing agents surfaced, to resolve or reject here

Each was reported as pre-existing or as a direct cost of this plan's shape, and
deliberately left in place so no task grew.

1. `packages/orchestrator/src/config.ts` declares `StoredOrchestratorConfig` and
   `EffectiveOrchestratorConfig` as two structurally identical interfaces. One
   named type, or a documented difference, is the resolution.
2. `packages/orchestrator/src/route.ts` performs two read-merge-write file
   writes per save (`setOrchestratorPrompt` then `setOrchestratorDirSettings`)
   plus two holder refreshes, because `setOrchestratorDirSettings` merges only
   the prompt field. One setter taking all three fields removes the duplicated
   read, the double write, and the route's absent-field fill workaround.
3. The `OrchestratorPayload` doc claims a by-hand file edit shows up on the next
   GET without a restart, but only `saved` reads the file: `prompt`,
   `orchestrationDirMode`, and `orchestrationDir` come from the cached holder.
   Either fix the doc or make the read symmetric.
4. `orchestrationDirOverride` is stored verbatim and trimmed only at resolve
   time, so the GET answers `" /srv/plans "` while `orchestrationDir` reads the
   trimmed path. Pick one place to trim.
5. `tooLargeMessage` still reads `orchestration prompt payload too large` though
   the body now carries three fields. It mirrors `packages/ui/src/route.ts`, so
   either side changing means the other follows.
6. `packages/client/src/text.ts` carries the `{{orchestration-dir}}` and
   `{{orchestration-commit-rule}}` literals in the `orchestratorPromptTokensHelp`
   label, duplicating the host's `ORCHESTRATION_TOKENS` keys. The client cannot
   import the host, so the honest resolution is a comment naming the host file as
   the owner of the literals.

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
