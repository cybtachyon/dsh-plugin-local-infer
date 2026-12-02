# TASK-002: Resolve one chat's effective orchestration mode

State the precedence once: a chat's own stored mode wins; a chat with no stored
mode takes the mode selected in the package configuration settings. Answer A1 in
[TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md) rules out any
cross-chat inheritance.

# Read first

- `packages/orchestrator/src/session-mode.ts` (after TASK-001).
- `packages/orchestrator/src/config.ts`: `getOrchestratorConfig`,
  `resolveOrchestrationDir`, `resolveOrchestrationCommitRule`,
  `ORCHESTRATION_TOKENS`, `withOrchestrationTokens`.

# Steps

1. In `packages/orchestrator/src/session-mode.ts` add
   `resolveOrchestratorSessionMode(sessionId: string | undefined): OrchestratorSessionMode`:
   the stored entry when the id is present and has one, else
   `getOrchestratorConfig().orchestrationDirMode`. Document the difference from
   `resolveOrchestrationDir` (which turns a stored config into a directory
   string), so the two `resolve*` names cannot be confused.
2. Add `withOrchestratorSessionMode(config: EffectiveOrchestratorConfig, mode: OrchestratorSessionMode)`:
   returns a `StoredOrchestratorConfig` view whose `orchestrationDirMode` is
   `mode`, keeping `prompt` and `orchestrationDirOverride` as they are. This is
   the only place a per-chat mode is folded into the config view the token
   resolvers read, so the dir and commit-rule resolvers stay untouched. For
   `ORCHESTRATION_NONE` the answer is still a well-formed view; the caller that
   decides whether to inject anything is the section provider, not this function.
3. Re-export both from `packages/orchestrator/src/index.ts`.
4. Extend `packages/orchestrator/tests/orchestrator-session-mode.spec.ts`: with
   no stored entry the resolver answers the configured default for a named chat
   and for an absent id; after `setOrchestratorSessionMode('a', 'temp')` chat `a`
   answers `temp` while chat `b` still answers the configured default; a stored
   `none` answers `none`; and `withOrchestratorSessionMode` expands
   `{{orchestration-dir}}` to `.` for `repo`, to `tmpdir()` for `temp`, to the
   stored override for `override`, and to `tmpdir()` for `override` with a blank
   override, while leaving the prompt text and the override field untouched.

# Definition of Done

- `npx vitest run packages/orchestrator/tests` is green.
- `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean and the
  regenerated emit is committed with the `src` change.
- `config.ts` is unchanged: the three dir resolvers still read one stored shape.

# Dependencies

- Depends on: TASK-001.
- Gates: TASK-003, TASK-004, TASK-009.
