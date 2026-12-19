# TASK-05: user-facing captures (README.md, docs/zh/README.md, docs/basalt-api-gap.md)

Files: `README.md`, `docs/zh/README.md`, `docs/basalt-api-gap.md`. No code.

## README.md

1. The Basalt "**Models.** The Model dropdown offers the eleven published
   `.basalt` packs" sentence: eleven → twelve.
2. The pack table: add a row after the Gemma 4 12B row, matching the table's
   column alignment style:
   `| Muse Glimmer 1.5 30B | `jesdga/Muse-Glimmer-1.5-Basalt`           | `Muse-Glimmer-1.5-30B-NVFP4.basalt`                          |`
3. The "**Video input.**" paragraph: the model list "Qwen3.8-Flash-Next,
   Qwen3.8-27B, Qwen4-35B-A3B, and Qwen3.6-35B-A3B." gains
   ", and Muse Glimmer 1.5"; and after the models.json-ruling sentence add:
   "Muse Glimmer 1.5 reads video per its `docs/models/museglimmer.md` guide;
   its `docs/models/models.json` row still lags with text-only input."
4. The build-ids sentence ("The ids: `qwen4exp` ..."): insert
   ", `museglimmer` Muse Glimmer 1.5" before the final "` and `glm5next`
   GLM-5.3-Flash`" item.

## docs/zh/README.md

Mirror the same four changes in the Chinese Basalt section: the pack-count
sentence ("模型下拉提供 …"), the pack table row, the video-input paragraph's
model list (add Muse Glimmer 1.5 and the models.json-lag sentence, in
Chinese), and the build-ids list (add `museglimmer`).

## docs/basalt-api-gap.md

In section 11 "Model facts", append a table row after the GLM-5.3-Flash row,
following the section's column layout:

`| Muse Glimmer 1.5 | `museglimmer` | 1048576 | text, image, video (the guide; the current `models.json` row still says text-only and `pack: null`) | fp16 (default), int8, fp8, nvfp4 (`docs/models/museglimmer.md#memory`) | dense 52 layers (39 windowed, 13 global); KV-pool slots up to 64 (`#slots`); split to 8 cards with the main card filled first, peer refused (`#several-cards`, `#not-supported`) | `jesdga/Muse-Glimmer-1.5-Basalt` | `Muse-Glimmer-1.5-30B-NVFP4.basalt` (17.98 GiB published; 16.24 GiB without the drafter, `#pack`) | DFlash 2 in the pack (1.74 GiB), `--spec` 16 (`#drafter`) |`

After the section's "Truth carriers:" paragraph, add one sentence: "The Muse
Glimmer 1.5 row cites `docs/models/museglimmer.md` fetched 2026-12-19; the
machine-readable `models.json` row lags upstream's own guide and the
`docs/models/index.md` column, and the guide rules (the row-by-row capture
stays at the `3548683` baseline for every other model)."

DoD: grep shows twelve `.basalt` pack rows in each README table and the new
row in the gap doc; no other numbers or sentences change.
Commit: `docs(basalt): capture the Muse Glimmer 1.5 pack in the README and the gap doc`,
staging the three files, after `prek run --files` on them.
