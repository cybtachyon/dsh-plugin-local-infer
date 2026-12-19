# TASK-02: name Muse Glimmer 1.5 in the model-scoped surface text (basalt.ts)

File: `packages/providers/src/engines/basalt/basalt.ts` only. These curated
notes and descriptions enumerate the models each value or bound applies to;
each must stay truthful now that `muse-glimmer-15-30b` is in the facts table.
Make exactly these edits (the per-model facts are cited from
`docs/models/museglimmer.md`, fetched 2026-12-19, and the shared
`docs/models/index.md` Muse Glimmer 1.5 column):

1. `BASALT_KV_OPTIONS`, the `int8` option note: append
   ", Muse Glimmer 1.5 at 6.9 KiB over its 13 global layers".
2. `BASALT_KV_OPTIONS`, the `fp8` option note: append
   "; Muse Glimmer 1.5 takes it at 6.5 KiB per position against fp16 at
   13 KiB, and its window rings quantize with it".
3. `BASALT_KV_OPTIONS`, the `nvfp4` option note: append
   ", Muse Glimmer 1.5 3.7 KiB per position over its 13 global layers,
   Meta's recipe, with its fixed window rings left fp16".
4. `BASALT_VISION_OPTIONS`, the `dynamic` option note: change the model list
   ending "...Inkling-2-Mini and the Gemma 4 26B A4B and 31B packs take" to
   "...Inkling-2-Mini, the Gemma 4 26B A4B and 31B packs, and Muse Glimmer
   1.5 take" (`--vision dynamic` is the pack's only vision mode,
   docs/models/museglimmer.md#images-and-video).
5. `GPU_MODE_OPTIONS`, the `peer` note: change the refusal tail "refused for
   Qwen3.6-35B-A3B and Gemma 4" to "refused for Qwen3.6-35B-A3B, Gemma 4 and
   Muse Glimmer 1.5".
6. `GPU_MODE_OPTIONS`, the `split` note: before the "; refused for" tail add
   ", Muse Glimmer 1.5 up to 8 with the main card filled first".
7. `REASONING_EFFORT_OPTIONS`, the `xhigh` note: change "Inkling 2 Mini only;
   every other model refuses it" to "Inkling 2 Mini and Muse Glimmer 1.5
   (512 in its template); every other model refuses it".
8. `REASONING_EFFORT_OPTIONS`, the `max` note: change "Qwen4-35B-A3B reads
   max as its xhigh template level" to "Qwen4-35B-A3B and Muse Glimmer 1.5
   read max as their xhigh template level; Muse Glimmer 1.5 reads none as
   low".
9. `reasoningEffort` spec description: before "and GLM-5.3-Flash is
   unmeasured" insert "Muse Glimmer 1.5 folds max into xhigh and none into
   low, ".
10. `spec` (Speculation) spec description: change "16 for Qwen3.8-27B" to
    "16 for Qwen3.8-27B and Muse Glimmer 1.5".
11. `maxContext` spec description: change "1,048,576 for DeepSeek-V4.1-Flash,
    Qwen4-35B-A3B, Hy4-flash, Inkling-2-Mini and ERNIE-5.5-Flash" to
    "1,048,576 for DeepSeek-V4.1-Flash, Qwen4-35B-A3B, Hy4-flash,
    Inkling-2-Mini, ERNIE-5.5-Flash and Muse Glimmer 1.5".
12. `video` spec description: change "(Qwen3.8-Flash-Next, Qwen3.8-27B,
    Qwen4-35B-A3B and Qwen3.6-35B-A3B; the others refuse a video part)" to
    "(Qwen3.8-Flash-Next, Qwen3.8-27B, Qwen4-35B-A3B, Qwen3.6-35B-A3B and
    Muse Glimmer 1.5; the others refuse a video part)".

Keep each edit inside the existing string literal; wrap prose lines at the
file's existing width. Do not touch any other option note (kvResident,
ropeScaling, prefill, expertCache, maxRunning need no change: the guide names
no resident-KV, RoPE, or expert feature for the pack, and `max-running` up to
64 is already the surface-wide rule).

DoD: `pnpm build` passes. Stage this file plus the re-emitted
`packages/providers/lib/engines/basalt/basalt.js`/`.d.ts`/maps, then commit:
`feat(basalt): name Muse Glimmer 1.5 in the model-scoped surface notes`,
after `prek run --files` on the staged paths.
