# PLAN-basalt-refresh

Objective: bring `dsh-plugin-local-infer`'s Basalt engine implementation into
100% agreement with the current upstream CLI/config API
(https://github.com/jesdga95/basalt, local clone
`/home/derek/.cache/dsh/infer/basalt`, at `d7c2f0c9` = `origin/main` HEAD
since TASK-001; baseline was `f19f69e6`). Covers the Linux/macOS/Windows
engine profiles, the
`basalt_config.json` parameter surface, the new video input support and its
FFmpeg runtime dependency, and seven new default models with DSpark drafter
support. Task bodies live in `docs/PLAN-basalt-refresh-TASK-###-*.md`.

## Verification guidelines

Rules in AGENTS.md (build, typecheck, test, lint, prek, commit-message
attribution) apply verbatim and are not repeated here.

- Every parameter, flag, or config-key claim cites the upstream doc row in
  `docs/configuration/index.md`, `docs/running.md`, `docs/platforms.md`, or
  `docs/building.md` at the updated clone commit. The doc row is the truth.
- Engine-flag names are cross-checked against the updated checkout's
  source at the clone commit: `src/program/cli/startup.cpp` implements the
  long-flag parsing (TASK-001 found the stale `bin/basalt` predates
  `--list-flags`, and these tasks never build the clone). The rebuilt
  binary's `basalt --list-flags` output is a confirmation step inside
  TASK-011, not a Phase 2 gate.
- The clone HEAD is `d7c2f0c9`, 376 commits past tag `v0.6.2`; version
  claims cite the SHA and expect post-release drift.
- The plugin's config renderer keys must match the upstream spelling the
  config parser matches (lowercase, `_` to `-`).
- No plugin test spawns the real `basalt` binary; live-engine confirmation
  happens only in the user-run Auto-Rebuild (TASK-011).
- The Basalt clone is synced with `git pull --ff-only` only; it is a user
  artifact, never force-updated and never built by these tasks.

## Questionnaire

Answers are written here as they arrive; task files carry the same decisions.

- **Q1 Clone update ref.** Fast-forward to `origin/main` HEAD, or pin to the
  `v0.6.2` release tag?
  **A1: `origin/main` HEAD.**
- **Q2 Capture scope.** "100% captured": keep the curated form surface
  current (correct keys, defaults, ranges, per-model KV options, video
  toggle, hardware constraints, build flags) rather than adding every one of
  upstream's now ~100 settings to the card form?
  **A2: curated surface, groups A, B (core), H, J, L, N, O as new form
  fields, plus a customArgs pass-through for the remainder.** New fields:
  [A] gpu-mode, gpu-share, peer-reserve-mib; [B core] kv-resident,
  rope-scaling, rope-scale (the yarn-* and rope-freq-* detail stays on
  customArgs); [H] max-running, kv-pool, stall-seconds; [J] alias, grammar,
  lazy, idle-unload, idle-sleep, fit-max-tokens, model-cache-mib,
  min-free-vram-mib, max-payload-mib; [L] temperature, top-p, top-k, min-p,
  presence-penalty, frequency-penalty, repetition-penalty, penalty-last-n,
  seed; [N] reasoning-effort, reasoning-budget-tokens, thinking-loop-tokens,
  answer-room; [O] video-max-tokens, image-url-host, image-dir,
  image-remote-only. Plus the `video` boolean (Q3) and `customArgs`
  (mirroring the infernix/ninfer pattern). Deferred to customArgs: C, D, E,
  F, G, I, K, M, P, Q (diagnostics never).
- **Q3 Video toggle semantics.** Upstream has no video on/off switch: video
  rides `vision` plus FFmpeg presence, tuned by `video-max-tokens`. Plugin
  toggle (a) gates the FFmpeg dep and renders `video-max-tokens` (on =
  value, off = key absent), or (b) only expose `video-max-tokens`?
  **A3: (a) boolean + FFmpeg dep gate.** `video` boolean renders
  `video-max-tokens` into the models entry when on and omits it when off;
  the FFmpeg runtime dep rides the Basalt OS profiles.
- **Q4 Gemma 4 262K.** Which `models.json` entry: Gemma-4-26B-A4B (MoE,
  262,144 context), or all three sizes (26B-A4B, 31B, 12B)?
  **A4: all three sizes** (26B-A4B, 31B, 12B from jesdga/Gemma-4-Basalt).
- **Q5 GLM-5.3-Flash default entry.** `models.json` has `pack: null` (no
  published `.basalt` pack). Include a defaults entry anyway (which URL?),
  or leave it out of the dropdown?
  **A5: skip the default row**; users pick a converted `.basalt` file
  manually. Note it in the README.
- **Q6 New-model VRAM rows.** Add estimated `VramModel` rows now (existing
  Basalt rows are labeled estimates), or wait for measured figures?
  **A6: add estimated rows**, labeled as estimates.

## Tasks

 ### Phase 1 - Clone update

 - [x] [TASK-001-update-clone](docs/PLAN-basalt-refresh-TASK-001-update-clone.md)

### Phase 2 - API capture

 - [x] [TASK-002-api-gap-analysis](docs/PLAN-basalt-refresh-TASK-002-api-gap-analysis.md)

### Phase 3 - Implementation

 - [x] [TASK-003-parameters-surface](docs/PLAN-basalt-refresh-TASK-003-parameters-surface.md)
 - [x] [TASK-004-adapter-video](docs/PLAN-basalt-refresh-TASK-004-adapter-video.md)
 - [x] [TASK-005-os-build-profiles](docs/PLAN-basalt-refresh-TASK-005-os-build-profiles.md)
 - [x] [TASK-006-deps-ffmpeg](docs/PLAN-basalt-refresh-TASK-006-deps-ffmpeg.md)
  - [x] [TASK-007-models-defaults](docs/PLAN-basalt-refresh-TASK-007-models-defaults.md)
  - [x] [TASK-008-refactor-engine-pass](docs/PLAN-basalt-refresh-TASK-008-refactor-engine-pass.md)

