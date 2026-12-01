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
  through old and new, and compare results. Record raw elapsed milliseconds
  rather than asserting a `setTimeout` fired at or after its delay: Node can
  report a 5 ms timer as 4 ms elapsed. Delete the probe file before the
  commit: `scripts/verify-emit.mjs` only fails a *missing or emptied* expected
  artifact (TASK-004 finding), so a stray probe survives the build gate and
  only the tracked-`lib` clean-tree rule (`git status --porcelain` empty after
  `pnpm build`) catches it.
- Public adapter surface stays stable: `new <Engine>Adapter(host?)`,
  `renderLaunch`, `deploy`, `healthCheck`, `stop`, `parameters`, `modelRef`,
  `launchSignature`, `supports`, `id`. `packages/providers/src/index.ts`
  registration and `packages/ui/src/routes/launch.ts` callers must not change.
- Tracked `lib/` outputs land with their `src` changes in the same commit.
- Cross-engine parity spec (TASK-002) is the regression guard: after each
  migration task it runs unchanged and green; only a deliberate behavior
  unification may move it, and the task records that in this file.
- Binding rule from TASK-007 finding 19: coverage instruments `packages/*/src`
  while provider specs reach core through the compiled `lib`, so every new
  `EngineAdapter` base member needs a core-level spec (a synthetic subclass in
  `packages/core/tests/`), not only engine coverage. Verify the member is
  covered in the src-scope rollup, and show the new spec red before the
  implementation and green after it.
- No gate type-checks `packages/*/tests`; when a base contract changes, update
  every spec fixture that subclasses `EngineAdapter` (core, service, and
  provider specs) in the same commit, because a broken fixture stays silent.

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

 - [x] [TASK-001-baseline-verification](docs/PLAN-adapter-base-TASK-001-baseline-verification.md)
 - [x] [TASK-002-parity-spec](docs/PLAN-adapter-base-TASK-002-parity-spec.md)

### Phase 2 - Shared helpers into core

 - [x] [TASK-003-move-spec-spelling](docs/PLAN-adapter-base-TASK-003-move-spec-spelling.md)
 - [x] [TASK-004-move-lifecycle-helpers](docs/PLAN-adapter-base-TASK-004-move-lifecycle-helpers.md)
 - [x] [TASK-005-move-config-file-helpers](docs/PLAN-adapter-base-TASK-005-move-config-file-helpers.md)
 - [x] [TASK-006-refactor-phase2](docs/PLAN-adapter-base-TASK-006-refactor-phase2.md)

### Phase 3 - Base build-out and engine migration

 - [x] [TASK-007-base-host-tracking](docs/PLAN-adapter-base-TASK-007-base-host-tracking.md)
 - [x] [TASK-008-base-port-buildmode](docs/PLAN-adapter-base-TASK-008-base-port-buildmode.md)
 - [x] [TASK-009-base-stop](docs/PLAN-adapter-base-TASK-009-base-stop.md)
 - [x] [TASK-010-base-healthcheck](docs/PLAN-adapter-base-TASK-010-base-healthcheck.md)
 - [x] [TASK-011-base-deploy-docker](docs/PLAN-adapter-base-TASK-011-base-deploy-docker.md)
 - [x] [TASK-012-base-deploy-process](docs/PLAN-adapter-base-TASK-012-base-deploy-process.md)
 - [x] [TASK-013-base-deploy-compose](docs/PLAN-adapter-base-TASK-013-base-deploy-compose.md)
 - [x] [TASK-014-base-model-download](docs/PLAN-adapter-base-TASK-014-base-model-download.md)
 - [x] [TASK-015-base-config-file-support](docs/PLAN-adapter-base-TASK-015-base-config-file-support.md)
 - [x] [TASK-016-base-launch-signature](docs/PLAN-adapter-base-TASK-016-base-launch-signature.md)
 - [x] [TASK-017-refactor-phase3](docs/PLAN-adapter-base-TASK-017-refactor-phase3.md)

### Phase 4 - Generalization and verification

 - [x] [TASK-018-generalize-os-binaries](docs/PLAN-adapter-base-TASK-018-generalize-os-binaries.md)
 - [x] [TASK-019-final-verification](docs/PLAN-adapter-base-TASK-019-final-verification.md)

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

## Baseline (TASK-001, measured 2026-11-30 at commit b48c426)

The four gates ran on a clean tree; the `pnpm build` re-emit lands byte-identical
to the tracked `packages/*/lib` artifacts (empty `git status --porcelain` after
the run).

| Gate | Result |
|---|---|
| `pnpm build` | pass (exit 0): `tsc -b --force`, `dsh/client.js` 151,176 bytes, `scripts/verify-emit.mjs` reports 608 tsc artifacts intact across 7 packages |
| `pnpm test` | pass (exit 0): 90 files, 1,730 tests, 3.78 s wall |
| `pnpm test:coverage` | pass (exit 0), clears the `vitest.config.ts:36` thresholds (lines 90 / functions 93 / branches 78 / statements 90). All-files rollup: statements 95.40 / branches 85.20 / functions 95.19 / lines 95.97 |
| `pnpm lint` | pass (exit 0): `eslint .` with no findings |

No pre-existing red to record.

**Public-surface check (TASK-001 step 3).** The only construction sites of the
six concrete adapters outside `packages/providers/src/engines/**` are the six
registrations in `packages/providers/src/index.ts:175-180`, each
`new <Engine>Adapter(host)` with one shared `LifecycleHost`. Outside
`engines/**` only `packages/providers/tests/adapters.spec.ts` and
`packages/providers/tests/basalt.spec.ts` construct concrete adapters, always
through the `(host?)` signature. No ui, service, tool, orchestrator, client, or
bundle code constructs one: the ui routes and viewmodels reach adapters through
the service registry (`packages/ui/src/ops/engine.ts:78` `resolveAdapter`), and
`packages/ui/src/routes/launch.ts` never names a concrete adapter class. The
public-adapter-surface claim in the Verification guidelines holds as written.

## Drift inventory (TASK-001 verified against the current code, 2026-11-30)

Paths are relative to `packages/providers/src/` unless stated; line references
are to the `src/` files at commit b48c426. The base `planKey`
(`packages/core/src/adapter.ts:449-451`) is the only shared mechanic that
already lives in the core base; every row below is carried per adapter.

