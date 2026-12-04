# TASK-002 api-gap-analysis

Phase 2 - API capture. Depends on: TASK-001.

From the updated clone, build the gap table between upstream truth and the
plugin surface, saved as `docs/basalt-api-gap.md`:

- `docs/configuration/index.md` (plus `models.md`, `sampling.md`) setting
  rows vs `BASALT_PARAMETERS` (packages/providers/src/engines/basalt/basalt.ts):
  keys, blocks (server / models[] / engine), types, defaults, bounds. Note
  the per-model KV value sets, `parallel` up to 64, context up to 1,048,576,
  `vram-reserve-mib` per-model floors, and the drafting section vs `spec`.
- `docs/building.md` mandatory `-DBASALT_MODELS` vs the plugin buildSteps
  (basaltLinux.ts, basaltWindows.ts, platform.ts, deps.ts).
- `docs/running.md#video` + `docs/platforms.md#ffmpeg-for-video` vs the
  plugin's absent video toggle and absent FFmpeg dep.
- `docs/models/models.json` + the model guides vs the Basalt rows of
  `DEFAULT_MODELS` (model-defaults.ts), `vram.ts`, `presets.ts`, and
  `basaltServedName`.
- DSpark drafting support: `docs/models/deepseek41.md`, `ernie55.md`,
  `inkling2.md` (dspark.* packs, drafter-attached artifacts).
- Arm64 / compute capability 12.1 (docs/arm64.md) vs the `gpu`
  hardwareConstraint (`sm < 120`) and the `basalt-needs-blackwell` guideline
  (guidelines.ts, `hw.gpu?.sm !== 120`).
- `requirements.txt` (adds pypdf) vs `BASALT_PYTHON` pip list.
- The new `basalt --list-flags` command (run it in the checkout; safe, no
  CUDA) as engine-flag spelling truth.

Apply the Q2 capture scope to mark every gap row fix or defer.

**Decision (Q2):** curated surface plus these new field groups: A (gpu-mode,
gpu-share, peer-reserve-mib), B core (kv-resident, rope-scaling, rope-scale),
H (max-running, kv-pool, stall-seconds), J (alias, grammar, lazy, idle-unload,
idle-sleep, fit-max-tokens, model-cache-mib, min-free-vram-mib,
max-payload-mib), L (temperature, top-p, top-k, min-p, presence-penalty,
frequency-penalty, repetition-penalty, penalty-last-n, seed), N
(reasoning-effort, reasoning-budget-tokens, thinking-loop-tokens,
answer-room), O (video-max-tokens, image-url-host, image-dir,
image-remote-only), plus the `video` boolean and `customArgs` pass-through.
Groups C, D, E, F, G, I, K, M, P and all diagnostics rows: verdict defer
(reachable through customArgs). api-key stays CLI-only (never the file).

## Definition of Done

- `docs/basalt-api-gap.md` committed; every row cites its upstream doc line
  (file + heading) at the clone commit.
- Every gap row carries a fix/defer verdict.