### Phase 4 - Verification and docs

 - [x] [TASK-009-tests-green](docs/PLAN-basalt-refresh-TASK-009-tests-green.md)
 - [x] [TASK-010-docs-readme](docs/PLAN-basalt-refresh-TASK-010-docs-readme.md)
 - [ ] [TASK-011-live-validation](docs/PLAN-basalt-refresh-TASK-011-live-validation.md)

## Task dependencies

- TASK-001 -> TASK-002 -> {TASK-003, TASK-005, TASK-006, TASK-007};
  TASK-003 + TASK-007 -> TASK-004;
  {TASK-003..TASK-007} -> TASK-008 -> TASK-009 -> TASK-010 -> TASK-011.

## Execution log

(append per task: clone state after TASK-001, gate outputs, validation
evidence)

### Parent rulings after TASK-002 (drive Phase 3)

- **Per-model facts home (issue 10):** a Basalt-local facts table in
  `packages/providers/src/engines/basalt/basalt.ts` (model id -> context
  ceiling, accepted kv set, inputs incl. video, default `spec`, parallel
  ceiling, build id, pack repo + artifact file + served name). Core's
  `DefaultModel` stays capability-free; capability data is Basalt's.
- **Cross-field validation limit:** `hardwareConstraint(value, hw)` sees
  neither sibling config keys nor the chosen model, so per-model kv/vision/
  parallel enforcement rides the union option lists with per-model notes;
  the engine refuses bad pairings at start (documented behavior).
- **`spec`:** drop the pinned default of 8 so the engine's per-model default
  (the facts table records them) rules when the field is unset; the form
  keeps the control with `0` meaning off.
- **`maxContext`:** default 8192 (engine default), form max 1,048,576; the
  facts table records per-model ceilings.
- **Open-host guard (issue 5):** new guideline in `guidelines.ts` (its `when`
  gets full config): engine basalt + `host` 0.0.0.0 => warning naming the
  CLI-only `api-key` requirement. TASK-007.
- **FFmpeg dep gating (issue 6):** dep plans take no config input, so
  `BASALT_FFMPEG` always rides the Basalt OS profile deps lists; comments
  state it is required only for video input. The `video` toggle gates only
  the config rendering (TASK-004).
- **Windows VS path and arm64 (TASK-005 note):** keep the existing VS 18
  Community path; arm64 has no plugin-wide CPU-arch concept, so
  `-DCMAKE_CUDA_ARCHITECTURES=121` stays a README/known-limitation note, not
  this refresh's scope. Only `-DBASALT_MODELS=all` lands in buildSteps.
- **Stale-binary startup (issue 9):** accepted; TASK-011's Auto-Rebuild
  resolves it. No plugin action.
- **sm_121 guideline mismatch (issue 2):** fixed inside TASK-003 (basalt.ts
  gpu constraint) and TASK-007 (guidelines.ts), as scheduled.

### Parent rulings after TASK-003 (755b7d3)

- **customArgs deviation accepted:** no Basalt customArgs `ParameterSpec`.
  The carrier is the card-owned Custom Arguments panel (`config.customArgs`,
  spec-less like `modelDirectory`) plus the adapter merging `customArgFlags`
  into the serve argv after `--engine-bin` (TASK-004 owns the wiring). A
  spec would duplicate the control and write a raw rows array into the
  engine block, which stops the start.
- **parallel-vs-kv-pool (issue 1):** TASK-004 owns the per-model key
  suppression in the envelope seal (facts table from TASK-007 decides which
  models refuse `parallel`); surface defaultValue stays 1 for the form.
- **New kv formats (issue 2):** TASK-007 must price `k8v5`, `nvfp4`, `fp8`
  per model in the VRAM rows now that the form offers them.
- **collectSpecs cross-engine dedupe (issue 3):** pre-existing service
  shape, out of scope; recorded as a known limitation, deferred with reason.
- **kvPool tri-state checkbox (issue 4):** left deliberately
  unset-and-omitted; a core-side tri-state control is a separate proposal.
- **videoMaxTokens 8192 unconditional today (issue 7):** TASK-004's omit
  gate reads the `video` switch (and the facts table for model support)
  before rendering `video-max-tokens` into the entry.