| # | Shared mechanic | Copies (file:line) | Verified drift |
|---|---|---|---|
| 1 | `host` field + `constructor(host = nodeLifecycleHost)` | all 6: engines/ninfer/ninferAdapter.ts:146-152, engines/hyperqwen/hyperqwenAdapter.ts:38-43, engines/llamacpp/llamacppAdapter.ts:98-104, engines/infernix/infernixAdapter.ts:92-98, engines/strata/strataAdapter.ts:164-170, engines/basalt/basaltAdapter.ts:231-237 | none: the six copies are identical. Consolidated by TASK-007: the field lives on the base (`protected readonly host` + `protected constructor`), each adapter keeps `constructor(host: LifecycleHost = nodeLifecycleHost) { super(host) }` |
| 2 | `children` map + track on spawn | maps: ninfer:147, llamacpp:99, infernix:93, strata:165, basalt:232 (hyperqwen has no map, compose-only). `trackChild` (adapters.ts:758-772) called at ninfer:324,345; llamacpp:250,271; strata:360,429; basalt:435 | confirmed: infernix spawns with a raw `children.set` (infernix:226), so the entry is never dropped when the child ends and a later `stop` can signal a recycled pid. Unified by TASK-007: the `children` map and the tracking now live on the base (`EngineAdapter.track/tracked/untrack`, all five maps deleted from the adapters), Infernix spawns through `track` like the rest, and the parity spec's row-2 drift block is un-skipped (suite 7 skips to 6) |
| 3 | `port(config)` fallback | all 6: ninfer:378-382, hyperqwen:145-147, llamacpp:304-308, infernix:249-253, strata:536-540, basalt:540-544 | corrected: five inline the default literal; basalt names its constant `BASALT_DEFAULT_PORT` (engines/basalt/basalt.ts:61). Defaults: 18020 (ninfer, hyperqwen), 8080 (llamacpp, infernix, strata, basalt). Consolidated by TASK-008: the read lives once on the base (`EngineAdapter.port`), each adapter declares `defaultPort` as data (NInfer 18020, Hyper-Qwen 18020, llama.cpp 8080, Infernix 8080, Strata 8080, Basalt `BASALT_DEFAULT_PORT`), and the six private copies are deleted |
| 4 | `buildMode(config)` | ninfer:374-376, llamacpp:300-302, strata:526-534 | confirmed: ninfer and llamacpp carry the identical two-mode copy (default `local`); strata carries the three-mode copy defaulting to `binary`. Each method branches on it (renderLaunch, launchSignature, deploy). Unified by TASK-008: the resolution lives once on the base (`EngineAdapter.buildMode`, gated on `this.supports`, falling back to `defaultBuildMode`), and the three private copies are deleted. NInfer and llama.cpp keep the base default `local`; Strata declares `binary`; Basalt, Infernix, and Hyper-Qwen never had the method, gain no call site, and render unchanged |
| 5 | process deploy: engineDir extraction, `autoRebuild`-gated `syncEngineForDeploy`, `withLogs`, model download, argv resolve, spawn, track | ninfer:274-326, llamacpp:218-252, infernix:193-228, strata:363-431, basalt:358-437 | confirmed, plus a third variant: llamacpp:249 and infernix:225 spawn the raw `plan.argv` (never through `resolveLaunchArgv`, adapters.ts:782-797); ninfer resolves (:317) and stamps `plan.argv` (:322); basalt resolves (:428) and stamps (:433); strata hand-inlines `join(engineDir, argv[0] ?? 'setup.sh')` (:423-427), bypasses `resolveLaunchArgv`, and never stamps `plan.argv`, so its launch record keeps the relative wrapper. Strata also gates `engineDirectory` differently: the source build hard-fails without it (:385-394); the others only gate the sync step on it. NInfer runs an extra `resolveChatTemplate` step before the spawn (:310). Consolidated by TASK-012 (2026-11-30): the sequence lives once on the base (`EngineAdapter.deployProcessPlan`: engineDir extraction, the `requiresEngineDirectory` gate, the acquirer-seam sync, the `withLogs` wrap, the `resolveLaunchArgv` rule with the `plan.argv` stamp, spawn, `track`), and each adapter keeps only its `beforeSpawn` extras (NInfer: download then chat template; llama.cpp and Infernix: download; Basalt: artifact stamp then config write). llama.cpp and Infernix now spawn through the shared rule, observably unchanged today because their OS binaries are bare PATH names; Strata joins the wrapper through `launchBinaryInCheckout` and keeps its hard-fail as the base gate, with a thin `deploy` override for the binary-install branch only. The two spawn drift blocks un-skipped and passed unchanged; the strata drift block stays skipped with the TASK-012 verdict |
| 6 | docker deploy: gated `docker pull` + raw spawn + track | ninfer:327-347, llamacpp:253-273, strata:342-362 | none confirmed: the three copies are shape-identical (pull gated by `autoRebuildEnabled`; the spawn stays raw because `docker` resolves on the PATH). Unified by TASK-011: the rule lives once on the base (`EngineAdapter.deployDockerPlan`), the three branches became delegations, and each engine declares its image as data through `dockerImage` (NInfer `NINFER_DOCKER_IMAGE`, llama.cpp `LLAMACPP_DOCKER_IMAGE`, Strata `STRATA_DOCKER_IMAGE`); Infernix, Basalt, and Hyper-Qwen declare none and the base default (undefined) fails a docker deploy instead of a silent no-op spawn. The `deploy` dispatcher itself moves with TASK-012 |
| 7 | compose deploy (`formatLaunchCommand` + `auditRun` up) | hyperqwen:87-122 | confirmed not shared; the deploy also mutates `plan.composeArgs` from `platform.dockerTag` (:96-98). Unified by TASK-013 (2026-11-30): the rule lives once on the base (`EngineAdapter.deployComposePlan`: the dockerTag stamp, the `formatLaunchCommand` line with its Auto Rebuild `--pull` rule, the rebuild-gated 'build' phase, the `auditRun` up, the handle-less result), the Hyper-Qwen `deploy` override is deleted, and the compose half of the dispatcher's dead-branch failure (finding 22) becomes the shared up rule every engine inherits |
| 8 | `healthCheck` (`pollHealth` + tracked handle) | ninfer:352-356, llamacpp:278-282, infernix:230-234, hyperqwen:124-126 (never passes the handle argument; it tracks no children), basalt:502-523 | corrected and confirmed: five call the shared `pollHealth` (adapters.ts:900-935); strata:436-503 re-implements the poll loop inline (the fetch / 200 / delay / attempt-cap / `hasExited` checks duplicate adapters.ts:906-928) to add pre-ready phase reporting; basalt post-maps the shared result onto `EngineLaunchState` (:512-522). Unified by TASK-010: the default poll lives once on the base (the concrete `EngineAdapter.healthCheck` runs `pollHealth` with `this.tracked(plan)`) and the four copies are deleted (NInfer, llama.cpp, Infernix, Hyper-Qwen: its compose deploy tracks nothing, so the base handle is always undefined and the behavior is identical, finding 21); Basalt keeps a thin override that maps the verdict through the core `healthStateFromPoll`, now the phase rule's one home; Strata keeps its download-phase override and its inline loop still duplicates the shared loop rules (finding 4) |
| 9 | `stop` (docker-stop head + handle kill/delete + `stopProcessPlan` tail) | ninfer:358-372, llamacpp:284-298, strata:505-524, infernix:236-247, basalt:525-538; hyperqwen:128-143 (compose down only) | corrected: the handle kill/delete then `stopProcessPlan` tail is shared by five; the docker-stop head exists only in the three docker-capable copies (ninfer:359-361, llamacpp:285-287, strata:506-508), infernix carries none. Strata adds a `strata launch --stop` head (:511-513). Unified by TASK-009: the sequence lives once on the base (the concrete `EngineAdapter.stop`: named-container stop, `stopCommands` lines, tracked-handle kill and untrack, else `stopProcessPlan`; `stopCommands` defaults to none) and the five copies are deleted; Strata declares its extra head as a `stopCommands` override for the binary plan; Infernix and Basalt gained the docker head, and neither renders a docker plan, so their observable behavior is unchanged; Hyper-Qwen's compose half joined the base with TASK-013 (2026-11-30): the base stop runs `composeDownCommand(plan)` for a `plan.kind === 'compose'` at the head position the container stop occupies, then continues into the tracked-handle kill and the `stopProcessPlan` tail (finding 7's order), the Hyper-Qwen `stop` override is deleted, and its parity drift block un-skipped and passed unchanged (suite skips 4 to 3) |
| 10 | model download (`DefaultModel` entry + `modelArtifactPresent` + `auditRun(hfDownloadCommand)`) | ninfer:384-409, llamacpp:310-335, infernix:255-290, basalt:394-408 + `ensureModelArtifact` :453-483 | confirmed plus nuance: infernix drops `file` from the entry for a multi-file artifact, pulling the whole repo (:268-276); basalt resolves the concrete artifact path (hub-cache snapshot) and restamps `plan.configFile` with it (:415-417) where the other three discard the path. Consolidated by TASK-014: the entry builder, the gated `hf download`, and the artifact-path rule live once in core (`modelDownloadEntry`, `downloadModelArtifact`, `modelArtifactFilePath`) behind the base `modelArtifacts` + `ensureModelDownloads`; NInfer, llama.cpp, and Infernix delete `downloadModel` and declare the map, and Basalt keeps its default-model-list source and drives the three core steps directly to stamp its config (finding 30's recorded difference) |
| 11 | `launchSignature` (docker-capable engines branch image vs binary) | all 6: ninfer:166-175, hyperqwen:56-65, llamacpp:117-126, infernix:113-118, strata:223-232, basalt:271-279 | made precise: all six return `{ binary, port }`; ninfer, llamacpp, and strata branch on `buildMode` (image versus binary name); hyperqwen adds `envKeys` (:63-64); basalt adds `portInArgv: false` (:278). Fields defined at packages/core/src/reserve.ts:45-55. Consolidated by TASK-016: the `{binary, port, ...extras}` shape and the build-mode image arm live once on the base (`launchSignature` over `signatureBinary` + `signatureExtras`); the six bodies are deleted, each engine declares its marker as data, and Basalt declares `portInArgv` and Hyper-Qwen `envKeys` through `signatureExtras` |
| 12 | per-OS binary map (`X_BINARY` to `<engine><Os>Binary()` functions) | `NINFER_BINARY` ninfer:69-73, `LLAMACPP_BINARY` llamacpp:65-69, `INFERNIX_BINARY` infernix:70-74, `BASALT_BINARY` basalt:81-85 | confirmed plus addition: the twelve OS functions re-read the `EngineOsProfile.binary` field that `engineBinary()` (acquire.ts:176-181) reads for the symlink step, each with its own fallback literal (engines/ninfer/ninferLinux.ts:45, ninferMacOS.ts:19, ninferWindows.ts:62-64, llamacppLinux.ts:41, infernixLinux.ts:40, basaltLinux.ts:52). The buildDir prefix composes in a different place per engine: NInfer's Windows function joins it (ninferWindows.ts:64), Basalt joins it in renderLaunch through `engineBuildDir` (basalt:301-302), llama.cpp and Infernix Windows functions return a bare `.exe` name. Strata's `STRATA_SOURCE_LAUNCH` (:87-94) is a per-OS argv builder, not a binary-name map. Consolidated by TASK-018: the maps and the twelve functions are deleted, every launch binary reads `engineBinary(engineId, os)`, and the buildDir prefix composes in the adapter only where the engine needs it (NInfer Windows, Basalt every OS) |
| 13 | config-file render + write + stamp | basalt only: `configFile` stamp renderLaunch:340-343, model-path restamp :415-417, `writeConfigFile` :493-500 | confirmed not shared. Consolidated by TASK-015: the render, path, and pair rules become base members (`configFileName`, `configFormat`, `configFilePath`, `configFileContent`, `renderConfigFile`) and the write a `deployProcessPlan` step (the process-only placement ratified by TASK-017, finding 33); Basalt deletes `writeConfigFile` and its hand-built pair, declares the name, and keeps its v2 envelope through the `configFileContent` override |
| 14 | `withLogs` buildLogs closure (missed row) | ninfer:300-301, llamacpp:244-245, infernix:220-221, strata:417-418, basalt:383-384 | five identical two-line closures fold the sync's captured output into every later `DeployResult`; the sync call sites are ninfer:284, llamacpp:228, infernix:204, strata:400, basalt:367. Consolidated by TASK-012: the closure is the base `deployProcessPlan`'s single `withLogs`, and the five adapter copies are deleted |
| 15 | health-URL spelling (missed row) | every renderLaunch branch: ninfer:228,263; hyperqwen:83; llamacpp:173,207; infernix:177; strata:280,305,331; basalt:336 | ten copies of `http://127.0.0.1:<port>/health`; no helper exists. Consolidated by TASK-018: the base `healthUrl(port)` member, all ten spellings deleted |
| 16 | hub-cache model-path resolution + local-file model-key rule (missed row) | ninfer:184,237-240; llamacpp:135,182-185; infernix:127-130,137-140; basalt:153-157 (`basaltModelFileName`) | the same `hubCacheSnapshotFilePath(hfHubCacheDirectory(), repo, file) ?? file` triple and the same "a model key ending in the engine's file extension is a local artifact name" rule. Consolidated by TASK-018 (the render half): core `renderModelArtifactPath` (the ninfer, llamacpp, infernix triples) and core `isLocalArtifactName` with per-engine extension lists (four sites); Basalt's default-list lookup stays |
| 17 | docker plan argv render + container-name rule (missed row) | ninfer:194-222, llamacpp:145-167, strata:250-275 | the `${engineId}-${port}` container name (ninfer:194, llamacpp:145, strata:250) plus shared `--gpus all` and `-p 127.0.0.1:<port>:8080`; ninfer and llamacpp run `--rm`, strata runs `-d` with `-e` env flags (rendering variants on one skeleton). Consolidated by TASK-018: core `dockerRunArgv` carries the skeleton (`DOCKER_SERVE_PORT` names the 8080) and the base `containerName(port)` the name; the per-engine flag lists stay data |
| 18 | artifact fallback for unknown model keys (missed row) | ninfer:123-126 `artifactFor`, llamacpp:82-85 `llamaCppArtifact` | two identical copies of the fall-back-to-`qwen3-27b`-artifact rule; Infernix's twin already sits in its data module (`infernixArtifactFor`, engines/infernix/infernix.ts). Consolidated by TASK-018: core `artifactForModelKey` behind each engine's one-line wrapper (the fallback key stays engine data); Infernix's local-file pre-branch deleted with it |

## Pre-existing findings (TASK-001) and their owning tasks

No new task is needed; each finding maps into an existing one, and that
mapping binds those tasks.

1. Strata spawns a third argv variant: it hand-inlines
   `join(engineDir, argv[0] ?? 'setup.sh')` (drift row 5), never calls
   `resolveLaunchArgv`, and never stamps `plan.argv`, so a source-build launch
   record keeps the relative wrapper path (the re-link bug class). It also
   hard-fails a source build with no `engineDirectory` where the others only
   gate the sync step on it. Owner: TASK-012, through the shared argv rule and
   the `requiresEngineDirectory` flag.
   Closed by TASK-012 (2026-11-30): the hand-inlined join is deleted; the
   wrapper resolves through the base rule under `launchBinaryInCheckout`
   (byte-identical join, 0 extra diffs in the replay probe), and `plan.argv`
   is now stamped with the spawn argv (the deliberate re-link fix). The
   hard-fail is the base `requiresEngineDirectory` gate with the same
   message. The Strata parity block stays skipped with the recorded verdict:
   its second case's gate-sync-only premise is unproducible for a bare
   wrapper name with no checkout (spawn resolves bare names against the
   PATH, not the cwd).
2. Infernix tracks with a raw `children.set` (row 2), so an entry survives the
   child's exit and a later `stop` can signal a recycled pid. Owner: TASK-007.
   Closed by TASK-007 (2026-11-30): Infernix now tracks through the base
   `track`, the entry drops with the child, and the un-skipped parity block
   pins it.
3. llama.cpp and Infernix spawn raw `plan.argv` (row 5). Latent today, because
   their OS binary functions return bare `.exe` names; it becomes the re-link
   bug the moment those functions return build-tree paths the way NInfer's
   already does. Owner: TASK-012.
   Closed by TASK-012 (2026-11-30): both adapters deleted their `deploy` and
   spawn through the base rule; observable argv is unchanged today (the OS
   binary functions return bare PATH names), and the parity blocks pinning
   the latent relative-binary join un-skipped and passed unchanged.
4. Strata `healthCheck` re-implements the poll loop inline and Basalt
   post-maps poll results onto `EngineLaunchState` (row 8). Both are TASK-010
   inputs; the migration preserves the Strata downloading-phase verdict.
   Closed for Basalt by TASK-010 (2026-11-30): the mapping rule moved to core
   as `healthStateFromPoll` and the override is thin now. Strata keeps its
   phase-reading override by design, and its inline loop still re-runs the
   `pollHealth` fetch / 200 / delay / cap / `hasExited` rules beside the base
   loop: the loop duplication, with finding 17's widened value cycle, is a
   TASK-017 review input. Reviewed and kept by TASK-017 (2026-12-01): the two
   loops answer observably differently (Strata's early-exit result carries
   `status` and its 200 result carries `state: 'ready'`, where the shared poll
   returns neither), so unifying the loops is a behavior change this plan's
   rules exclude; the full reason sits in the TASK-017 notes.
5. Coverage reports 0% rows for type-only modules (`core/src/config.ts`,
   `core/src/parameter.ts`, `providers/src/engines/engineOs.ts`,
   `service/src/types.ts`) and barrels. No action; the thresholds pass.
6. (TASK-002) Hyper-Qwen's `stop` ignores `plan.kind`: any plan gets
   `docker compose ... down` and no pid tail. Its drift block sits in
   `packages/providers/tests/adapter-parity.spec.ts`; TASK-009 (2026-11-30)
   reassigned the un-skip to TASK-013 alone: the block stays skipped past the
   base stop because the compose engine must first consume the base
   `composeDownCommand` that only TASK-013 introduces, and from there a
   compose plan that carries a pid gets the `down` and the signal.
   Closed by TASK-013 (2026-11-30): the base stop gained the compose head and
   keeps going into the pid tail, Hyper-Qwen's `stop` override is deleted, and
   the block un-skipped and passed unchanged.
7. (TASK-002) For the docker-capable engines an untracked docker plan already
   falls through to the pid tail. TASK-009's base stop must keep that order
   (container stop, engine stop commands, handle kill, then pid tail) instead
   of returning after the container stop.
8. (TASK-003) `packages/core/tests/spec-render.spec.ts` imports the engine
   parameter surfaces from `dsh-plugin-local-infer/providers`, the first
   test-time core-to-providers edge in the repo (a vitest alias only; package
   dependencies unchanged). Owner: TASK-006, which keeps the core spec on
   synthetic `ParameterSpec` fixtures and moves the engine-surface render pins
   to a providers spec.
9. (TASK-003) Three helper-only tests that sat inside adapter describes moved
   to `spec-render.spec.ts`. Accepted: they construct no adapter, so they test
   the helper and not the engine. No action.
10. (TASK-004) `scripts/verify-emit.mjs` fails only on a *missing or emptied*
    expected artifact, never on a stray `lib` file without a `src` sibling, so
    the build gate cannot catch a leftover probe. The Verification guidelines
    now say so; the tracked-`lib` clean-tree rule is the actual guard.
11. (TASK-004) The `## Baseline` test counts are the TASK-001 snapshot and
    have grown with the new specs (93 files, 1808 passed, 7 skipped at
    TASK-004). No retroactive edit; TASK-019 records the final numbers next to
    the snapshot.
12. (TASK-004) `pollHealth`'s `last = { status: 0, ok: false }` initializer is
    only observable for a caller passing `maxAttempts <= 0` (it reports
    `status: 0` and "within 0 attempts"). Owner: TASK-010. Preserve that
    verdict, or record the change if the consolidated health step drops it.
    Preserved by TASK-010 (2026-11-30): the loop is unchanged and a core pin
    (`maxAttempts: 0` reports `status: 0` with "within 0 attempts" and zero
    fetches) holds the verdict in `deploy-steps.spec.ts`.
13. (TASK-006) The `config` arm of `ParameterDeploy` declares a `format` field
    that nothing reads: `configFileFromSpecs` takes the format as its own
    argument, so a spec can declare a format the renderer ignores. Owner:
    TASK-015, which decides whether the base config-file support reads the
    spec's declared format or the field is deleted. Record the decision; do
    not leave two format sources.
    Closed by TASK-015 (2026-12-01): the field is deleted; the adapter's
    `configFormat` is the format's one source, so a spec surface can never
    disagree with the format its file renders in (the TASK-015 findings).
14. (TASK-006) `packages/core/src/spec-render.ts` lines 202-204 and 267 and
    280 (a config spec with no block; the `renderEnv` scalar and JSON leaf
    arms) are uncovered, pre-existing and below the thresholds. Owner:
    TASK-019, which closes them with synthetic cases during the final pass.
    Closed by TASK-019 (2026-12-01): two new cases in
    `packages/core/tests/spec-render.spec.ts` (a blockless config target in
    the json and env formats; an object-valued env leaf through its JSON
    arm) take the file to 100% lines. Its remaining branch partials
    (`customArgEnv`'s skip guards at 120-123, `envFromSpecs`' undefined-value
    arm at 148, and the `toConfig` nullish fallback at 199) sit outside the
    lines this finding names and stay.
15. (TASK-006) `createNodeLifecycleHost`'s sudo-guard bookkeeping stays
    duplicated across `run` and `runStream` (about twelve lines each, bodies
    differing between exec and detached spawn); an extraction would only move
    lines behind an inverted callback. Accepted in the Phase 2 notes. Revisit
    only if a third sudo-guarded runner appears.
16. (TASK-006) The providers barrel dropped six zero-importer re-export rows
    (`customArgEnv`, `customArgFlags`, `envFromSpecs`, `flagsFromSpecs`,
    `pollHealth`, `resolveLaunchArgv`), Phase 2's only public-surface change.
    Accepted: the repo is self-contained and no importer remains.
17. (TASK-007, widened by TASK-009 and TASK-010) `packages/core/src/adapter.ts`
    imports `trackChild`, `auditRun`, `stopProcessPlan`, and `pollHealth` from
    `deploy-steps.ts` while `deploy-steps.ts` imports `commandLogLine` and
    `urlLogLine` from `adapter.ts`: a value cycle that stays safe only because
    every use is at call time, never in an initializer, and it grows with each
    base member. Owner: TASK-017, which either breaks it by moving the
    log-line builders to a leaf module or records why the cycle stays.
    Closed by TASK-017 (2026-12-01): the two audit-rule builders moved to the
    new `packages/core/src/run-log.ts` leaf, so `deploy-steps.ts` reads its
    markers without an edge back into the base.
18. (TASK-007) No gate type-checks `packages/*/tests`: the tsconfig projects
    cover `src/` only and the eslint config is not type-aware, so a spec
    fixture that violates a base contract compiles nothing and still runs
    green. Evidence it is already stale: `packages/core/tests/core.spec.ts`
    declares a `PLAN: LaunchPlan` missing the required `engineId`. Recommendation
    for the user, not a task here (repo test-infra scope): add a typecheck pass
    over the test trees. TASK-019 fixes the stale fixture it found.
    Fixed by TASK-019 (2026-12-01): the `PLAN` carries `engineId: 'stub'`
    and the tracking pin's `{ ...PLAN, engineId: 'stub' }` simplified to
    `{ ...PLAN }`. The pins that consume `PLAN` still assert what they mean:
    the contract test's `deploy` override never reads the plan, the base
    `healthCheck`'s `tracked(plan)` read meets an empty map either way, the
    base `stop` finds no handle and no pid either way, and the
    track/tracked/untrack pin keys the map off the same plan object on both
    sides of every read, so `planKey`'s `engineId` read changes no assertion.
    The throwaway test-tree tsc pass (the recommendation above) reported
    126 further pre-existing spec errors after this task's fixture fixes;
    the typecheck script stays the user's test-infra call.
19. (TASK-007) Coverage instruments `packages/*/src` while provider specs reach
    core through the compiled `lib`, so core base behavior exercised only by
    provider specs never registers as covered (`adapter.ts` dipped to 66.66%
    lines while every provider test passed). Binding rule for the rest of
    Phase 3, added to the Verification guidelines below.
20. (TASK-009) No spec pinned Strata's `strata launch --stop` head, before or
    after the base stop landed, so the `stopCommands` gate's true branch had no
    engine-level test. Owner: TASK-010, which adds the Strata binary-plan and
    source-plan stop pair to `packages/providers/tests/strata.spec.ts`.
    Closed by TASK-010 (2026-11-30): the pair pins that the binary plan records
    `strata launch --stop` through the base stop and the source plan records
    nothing.
21. (TASK-009 analysis, recorded by TASK-010) The Hyper-Qwen health drift block
    cannot be fixed by inheritance: a compose engine's deploy runs
    `docker compose up` through `auditRun`, so no long-lived child is ever
    tracked and there is nothing for the early-exit rule to observe. Per
    Questionnaire answer 2 that is the recorded verdict, and the block stays
    skipped with that reasoning in its comment. Landed with TASK-010
    (2026-11-30): Hyper-Qwen's private `healthCheck` deleted onto the base (its
    `tracked(plan)` is always undefined, so the observable behavior is
    identical, 0 diffs in the replay probe), and the parity block's comment now
    carries the verdict.
