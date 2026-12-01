# PLAN-adapter-base: EngineAdapter base-class consolidation for provider engines

**Objective.** Provider engine contracts drift: a fix landed in one engine
(`packages/providers/src/engines/<id>/<id>Adapter.ts`) does not reach the
others, so bugs (re-link/argv resolution, child tracking, build/process
gating, health-state mapping) recur per engine. Lift every shared deploy,
health, stop, download, launch-signature, and config-file mechanic into the
`EngineAdapter` base in `packages/core/src/adapter.ts` so subclasses inherit
behavior and carry only engine-specific data and rendering. Subsume
near-duplicate helper methods into generalized ones where that keeps a single
source of truth. Every shipped engine must end the refactor with the same
shared behavior.

Scope: `packages/core/src/adapter.ts`, `packages/core/src/index.ts`,
`packages/providers/src/adapters.ts`, `packages/providers/src/acquire.ts`
(read-only unless a task says otherwise), the six
`packages/providers/src/engines/*/*Adapter.ts`, and the specs that pin them.

## Verification guidelines

- Gate every task commit: `pnpm build`, `pnpm test`, `pnpm lint`
  (repo-wide `eslint .`), and `prek run --files <paths>` on the touched paths.
- `pnpm test:coverage` must keep clearing the `vitest.config.ts` thresholds
  (lines 90 / functions 93 / branches 78 / statements 90) at the end of each
  phase.
- Behavior-preservation proof for a moved mechanic: `packages/*/lib` is
  tracked, so replay the pre-change implementation
  (`git show <commit>:packages/providers/lib/adapters.js` written beside its
  `src` sibling so its relative specifiers resolve), run the same input matrix
  through old and new, and compare results. Delete the probe file before the
  next `pnpm build`: `scripts/verify-emit.mjs` fails a `lib` file with no
  `src` sibling.
- Public adapter surface stays stable: `new <Engine>Adapter(host?)`,
  `renderLaunch`, `deploy`, `healthCheck`, `stop`, `parameters`, `modelRef`,
  `launchSignature`, `supports`, `id`. `packages/providers/src/index.ts`
  registration and `packages/ui/src/routes/launch.ts` callers must not change.
- Tracked `lib/` outputs land with their `src` changes in the same commit.
- Cross-engine parity spec (TASK-002) is the regression guard: after each
  migration task it runs unchanged and green; only a deliberate behavior
  unification may move it, and the task records that in this file.

## Open questions (answers recorded below after the questionnaire)

1. Git-sync seam placement: `syncEngineForDeploy` consumes the providers-only
   `ENGINE_SOURCES` data, so it cannot move into core. Place the acquire seam
   as (a) a `protected acquireEngine()` hook on the core base, overridden by a
   one-line provider binding in each engine adapter, or (b) a providers-side
   intermediate abstract class between `EngineAdapter` and the six engines that
   binds the hook once?
2. Drift unification: where two engines differ inside a shared flow, unify to
   the majority/safest behavior (changing the outlier engine) or preserve each
   engine's current behavior through an override? Known drifts: Infernix
   `children.set` without `trackChild` (recycled-pid risk); llama.cpp and
   Infernix spawn without `resolveLaunchArgv` (build-tree relative binary, the
   re-link class of bug); Strata gates `engineDirectory` differently.
3. Config-file support shape: the base deploy step writes `plan.configFile`
   automatically (the engine opts in by stamping the plan), or the adapter
   calls a `protected writeConfigFile(plan)` explicitly?
4. Helper relocation: move the node-free helpers out of
   `packages/providers/src/adapters.ts` into core and keep re-export shims at
   the old import paths, or update every import site and leave no shims?

## Task index

Each task lives in its own file with its Definition of Done. Tasks run in
numeric order; the dependency list at the bottom governs ordering beyond that.

### Phase 1 - Baseline and drift inventory

 - [ ] [TASK-001-baseline-verification](docs/PLAN-adapter-base-TASK-001-baseline-verification.md)
 - [ ] [TASK-002-parity-spec](docs/PLAN-adapter-base-TASK-002-parity-spec.md)

### Phase 2 - Shared helpers into core

 - [ ] [TASK-003-move-spec-spelling](docs/PLAN-adapter-base-TASK-003-move-spec-spelling.md)
 - [ ] [TASK-004-move-lifecycle-helpers](docs/PLAN-adapter-base-TASK-004-move-lifecycle-helpers.md)
 - [ ] [TASK-005-move-config-file-helpers](docs/PLAN-adapter-base-TASK-005-move-config-file-helpers.md)
 - [ ] [TASK-006-refactor-phase2](docs/PLAN-adapter-base-TASK-006-refactor-phase2.md)