- **residentExperts (issue 8):** keep `true` (matches upstream "on with a
  profile"); the automatic `resident`/`resident-budget-gib` sizing nuance is
  deferred, reachable via customArgs.
- **gpu accepted capabilities pair {120, 121} (issue 6):** accepted as the
  deliberate explicit ruling; widening to a future SM is a one-line pair
  edit, not this refresh.

### Parent rulings after TASK-005 (816ac74)

- **Assertion-home deviation accepted:** the build-step pins live in
  `packages/providers/tests/basalt.spec.ts`; no duplicate copy in
  `engine-os.spec.ts`.
- **`-DBASALT_MODELS=all` build cost:** accepted as the only safe default
  (no per-pack build mechanism exists); TASK-010 must document narrowing the
  id list in the README.
- **Windows toolchain tension:** TASK-006 owns a header-comment refresh in
  `basaltWindows.ts` citing upstream's documented floor (MSVC 19.44 /
  VS 2022, `docs/platforms.md`) alongside the step's VS 18 Community
  vcvars64 target; the step path itself stays (this machine's toolchain),
  and `SYSTEM_DEPS` floors stay untouched.
- **Arm64 capability-mismatch hint (item 4):** deferred; no plugin-side
  mechanism names the mismatch today.

### Parent rulings after TASK-004 (7e0e8ad)

- **Vision-spelling gate:** declined for this refresh; the facts table has
  no per-model vision-mode column and a facts-schema change is out of
  scope. Upstream refuses bad spellings at start; option notes carry the
  per-model truth.
- **Custom-pack asymmetry kept:** unknown .basalt packs pass
  `video-max-tokens` through when the switch is on (no row gates nothing;
  an explicit user switch is the intent signal) while `modelInput`
  withholds `video` (advertising an unknown capability to DSH is the worse
  failure). Kept as shipped, deliberate.
- **Per-model form hints for video:** deferred with the existing
  per-model-notes rulings.
- **Future-tense basalt.ts spec comments (TASK-004-era):** ride TASK-010 as
  comment-only touch-ups.
- **Unread facts columns (specDefault, contextCeiling):** accepted;
  specDefault documents the engine default the omitted `spec` defers to;
  contextCeiling is pinned against the vram rows' nativeMaxContext.

### Parent rulings after TASK-009 and TASK-010 (034c08b, 37a8b3d)

- Stale eight-id header lists corrected to the nine accepted
  `cmake/models.cmake` ids (adds `gemma4`), and the video description now
  names all three video-reading models: parent follow-up commit `6eab55a`.
- Uncovered-line notes (repeatableList pass-through, artifact-missing
  guard): accepted as honest degradation, no threshold pressure.
- `docs/zh/README.md` Basalt parity: deferred (pre-existing: the file
  carried no Basalt section before this refresh).
- Orchestrator prompt.md verified free of Basalt claims; untouched.

### TASK-001 update-clone (2026-12-03)

Clone state at `/home/derek/.cache/dsh/infer/basalt`:

- Old SHA: `f19f69e68cdb5e6203a20b5c5563b1288fcb35a7` ("tools:
  config_v1_to_v2 takes a single-model config marked \"version\": 2",
  2026-11-08).
- New SHA: `d7c2f0c9f05f289275bbe0f9f1580ce14d6e281e` ("Merge pull request
  #1243 from jesdga95/serve-fast", 2026-12-03), the `origin/main` HEAD the
  A1 answer names. `git rev-parse HEAD` and `git rev-parse origin/main`
  match.
- Update: `git pull --ff-only` gained 2,136 commits and
  `git merge-base --is-ancestor f19f69e6 HEAD` passes, so the history moved
  forward only. No force-update and no build, per the clone-sync rule.
- Tree: `git status --short` printed nothing before and after; the branch
  reads `## main...origin/main` with no divergence.
- Newest release tag: `v0.6.2` at
  `9085245e027788e0a08a1d9465d73150b994c2d6` (2026-12-02). `git describe`
  at the new HEAD reads `v0.6.2-376-gd7c2f0c9`, so HEAD sits 376 commits
  past that tag.
- Upstream doc carriers the guidelines name all exist at the new commit:
  `docs/configuration/index.md` (204 lines), `docs/running.md` (264),
  `docs/platforms.md` (114), `docs/building.md` (57).

Gate hazard for TASK-002: the checkout's `bin/basalt` is a build of the old
snapshot (2026-11-08) and rejects the flag (`basalt: error: unknown
argument: --list-flags`). The new source implements it in
`src/program/cli/startup.cpp`, and no file under `docs/` mentions it. The
clone is never built by these tasks, so the flag-name cross-check needs
either a user-run rebuild or a source-level read of `startup.cpp`.

### TASK-002 api-gap-analysis (2026-12-03)

Deliverable: `docs/basalt-api-gap.md`, analysis only. No file under `packages/` was
touched, no plugin source edited, the clone was never built, and `bin/basalt` was never
run.

Truth method, per the guidelines:

- Doc rows are cited `docs/<file>#<section>:<line>` at `d7c2f0c9` (working tree, which
  matches `git show d7c2f0c9:docs/...`).
- Engine-flag spelling was cross-checked at source level: `--list-flags` is generated from
  the flag literals in `src/program/cli`, `src/program/generate`, `src/program/serve`,
  `src/model`, and `src/models/*` (`cmake/engine_flags.cmake:9-25`), printed by
  `src/program/cli/startup.cpp:112-118`, and consumed by the server
  (`serve/config.py:32-43`). Server options and block rules come from `serve/config.py`
  (`build_parser` 607-765, `ENTRY_OPTIONS` and `MODEL_OPTIONS` 24-28, `load_config_file`
  185-245). `docs/` does not name `--list-flags`, confirming TASK-001's note.
- Published pack names were read from the Hugging Face metadata listings
  (`/api/models/<repo>/tree/main`, 2026-12-03); nothing was downloaded.

Capture roll-up: the settings tables of `docs/configuration/index.md` name 108 keys across
95 rows, and every one carries a verdict. 13 are the existing specs (7 needing a change:
`gpu`, `parallel`, `maxContext`, `kv`, `vram-reserve-mib`, `spec`, `vision`; 6 confirmed),
35 are new Q2 fields (A 3, B core 3, H 3, J 9, L 9, N 4, O 4), leaving 60 deferred to
customArgs; the plugin adds the `video` boolean, and `customArgs` is its own spec; the
diagnostics page is never, and `api-key` stays CLI-only.

Model facts for TASK-007: 11 rows carrying build id, `maxContext`, input types, per-model
`kv` sets with defaults, slot and card notes, pack repo, and the published `.basalt` names
with sizes. Exemplified names are flagged so they are not copied (`Gemma-4-26B-A4B-it.basalt`
and `-31B-it.basalt`, `DeepSeek-V4.1-Flash-1017-UD-Q2_K_XL.basalt`, the GLM conversions,
`Hy4-flash-Q4_K_M-test.basalt`, `Qwen3.8-27B-QUASAR-NVFP4-UBTree.basalt`);
`Inkling-2-Mini-NVFP4-DQ8.basalt` is named loadable but is not in the repo. Every drafter,
DSpark included, is a section inside the one `.basalt` file (`docs/model-file.md:3`,
`docs/basalt-file-changelog.md:38`), so no separate drafter artifact exists to download.

Upstream disagreements flagged in the gap file section 12: Flash-Next KV-pool versus
fixed-slot (`docs/running.md:12-13` and its guide against
`docs/configuration/index.md#slots:154-155`); which models read video
(`docs/running.md:243` against `docs/models/models.json:6`); the per-model `kv` table
coverage; DeepSeek `gpu-mode split` (`docs/models/index.md:20` against
`docs/configuration/gpus.md#modes:44` and `docs/changelog/index.md:8`); and the Qwen3.8-27B
native versus rope-extended context ceiling.

Gate hazard for later tasks: the server at `d7c2f0c9` refuses a binary that predates
`--list-flags` (`serve/config.py:32-43`), so a launch against the existing 2026-11-08
engine build fails before the model loads; the rebuild stays in TASK-011.

Ten pre-existing plugin issues are listed in the gap file section 13. Headlines: the `gpu`
field still suggests `auto` (an error since 0.5.7), `guidelines.ts` and the `gpu` parameter
check disagree about sm_121, `spec` is pinned to 8 over the documented DeepSeek default of
6, the DeepSeek VRAM row prices `fp16` where upstream defaults to `fp8`, and
`SYSTEM_DEPS.ffmpeg` has no `winget` route and probes the CLI rather than the runtime
libraries.

### TASK-003 parameters-surface (2026-12-03)

Deliverable: the `BASALT_PARAMETERS` surface data in
`packages/providers/src/engines/basalt/basalt.ts` (13 specs to 49) plus
`packages/providers/tests/basalt.spec.ts`. No adapter, OS profile, dep plan,
model-default, VRAM, preset, or guideline file was touched; the Basalt clone
was only read.

Surface shape: 49 specs over eight form groups (Engine 9, Vision 5,
Concurrency 4, Memory 8, Sampling 9, Reasoning 4, Server 8, Artifacts 2), the
Q2 35 new fields plus the Q3 `video` boolean. Block placement follows the
docs' Where column: `server` 8, `models[]` (docs `entry`) 26, `engine` 14, one
spec with no config target (`video`). A test asserts the block map for all 49
and the dash-key spelling invariant (the parser only lowercases and maps `_`
to `-`, so each camelCase form key names `deploy.key`).

The seven fix rows:

- `gpu`: value text `0` / `0,1` / `all`, `auto` gone (refused since 0.5.7,
  `gpus.md#gpus:23`); the constraint states the two accepted capabilities
  explicitly (SM 120, SM 121 on Arm64, `docs/arm64.md#building:15`), so the
  gap's issue 2 half lands here (the `guidelines.ts` half stays TASK-007's).
- `parallel`: form max 8 to 64 (`index.md#slots:155`, `PARALLEL_MAX` at
  `serve/config.py:21`).
- `maxContext`: defaultValue 4096 to 8192, the engine default
  (`index.md#context-and-kv-cache:96`, `include/basalt/program/options.hpp:19`);
  form max 262,144 to 1,048,576 (`docs/models/index.md:12`). The entry
  placement of `max-context` is the accepted deviation the gap's section 2
  records; unchanged.
- `kv`: 4 options to the 7-value union (fp16, int8, q4_0, k8v4, k8v5, nvfp4,
  fp8), each option's `note` carrying its model set and bytes-per-cell
  (`index.md#context-and-kv-cache:97`, `docs/models/index.md:18`); default
  stays fp16 (the declared default model is a Flash-Next pack).
- `vram-reserve-mib`: form min 256 to 128 (Linux's floor), description
  carries the 256 floor, the Flash-Next 300 lowering, Inkling-2-Mini holding
  1 GiB, and the Linux 320 floor `--parallel 4` raises to
  (`index.md#expert-cache-and-memory:108`, `running.md#memory-floors:202`).
- `spec`: the pinned `defaultValue: 8` is dropped. Verification the plan
  asked for: a spec with no default and no config value IS omitted from the
  rendered file (`packages/core/src/spec-render.ts` `specConfigValue` 53-55
  feeds `configFileFromSpecs` 197-198, `if (value === undefined) continue`),
  so the engine's per-model default rules when the field is untouched and no
  alternate encoding was needed. The surface test's bare-defaults render now
  asserts `spec` is absent from the engine block.
- `vision`: the option list is unchanged (off, dynamic, cpu, plus the
  free-text GPU number); the notes now carry the per-model modes
  (`docs/models/index.md:16`) and the comment records that the key refuses a
  boolean (`serve/config.py:120-125`).

Deviation from the task text, recorded: `customArgs` is not a `ParameterSpec`.
No engine surface declares it anywhere in `packages/providers/src/engines/`
(the grep for a `customArgs` spec key returns nothing); the established shape
is the card's Custom Arguments panel writing `config.customArgs` for every
engine, the way `modelDirectory` is a card-owned config field with no spec,
and the adapters merging `customArgFlags(config)` into argv. Declaring a spec
would add a second control that duplicates the panel and whose string value
the panel reads as zero rows (`normalizeCustomArgs` maps a non-array to `[]`),
and a `config` engine-block target would write the raw `[{key, value}]` list
into the file, where an unknown key stops the start
(`serve/config.py:204-235`). The documented route is the command line
(`serve/config.py:59-72`, words argparse does not know go to the engine as
typed, and the command line beats the file per
`index.md#how-settings-are-given:34`), which is the gap's own verdict;
TASK-004 wires `customArgFlags` in the adapter. The surface doc comment names
the carrier so the surface still records the pass-through.

Two smaller encodings: `video` declares an empty deploy target list, so it
renders nothing today (upstream has no such key; the OMIT GATE is TASK-004's
adapter work, and the test pins that neither block ever gets a `video` key).
`alias` declares its docs placement (`models[]`, key `alias`) with the
comment recording that `BasaltAdapter.configFileContent` restamps the entry's
alias from `basaltServedName`, so the adapter's stamp wins until a per-model
table can supply it.

Gates, all at one HEAD with the tree clean after each build:

- `pnpm build`: `tsc -b --force`, client bundle, `build-format.mjs` inside
  the build, `verify-emit: 784 tsc artifacts intact`. `git status --porcelain`
  named only `basalt.ts`, its four `lib` artifacts, and `basalt.spec.ts`: no
  phantom newline churn, so no separate `build-format.mjs` run was needed.
- `npx vitest run packages/providers packages/core`: 48 files, 907 tests
  passed (basalt.spec.ts 52).
- Full `npx vitest run`: 104 files, 2074 tests passed.
- `pnpm typecheck` and `pnpm typecheck:tests`: clean. `pnpm lint`: clean.

Discovered issues this task handed to the parent (no pre-existing issue in
the gap file's section 13 changed status except issue 2, whose basalt.ts half
is now fixed):

1. `parallel` renders `parallel: 1` for every model (its declared default),
   while `running.md#concurrent-requests:14` says a KV-pool model refuses
   `--parallel`. Newly reachable the moment TASK-007 adds the KV-pool packs:
   either the per-model facts table omits the key per model or the default
   goes. Pre-existing shape (the default was 1 before), new exposure.
2. The three new `kv` values (k8v5, nvfp4, fp8) have no term in
   `BASALT_VRAM_MODELS[].kvBytesPerToken`, so the meter answers "no measured
   figures for the X KV format" (`estimator.ts:291-294`). Honest degradation,
   but the row needs the formats priced (TASK-007).
3. `service.collectSpecs()` dedupes specs by key across engines in
   registration order, and Basalt registers last, so its `temperature`,
   `topP`, and `minP` (and the pre-existing `port`, `gpu`, `vision`, `spec`,
   `parallel`, `kv`, `maxContext`) read another engine's spec in the
   cross-engine config-warning path. Harmless today, wrong bounds if a
   warning ever prices them.
4. A boolean spec without a `defaultValue` (`kvPool`) renders an unchecked
   box while the upstream rule is on-by-absence: the form model cannot show
   "unset" for a checkbox (`ui/src/form.ts` `resolveValue`). Left unset-and-
   omitted deliberately, because the off value DeepSeek refuses is the
   dangerous direction.
5. `residentExperts` still forces `true`, which replaces upstream's
   automatic `resident` sizing (`index.md#automatic-settings:47`, gap 1.10);
   the comment records it, and the automatic figure belongs with the
   per-model facts table.
6. The `gpu` constraint now rejects a card above SM 121 (the old test was
   `sm < 120`), the deliberate reading of "Blackwell SM 120 or SM 121 only"
   the gap row asks for. A future SM 130 card needs the pair widened.
7. The `maxContext` default move (4096 to 8192) also raises the meter's KV
   price for an untouched Basalt card, since the estimate reads the resolved
   `config.maxContext`. That is the engine's real default, so the new figure
   is the accurate one; a preset row that pins 32768 still wins.

### TASK-005 os-build-profiles (2026-12-03)

Deliverable: the Basalt build-step data and its header comments in
`packages/providers/src/engines/basalt/basaltLinux.ts`, `basaltWindows.ts`, and
`basaltMacOS.ts`, plus the build-step assertions in
`packages/providers/tests/basalt.spec.ts`. No parameter, adapter, dep, OS
profile beyond Basalt's three, platform, or dep-plan file was touched; the
clone was only read.

Both configure invocations now pass the required model list, and nothing else
in the step strings changed:

- Linux and macOS (the macOS profile is the Linux object):
  `cmake -S {dir} -B {dir}/build -DCMAKE_BUILD_TYPE=Release
  -DBASALT_MODELS=all && cmake --build {dir}/build -j`.
- Windows: the same option appended to the configure inside the existing
  `cmd /c "call ...vcvars64.bat" && ...` step, `-G Ninja` kept, so the
  developer shell is what CMake sees.

`all` rather than a per-model list because the card's model choice is not a
build input here, and a build that leaves a model out refuses that pack at
load (`docs/building.md#building-only-some-models:20` for the required option,
`building.md:44-47` for the load failure, `building.md:23-32` for the eight
ids). Both headers now carry those ids and the narrower-list option as the
documented way to cut build time.

Arm64 stayed out of the steps, per the ruling. The headers record the
limitation with upstream's own reason for why it is harmless here: a build
carries one CPU architecture and one compute capability (`docs/arm64.md:4-5`),
the Arm64 recipe adds `-DCMAKE_CUDA_ARCHITECTURES=121` (`arm64.md:15`), but
CMake picks Arm64 from the machine and already defaults the capability to 121
there, so the flag "only says it" (`arm64.md:23-24`). The plugin has no
CPU-architecture concept, so no step adds an architecture flag and the Windows
step keeps the x86-64 Visual Studio 18 Community path; both need a manual edit
of the card's build command on such a host. The macOS header gained the
platform list upstream documents (Linux x64, Windows x64, Linux Arm64, no
Apple route, `docs/platforms.md:3-4`); the profile still aliases the Linux one.

Verified, unchanged: `platform.ts` seeds `defaultBuildCommand` from
`engineBuildSteps('basalt')` and `engineBuildSteps(engineId, os)` per OS, and
`deps.ts` derives `basalt: engineDepPlan('basalt')` entirely from the profiles.
Neither carried a baked Basalt command string, so nothing needed rerouting.

Gates, all at one HEAD with the tree clean after each build:

- `pnpm build`: `tsc -b --force`, client bundle, `build-format.mjs` inside the
  build, `verify-emit: 784 tsc artifacts intact`. `git status --porcelain`
  named only the 16 intended files (3 src, their 12 `lib` artifacts, the test):
  no phantom newline churn, so no separate `build-format.mjs` run was needed.
- `npx vitest run packages/providers`: 21 files, 468 tests passed.
- Full `npx vitest run`: 104 files, 2075 tests passed.
- `pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint`: clean.

Notes for the parent:

1. The DoD named `engine-os.spec.ts` for the new assertions, but no Basalt
   build-step string lives there: the grep for `DCMAKE_BUILD_TYPE` across
   `packages/*/tests` finds only `basalt.spec.ts` (the 'Basalt OS profiles'
   describe) and a type-check fixture literal there that names no Basalt
   profile. The assertions were added where the command is pinned, and the new
   'names every model to the configure on both routes' test also pins that no
   route grows a `-DCMAKE_CUDA_ARCHITECTURES` flag.
2. `-DBASALT_MODELS=all` makes the engine build every model, which is the
   slowest option upstream documents (`building.md:20-21`: leaving DeepSeek
   out skips most of the build time). The build step is user-editable on the
   card, and the header names the id list, so the trade is visible rather than
   forced; a per-model list keyed on the card's selected packs would be the
   alternative, and it needs a build-per-pack model that no plugin concept
   exists for.
 3. The Windows build-tool floors in the gap's build-profiles section (Ninja,
    MSVC 19.50, CMake 3.24) and the stale-binary rebuild note from the same gap
    row were not in this task's scope and stay where they are: the dep declarations
    are unchanged (`SYSTEM_DEPS.cmake`, `.ninja`, `.visualStudio`, `.cudaToolkit`),
    and the stale-binary acceptance is TASK-011's.

 ### TASK-006 deps-ffmpeg (2026-12-03)

 Deliverable: `pypdf` in the five `BASALT_PYTHON` pip lists (requirements.txt
 at `d7c2f0c9`), the Python 3.10 floor and the winget-host `python`
 interpreter in its probe, the new engine-owned `basalt-ffmpeg` dep in
 `packages/providers/src/engines/basalt/basaltFfmpeg.ts` (four-library
 ctypes probe per `docs/platforms.md#ffmpeg-for-video:71-76`; apt pinned to
 the Ubuntu 26.04 FFmpeg 8 runtime set with the drift tradeoff commented;
 dnf `ffmpeg-libs`, pacman and brew as named, winget probe-only because no
 package provably satisfies the beside-basalt.exe-or-PATH rule), and the
 cited MSVC 19.44 / VS 2022 + CMake 3.24+ floor replacing the uncited 19.50
 claim in the `basaltWindows.ts` header. `BASALT_FFMPEG` rides the end of
 `BASALT_LINUX` (macOS inherits) and `BASALT_WINDOWS` deps per the Q3
 ruling; `engineDepPlan('basalt')` derived it with no `deps.ts` edit,
 asserted in `deps.spec.ts` alongside `basalt.spec.ts`.

 Probe limits recorded in the module doc: the Windows probe sees only
 PATH-reachable DLLs (a beside-`basalt.exe` placement reads missing), the
 release-9 suffix row is extrapolated from the doc's `avformat-63.dll`, and
 NVDEC presence is not modelled. `SYSTEM_DEPS.ffmpeg` (the shared
 CLI-probing, -dev-installing dep for the linking engines) is unchanged;
 gap issue 6 stays open for those consumers. One pinned premise updated:
 `engine-os.spec.ts` read `git` as the last Linux dep for Basalt.

 Gates: `pnpm build` (verify-emit 788 artifacts), providers 473 passed,
 full suite 2080 passed, `pnpm typecheck`, `pnpm typecheck:tests`, and
 `pnpm lint` clean; the new assertions were seen red (7 failures) with the
 profile wiring reverted.

### TASK-007 models-defaults (2026-12-03)

Deliverable: `BASALT_MODEL_FACTS` in `basalt.ts`, the ten-row Basalt per-model
facts table (model id to label, context ceiling, accepted kv set plus default,
inputs, default spec, parallel refusal flag, build id, pack repo, artifact
file, served name), one cited row per `.basalt` artifact at `d7c2f0c9`; the
two existing pack constants stay the values the first two rows carry, and
`basaltServedName` now resolves through the table's servedName column with the
basename fallback. `model-defaults.ts` projects its ten Basalt rows straight
from the table (DEFAULT_MODELS total 22, the first row stays Qwen3.8-Flash-Next
the UI reads as the engine face). `vram.ts` grows to ten Basalt rows (13
registered total): every accepted kv format priced so the core estimator never
meets an unmeasured pick, the flash-next row gains `k8v5: 79872` (published
928 B per cell, `configuration/index.md:97`), the DeepSeek row gains
`fp8: 13248` (published 920/3,200 ratio of its fp16 width), and the eight new
rows are flagged `estimated` per Q6. `presets.ts` ships one wildcard-class
long-context default preset per artifact (BUILTIN_PRESETS total 15): int8 for
the four artifacts whose narrow option is int8, fp8 for the six whose it is
fp8; the DeepSeek row gained its pack's `kv: 'fp8'`. `guidelines.ts`:
`basalt-needs-blackwell` accepts sm 120 and 121 (`arm64.md:15,23`), and the
new `basalt-open-host-needs-api-key` warn fires on a Basalt `0.0.0.0` host
(`index.md#server:59-60`: upstream never binds an open host keyless, and the
key is command-line only). Q4 kept all three Gemma 4 sizes (one repo, three
files); Q5 kept GLM-5.3-Flash out with the manual-conversion note in the
header.

Notes for the parent:

1. `specDefault`, `parallelRefused`, and `inputs` are carried in the table but
   not yet read at runtime: TASK-004's envelope gating and the `spec` surface
   default are their planned consumers. `contextCeiling` is mirrored today as
   each VRAM row's `nativeMaxContext` and pinned equal to it in
   `vram.spec.ts`.
2. Estimate provenance: the Gemma fp16 per-token figures derive from the
   guide's 32 GB fit table (`gemma4.md:91-97`) with fp8 read as half width;
   the Inkling row does not price the 84.5 MiB FP8 ring buffer or the 4 KiB
   drafter (caveated at the row); new rows take `weightsBytes` as published
   file GB at 1e9 while the two existing rows keep their prior figures
   untouched.
3. The served names of the eight new rows are the upstream `name` field of
   `docs/models/models.json` (spaced, e.g. `Gemma 4 26B A4B`); the two
   constant-pinned served ids are unchanged because they are user-visible.
4. The TASK file carries no "Task completed." checkbox, so the Phase 3 row
   above is the only flip for this task.

Gates: `pnpm build` (verify-emit 788 artifacts, tree stable after the
force), providers/bundle/ui/service 39 files 889 passed, full suite 104
files 2083 passed, `pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint`
clean.

### TASK-004 adapter-video (2026-12-03)

Deliverable: the envelope seal and argv of
`packages/providers/src/engines/basalt/basaltAdapter.ts` plus the tests in
`packages/providers/tests/basalt.spec.ts`. No `basalt.ts` data, parameter
surface, OS profile, dep, default, VRAM, preset, or guideline file was
touched.

- A `basaltFactsRow` read resolves the facts row by the artifact file the
  config's model resolves to (registry key, file name, or the engine
  default; a custom `.basalt` path has no row and gates nothing). The seal
  then suppresses `parallel` for `parallelRefused` rows (ruling on issue 1:
  KV-pool packs no longer receive the declared default), renders
  `video-max-tokens` only when the `video` switch is on and the row lists
  video (ruling on issue 7: the 8192 default is gone for off/unsupported),
  and omits a `kv` the row's `kvFormats` refuse instead of shipping a
  start-breaking value. `configContentWithModelPath` stamping and the
  placeholder/alias flow unchanged.