22. (TASK-012) Dead-branch behavior moved on plan kinds an engine never
    renders: a compose plan on a non-compose engine now fails
    `'<id> renders no compose plan'` where the adapters returned an `ok: true`
    no-op, and a docker plan on an imageless engine now fails
    `'<id> ships no docker image'`. Two spec pins were updated to match. No
    engine renders those kinds, and no production path constructs them. Owner:
    TASK-013, which confirms the service launch path never builds an
    unsupported plan kind and records the check.
    Confirmed and corrected by TASK-013 (2026-11-30). The safety question is
    confirmed for both halves: the service resolves the adapter from the plan
    itself (`packages/service/src/index.ts:732` `launch`, `:1137` `stop`, each
    `engineRegistry.get(plan.engineId)`), and every production plan comes from
    that same adapter's `renderLaunch` (`packages/ui/src/ops/engine.ts:382`
    the Get/Launch route, `:723` the stop route, plus `ops/model.ts:93,123,146`
    and `viewmodels/summary.ts:392`); `packages/service/src` and
    `packages/ui/src` construct no `LaunchPlan` of their own and name no plan
    kind, so a plan kind an adapter does not render is reachable only from a
    spec. The compose half is corrected: TASK-013 replaced that failure with
    the shared up rule, so a compose plan now runs `docker compose up` on
    every engine (the plan kind picks the rule, and the placeholder detail is
    gone); the three pins of the placeholder
    (`packages/core/tests/deploy-process.spec.ts`, and the NInfer and
    `LlamaCppAdapter` pins in `packages/providers/tests/adapters.spec.ts`)
    were updated to the shared line in the same commit. The docker half
    stands unchanged: an imageless engine's docker plan still fails
    `'<id> ships no docker image'`, still unreachable in production.
23. (TASK-012) `plan.argv` semantics unified to stamp-on-difference. HEAD
    differed between always-stamp (NInfer, Basalt) and stamp-only-when-changed;
    the base stamps when `resolveLaunchArgv` changes the token, which the
    384-scenario probe showed value-identical for every engine. Accepted.
24. (TASK-012) Strata's dead `?? 'setup.sh'` argv fallback was dropped with its
    hand-inlined join: `renderLaunch` always names the OS wrapper (`setup.sh`
    or `START-HERE.bat`), so the fallback could not run. Accepted.
25. (TASK-012) `beforeSpawn` receives `BeforeSpawnOptions` (a `DeployOptions`
    plus `onProgress`) rather than bare options, because the pinned
    per-engine progress-phase sequences (NInfer's two download beats, Basalt's
    conditional one) belong to the engine's own step and the base cannot
    synthesize them. This is the threading shape TASK-014 reuses for
    `ensureModelDownloads`.
26. (TASK-013) Finding 17's value cycle grew a second module pair:
    `packages/core/src/adapter.ts:2` now imports `formatLaunchCommand` from
    `launch-command.ts` while `launch-command.ts:1` imports
    `autoRebuildEnabled` from `adapter.ts`. The edge is safe on the same
    grounds (each name is read at call time, never in an initializer), and it
    is the second edge the compose and docker base members add to the
    `adapter.ts` hub. Owner: TASK-017, whose remediation menu (move the log-line
    builders, or the formatters, to a leaf module) now has to cover both pairs.
    Closed by TASK-017 (2026-12-01): `autoRebuildEnabled` moved to
    `deploy-steps.ts`, the module whose gates it prices, so
    `launch-command.ts` depends on `deploy-steps.ts` and on nothing in the
    base but its `LaunchPlan` type. With finding 17's edge gone the core
    module graph runs run-log, deploy-steps, launch-command, adapter in one
    direction: a DAG at runtime, not a call-time-safe cycle any more.
