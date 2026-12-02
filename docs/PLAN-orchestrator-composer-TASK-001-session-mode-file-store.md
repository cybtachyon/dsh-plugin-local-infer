# TASK-001: Add the per-chat orchestration-mode file store

The orchestrator package gains a second persisted file: one chat's chosen
orchestration mode, keyed by chat id. Answer A2 in
[TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md) settles why this
is a side file and not session-log state.

# Read first

- `packages/orchestrator/src/config.ts`: `orchestratorConfigPath`,
  `StoredOrchestratorConfig`, `defaultStoredConfig`, the sanitize-on-read
  `readOrchestratorConfig`, `writeOrchestratorConfig`'s directory creation, and
  the module-scope holder (`effectiveConfig`, `getOrchestratorConfig`,
  `refreshEffectiveConfig`) this new store mirrors.
- `packages/orchestrator/tests/orchestrator-config.spec.ts` for the scratch-HOME
  test voice.

# Steps

1. In `packages/orchestrator/src/config.ts` add nothing; the new store lives in a
   new module so the prompt store and the per-chat map stay separately readable.
   Create `packages/orchestrator/src/session-mode.ts`.
2. Declare the domain there: `ORCHESTRATION_NONE = 'none'` as the value that
   means "inject nothing into this chat", and
   `ORCHESTRATION_SESSION_MODES = [ORCHESTRATION_NONE, ...ORCHESTRATION_DIR_MODES]`
   in the order the drop-down lists them (None first). Type
   `OrchestratorSessionMode = OrchestratorDirMode | typeof ORCHESTRATION_NONE`.
   The doc comment names `ORCHESTRATION_DIR_MODES` in `config.ts` as the source
   of the three dir modes so the four-entry list is visibly derived, not a second
   copy.
3. Add `orchestratorSessionModePath()` returning
   `~/.dsh/local-infer/orchestrator-sessions.json`, beside the file
   `orchestratorConfigPath()` names, with the comment A2 gives for the choice.
4. Add `readOrchestratorSessionModes(): Record<string, OrchestratorSessionMode>`
   with the same discipline as the prompt store: a missing file, an unparsable
   file, a non-object root, a non-string value, and an off-domain value each read
   as "no entry", never as a throw and never as a mode.
5. Keep a module-scope holder with the same shape as the prompt store's: null
   until the first read, refreshed from the file after every write. Export
   `getOrchestratorSessionModes()` (the whole map, for the route payload) and
   `getOrchestratorSessionMode(sessionId: string): OrchestratorSessionMode | undefined`.
6. Add `setOrchestratorSessionMode(sessionId: string, mode: OrchestratorSessionMode): void`:
   validate `mode` against `ORCHESTRATION_SESSION_MODES` and throw a plain
   `TypeError` naming the domain on anything else (the route turns it into a 400);
   require a non-empty `sessionId`; re-read, set the entry, keep the map bounded
   by a named `MAX_TRACKED_SESSION_MODES = 200` cap that drops the oldest keys
   first, write the file through the same `mkdirSync` + `writeFileSync` shape the
   prompt store uses, and refresh the holder from the file rather than from the
   arguments. Comment the cap's reason: the map is user data, so it outlives a
   chat, and an unbounded map is a slow leak.
7. Re-export the domain constants and the four functions from
   `packages/orchestrator/src/index.ts` beside the existing config re-exports,
   and extend that module's doc comment with the second file.
8. Add `packages/orchestrator/tests/orchestrator-session-mode.spec.ts`: a missing
   file answers an empty map; a written entry round-trips; an off-domain value and
   a non-string value are dropped; a broken file reads empty; a second write
   preserves the first chat's entry; `HOME` pointed at a scratch dir keeps the
   suite off the real `~/.dsh`; a `setOrchestratorSessionMode` with an off-domain
   mode throws and stores nothing; and the cap evicts the oldest entry beyond
   `MAX_TRACKED_SESSION_MODES`.

# Definition of Done

- `npx vitest run packages/orchestrator/tests` is green.
- `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean and the
  regenerated `packages/orchestrator/lib/**` is committed with the `src` change.
- `config.ts`, `index.ts`'s prompt logic, and `route.ts` keep their behavior;
  only re-exports and the doc comment of `index.ts` change there.

# Dependencies

- Depends on: TASK-000 (A2).
- Gates: TASK-002, TASK-004.