- `customArgFlags(config)` merges into the serve argv after the
  `--engine-bin` pair, mirroring the infernix/ninfer pattern (accepted
  customArgs deviation now wired).
- `modelInput` adds `'video'` when vision is on, the switch is on, and the
  resolved row lists the input; off vision stays `text` only; a row-less
  custom artifact keeps `text, image`.
- Alias precedence confirmed and pinned: the adapter's `basaltServedName`
  stamp overrides the surface's `alias` field for table packs (a Gemma 4
  row included).

Gates: `pnpm build` (verify-emit 788 artifacts; the tree named only the six
intended files: the adapter src, its four lib artifacts, the test),
providers 482 passed, full suite 104 files 2089 passed, `pnpm typecheck`,
`pnpm typecheck:tests`, and `pnpm lint` clean.

### TASK-008 refactor-engine-pass (2026-12-03)

Deliverable: the behavior-preserving dedupe of the five implementation
commits' files, with the per-risk findings in the task file. No observable
bytes moved: config envelope, argv, presets, VRAM rows, defaults, dep
blocks, build steps, and guideline verdicts are the values the five commits
shipped.

- Moved to the facts table's module (`basalt.ts`): exported
  `basaltFactsRow` (the artifact-file lookup `basaltServedName` looped and
  the adapter duplicated), and `basaltSmSupported` (the accepted SM 120/121
  pair the `gpu` constraint and `guidelines.ts` restated).