### Phase 3 - Base build-out and engine migration

 - [ ] [TASK-007-base-host-tracking](docs/PLAN-adapter-base-TASK-007-base-host-tracking.md)
 - [ ] [TASK-008-base-port-buildmode](docs/PLAN-adapter-base-TASK-008-base-port-buildmode.md)
 - [ ] [TASK-009-base-stop](docs/PLAN-adapter-base-TASK-009-base-stop.md)
 - [ ] [TASK-010-base-healthcheck](docs/PLAN-adapter-base-TASK-010-base-healthcheck.md)
 - [ ] [TASK-011-base-deploy-docker](docs/PLAN-adapter-base-TASK-011-base-deploy-docker.md)
 - [ ] [TASK-012-base-deploy-process](docs/PLAN-adapter-base-TASK-012-base-deploy-process.md)
 - [ ] [TASK-013-base-deploy-compose](docs/PLAN-adapter-base-TASK-013-base-deploy-compose.md)
 - [ ] [TASK-014-base-model-download](docs/PLAN-adapter-base-TASK-014-base-model-download.md)
 - [ ] [TASK-015-base-config-file-support](docs/PLAN-adapter-base-TASK-015-base-config-file-support.md)
 - [ ] [TASK-016-base-launch-signature](docs/PLAN-adapter-base-TASK-016-base-launch-signature.md)
 - [ ] [TASK-017-refactor-phase3](docs/PLAN-adapter-base-TASK-017-refactor-phase3.md)

### Phase 4 - Generalization and verification

 - [ ] [TASK-018-generalize-os-binaries](docs/PLAN-adapter-base-TASK-018-generalize-os-binaries.md)
 - [ ] [TASK-019-final-verification](docs/PLAN-adapter-base-TASK-019-final-verification.md)

## Questionnaire answers (2026-11-30)

1. **Git-sync seam: inject the acquirer via the constructor.** Core defines
   `EngineAcquirer` (`(host, request) => Promise<EngineAcquireResult>`);
   `EngineAdapter`'s constructor accepts it as an optional collaborator and
   the base deploy calls it. Each provider adapter keeps a default of
   `syncEngineForDeploy` in its own constructor, and
   `packages/providers/src/index.ts` may pass a custom acquirer at
   registration.
2. **Drift policy: unify to the shared flow by default.** An engine keeps a
   divergent behavior only when it cannot be updated to the shared flow, and
   that verdict needs evidence: read the engine's own docs and/or source
   (the profile, build steps, and launch argv in
   `packages/providers/src/engines/<id>/`) and record the citation in the
   drift table row before preserving anything. Investigation, not habit,
   decides.
3. **Config-file support: the base deploy writes `plan.configFile`
   automatically.** An engine opts in by declaring the file name and format
   and rendering the plan; no adapter calls the write step itself.
4. **Helper relocation: move to core, no shims.** Every import site
   (adapters, service, ui, tests, provider barrels) is updated; no re-export
   shim stays in `packages/providers/src/adapters.ts`.

## Drift inventory (TASK-001 fills this in)

| # | Shared mechanic | Engines carrying a copy | Known drift |
|---|---|---|---|
| 1 | `host` field + constructor | all 6 | none |
| 2 | `children` map + track on spawn | 5 (Infernix uses raw `children.set`) | Infernix skips `trackChild` |
| 3 | `port(config)` fallback | all 6 | default port literals inline |
| 4 | `buildMode(config)` | ninfer, llamacpp, strata | strata defaults to `binary` |
| 5 | process deploy: sync + `withLogs` + spawn + track | ninfer, llamacpp, infernix, strata, basalt | llama.cpp/Infernix spawn without `resolveLaunchArgv`; NInfer/Basalt mutate `plan.argv` |
| 6 | docker deploy: gated `docker pull` + spawn + track | ninfer, llamacpp, strata | none |
| 7 | compose deploy (`formatLaunchCommand` + run) | hyperqwen only | not shared |
| 8 | `healthCheck` (`pollHealth` + tracked handle) | ninfer, llamacpp, infernix, hyperqwen, basalt | basalt maps state, strata custom |
| 9 | `stop` (docker stop + handle kill + `stopProcessPlan`) | 6 (hyperqwen compose-only) | strata adds `strata launch --stop` |
| 10 | model download (presence + `hfDownloadCommand`) | ninfer, llamacpp, infernix, basalt | infernix multi-file, basalt returns path |
| 11 | `launchSignature` (image vs binary) | all 6 | field spelling differs |
| 12 | OS binary map (`X_BINARY`) | ninfer, llamacpp, infernix, basalt | duplicates `engineBinary()` from `acquire.ts` |
| 13 | config-file render + write + stamp | basalt only | not shared |

## Dependencies

- TASK-002 depends on TASK-001 (baseline recorded before new specs land).
- TASK-003 and TASK-004 are independent of each other; both depend on
  TASK-002. TASK-005 depends on TASK-004 (its module exists).
- TASK-006 reviews the Phase 2 commits only.
- TASK-007 depends on TASK-004 (core owns `trackChild`).
- TASK-008 depends on TASK-007 (base plumbing exists).
- TASK-009 depends on TASK-007 and TASK-008.
- TASK-010 depends on TASK-004 and TASK-007.
- TASK-011 depends on TASK-007, TASK-008, and TASK-009 (the base `deploy`
  dispatcher and `stop` exist); it leaves `deployProcessPlan` and
  `deployComposePlan` abstract.
- TASK-012 depends on TASK-011 (the dispatcher and the abstract process hook).
- TASK-013 depends on TASK-011 (the compose hook) and TASK-009 (the base stop
  consumes `composeDownCommand`).
- TASK-014 depends on TASK-011 and TASK-012 (the `beforeSpawn` seam).
- TASK-015 depends on TASK-003, TASK-005, and TASK-012.
- TASK-016 depends on TASK-008 and TASK-011 (`buildMode` and `dockerImage`).
- TASK-017 reviews the Phase 3 commits only.
- TASK-018 depends on TASK-017.
- TASK-019 is the final gate and depends on everything.