27. (TASK-013) The untyped-test debt of finding 18 now spans 20 fixture methods
    that override a base member which has gone concrete without the `override`
    keyword: `packages/core/tests/deps.spec.ts:128,162` and
    `packages/service/tests/defaults.spec.ts:71,79` and
    `packages/service/tests/local-infer.spec.ts:85,650,681,712,777,804,1233,1253,1368,1750`
    (`healthCheck`) plus `packages/core/tests/deps.spec.ts:136,170`,
    `packages/service/tests/defaults.spec.ts:79`, and
    `packages/service/tests/local-infer.spec.ts:93,732,744,1638` (`stop`). They
    run fine and no gate sees them; they are the first failures a test-tree
    typecheck pass would produce. Owner: TASK-019, which adds the keywords
    alongside the stale `core.spec.ts` `PLAN` fixture.
    Closed by TASK-019 (2026-12-01): the re-grep (a throwaway noEmit tsc
    pass, the finding's own premise made mechanical) found the keyword debt
    at 24 sites, three of them beyond the list above (the `systemDeps`
    declarations at `deps.spec.ts:140` and `local-infer.spec.ts:500` and the
    `parameters` redeclare at `local-infer.spec.ts:140`, which override an
    optional base member and a StubAdapter member respectively) and the
    line numbers as listed at this tree (`deps.spec.ts:128,136,140,162,170`;
    `defaults.spec.ts:71,79`;
    `local-infer.spec.ts:85,93,140,500,650,681,712,732,744,777,804,1233,1253,1368,1619,1638,1750`);
    all 24 carry `override` now and the pass reports 0 TS4114 across
    `packages/{core,service,providers}/tests`.
28. (TASK-013) `packages/core/src/adapter.ts` branch partials at lines 785,
    813, and 823 (inherited from TASK-012's `deployProcessPlan`): the
    `platform !== undefined` false arm inside the acquire request, which is
    unreachable because acquisition only runs when the platform supplied a
    directory, and the `plan.argv ?? []` and `plan.env ?? {}` fallbacks on a
    plan carrying neither. Owner: TASK-019, which adds a synthetic no-argv,
    no-env plan for the last two and records the first as unreachable.
    Closed by TASK-019 (2026-12-01): the `'spawns a bare plan that carries
    no argv and no env'` pin in `packages/core/tests/deploy-process.spec.ts`
    runs the `plan.argv ?? []` and `plan.env ?? {}` fallbacks, and the
    `platform !== undefined` false arm is recorded unreachable by
    construction: it sits behind the `engineDir !== undefined` gate, and
    `engineDir` reads `platform?.engineDirectory`, so a defined directory
    always carries a defined platform. That arm is `adapter.ts`'s single
    remaining branch partial.
29. (TASK-013) `packages/ui/src/ops/engine.ts:110` `applyComposeArgs` stamps
    `plan.composeArgs` from `platform.dockerTag`, the same rule
    `deployComposePlan` now holds, because the stop route receives no
    `platform`. Accepted as load-bearing: removing it needs `composeArgs`
    carried on the stored launch record, a ui-and-service change outside this
    plan's adapter scope. No engine copies involved.
30. (TASK-014) Basalt is the one engine whose download repo comes from
    `basaltDownloadEntry` reading the default model list rather than a keyed
    `modelArtifacts()` map, and it drives the three core download steps directly
    instead of calling `ensureModelDownloads`, because it needs the resolved
    artifact path back to stamp its config. Accepted: the rule is shared, only
    the artifact source differs, and a keyed map would duplicate what the
    default model list already declares.
31. (TASK-014) NInfer still fires the `download` phase unconditionally ahead of
    its chat-template rewrite, so a launch with a local or absent template
    announces a download that never runs. Owner: TASK-018 item 7. Reviewed by
    TASK-018 (2026-12-01): kept, and it stays open as a behavior-change
    candidate outside a behavior-preserving pass. Gating the beat means moving
    the `download` announcement after the template residency decisions inside
    `resolveChatTemplate`, which changes the progress-phase sequence the
    launch record and the card observe. Owner: TASK-019, which records whether
    the plan accepts the beat or schedules the behavior change.
    Recorded by TASK-019 (2026-12-01): the plan accepts the beat as it
    stands; gating it is a behavior change this plan's rules exclude, so it
    is handed to the user as the follow-up TASK-018's verdict describes.
32. (TASK-014) `packages/core/src/models.ts` lines 273 and 395 are uncovered
    (pre-existing, surfaced by the TASK-014 coverage run). Owner: TASK-019,
    alongside the `spec-render.ts` lines finding 14 already lists.
    Closed by TASK-019 (2026-12-01, the lines having shifted to 302 and 424):
    the 424 arm (the `modelCacheEntriesForEngine` switch default) is pinned
    by a new `models.spec.ts` case; the 302 verdict is recorded instead of
    contorted. That line is the `hubCacheSnapshotFilePath` `statSync` catch,
    a mid-scan race guard: `existsSync` saw the file inside the snapshot
    directory, and no deterministic filesystem state makes that directory
    unstattable while its child is present, so the catch answers only a
    concurrent deletion and keeps no synthetic case.
33. (TASK-015) The base config-file write is a `deployProcessPlan` step, so a
    docker or compose plan that carried a `configFile` would never land it.
    Unreachable today: Basalt is the only engine that renders a `configFile`
    and it renders process plans only. Owner: TASK-017, which decides whether
    the write belongs in a shared step every deploy branch runs or the
    process-only placement is recorded as the contract. Ratified process-only
    by TASK-017 (2026-12-01): the file exists to be read through the launched
    process's own flag, a docker plan carries its settings in argv and env and
    mounts nothing from the plugin config cache, and a compose plan carries
    them in the compose file and its `.env`, so a dispatcher-level write would
    land a file no container can see. `packages/core/tests/config-file.spec.ts`
    pins the contract (a docker plan and a compose plan carrying a `configFile`
    run their own rule and no `writeFile`).
34. (TASK-016) `packages/service/src/index.ts:523`, `:604`, and `:1726` call
    `adapter.launchSignature?.(...)`. The member became concrete in TASK-016, so
    the optional call is redundant (the `undefined` it guards is now a real
    return value meaning "this engine leaves no host process"). Owner: TASK-019,
    which may drop the three marks or leave them as a no-op.
    Closed by TASK-019 (2026-12-01): the three marks are dropped to plain
    calls and the `undefined` handling is untouched (the
    `!== undefined` reads and the `| undefined` array stay); every gate
    passed unchanged, confirming the no-op. No gate disagreed, so nothing
    was reverted.
35. (TASK-017 review) Drift row 15 said "eleven copies" of the health-URL
    spelling while listing ten sites, and ten is what the tree holds; the row
    now reads ten. Related stale prose for TASK-018: NInfer's, llama.cpp's, and
    Infernix's `beforeSpawn` doc comments still call their argv resolution a
    no-op "because the OS binary functions return bare names", which was true
    before TASK-012 generalized the rule and is a per-engine claim the base now
    owns. Fixed by TASK-018 (2026-12-01): the twelve OS binary functions the
    prose names are deleted (item 1), llama.cpp's and Infernix's `beforeSpawn`
    docs now ground the no-op in the profile binary being a bare name the base
    `resolveProcessArgv` rule resolves, and NInfer's doc carries no such claim.
36. (TASK-018) `packages/core/src/models.ts` `modelEntriesForEngine` and
    `modelCacheEntriesForEngine` switch on engine ids with per-engine file
    extension tables, so core holds engine-specific data. Pre-existing and
    outside every task's item list. Recorded for the user: the same
    `isLocalArtifactName` list TASK-018 added is now the second home for those
    extensions, so a future pass should have the engine declare one list and
    have both readers consume it. No task owns it in this plan.



Drift rows 14-18 map as follows: the `withLogs` closure goes to TASK-012; the
health-URL spelling and the docker argv plus `${engineId}-${port}`
container-name rule go to TASK-018 items 3, 4, and 8; the artifact
fallback-for-unknown-key copies go to TASK-018 item 2. Row 16 splits: its
deploy half (the presence check, the gated `hf download`, and the artifact path)
went to TASK-012 and TASK-014, and its `renderLaunch` half (the
`hubCacheSnapshotFilePath(...) ?? file` triple and the local-file model-key
rule that decide which path a flag names) is reassigned to TASK-018 item 6.
NInfer's remaining unconditional `download` beat ahead of its chat-template
rewrite is TASK-018 item 7.

## Phase 2 refactor notes (TASK-006, 2026-11-30)

Review scope: the three Phase 2 commits `d63a365`, `dba5b17`, `c9b9403`;
the two new core modules, the trimmed `packages/providers/src/adapters.ts`,
the two barrels, and the moved specs.

- **Multiple Sources of Truth** - resolved. The target-gate rule and the
  `config[spec.key] ?? spec.defaultValue` read existed as inline prose twice
  and three times across `flagsFromSpecs`, `envFromSpecs`, and
  `configFileFromSpecs`. They now have one home each in `spec-render.ts`: the
  private `deploysToTarget` (flags/env gate, with the absent-`deploy`
  fallback) and the private `specConfigValue`. `configFileFromSpecs` keeps
  its own target handling because its gate differs (an absent `deploy` feeds
  the file with nothing, and a co-declared `cli` target vetoes the write) and
  it needs the matched target's `block`/`key`. `deployTargets` stays the
  module's only read of the declaration. Observation kept as-is: the config
  arm of `ParameterDeploy` carries a `format` field that nothing reads (the
  renderer takes format as its own argument). Pre-existing at move time;
  TASK-015 (base config-file support) should decide whether the declared
  format wins or the field goes.
- **Duplicate Code** - resolved with the same fix: flags and env now differ
  only in their spelling accessor (`toArgv`/`toEnv`) and target name. The
  `legacyFlags`/`legacyEnv` reference bodies in the spec are deliberate
  migration witnesses, not production duplication, and moved to providers
  with their tests. Strata's inline poll loop still duplicates `pollHealth`'s
  fetch/200/delay/cap/hasExited rules: pre-existing drift row 8, already owned
  by TASK-010; the move preserved it unchanged.
- **Bloaters** - partially resolved. `createNodeLifecycleHost` was the only
  bloater found. Its spawn exit-settle contract (once-only settle over
  error/exit/close, late-listener immediate fire, the `hasExited` state read)
  is a concept with a name: extracted to the module-private
  `watchProcessExit(child, onSpawnError)`; `spawn` shrinks to its node wiring
  and folds the spawn-error detail into its log accumulator through the
  callback. The run/runStream sudo-guard prologue and epilogue (~12 lines
  each: probe arm, `timedOut()` override, `finally` disarm) are kept: every
  extraction shape only moves lines behind an inverted callback seam (the
  command body must hand its child back for the deadline's kill) and the two
  bodies differ where it matters (exec direct-signal versus detached group
  spawn). TASK-007+ revisits this with real base state.
- **Data Clumps** - premature, recorded. The `host` + `log` (+ `options` /
  `plan` + `handle`) reads repeat across `auditRun`, `stopProcessPlan`, and
  `pollHealth`, but the clump's natural home is the base deploy dispatcher's
  adapter state that TASK-011 onward builds; a context type now would churn
  six adapters' call sites to name a shape Phase 3 will reshape anyway.
  Phase 3 shows the shape.
- **Shotgun Edits** - none found. Each Phase 2 commit is one cohesive move
  (module + import sites + the matching emit + the moved spec); no singular
  change scattered across unrelated files.
- **Feature Envy** - none found. `auditRun` and `logHealthPoll` exist to
  bridge `LifecycleHost` and the log sink, so touching those collaborators
  is their job; the engine adapters reading core's renderers is the intended
  seam. No method manipulates a foreign object more than its own module's
  data beyond the documented bridges.
- **Magic Numbers** - verified, no change. `COMMAND_DETAIL_TAIL` (run and
  runStream tails), `STREAM_OUTPUT_HIGH_WATER`/`STREAM_OUTPUT_TAIL`
  (runStream trim), `SUDO_PROBE_TIMEOUT_MS` (`sudoProbeCached`),
  `RUN_TIMEOUT_MS` (run), and `RUN_ABORT_GRACE_MS` (`signalChild`) each still
  sit beside their only consumer in `adapters.ts`;
  `HEALTH_POLL_DEFAULT_MS`/`HEALTH_POLL_MAX_ATTEMPTS` sit with `pollHealth`
  in `deploy-steps.ts`, which is also where Strata reads them from.
- **Overengineering** - resolved. The providers barrel's six pass-through
  rows (`customArgEnv`, `customArgFlags`, `envFromSpecs`, `flagsFromSpecs`,
  `pollHealth`, `resolveLaunchArgv` re-exported from core) had zero
  importers repo-wide (every adapter imports the core names directly); they
  were exactly the shims Questionnaire answer 4 rules out, so they are
  deleted. `deployTargets` left the core barrel too: spec-render owns it
  alone now (module export for its own spec pin, no barrel row). No exported
  one-line helper exists only to be re-exported.

**Finding 8 closed.** `packages/core/tests/spec-render.spec.ts` imports no
engine data anymore: the NInfer and Hyper-Qwen spellings it pinned are
re-covered on synthetic `flagSurface`/`envSurface` fixtures (config value,
spec default, falsy-default and numeric-default rendering), and five
engine-surface pins (NInfer flags, llama.cpp flags, Hyper-Qwen env, the
legacy toArgv-presence comparison over ninfer/llamacpp/infernix/strata, and
the legacy toEnv-presence comparison over hyperqwen) moved verbatim in intent
to the new `packages/providers/tests/spec-render-pins.spec.ts`. Test
reconciliation: core spec 25 to 22, new providers spec 5, suite 1818 to 1820
passed (+2 because the two surface pins that the core rewrite keeps as
fixtures also exist as engine-data pins in providers). The
`dsh-plugin-local-infer/providers` test-time core-to-providers edge is gone.

**Behavior-preservation proof.** The three renderers' bodies changed, so the
plan's replay probe ran the pre-change compiled `spec-render.js` (git HEAD)
against the new one over 298 cases (all seven engine surfaces plus a
synthetic surface crossing every target combination, missing/default/null/
false/zero values, toConfig null-vs-spelled, block/`[]`-block/no-block, all
three formats): 0 diffs. The `spawn` extraction got its own probe over the
pre-change compiled `adapters.js` versus new, 8 scenario groups of real child
processes (clean exit 3 with early/late onExit reads, handle kill signal
settle, missing-binary spawn error, empty argv, throwing listener, dual-pipe
drain, plus run/runStream/debug-logger sanity samples): 0 diffs (2 runs),
raw wall elapsed old 153.7 ms versus new 169.5 ms for the full scenario
suite. All four probe files deleted before the commit; `git status
--porcelain` is empty after the final `pnpm build`.

**Gates at TASK-006 close** (`pnpm build` exit 0, verify-emit 616 artifacts;
`pnpm test` 94 files, 1820 passed, 7 skipped; `pnpm test:coverage` clears the
`vitest.config.ts` thresholds, all-files rollup statements 95.53 / branches
85.64 / functions 95.43 / lines 96.15; `pnpm lint` clean). Note: the only
package-public-surface change is the providers barrel shim deletion; no
in-repo code imports those six names from providers.

## Phase 3 refactor notes (TASK-012, 2026-11-30)

The `deploy` dispatcher, `deployProcessPlan`, and the acquirer seam landed
per Questionnaire answer 1: core declares `EngineAcquireRequest`,
`EngineAcquireResult`, and `EngineAcquirer`; `EngineAdapter`'s constructor
takes the acquirer as an optional collaborator and the base process deploy
calls it; every adapter constructor keeps the default `syncEngineForDeploy`.
`packages/providers/src/acquire.ts`'s `EngineDeploySync` is now a re-exported
alias of the core result type (one declaration of the shape).

`beforeSpawn` takes a `BeforeSpawnOptions` (`DeployOptions` plus the
`onProgress` callback) rather than the bare `DeployOptions` the task file
sketched. Rationale: the pinned progress-phase sequences (adapters.spec.ts
NInfer `download, download`; Basalt fires `download` only when the artifact
is absent) mean the base cannot synthesize the adapter's phases and the
adapters cannot reach a bare-options hook's caller. TASK-014's
`ensureModelDownloads(plan, options)` reads its progress the same way, so
the shape is consistent.

Three recorded behavior unifications:

1. Strata's `plan.argv` is now stamped with the resolved wrapper path (the
   re-link fix finding 1 names; the launch record and spawn now agree).
2. Every process spawn runs through `resolveLaunchArgv`. Observable argv is
   unchanged for llama.cpp, Infernix, Basalt, and NInfer today (their OS
   binaries are bare PATH names or already-relative build paths the same
   rule joined); the probe's relative-binary witness scenarios show the
   intended joins. Basalt keeps the default policy (`launchBinaryInCheckout`
   false): its argv[0] carries a separator and the default rule already
   joined it at HEAD.
3. Dead branch: a compose plan on a non-compose engine now fails
   `<id> renders no compose plan` through the dispatcher instead of the
   adapters' `ok: true` no-op. No engine renders a compose plan except
   Hyper-Qwen, which still owns its compose `deploy`; the two spec pins of
   the dead branch (NInfer, llama.cpp) were updated to the new result.
   Similarly an unimplemented docker plan on a docker-less engine fails
   `<id> ships no docker image` (no pins found; unreachable in production).

Strata's dropped `?? 'setup.sh'` fallback: `renderLaunch` always names the
OS wrapper (strataLinux.ts `setup.sh`, strataWindows.ts `START-HERE.bat`),
so the fallback was dead; recorded, no behavior change.

**Behavior-preservation proof.** The replay probe ran the pre-change
compiled adapters (git HEAD `lib/`, HEAD acquire) against the migrated ones
over 384 scenarios (NInfer, llama.cpp, Infernix, Basalt rendered plans plus
Strata source and binary plans, os linux/windows, engineDirectory present
and absent, autoRebuild undefined/on/off, sync-fail, download-fail, behind
yes/no), comparing the host call sequence, progress phases, log lines,
result objects, config-file content, and final `plan.argv`: 0 diffs for the
four engines and the Strata binary plan; all 48 diffs sit in the three
witness families (strata-source wrapper join, llamacpp-relative,
infernix-relative) and each is exactly the intended join plus stamp. Raw
wall elapsed (deploy calls only): old 3.5 ms versus new 3.1 ms. Probe files
deleted before the commit.

Test reconciliation: new core spec `deploy-process.spec.ts` (15 tests, each
red on the pre-change base with "deploy is not a function", green after)
pins the dispatcher, the sync gate matrix, the failed-acquire short circuit
carrying logs, `withLogs` on later failures, hook ordering and phases, argv
stamping, and the `requiresEngineDirectory` gate. Spec fixtures that
subclass `EngineAdapter` gained `override` on their `deploy` methods (the
base deploy is concrete now; 16 fixtures across core, service specs).
Parity skips: 6 to 4 (llamacpp and infernix drift blocks un-skipped
unchanged; strata drift rewritten with the verdict, the row-8 precedent).
Suite: 95 files, 1851 passed, 4 skipped.

## Phase 3 refactor notes (TASK-013, 2026-11-30)

The compose lifecycle landed on the base as two members plus a stop head and a
dispatcher change: `deployComposePlan(plan, platform, onProgress, options)`
(the dockerTag stamp, the `formatLaunchCommand` line with its Auto Rebuild
`--pull` rule, the rebuild-gated 'build' phase, the `auditRun` up, and the
handle-less result), `composeDownCommand(plan)` (the plan's compose-argument
tokens, or the `--profile <profile>` fallback, over the compose-file default),
and the `stop` head that runs that line for a `plan.kind === 'compose'` plan
and then continues into the tracked-handle kill and the `stopProcessPlan` tail
(finding 7's order, so a compose plan carrying a pid gets both signals). The
dispatcher now hands `platform` to the compose rule. Hyper-Qwen deletes both
`deploy` and `stop` and keeps `renderLaunch`, `parameters`, `modelRef`,
`launchSignature`, its `profile` data, and its constructor: 90 source lines,
under the task file's ~120 ceiling. A new compose engine declares `defaultPort`
and `renderLaunch` only.

Recorded behavior change: the compose half of TASK-012's dead-branch failure is
gone (finding 22's correction). The placeholder's
`'<id> renders no compose plan'` result became the shared up rule, so the plan
kind alone picks the compose branch on every engine, and the three pins of the
placeholder were updated in the same commit. No Hyper-Qwen behavior moved (the
probe below); the row-8 health block's permanent-skip verdict (finding 21)
stands and its comment now names `deployComposePlan` as the compose up's home.
Finding 26 records the new `adapter.ts` to `launch-command.ts` cycle edge.

**Behavior-preservation proof.** The replay probe ran the HEAD compiled
Hyper-Qwen (its own `deploy` and `stop`) against the new one (both from the
base) over the 216-scenario compose matrix (Auto Rebuild on/off/absent,
dockerTag set/absent, composeArgs set/empty/absent, composeFile set/absent,
profile set/absent, up ok / fail-with-detail / fail-bare), each scenario
driving a deploy and then a stop through one recording stub host and comparing
the host call sequence, the progress phases, the `$ <command>` log lines, the
result objects, and the stamped `plan.composeArgs`: 0 diffs, raw wall 5.85 ms
for the 216-scenario pass over both sides. Both probe files (the script and the
HEAD emit written beside its siblings) were deleted before the commit.

Test reconciliation: new core spec `packages/core/tests/deploy-compose.spec.ts`
(16 tests, 15 of them red before the implementation) pins the dockerTag stamp,
the `--pull always` and `--pull missing` lines and the card-arguments line
through the real formatter, the build phase gated on Auto Rebuild, the failed-up
detail with its `unknown` fallback, the no-command guard, the
`composeDownCommand` fallbacks (absent, empty, and whitespace composeArgs, an
absent composeFile, an explicit profile), and the base stop's compose head
before the handle kill and the pid tail. Parity skips 4 to 3 (the row-9 stop
block un-skipped and passed unchanged); the row-8 health block and the strata
block stay skipped with their recorded verdicts. Suite: 96 files, 1868 passed,
3 skipped.

**Gates at TASK-013 close** (`pnpm build` exit 0, verify-emit 616 artifacts;
`pnpm test` green; `pnpm lint` clean;
`pnpm test:coverage` clears the `vitest.config.ts` thresholds, all-files rollup
statements 95.61 / branches 86.20 / functions 95.51 / lines 96.21;
`packages/core/src/adapter.ts` 100/96.66/100/100, its three remaining branch
partials (785, 813, 823) the pre-existing `deployProcessPlan` ones from
TASK-012, up from 95.71 branches). Tracked `lib` emit lands with the `src`
changes; `git status --porcelain` is empty after the final `pnpm build`.

## TASK-014 findings (base model-artifact download)

**The download rule now lives once in core.** `modelDownloadEntry`,
`downloadModelArtifact`, and `modelArtifactFilePath` in
`packages/core/src/deploy-steps.ts` build the one `DefaultModel` entry (the
multi-file whole-repo rule and the Infernix n-gram-volume comment moved with
it), run the gated audited `hf download` with the shared
`model download failed: <detail ?? unknown>` result, and resolve the concrete
artifact path (hub-cache snapshot versus flat join, `null` when no snapshot
holds the file). `EngineAdapter` gained `modelArtifacts()` (default `undefined`)
and `ensureModelDownloads(plan, options)`: the local-file rule (no map or an
unmapped `plan.modelId` launches with zero host calls), the
`modelDownloadTarget` + `modelDownloadEntry` + `modelArtifactPresent`
short-circuit, and `downloadModelArtifact`. Core reads the artifact maps only
through the hook; the `*_MODEL_ARTIFACTS` constants stayed in providers and no
engine-id-keyed registry was created. `ModelArtifactRef` is satisfied
structurally by all three shipped maps (NInfer and llama.cpp omit `files`;
Infernix carries it) with no widening. NInfer, llama.cpp, and Infernix delete
their `downloadModel` and declare `modelArtifacts()`; Basalt deletes
`ensureModelArtifact` and calls the three steps plus `modelArtifactFilePath`
directly, keeping its config stamp and the byte-identical
`model artifact missing: <file> (no hub-cache snapshot after download)` detail.

**Step 3 decision: the download beat is unified to the accurate placement.**
Evidence from every consumer of the launch progress phases: the card treats
`download` as a button label only. `packages/client/src/machine/launch.ts:231`
(`case 'step'`) sets the reported phase directly with no ordering constraint
and no consumer requires a `download` entry; the health deadline
(`LAUNCH_HEALTH_DEADLINE_MS`, armed only for the `launch` step) and the sudo
deadline do not read `download`; `packages/client/src/store/providers.ts:422`
and `:425` special-case only `build` (log separator) and `launch` (arm
deadline), never `download`; `packages/service/src/index.ts:766` threads
`onProgress` to `deploy` unchanged and the service itself fires only `launch`
(`:812`). So the phase is a label, and per questionnaire answer 2 (unify to the
shared flow by default) all four engines now fire `onProgress?.('download')`
only when a download actually runs, which was Basalt's rule and moves NInfer,
llama.cpp, and Infernix. This is the task's single deliberate behavior change;
its only observable effect is that a launch whose artifact is already present
(or an unmapped local model key) no longer announces a `download` step. NInfer
keeps its separate unconditional pre-chat-template beat (a different step, not
a model-artifact download, and out of this rule); the two existing NInfer phase
pins (`packages/providers/tests/adapters.spec.ts:595` and `:713`) exercise a
model download that actually runs and so passed unchanged. The new
`packages/core/tests/model-download.spec.ts` pins the accurate rule directly
(present and no-map cases: no `download` phase; a real download: exactly one).

**Behavior-preservation proof.** The replay probe ran the HEAD compiled
adapters against the migrated ones over the download-shape matrix (NInfer,
llama.cpp, Infernix, Basalt: known and unknown model key, present and absent
artifact, default and overridden `modelDirectory`, download ok / fail-with-
detail / fail-bare, Infernix multi-file present and absent, the blobs-only
cache, NInfer's chat-template present and download, Basalt's snapshot-missing
failure and default-repo `.basalt` fallback), comparing the recorded host call
sequence, progress phases, result objects, and stamped config writes: 0 diffs
in host calls, results, and argv stamps; 12 diffs, every one a removed
`download` phase in the present/absent-download cases above (the recorded
unification). Both probe files were deleted before the commit.

Test reconciliation: new core spec `packages/core/tests/model-download.spec.ts`
(18 tests, all red before the implementation, the module's members not yet
exported) pins the entry builder (single, multi-file drop-`file`, one-file
`files` list), `downloadModelArtifact` exact command and shared detail with its
`unknown` fallback, `ensureModelDownloads` (local-file zero-calls including an
engine that declares no map, present skip, absent single download with the
exact `hf download`, multi-file whole-repo, hub-cache layout absent/present,
fail-before-spawn), and `modelArtifactFilePath` (snapshot, flat join, null,
whole-repo snapshot directory, flat null). No spec fixture subclasses
`EngineAdapter` in a way the new members break, and no provider spec reached
into the deleted `downloadModel`/`ensureModelArtifact` bodies, so no fixture
needed changes; the parity spec ran unchanged with its 3 skips. Suite: 97 files,
1886 passed, 3 skipped.

**Gates at TASK-014 close** (`pnpm build` exit 0, verify-emit 616 artifacts;
`pnpm test` green; `pnpm lint` clean; `pnpm test:coverage` clears the
`vitest.config.ts` thresholds, all-files rollup statements 95.69 / branches
86.46 / functions 95.52 / lines 96.23; `packages/core/src/adapter.ts`
100/97/100/100 with its three remaining branch partials the pre-existing
`deployProcessPlan` ones (lines shifted from TASK-012/013), up from 96.66
branches; `packages/core/src/deploy-steps.ts` 100/100/100/100;
`packages/core/src/models.ts` 98.01/95.94/100/97.8, its uncovered lines 273 and
395 pre-existing; `packages/core/src/hf-cache.ts` unchanged at 100/100/100/100).
Tracked `lib` emit lands with the `src` changes; `git status --porcelain` is
empty after the final `pnpm build`.

## TASK-015 findings (base config-file support)

**The config-file rule now lives once in core.** `EngineAdapter` gained five
members: `configFileName()` (default `undefined`: an engine that carries every
setting in argv or env declares no file and the base renders and writes
nothing), `configFormat()` (default `'json'`), `configFilePath()` (the one home
of the `engineConfigFilePath(this.id, name)` path rule),
`configFileContent(config)` (the one home of the
`configFileFromSpecs(this.parameters(), config, format)` spec-driven render),
and `renderConfigFile(config)` (the `LaunchPlan['configFile']` pair,
`undefined` without a declared name). `deployProcessPlan` lands
`plan.configFile` after `beforeSpawn` (an engine stamp inside the hook, like
Basalt's model path, rides into the written bytes) and before the argv
resolution and the spawn, and a host without `writeFile` fails
`the host cannot write the config file` through `withLogs` (Questionnaire
answer 3: no adapter calls the write step itself). Basalt deletes its private
`writeConfigFile`, the inline `engineConfigFilePath` composition, and the
hand-built plan pair; it declares `configFileName`/`configFormat`, overrides
`configFileContent` with its v2-envelope wrap of the block map, keeps the
`configContentWithModelPath` stamp in `beforeSpawn`, and takes its plan entry
from `renderConfigFile`. The entry's `as NonNullable<LaunchPlan['configFile']>`
cast records that the always-declared name makes the base render total:
narrowing the override, a guard-throw on the impossible branch, and re-deriving
the path all either duplicate the presence fact or add a dead branch (the
finding 24 house rule against dead fallbacks). NInfer, llama.cpp, Infernix,
Strata, and Hyper-Qwen declare nothing, render no `configFile`, and take no
write.

**Finding 13 closed: the spec's declared format is deleted.** `ParameterDeploy`'s
`config` arm lost its unread `format` field, and the Basalt data rows, the
`parameter.spec.ts` and `spec-render.spec.ts` fixtures, and the `basalt.spec.ts`
deploy pins went with it; the adapter's `configFormat` is the format's one
source. `LifecycleHost.writeFile`'s doc comment still promised "skips the write
without failing", false at HEAD already (Basalt failed the deploy); corrected
with the rule's move.

**Behavior-preservation proof.** The replay probe ran the HEAD compiled Basalt
against the migrated one over the 24-scenario config matrix (default and edited
config, hub-cache and overridden model directory, artifact present,
absent-downloaded, and missing-after-download, host with and without
`writeFile`), comparing the rendered `plan.configFile` bytes, the ordered host
call sequence, the result objects, and the post-deploy plan: the two JSON
documents diffed byte-identical, 0 diffs. Both probe files deleted before the
commit.

Test reconciliation: new core spec `packages/core/tests/config-file.spec.ts`
(9 tests, all red before the implementation) pins the undefined render without
a declared name, the id+name path composition, the spec-surface content
honoring the declared json and yaml formats, the path+content pair, the write
landing after `beforeSpawn` carrying the hook's stamped bytes and before the
spawn, the exact host-cannot-write detail with and without build logs, and the
no-write for a plan carrying no config file (plus the plan-driven, not
declaration-driven, write). No spec fixture subclasses `EngineAdapter` in a way
the new members break, so no `override` keywords were owed this task; the
parity spec ran unchanged with its 3 skips. Suite: 98 files, 1895 passed,
3 skipped.

**Gates at TASK-015 close** (`pnpm build` exit 0, verify-emit 616 artifacts;
`pnpm test` green; `pnpm lint` clean; `pnpm test:coverage` clears the
`vitest.config.ts` thresholds, all-files rollup statements 95.73 / branches
86.54 / functions 95.47 / lines 96.26; `packages/core/src/adapter.ts`
100/97.22/100/100, its three branch partials (lines shifted to 914, 953, 963)
still the pre-existing `deployProcessPlan` ones finding 28 owns, up from 97
branches; `packages/core/src/spec-render.ts` and `packages/core/src/parameter.ts`
unchanged coverage-wise). Tracked `lib` emit lands with the `src` changes;
`git status --porcelain` is empty after the final `pnpm build`.

## TASK-016 findings (base launch-signature derivation)

**The signature rule now lives once in core.** The `launchSignature` member is
concrete on `EngineAdapter`: it reads `signatureBinary(config)`, returns
`undefined` when the engine declares no marker (the declarative form of "this
engine leaves no host process", so the documented optionality survives the
concrete base), and otherwise returns
`{ binary, port: this.port(config), ...signatureExtras(config) }`.
`signatureBinary` (default `undefined`) implements the docker-arm rule beside
`dockerImage`: the resolved docker build mode yields the declared image, every
other mode yields the engine's declared marker. `signatureExtras` (default
`{}`) merges the engine-specific fields. All six hand-written
`launchSignature` bodies are deleted: NInfer, llama.cpp, and Strata keep the
one-line `super.signatureBinary(config) ?? '<marker>'` (ninfer-serve,
llama-server, strata) and inherit the image arm; Infernix
('infernix-serve'), Basalt ('basalt'), and Hyper-Qwen ('docker compose')
return their markers directly. Hyper-Qwen declares no `dockerImage`, so the
base docker arm never fires for it and its literal stays correct. Basalt's
extras are `{ portInArgv: false }` and Hyper-Qwen's are
`{ envKeys: Object.keys(envFromSpecs(HYPERQWEN_PARAMETERS, config)) }`, each
with its reserve-probe explanation moved onto the extras override. The public
callable shape is unchanged: `packages/service/src/index.ts:523`, `:604`, and
`:1726` call `adapter.launchSignature?.(...)`; with the member now a concrete
class method the `?.` guards are redundant (not wrong), so the service is
untouched and any engine reading of the optionality is now the
`signatureBinary` declaration.

**Behavior-preservation proof.** The replay probe ran the HEAD compiled
adapters against the migrated ones over the 58-scenario config matrix (all six
engines across empty config, explicit port, the docker/local/binary buildMode
strings through each engine's own supports gate, an unsupported buildMode
string, and mode+port combinations; Hyper-Qwen additionally with and without
env-bearing parameter surfaces, including the conditional MAX_LEN and
VLLM_API_KEY env keys), comparing the returned signature objects byte-for-byte
including JSON key order: 0 diffs. Both probe files were deleted before the
commit.

Test reconciliation: new core spec `packages/core/tests/launch-signature.spec.ts`
(9 tests, all red before the implementation with "launchSignature is not a
function") pins the docker build mode yielding the declared image with the
resolved port, the local build mode yielding the declared marker, a
no-marker engine returning undefined (also for a docker config on an engine
with no image), the image arm working for an engine that declares no local
marker, extras merging without clobbering binary or port (with the
`?? marker` fallback for a declared docker mode and no image), and the
Basalt-style `portInArgv: false` and Hyper-Qwen-style `envKeys` shapes.
Fixture sweep per the TASK-007 rule: the six `launchSignature` fixture
overrides in `packages/service/tests/local-infer.spec.ts` gained `override`
(the engine-death-watching one already had it); the per-engine marker pins
(`packages/providers/tests/adapters.spec.ts`, `basalt.spec.ts`) passed
unchanged, one spec case per engine standing. Parity skips stayed at 3.
Suite: 99 files, 1904 passed, 3 skipped.

**Gates at TASK-016 close** (`pnpm build` exit 0, verify-emit 616 artifacts;
`pnpm test` green; `pnpm lint` clean; `pnpm test:coverage` clears the
`vitest.config.ts` thresholds, all-files rollup statements 95.73 / branches
86.54 / functions 95.48 / lines 96.26; `packages/core/src/adapter.ts`
100/97.34/100/100, branches up from 97.22, its three branch partials (lines
shifted to 950, 989, 999) still the pre-existing `deployProcessPlan` ones
finding 28 owns). Tracked `lib` emit lands with the `src` changes; `git status
--porcelain` is empty after the final `pnpm build`.

## Phase 3 refactor notes (TASK-017, 2026-12-01)

Review scope: the ten base-build-out commits `dde7cbf`, `1119742`, `a5ad27d`,
`981cffa`, `c5b554e`, `5fcbf72`, `5c45ece`, `cdaf3b9`, `bd29f2d`, `ac709bf`
(the interleaved `docs(plan):` commits excluded): `packages/core/src/adapter.ts`,
`deploy-steps.ts`, `launch-command.ts`, the core barrel, the six
`packages/providers/src/engines/*/*Adapter.ts`, and the specs that pin them.

**Findings 17 and 26 closed: the core module graph is a DAG.** Two leaf
extractions and one formatter move retire both value-cycle edges.

1. New `packages/core/src/run-log.ts` (49 lines, zero imports) holds
   `COMMAND_LOG_PREFIX`, `commandLogLine`, `URL_LOG_PREFIX`, and `urlLogLine`:
   the two run-log audit rules. `deploy-steps.ts` reads the markers there, so
   it no longer imports the adapter base (finding 17's back edge).
2. `autoRebuildEnabled` moved from `adapter.ts` to `deploy-steps.ts`, the
   module whose gates it prices (the docker pull, the compose `--pull` mode,
   the checkout acquisition). `launch-command.ts` reads it there
   (finding 26's edge).
3. The compose down line moved to its up-line twin: `launch-command.ts`
   exports `formatComposeDownCommand` over the same tokens the up line uses,
   and the base `stop` only calls it, so the compose line rules have one home
   outside the base.

The runtime edges now run one way: run-log, then deploy-steps, then
launch-command, then adapter. `deploy-steps.ts` and `launch-command.ts` still
name the base's types, but through `import type`, erased at emit. The
call-time-safety argument the two findings recorded stays true; it is now
structural instead of a discipline every future base member has to remember.
The core barrel's export names are unchanged; five rows changed source module
(the four markers and `autoRebuildEnabled`) and three names joined the barrel
(`formatComposeDownCommand`, `COMPOSE_DEFAULT_FILE`, `COMPOSE_DEFAULT_PROFILE`).

**Finding 33 closed: the config-file write is the process deploy's, by
contract.** The file exists to be read through the launched process's own flag
(Basalt's `--config`). A docker plan carries its settings in argv and env and
mounts nothing from the plugin config cache, and a compose plan carries them in
the compose file and its `.env`, so a dispatcher-level write would land a host
file no container can see. The `config-file.spec.ts` block `'the config-file
write belongs to the process deploy alone'` pins it: a docker plan and a
compose plan carrying a `configFile` run their own branch's host calls and never
reach `writeFile`.

**Multiple Sources of Truth, resolved in scope.** The compose up line and the
compose down line each carried their own split of `plan.composeArgs`, their own
`--profile <profile ?? 'single'>` fallback, and their own
`composeFile ?? 'docker-compose.yml'` fallback, and the Hyper-Qwen `renderLaunch`
carried the same two defaults a third time. `launch-command.ts` now holds one
private `composeInvocation` (the shared `docker compose -f <file> <selection>`
tokens plus the card-arguments arm flag) feeding both formatters, and
`COMPOSE_DEFAULT_FILE` and `COMPOSE_DEFAULT_PROFILE` name the defaults the
adapter's `renderLaunch` fallbacks read. After the merge each of these has one
home: the Auto Rebuild gate, the two audit-line markers, the compose file and
profile defaults, the compose token rule, and the down line. No second source
survives in the ten commits' touched files.

**Duplicate Code, resolved, with one kept.** The compose pair above is the
resolved case, together with Basalt's `configFormat` override (an override
returning the base's own `'json'` default: deleted, one fewer no-op). Kept:
Strata's inline health loop (finding 4's leftover). Unifying it onto
`pollHealth` is a behavior change in both directions: its early-exit result
carries `status: last.status` and its 200 result carries `state: 'ready'`,
where the shared poll returns neither, and its after-loop downloading verdict
needs a per-attempt `strataPreReadyState` read of the tracked output that
`pollHealth` has no seam for. Widening the shared loop would change the other
five engines' results or add a hook with a single consumer. The parts both
loops share already: `logHealthPoll`, `HEALTH_POLL_DEFAULT_MS`,
`HEALTH_POLL_MAX_ATTEMPTS`, `delay`, and the pre-fetch state-read rule.

**Bloaters: `adapter.ts` stays one class.** It is 1,005 lines (from 1,066):
393 lines of shared vocabulary (the `LaunchPlan`, `LifecycleHost`,
`DeployOptions`, progress, and result declarations the whole repo imports,
which the extractions trimmed) and a 612-line `EngineAdapter` whose 42 members
each hold one rule. Every *mechanic* it sequences already lives in a module
(`deploy-steps.ts` 400, `launch-command.ts` 87, `run-log.ts` 49,
`spec-render.ts`, `models.ts`). What is left on the class is ordering over
adapter-owned state (`host`, `children`, `acquire`, `id`, and the policy
flags). A `DeploySteps`/`HealthPoll`/`ConfigFile` collaborator would take that
state as its first parameters on every call, which is the Data Clump the Phase
2 notes postponed re-spelled as `this`-passing, and it would put a second
surface over rules that already have one. The three moves this task did make
all passed the test that separates them: none of the three reads adapter
state.

**Data Clumps: the `(plan, platform, onProgress, options)` threading kept.**
The full four-parameter shape appears at three base members (`deploy`,
`deployComposePlan`, `deployProcessPlan`); the docker rule takes
`(plan, onProgress, options)` because the pull reads no platform, the pre-spawn
hooks take `BeforeSpawnOptions` (options plus the progress sink), and the one
collaborator that wanted the whole clump already has a named context type:
`EngineAcquireRequest`, which carries platform, options, os, and onProgress. A
`DeployContext` would duplicate that type or bundle the same fields twice, and
the public `deploy(plan, platform, onProgress, options)` shape is fixed by the
public-surface rule, so the outermost call site could not take the context
anyway. Revisit in TASK-019 only if a fourth member needs the full clump.

**Overengineering: two seams collapsed, the rest enumerated.** Removed:
`EngineAdapter.composeDownCommand` (one caller, no override, body duplicating
the up line's rule) and Basalt's `configFormat` override. Kept, each with its
reason: `configFileName`, `configFormat`, `defaultPort`, `defaultBuildMode`,
`requiresEngineDirectory`, and `launchBinaryInCheckout` are engine data
declarations whose defaults are the shared value; `configFileContent` (one
caller, one override) is the content-shape seam that keeps Basalt from
re-composing the path and pair; `stopCommands` (one caller, one override) is
the declaration that keeps Strata from owning a second `stop` body;
`resolveProcessArgv` (one caller, no override) is where the shared
`resolveLaunchArgv` rule binds the engine's `launchBinaryInCheckout` policy;
the one-line `planKey`, `track`, `tracked`, and `untrack` are the children-map
rule the base and the adapters share. None of them is a pass-through.

**Leftover per-engine copies of base rules: none new.** Grepping every base
member name under `packages/providers/src/engines/**` returns only the six
`*Adapter.ts` override bodies and their hook declarations: no engine data
module copies `planKey`, `trackChild`, the children map, `pollHealth`,
`stopProcessPlan`, `resolveLaunchArgv`, a config-file step, the port or
build-mode read, or a model download. The shared literals the pass did find are
the ones the drift table already owns elsewhere: the ten
`http://127.0.0.1:<port>/health` spellings and the three `${engineId}-${port}`
container names (TASK-018 items 3 and 4), the two `artifactFor` fallbacks
(TASK-018 item 2), and the four `hubCacheSnapshotFilePath(...) ?? file` triples
in `renderLaunch` (TASK-018 item 6). Strata's poll loop is the finding-4 case
recorded above.

**Stale doc comments fixed.** The `LaunchStep` paragraph sat orphaned above
`LAUNCH_STEPS`, with its own declaration after the tuple's: re-attached. The
`signatureBinary` single-line comments TASK-016 left on Hyper-Qwen, Infernix,
and Basalt ran past the 80-column comment rule: wrapped. `EngineAdapter.stop`'s
doc and the Hyper-Qwen parity block named `composeDownCommand` as the down
line's home: both name `formatComposeDownCommand`. Basalt's `configFileName`
doc now states that the base `configFormat` default is its format, in place of
the deleted override. Magic numbers: the 2,000-character output window
`strataPreReadyState` reads is now `STRATA_STATE_TAIL_CHARS`, and the compose
defaults are named constants; `HEALTH_POLL_*`, `COMMAND_DETAIL_TAIL`, and the
run and sudo windows already sat beside their consumers, and the
`--max-time 3` in Strata's discovery curl is the flag's own documented
argument. **Shotgun Edits: none.** Each scope commit lands one rule, its six
adapter deletions, the matching specs, and the emit (checked against every
commit's file list). **Feature Envy: none** beyond the documented
`LifecycleHost` bridges (`auditRun`, `pollHealth`, `StrataAdapter.discoverModel`
streaming a curl), whose entire job is driving that collaborator.

**Behavior-preservation proof.** The two-build probe form: one scenario script
over the compiled `packages/*/lib`, run at HEAD `ac709bf` before any `src`
edit, rerun after the rebuild. 378 scenarios (six engines x three host OSes x
21 configs: bare, custom port, the registry keys, an unknown key, the four
local-file suffixes, model directory default and override, the docker, local,
binary, and an unrecognized build mode, the compose file and profile fields,
vision, the dflash2 drafter). Each scenario records the `renderLaunch` plan
(the Basalt `configFile` path and bytes included), the `launchSignature`
object, `formatLaunchCommand` at Auto Rebuild absent, on, and off, and the
recording host's `stop` call sequence for the bare plan and a plan carrying a
pid (the compose down line, the named-container stop, `strata launch --stop`,
and the pid tail), plus the compose and Strata-binary `deploy` results,
phases, and host calls at all three Auto Rebuild settings: 0 diffs between the
two runs. The probe script was deleted before the commit.

**Red-before-green for the new pins.** Hoisting the config write into the
dispatcher turns the two finding-33 pins red (and two existing process-write
pins); adding a `--pull` clause to `formatComposeDownCommand` turns its pins
and the compose stop-head pins red. Both mutations were reverted before the
final run, which is green.

**Test reconciliation.** `packages/core/tests/launch-command.spec.ts` 11 to 16
tests (five `formatComposeDownCommand` pins: four moved from
`deploy-compose.spec.ts`'s `composeDownCommand` block and one new pairing that
pins the up and down lines naming the same file and selection);
`deploy-compose.spec.ts` 16 to 12 (the moved block and its subclass seam);
`config-file.spec.ts` 9 to 11. No base member was made concrete, so no
`override` keyword was owed; the deleted `composeDownCommand` had exactly one
spec-side seam, removed with its block. Suite: 99 files, 1,907 passed, 3
skipped (from 1,904 passed); the parity spec ran unchanged with its 3 skips.

**Gates at TASK-017 close** (`pnpm build` exit 0, verify-emit 620 artifacts,
up 4 for the new `run-log` module; `pnpm test` green; `pnpm lint` clean;
`pnpm test:coverage` clears the `vitest.config.ts` thresholds, all-files rollup
statements 95.75 / branches 86.54 / functions 95.56 / lines 96.28;
`packages/core/src/adapter.ts` 100/97.08/100/100: its three branch partials
(lines shifted to 889, 928, 938) are still the pre-existing
`deployProcessPlan` ones finding 28 owns, and its branch percentage moved from
97.34 only because the deleted compose-down rule took covered branches out of
the denominator, the partial count stayed three; `deploy-steps.ts`,
`launch-command.ts`, and `run-log.ts` all 100/100/100/100). Final line counts:
`packages/core/src/adapter.ts` 1,005, `run-log.ts` 49, `deploy-steps.ts` 400,
`launch-command.ts` 87; adapters: NInfer 350, llama.cpp 226, Infernix 198,
Strata 495, Basalt 421, Hyper-Qwen 108. Tracked `lib` emit lands with the
`src` changes; `git status --porcelain` is empty after the final `pnpm build`.


## Phase 3 refactor notes (TASK-018, 2026-12-01)

Review scope: the eight pairs of `docs/PLAN-adapter-base-TASK-018-generalize-os-binaries.md`
across the six `packages/providers/src/engines/*/*Adapter.ts`, the twelve
per-OS engine profile files, `acquire.ts`, and the core modules the rules
moved into (`adapter.ts`, `launch-command.ts`, `hf-cache.ts`, `models.ts`).

### Subsumption decisions

| # | Pair | Verdict | Disposition |
| - | ---- | ------- | ----------- |
| 1 | the four `X_BINARY` maps and twelve per-OS binary functions | subsumed | maps and functions deleted; `engineBinary(engineId, os)` is the one read |
| 2 | five `{ id: advertisedId, name: advertisedId }` bodies and three artifact fallbacks | subsumed | base `modelRefFor(advertisedId)`; core `artifactForModelKey(artifacts, modelKey, fallbackKey)` |
| 3 | the three docker `renderLaunch` blocks | partially subsumed | core `dockerRunArgv` carries the skeleton; each engine's flag list stays engine data |
| 4 | three `${engineId}-${port}` container-name spellings | subsumed | base `containerName(port)`, the same rule the base `stop` signals |
| 5 | the `launchSignature` extras (`portInArgv`, `envKeys`) | kept | per-engine data already flowing through the base `signatureExtras` seam; no copy to fold |
| 6 | three render-side hub-cache triples and four local-file model-key rules | subsumed | core `renderModelArtifactPath(repo, file, modelDirectory)` and `isLocalArtifactName(modelKey, extensions)` |
| 7 | NInfer's unconditional `download` beat before the chat-template rewrite | kept | gating it changes the progress-phase sequence the launch record and card see, a behavior change outside this pass (finding 31) |
| 8 | ten health-URL spellings, `env: {}` stamping, a `planBase` helper | partially subsumed | base `healthUrl(port)` took all ten; `env: {}` stamping and `planBase` rejected, reasons below |

**Item 1: the OS binary maps are gone.** All twelve pairs match the profile
data exactly (`ninfer-serve`/`ninfer-serve.exe`, `llama-server`/`.exe`,
`infernix-serve`/`.exe`, `basalt`/`.exe`), so the maps, the twelve functions,
and their imports are deleted and every launch binary reads
`engineBinary(this.id, _hw.os)`. Two composition rules stay engine-local
because they are engine data, not a shared rule: NInfer's Windows token keeps
the build-tree prefix (`join(engineBuildDir(this.id, 'windows'), binary)`, the
vcpkg route leaves the binary off the PATH on that OS only) and Basalt keeps
`join(engineBuildDir(this.id, os), binary)` on every OS (CMake leaves it in
`bin/`). llama.cpp and Infernix launch the bare profile name, resolved on the
PATH. `engineBinary` lives in `acquire.ts` (providers), so no new core import
appeared and the `run-log` to `deploy-steps` to `launch-command` to `adapter`
direction is untouched.

**Item 2: the pair and the fallback each have one home.** The base gains
protected `modelRefFor(advertisedId)`, and the NInfer, llama.cpp, Infernix,
Basalt, and Strata model-branch bodies call it. Two pairs are kept as data,
each id different from its name: Hyper-Qwen's `{ id: 'hyperqwen', name:
'Hyper-Qwen' }` and Strata's no-model `{ id: 'strata', name: 'Strata' }`
placeholders name the engine while no model is known, which a one-argument
pair helper cannot spell and no second site repeats. The three artifact
fallbacks (NInfer's `artifactFor`, llama.cpp's `llamaCppArtifact`, Infernix's
`infernixArtifactFor`) delegate to core `artifactForModelKey`; each engine
keeps a one-line wrapper because the fallback key (`'qwen3-27b'`) is engine
data. Infernix's pre-branch on the local-file suffixes was deleted with it: a
`.ninfer` or `.infernix` key is never a map entry, so the shared fallback
answers it identically. Basalt's default-model-list source is finding 30's
recorded difference, not a copy.

**Item 3: the docker skeleton is shared, the flag lists are not.** Core
`launch-command.ts` gains `DOCKER_SERVE_PORT` and `dockerRunArgv({ image,
port, head, tail, command })`, the `docker run <head> -p
127.0.0.1:<port>:<serve-port> <tail> <image> <command>` skeleton every render
spelled. The task doc's sketched `mounts`/`envFlags` parameters became
ordered `head`/`tail` token lists instead: the three engines interleave those
flags differently (Strata runs `-d --name --gpus all` before `-p` and its
`--ulimit/--shm-size/--stop-timeout/-v/-e` block after; NInfer and llama.cpp
run `--rm --gpus all --name` before and their `--ulimit`/`-v` pairs after), so
flag-kind parameters would need per-engine ordering data anyway. The recorded
diff count behind the partial verdict: the three argvs share the six-token
skeleton and differ in 20-plus engine tokens, so only the skeleton subsumes.
The task doc's `containerName` parameter stayed out of the builder: the name
is already `this.containerName(port)` in the render body and lands inside the
`head` list.

**Item 4: the container name is a base rule.** `containerName(port)` returns
`${this.id}-${port}` and all three render bodies read it, the same value the
base `stop` sends to `docker stop` off `plan.containerName`. The value is
byte-identical (the base carries the engine's own `id`), so the render and the
stop signal cannot drift apart anymore.

**Item 5: kept, the extras are already subsumed by the seam.** TASK-016's
base `launchSignature` merges `{ binary, port, ...this.signatureExtras(config) }`;
Basalt declares `portInArgv: false` (its serve CLI binds the port from the
config file the plan carries, not argv) and Hyper-Qwen declares `envKeys` (the
toEnv names of its parameter surface). Both are single-engine facts already
reduced to declarations through the base seam; folding either into the base
derivation would make the base know one engine's port or env spelling.

**Item 6: the render-side path rules moved to core.** `renderModelArtifactPath(repo,
file, modelDirectory, hubCache = hfHubCacheDirectory())` in `hf-cache.ts`
holds the hub-cache-or-flat triple (NInfer, llama.cpp, Infernix). Its empty
check is `modelDirectory === ''`, deliberately the render's own test rather
than `isModelDirectoryOverridden`'s trimmed test: the render treats an
all-whitespace directory as a use, and the helper preserves that.
`isLocalArtifactName(modelKey, extensions)` in `models.ts` holds the
local-file-key rule at its four sites with the per-engine extension lists as
data (`['.ninfer']`, `['.gguf']`, `['.ninfer', '.infernix']`, `['.basalt']`);
Basalt's use sits inside `basaltModelFileName` and its registry lookup stays.
Strata's render-side path (`join(config.modelDirectory, model)` else the bare
name, no snapshot lookup) stays engine-local: the plugin never downloads a
Strata model, so no hub-cache snapshot exists to resolve. Hyper-Qwen renders
no model path.

**Item 7: kept as recorded (finding 31).** Gating the beat on the template
actually downloading moves the `download` phase after the model-artifact
decisions inside `resolveChatTemplate`, changing the progress-phase sequence
the launch record and card observe for a launch with a local or absent
template. A behavior-preserving pass cannot take that; finding 31 records the
gate as a behavior-change candidate.

**Item 8: the health URL is a base member; the plan stamping is not a rule.**
Base `healthUrl(port)` took all ten drift-row-15 spellings. `env: {}` stays:
stamping the empty map is the plan shape, not a spelled rule, and every
engine's stamp is one token. A `planBase(config, hw)` was rejected: the plan
objects it would build differ per plan kind and engine (the conditional
`modelDirectory` spread, the optional `modelId`, Strata's absence of it,
Basalt's `modelFile` in place of `modelId`, Hyper-Qwen's compose fields), so a
shared base builder would carry a condition per field and the engines would
still spread it apart. Finding 35's stale prose is fixed: llama.cpp's and
Infernix's `beforeSpawn` docs now ground the argv-resolution no-op in the
profile binary being a bare name, and the OS-binary-function claims are gone
with the functions.

**Red-before-green for the new core members.** `packages/core/tests/plan-pieces.spec.ts`
(new, a synthetic subclass reading `port`, `containerName`, `healthUrl`, and
`modelRefFor` the way the render bodies do) plus appended blocks in
`launch-command.spec.ts` (`dockerRunArgv`: bare skeleton, NInfer order,
Strata order), `hf-cache.spec.ts` (`renderModelArtifactPath`: flat override,
snapshot hit, bare-file fallback, default hub dir), and `models.spec.ts`
(`artifactForModelKey` and `isLocalArtifactName`) ran 20 failed against the
pre-change `src`; all green after. The `extends EngineAdapter` spec fixtures
were swept in the same change: none declares a member colliding with the
three new protected members, and nothing became concrete, so no `override`
keyword is owed.

**Behavior-preservation proof.** The two-build probe form again: the scenario
script run at HEAD `9850f18` before any `src` edit, rerun byte-identical after
the rebuild: 459 scenarios (six engines, three host OSes, per-engine config
grids over the registry keys, unknown key, local-file suffixes, model
directory default and override, and all build modes). Each scenario records
the `renderLaunch` plan JSON for every plan kind, the `launchSignature`, the
parameters surface, `modelRef`, and the recording host's `stop` call sequence
for the bare plan and a pid-carrying plan; per engine also the full `deploy`
lifecycle (progress phases, host calls, spawns, kills, writes, stamped plan)
across platform presence and all build modes: 0 diffs between the two runs.
The probe script was deleted before the commit.

**Gates at TASK-018 close** (`pnpm build` exit 0, verify-emit 620 artifacts;
`pnpm test` green: 100 files, 1,927 passed, 3 skipped (from 1,907 passed; the
+20 are the new core pins); the parity spec ran unchanged with its 3 skips;
`pnpm lint` clean; `pnpm test:coverage` clears the `vitest.config.ts`
thresholds, all-files rollup statements 95.91 / branches 86.89 / functions
96.08 / lines 96.45; `packages/core/src/adapter.ts` 100/97.08/100/100: its
three branch partials (lines shifted to 923, 962, 972) are still the
pre-existing `deployProcessPlan` ones finding 28 owns; `launch-command.ts`
100/100/100/100, `hf-cache.ts` 100/100/100/100, `models.ts` 98.09/96.15/100/97.87
with the two finding-32 lines shifted to 302 and 424). Final line counts:
`packages/core/src/adapter.ts` 1,039 (from 1,005: the three new members),
`launch-command.ts` 126 (from 87), `hf-cache.ts` 147, `models.ts` 431;
adapters: NInfer 332 (from 350), llama.cpp 207 (from 226), Infernix 182 (from
198), Strata 493 (from 495), Basalt 410 (from 421), Hyper-Qwen 108 (only the
health-URL token changed). The twelve OS profile files lost 9 lines each (the
deleted functions). Tracked `lib` emit lands with the `src` changes;
`git status --porcelain` is empty after the final `pnpm build`.


## Phase 4 close notes (TASK-019, 2026-12-01)

Findings 14, 18, 27, 28, 31, 32, and 34 carry their closures in the numbered
list above. This section carries the task file's three reports, then the
completion summary closes the plan.

**Completeness grep (task step 2).** Every Phase 3 base member was grepped
(word match) across `packages/providers/src/engines/**`. A zero count means
the name never appears (the rule is the base's alone); every nonzero hit is
an adapter *declaring* its engine data through the member or *calling* the
base rule, never a second implementation. The per-member definition sweep
returns exactly the contract's allowed set: the data declarations, the four
`beforeSpawn` hooks, Strata's binary-install `deploy` override (everything
else delegates through `super.deploy`), and the two recorded `healthCheck`
overrides (Basalt maps the shared `pollHealth` result through
`healthStateFromPoll`, Strata keeps its phase loop, finding 4's kept
verdict).

| Base member | hits | hit shape |
|---|---|---|
| `host` | 41 | `this.host` drives and `super(host)` forwarding; the field is never redeclared (data-module hits are prose) |
| `children` | 0 | the map is the base's alone |
| `track` / `tracked` / `untrack` | 1 / 26 / 0 | the one `this.track(` is Strata's binary spawn; the rest are `this.tracked(plan)` reads |
| `defaultPort` | 6 | the six engine declarations, by design |
| `port` | 53 | `this.port(config)` reads; zero inline default-port rules repo-wide |
| `buildMode` | 3 | `this.buildMode(config)` reads; `defaultBuildMode` is declared only by Strata |
| `deploy` | 37 | prose, `super.deploy` delegation, and the one Strata override |
| `deployProcessPlan` / `deployComposePlan` | 0 / 0 | never named in providers |
| `deployDockerPlan` | 7 | doc comments naming the base rule |
| `beforeSpawn` | 16 | the four engine hooks (NInfer, llama.cpp, Infernix, Basalt) |
| `requiresEngineDirectory` / `launchBinaryInCheckout` | 2 / 2 | Strata's two declarations plus docs |
| `resolveProcessArgv` | 0 | never named in providers |
| `ensureModelDownloads` | 6 | calls inside the three model-map `beforeSpawn` hooks |
| `modelArtifacts` | 3 | the three artifact-map declarations |
| `configFileName` / `configFilePath` / `configFileContent` / `renderConfigFile` | 2 / 0 / 5 / 1 | Basalt's name declaration, its content override, and one `renderConfigFile` read |
| `healthCheck` | 13 | the two recorded overrides, both declared in the contract above |
| `stop` | 16 | prose only; zero `stop` overrides |
| `stopCommands` | 4 | Strata's declaration plus docs |
| `dockerImage` | 9 | the three image declarations plus docs |
| `signatureBinary` | 15 | the six marker declarations plus docs |
| `signatureExtras` | 4 | Basalt's and Hyper-Qwen's declarations |
| `launchSignature` | 0 | the six hand-written bodies are gone |
| `containerName` | 9 | `this.containerName(port)` reads in the three docker renders |
| `healthUrl` | 12 | `this.healthUrl(port)` reads in the ten render arms; the one surviving `http://127.0.0.1:` literal is Strata's `discoverModel` curl of `/v1/models`, not a health URL |

The task file also names `writeConfigFile` and `localBinary`: neither is a
base member. The config write is a `deployProcessPlan` step (the Basalt
private it replaces was deleted by TASK-015), and no `localBinary` member
was ever introduced; the per-engine binary reads go through the
providers-side `engineBinary` (drift row 12).

**Line-count report (task step 3).** Baseline `b48c426` via
`git show b48c426:<path> | wc -l`; "now" is this commit's working tree.
Engine paths are relative to `packages/providers/src/engines/`.

| File | b48c426 | now | delta |
|---|---|---|---|
| `packages/core/src/adapter.ts` | 452 | 1,050 | +598 |
| `ninfer/ninferAdapter.ts` | 468 | 332 | −136 |
| `hyperqwen/hyperqwenAdapter.ts` | 152 | 108 | −44 |
| `llamacpp/llamacppAdapter.ts` | 336 | 207 | −129 |
| `infernix/infernixAdapter.ts` | 291 | 182 | −109 |
| `strata/strataAdapter.ts` | 541 | 493 | −48 |
| `basalt/basaltAdapter.ts` | 545 | 410 | −135 |
| six adapters together | 2,333 | 1,732 | −601 |

**Drift-table completeness (task step 5).** All 18 rows were walked. Rows
1-9, 12, and 14-18 already carried the closing task or a written verdict;
row 10 (model download, closed by TASK-014), row 11 (launch signature,
closed by TASK-016), and row 13 (config file, closed by TASK-015) gained
their pointers in this commit. Every row now names the task that closed it
or a recorded verdict, and the parity blocks name their rows (rows 2, 5, 6,
8, 9 have dedicated drift blocks or per-engine pins; the shared-flow rows
are pinned by the engine suites and the core specs). The two kept items are
verdicts, not open drift: row 5's Strata parity block stays skipped with
the TASK-012 premise, and row 8's Strata poll loop is kept by TASK-017
(finding 4). The parity spec carries the matching three skips before and
after this task.

## Dependencies

- TASK-002 depends on TASK-001 (baseline recorded before new specs land).
- TASK-003 and TASK-004 are independent of each other; both depend on
  TASK-002. TASK-005 depends on TASK-004 (its module exists).
- TASK-006 reviews the Phase 2 commits only.
- TASK-007 depends on TASK-004 (core owns `trackChild`).
- TASK-008 depends on TASK-007 (base plumbing exists).
- TASK-009 depends on TASK-007 and TASK-008.
- TASK-010 depends on TASK-004 and TASK-007.
- TASK-011 depends on TASK-007, TASK-008, and TASK-009. It lands the
  `dockerImage()` declaration and the shared `deployDockerPlan` helper that the
  docker-capable adapters delegate to; the `deploy` dispatcher itself arrives
  with TASK-012, because a base dispatcher cannot coexist with adapters that
  still own a full `deploy` override.
- TASK-012 depends on TASK-011 and lands the `deploy` dispatcher plus
  `deployProcessPlan`.
- TASK-013 depends on TASK-011 (the compose hook) and TASK-009 (the base stop
  consumes `composeDownCommand`).
- TASK-014 depends on TASK-011 and TASK-012 (the `beforeSpawn` seam).
- TASK-015 depends on TASK-003, TASK-005, and TASK-012.
- TASK-016 depends on TASK-008 and TASK-011 (`buildMode` and `dockerImage`).
- TASK-017 reviews the Phase 3 commits only.
- TASK-018 depends on TASK-017.
- TASK-019 is the final gate and depends on everything.

## Completion summary (TASK-019, 2026-12-01)

**Final gates** (this commit's tree, run in order):

| Gate | Result |
|---|---|
| `pnpm build` | pass (exit 0): `tsc -b --force`, `dsh/client.js` 151,176 bytes, `scripts/verify-emit.mjs` 620 tsc artifacts intact across 7 packages; a second `pnpm build` leaves `git status --porcelain` empty with the `lib/` emit committed |
| `pnpm test` | pass (exit 0): 100 files, 1,931 passed, 3 skipped (the baseline snapshot at TASK-001 read 90 files / 1,730 tests, finding 11) |
| `pnpm test:coverage` | pass (exit 0), clears the `vitest.config.ts` thresholds (lines 90 / functions 93 / branches 78 / statements 90); all-files rollup statements 96.00 / branches 87.06 / functions 96.08 / lines 96.55. `adapter.ts` 100/99.02/100/100 (the single partial is finding 28's recorded unreachable arm), `spec-render.ts` lines 100 (branch partials 120-123, 148, 199 outside finding 14's named lines), `models.ts` 99.04/97.43 (finding 32's race-guard line 302), `deploy-steps.ts` / `launch-command.ts` / `run-log.ts` / `hf-cache.ts` 100/100/100/100 |
| `pnpm lint` | pass (exit 0): `eslint .` with no findings |
| `prek run --files <all touched paths>` | pass; no workflow file changed, so no workflow input reached the prek `jactionlint` hook and the standalone `jactionlint` run the testing guide offers was not needed |

The parity spec ran unchanged at 66 tests and its same 3 skips.

**Line counts.** The baseline-versus-final table sits in the Phase 4 close
notes above: `packages/core/src/adapter.ts` 452 to 1,050, the six engine
adapters 2,333 to 1,732 (minus 601 lines of copied mechanics).

**Drift rows.** 18 of 18 rows closed by a named task (rows 10, 11, and 13
gained their missing pointers in this commit); 0 rows kept as engine
divergence. Two sub-verdicts stay written into rows: row 5's skipped Strata
parity block (TASK-012 premise) and row 8's kept Strata poll loop (TASK-017,
finding 4).

**Remaining skipped parity blocks** (3 cases, 2 blocks, unchanged before and
after this task): the Strata row-5 drift block (2 cases; TASK-012's recorded
premise that the gate-sync-only shape is unproducible for a bare wrapper
name with no checkout) and the Hyper-Qwen row-8 health block (1 case;
finding 21's permanent verdict that a compose deploy tracks no handle, so
the early-exit rule has nothing to observe).

**Deliberate behavior changes shipped** (task, commit):

1. Infernix's tracked child entry drops with the child (TASK-007, `dde7cbf`):
   the finding-2 recycled-pid fix; the row-2 parity block un-skipped and
   passed.
2. The base stop's named-container head reached Infernix and Basalt
   (TASK-009, `a5ad27d`); neither renders a docker plan, so no observable
   change.
3. A docker plan on an imageless engine fails `'<id> ships no docker
   image'` instead of the silent no-op spawn (TASK-011, `c5b554e`);
   unreachable in production (finding 22's confirmation).
4. Every process spawn resolves argv through the shared rule and stamps
   `plan.argv` on difference (TASK-012, `5fcbf72`); rendered argv unchanged
   for the six engines today.
5. Strata's `plan.argv` stamps the resolved checkout wrapper and its
   engine-directory hard-fail became the base `requiresEngineDirectory`
   gate (TASK-012, `5fcbf72`): the finding-1 re-link fix.
6. A compose plan on any engine runs the shared up rule (the TASK-012
   dead-branch failure replaced by TASK-013, `5fcbf72` then `5c45ece`);
   unreachable in production.
7. The `download` progress beat fires only when a model download actually
   runs, unifying NInfer, llama.cpp, and Infernix onto Basalt's rule
   (TASK-014, `cdaf3b9`).
8. The service's three `launchSignature?.()` optional calls became plain
   calls (TASK-019, this commit), a no-op with the `undefined` handling
   intact.

**Follow-ups handed to the user:**

- Finding 31: NInfer's unconditional pre-chat-template `download` beat. The
  plan accepts the beat as it stands; gating it changes the progress-phase
  sequence and is a behavior-change pass of its own (TASK-018 and TASK-019
  verdicts recorded).
- Finding 36: `models.ts` `modelEntriesForEngine` and
  `modelCacheEntriesForEngine` hold per-engine extension tables beside the
  `isLocalArtifactName` lists. A future pass should have each engine
  declare one list and both readers consume it. No task owns it here.
- Test-tree typecheck (finding 18's recommendation): the throwaway pass over
  `packages/{core,service,providers}/tests` reports 126 pre-existing errors
  after this task's fixture fixes: fixture `LaunchPlan` literals still
  missing `engineId` in several `renderLaunch` returns and plan objects,
  `expect(...rejects)` object shapes against `LocalInferError`,
  `exactOptionalPropertyTypes` literal mismatches, and `undefined`-as-index
  reads (0 override errors left). A tests-including typecheck script is the
  repo test-infra fix.
- `spec-render.ts` branch partials outside finding 14's named lines
  (`customArgEnv` guards 120-123, `envFromSpecs` 148, the `toConfig`
  nullish fallback 199) and the `models.ts` 302 race-guard catch: recorded
  verdicts; the thresholds pass with them.