- `presets.ts` projects its ten Basalt rows from `BASALT_MODEL_FACTS`
  (`basaltPresetKv`, `BASALT_PRESET_MAX_CONTEXT`); `vram.ts` reads each
  row's `nativeMaxContext` from the table's `contextCeiling`;
  `basaltPythonBinary` (exported from `basaltPython.ts`) is the one
  interpreter read for the pip and FFmpeg probes.
- Bloaters, data clumps, and overengineering: none found; the argument is
  in the task file.

Gates: `pnpm build` (verify-emit 788 artifacts; the tree named only the 31
intended files: 7 src, 24 `lib` artifacts; no phantom churn),
providers/service/ui/core 65 files 1333 passed, full suite 104 files 2089
passed (unchanged count), `pnpm typecheck`, `pnpm typecheck:tests`, and
`pnpm lint` clean. No test was added or edited: every moved path kept its
existing pins.

### TASK-009 tests-green (2026-12-03)

Consolidated gate pass at one HEAD, `114b732e9ff41b2fd7b751f1f1f458a7430b1006`
(HEAD before and after; `git status --porcelain` empty at every measurement).
Every gate was green as landed: no source, test, or `lib` file changed, so
there are no fix commits between `114b732` and this plan commit.

- `pnpm build`: `tsc -b --force`, client bundle, `build-format.mjs`,
  `verify-emit: 788 tsc artifacts intact`. Tree clean after.
