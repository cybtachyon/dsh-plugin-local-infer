# TASK-004 orchestrator

Closed by the Questionnaire answers recorded in `PLAN-COMMENT-STRIP.md`
(2026-12-01): no file changes.

- `packages/orchestrator/prompt.md`: excluded. Its PLAN-/TASK-named lines are
  the functional text of the workflow the shipped default Orchestrator Prompt
  defines, not stale references.
- `packages/orchestrator/src/index.ts:71`: `PLAN_POLICY` kept. It names a
  live external dsh-system-prompt section identifier (the section at order
  500 that `orchestratorSectionOrder = 100` sits ahead of), not a plan
  artifact of this repo.

Both paths are the two documented exemptions of the strict grep gate.

Definition of Done (met by decision): the strict gate exempts exactly these
two paths; nothing else in `packages/orchestrator` matches it.
