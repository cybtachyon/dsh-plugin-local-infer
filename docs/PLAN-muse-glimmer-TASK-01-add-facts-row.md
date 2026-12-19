# TASK-01: add the Muse Glimmer facts row and union member (basalt.ts)

File: `packages/providers/src/engines/basalt/basalt.ts`. No other file.

1. Add `| 'muse-glimmer-15-30b'` to the `BasaltModelId` union, after
   `| 'gemma-4-12b'` (table order matches the dropdown order).
2. Append this row at the end of `BASALT_MODEL_FACTS` (after the
   `'gemma-4-12b'` row), verbatim:

```ts
  // Muse Glimmer 1.5 30B: Meta's dense pack, built from Meta's NVFP4
  // release bit for bit (docs/models/museglimmer.md#pack, fetched
  // 2026-12-19). The 39 windowed layers keep fixed 4,096-position rings;
  // the 13 global layers grow with `--max-context` up to 1,048,576
  // (docs/models/museglimmer.md#memory). One request runs at a time
  // unless `--max-running` asks for up to 64 (#slots). `--gpu-mode peer`
  // is refused: a dense model has no experts to lend; split runs up to
  // 8 cards with the main card filled first (#several-cards).
  'muse-glimmer-15-30b': {
    label: 'Basalt Muse Glimmer 1.5 30B (NVFP4)',
    contextCeiling: 1048576,
    // The `--kv` set of docs/models/museglimmer.md#memory: fp16 default,
    // int8, fp8, nvfp4 (nvfp4 quantizes only the 13 global layers; Meta's
    // recipe).
    kvFormats: ['fp16', 'int8', 'fp8', 'nvfp4'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 16, // DFlash 2 drafter in the pack (docs/models/museglimmer.md#drafter)
    buildId: 'museglimmer',
    repo: 'jesdga/Muse-Glimmer-1.5-Basalt',
    file: 'Muse-Glimmer-1.5-30B-NVFP4.basalt',
    servedName: 'Muse Glimmer 1.5', // the models.json `name` field
  },
```

3. Update every "eleven" model-count phrase in the file's prose to "twelve"
   (four places: the module header doc comment "the eleven loadable models'
   context ceilings", the `BasaltModelId` doc "the eleven loadable
   `.basalt` models", the `BASALT_MODEL_FACTS` doc "lists the eleven
   loadable models", and the `basaltServedName` doc "The eleven artifacts").
   In the `BASALT_MODEL_FACTS` doc comment, after the GLM-5.3-Flash sentence,
   add one sentence: "Muse Glimmer 1.5 joins from the
   `docs/models/museglimmer.md` guide fetched 2026-12-19; its
   `docs/models/models.json` row still lags (text-only input, `pack: null`),
   and the guide is the cited source. Mistral 5 Nano has a published pack on
   current upstream `main` but no row here: the surface baseline (clone
   commit `3548683`) predates it."

DoD: `pnpm build` passes from the repo root (the full-suite tests are updated
in TASK-04 and may still fail; a targeted vitest run of the facts-table test
may still fail on the pinned list, that is expected). Stage this file plus
its emitted tracked outputs (`packages/providers/lib/engines/basalt/basalt.js`
and `.d.ts` and maps), then commit: `feat(basalt): add the Muse Glimmer 1.5
pack to the facts table`, after `prek run --files` on the staged paths.