- `pnpm typecheck`: clean. `pnpm typecheck:tests`: clean (all eight
  packages).
- `pnpm test`: 104 files, 2089 tests passed.
- `pnpm test:coverage`: exit 0, every `vitest.config.ts` threshold cleared.
  All files: 96.83 lines / 96.34 functions / 88.07 branches / 96.40
  statements against 90 / 93 / 78 / 90. The new Basalt code is well
  covered: the `providers/src/engines/basalt` group reads 99.09 lines /
  100 functions / 91.02 branches / 98.30 statements, with
  `basaltFfmpeg.ts` and the three OS profiles at 100; `guidelines.ts`
  (open-host rule included), `model-defaults.ts`, `presets.ts`, and
  `vram.ts` all read 100.
- `pnpm lint`: clean.
- `prek run --files` over the 70 paths `git diff --name-only
  09418c2..114b732` names (the six implementation commits plus the
  interleaved docs-plan commits): all hooks passed, `jactionlint` skipped
  (no workflow files in the set).

Notes for the parent:

1. Two uncovered lines inside the new Basalt code, both branch-coverable
   but under no threshold pressure: the non-string pass-through early
   return of `repeatableList` (`basalt.ts:548`) and the adapter's
   "model artifact missing (no hub-cache snapshot after download)"
   failure guard (`basaltAdapter.ts:450`).
