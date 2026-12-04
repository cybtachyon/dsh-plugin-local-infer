# PLAN-basalt-refresh

Objective: bring `dsh-plugin-local-infer`'s Basalt engine implementation into
100% agreement with the current upstream CLI/config API
(https://github.com/jesdga95/basalt, local clone
`/home/derek/.cache/dsh/infer/basalt`, at `f19f69e6`, 2,136 commits behind
`origin/main`). Covers the Linux/macOS/Windows engine profiles, the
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
  `basalt --list-flags` output (added upstream after the plugin snapshot);
  that command touches no CUDA and is safe to run here.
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

 - [ ] [TASK-001-update-clone](docs/PLAN-basalt-refresh-TASK-001-update-clone.md)

### Phase 2 - API capture

 - [ ] [TASK-002-api-gap-analysis](docs/PLAN-basalt-refresh-TASK-002-api-gap-analysis.md)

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
