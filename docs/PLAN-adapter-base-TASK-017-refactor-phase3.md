# TASK-017 Refactor review of the base build-out

**Phase 3 close-out.**

Review the files touched by the previous 10 commits and identify the following
code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

Focus for this phase:
- `packages/core/src/adapter.ts` as a bloater candidate: if it now carries
  every mechanic inline, extract cohesive services (for example a
  `DeploySteps`/`HealthPoll`/`ConfigFile` collaborator module in core that the
  base delegates to) rather than leaving a 1,500-line class.
- Overengineered seams: a base hook with a single caller and one override
  across all six engines should collapse into the engine or into the base.
- Data clumps: `(plan, platform, onProgress, options)` repeated across hooks;
  consider one `DeployContext` parameter if the clump is real, and record the
  decision.
- Leftover per-engine copies of anything the base now owns (grep each base
  member name inside `packages/providers/src/engines/**`).
- Stale doc comments that still describe a moved rule as living in the engine.

Every risk kept on purpose is recorded in `PLAN-adapter-base.md` under
`## Phase 3 refactor notes` with its reason.

Definition of Done: findings resolved or recorded; `pnpm build`, `pnpm test`,
`pnpm test:coverage`, `pnpm lint` green; commit
`refactor(core): Resolve the base build-out review findings (TASK-017)`.