2. The TASK-009 file carried no completion checkbox; the TASK-008
   precedent line `- [x] Task completed (2026-12-03).` was added to it
   under a Findings heading, and the Phase 4 index row was flipped.

### TASK-010 docs-readme (2026-12-03)

Deliverable: the README's Basalt content and the `basalt.ts` comment
touch-ups. No behavior, data value, adapter, OS profile, dep, default, VRAM,
preset, or guideline file changed; the clone was only read.

- The README carried zero Basalt mentions (engine bullet, Engines table, and
  prose all lacked it), so the refresh created the sections rather than
  editing them: the `Basalt` engine bullet, an Engines table row (the adapter
  reads `supports = { docker: false, local: true }`), and a `### Basalt`
  subsection under Supported Platforms carrying: the ten published `.basalt`
  artifacts with pack repo and pack file (the `BASALT_MODEL_FACTS` repo/file
  columns, gap section 11); the Q5 GLM-5.3-Flash note (engine architecture
  `glm5next` compiled, no published pack, convert with upstream
  `tools/convert/convert.py` and pick the file through the Model path, which
  serves it under the basename fallback); the video toggle semantics (vision
  on plus FFmpeg 6 to 9 plus a video-capable model, the `video-max-tokens`
  render gate with the engine's 8192 default, Linux distro runtime packages
  auto-install, Windows row probe-only with the beside-`basalt.exe`-or-PATH
  manual step); the drafter note (every drafter is a section inside the one
  `.basalt` file, no separate download); and the build commands with the
  required `-DBASALT_MODELS=all` plus the narrowing id list and the
  DeepSeek-build-cost note. Hardware: SM 120 x86-64, SM 121 Arm64 (DGX
  Spark), Linux x64/Arm64 and Windows x64, no Apple route, per
  `docs/platforms.md:1-4`.
