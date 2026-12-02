# TASK-003: Expand the prompt section from each chat's own mode

The system-prompt section provider expands the orchestration tokens from the
configured settings for every primary agent. Make it read the asking agent's chat:
that chat's stored mode decides the expansion, and a chat stored as
`ORCHESTRATION_NONE` receives nothing at all.

# Read first

- `packages/orchestrator/src/index.ts`: `AgentRegistryService`, `mountSeam`,
  `isPrimaryAssembly`, and the `systemPrompt.section({ text: ... })` provider.
- `packages/orchestrator/src/session-mode.ts` (after TASK-002).
- `packages/orchestrator/tests/orchestrator-seam.spec.ts`: it builds a fake
  `agents` service and drives the section's text provider with scopes.
- Answers A3 and A7 in
  [TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md).

# Steps

1. Widen the local `AgentRegistryService` narrowing with the one member the
   lookup needs: `list(): readonly { readonly id: string }[]`. Keep the comment
   that says why the shape is narrowed locally (dsh-agent is not a dependency).
2. Add a module-level helper `sessionIdOfScope(agents, scope)` answering the live
   agent's `id` when `scope` is one of the entries `agents.list()` answers
   (identity comparison, the same identity `isPrimaryAssembly` relies on), and
   `undefined` otherwise, including when the registry seam never arrived. Comment
   the why: a prompt assembly hands over the scope, not a session id, so the live
   registry is the only bridge back.
3. Rewrite the section's text provider as one readable decision: not a primary
   assembly, or a chat resolved to `ORCHESTRATION_NONE`, answers the empty text
   (`dsh-system-prompt`'s `renderPrompt` drops it, which is how a sub-agent
   already receives nothing); otherwise expand `withOrchestrationTokens` over
   `withOrchestratorSessionMode(getOrchestratorConfig(), resolveOrchestratorSessionMode(sessionIdOfScope(agents, assembly?.scope)))`.
   Keep the comment that the empty text is the same mechanism the primary-agent
   gate uses.
4. Update the `orchestrator-seam.spec.ts` and `orchestrator.spec.ts` fakes to
   carry `list()`, and add the new gates: a chat stored `temp` expands to
   `tmpdir()` and the outside-repo commit rule, a chat stored `none` expands to
   the empty text, a chat with no entry keeps expanding the configured default,
   and two agents in the same assembly path keep getting their own answers.
   Leave the existing sub-agent and registry-free assertions green.

# Definition of Done

- `npx vitest run packages/orchestrator/tests` is green with the four gates above.
- `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean and the
  regenerated emit is committed with the `src` change.
- The sub-agent gate, the `none` gate, and the registry-free profile each have a
  covering assertion.

# Dependencies

- Depends on: TASK-002, TASK-000 (A3, A7).
- Gates: nothing later; this task's spec is the host-side proof.
