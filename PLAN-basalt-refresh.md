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

 - [ ] [TASK-003-parameters-surface](docs/PLAN-basalt-refresh-TASK-003-parameters-surface.md)
 - [ ] [TASK-004-adapter-video](docs/PLAN-basalt-refresh-TASK-004-adapter-video.md)
 - [ ] [TASK-005-os-build-profiles](docs/PLAN-basalt-refresh-TASK-005-os-build-profiles.md)
 - [ ] [TASK-006-deps-ffmpeg](docs/PLAN-basalt-refresh-TASK-006-deps-ffmpeg.md)
 - [ ] [TASK-007-models-defaults](docs/PLAN-basalt-refresh-TASK-007-models-defaults.md)
 - [ ] [TASK-008-refactor-engine-pass](docs/PLAN-basalt-refresh-TASK-008-refactor-engine-pass.md)

### Phase 4 - Verification and docs

 - [ ] [TASK-009-tests-green](docs/PLAN-basalt-refresh-TASK-009-tests-green.md)
 - [ ] [TASK-010-docs-readme](docs/PLAN-basalt-refresh-TASK-010-docs-readme.md)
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