- Video model set: the shipped facts rows list `video` for Qwen3.8-Flash-Next,
  Qwen3.8-27B, and Qwen3.6-35B-A3B. Gap section 12 settles upstream's own
  disagreement (running.md names two, models.json three) in models.json's
  favor, which is what the code ships; the README states the three and cites
  the ruling.
- `packages/orchestrator/prompt.md` (package root, not `src/`): grep for
  basalt and for every model family names nothing; the file is the generic
  orchestration prompt. No contradicting statements, no change.
- `basalt.ts` comments: the module header's customArgs line, the `video`
  spec's gate comment, and the `videoMaxTokens` comment are present tense
  describing the shipped `basaltConfigContent` seal and the argv merge
  (TASK-004-era future tense retired). No data value moved; the four `lib`
  artifacts re-emitted (the module JSDoc rides `basalt.d.ts`).

Discovered, for the parent (no fix landed here):

1. Upstream `docs/building.md:23-32` lists eight `-DBASALT_MODELS` ids and
   misses `gemma4`; `cmake/models.cmake:6` (`BASALT_BUILTIN_MODELS`) lists
   nine and the facts table's `buildId` column includes `gemma4`. The README
   names the nine (source truth); `basaltLinux.ts`/`basaltWindows.ts`
   headers still mirror the stale eight.
2. The `video` spec's `description` string names only two video models where
   the facts table and `modelInput` serve three; user-facing copy, not a
   comment, so it stayed.
3. `docs/zh/README.md` was out of scope and now lacks the Basalt section.

Gates, all at one HEAD with only the six intended files dirty (README,
`basalt.ts`, its four `lib` artifacts): `pnpm build` (verify-emit 788
artifacts, tree stable after the force, no phantom churn), `npx vitest run
packages/bundle packages/providers packages/ui packages/client` 67 files
1399 passed, `pnpm test` 104 files 2089 passed, `pnpm typecheck` and `pnpm
lint` clean, `prek run --files` clean on the staged set. No test pins README
bytes (the `spells the README CMake commands` test asserts the profile
constants, which the shipped commands still match).
