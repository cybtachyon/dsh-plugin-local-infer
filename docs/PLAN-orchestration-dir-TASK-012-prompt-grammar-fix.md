# TASK-012: Fix the missing verb in prompt.md Step 1 item 4

Found by the TASK-004 implementer as a pre-existing defect in the shipped prompt,
unrelated to this plan's feature. Step 1 item 4 reads:

```text
4. **Review Plan File**: Remove any duplicative context so that each statement
   the single source of truth. Remove reasoning notes about task ordering,
   replacing with a clear Markdown list of task dependencies.
```

`each statement` has no verb. The sentence wants `is`.

## Changes

- `packages/orchestrator/prompt.md` Step 1 item 4: "so that each statement
  the single source of truth" becomes "so that each statement is the single
  source of truth".
- No other prompt wording changes. No spec change: every spec that names the
  shipped prompt reads `prompt.md` from disk.
- `packages/orchestrator/lib/**` needs no rebuild: `prompt.md` is not compiled
  (`config.ts` reads `../prompt.md` at run time), so the emit is unchanged.

## Definition of Done

- `grep -n "each statement is the single" packages/orchestrator/prompt.md`
  answers one line.
- `pnpm test packages/orchestrator` is green with no spec edit.
- One isolated commit so a reviewer can drop this change on its own.

## Dependencies

None. Isolated drive-by fix, scheduled after TASK-004 because that task already
touched the same file.
