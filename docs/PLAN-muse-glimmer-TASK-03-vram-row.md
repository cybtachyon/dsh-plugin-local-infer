# TASK-03: add the Muse Glimmer estimated VRAM row (vram.ts)

File: `packages/providers/src/vram.ts` only. Append this row at the end of
`BASALT_VRAM_MODELS` (after the `'gemma-4-12b'` row), verbatim:

```ts
  // Muse Glimmer 1.5 30B (NVFP4 pack): the weights term is the guide's
  // published 14.6 GiB main-card figure (docs/models/museglimmer.md#memory);
  // the 1.74 GiB DFlash 2 drafter rides inside the pack's 17.98 GiB file and
  // the 50-layer vision tower stays page-locked with no VRAM held between
  // requests, so neither adds resident weights. The KV terms are the guide's
  // published per-position figures over the 13 global layers: fp16 13 KiB,
  // int8 6.9 KiB, fp8 6.5 KiB, nvfp4 3.7 KiB, each the per-cell figure (512,
  // 272, 256, 144 bytes) doubled and times 13. The 39 windowed layers' fixed
  // 4,096-position rings (156 MiB at fp16) do not grow per position and are
  // not priced, the Gemma 4 convention; nvfp4 leaves them fp16 (Meta's
  // recipe). The workspace, fixed-session, and activation terms ride the
  // dense siblings' order for a model this size.
  {
    id: 'muse-glimmer-15-30b',
    source: 'estimated',
    weightsBytes: 14600000000,
    workspaceBytes: 536870912,
    nativeMaxContext: BASALT_MODEL_FACTS['muse-glimmer-15-30b'].contextCeiling,
    seqFixedBytes: 10485760,
    seqPerToken: 0.0625,
    kvBytesPerToken: {
      fp16: 13312,
      int8: 7072,
      fp8: 6656,
      nvfp4: 3744,
    },
  },
```

The `import { ... BASALT_MODEL_FACTS ... }` edge already exists in the file;
no import change is needed (verify the facts object is already imported,
which the other rows' `nativeMaxContext` reads prove).

DoD: `pnpm build` passes. Stage this file plus the re-emitted
`packages/providers/lib/vram.js`/`.d.ts`/maps, then commit: `feat(basalt):
price the Muse Glimmer 1.5 pack in the VRAM models`, after `prek run --files`
on the staged paths.
