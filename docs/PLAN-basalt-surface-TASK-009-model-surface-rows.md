# TASK-009 Carry the new pack through the VRAM, default-model, and preset rows

## Objective

Make the eleventh facts row visible to the estimator, the card's Model dropdown,
and the preset resolver.

## Files

`/tmp/basalt/facts-baseline.md` carries the upstream per-model extract, including
the published pack sizes, if the clone at `/tmp/basalt/repo` is gone.

- `packages/providers/src/model-defaults.ts`: the Basalt rows project from
  `BASALT_MODEL_FACTS`, so the new row should appear with no data edit. Confirm it
  does, and update the module header that says "the ten `.basalt` artifacts".
- `packages/providers/src/vram.ts`: add the Qwen4-35B-A3B `VramModel`. Follow the
  pattern of the other Basalt rows: `source: 'estimated'`, the weights term at the
  published file size (34,384,266,513 bytes), the KV per-token terms from the
  `docs/models/qwen4-35b-a3b.md` memory section and the `kv` row of
  `docs/configuration/index.md`, and `nativeMaxContext` from the facts row's
  `contextCeiling`. Say in the row comment which figures are estimated and which
  upstream measured.
- `packages/providers/src/presets.ts`: `BASALT_PRESETS` projects from the facts
  table through `basaltPresetKv`. Confirm the new row lands, and check that
  `basaltPresetKv`'s int8-else-fp8 pick still fits a model whose narrow measured
  format is int8 ("recommended" for this pack).

## Definition of done

- The default model list, the Basalt VRAM models, and the Basalt presets each carry
  one entry per facts row, and a test asserts the three counts equal the table
  (TASK-012 adds it if it does not exist already).
- The new estimator row returns a finite estimate for a bare config and for a
  32,768-token context at each `kv` format the model accepts.
- `pnpm typecheck` and `npx vitest run packages/providers` pass except the residue
  TASK-005 recorded.

## Result (2026-12-10)

### The VRAM row

`packages/providers/src/vram.ts`, `BASALT_VRAM_MODELS` gained `qwen4-35b-a3b`
between the `qwen38-27b` and `qwen36-35b-a3b` rows, the facts-table position the
id-order test asserts. Every term is derived in the row's own comment:

- `weightsBytes: 34384266513`, the published default pack
  (`jesdga/Qwen4-35B-A3B-Basalt`, `Qwen4-35B-A3B-NVFP4.basalt`; hub metadata per
  TASK-008). Most of that file is the IQ4_NL n-gram table `--ple-io direct`
  streams from the SSD (docs/models/qwen4-35b-a3b.md:18), so the floor overstates
  resident weights: the comment says so and names the Gemma 4 26B A4B row as the
  same convention.
- `workspaceBytes: 536870912`, `seqFixedBytes: 10485760`, `seqPerToken: 0.0625`:
  the Flash-Next row's order (same `qwen4exp` build id, same one-card class).
  Upstream's 4.5 GiB fixed non-expert overhead (docs/models/qwen4-35b-a3b.md:39)
  is dense and drafter weights the file floor already carries, and the comment
  says the terms are the row's own estimates.
- `nativeMaxContext: BASALT_MODEL_FACTS['qwen4-35b-a3b'].contextCeiling`.
- KV per position: `int8: 11800` and `nvfp4: 7000` are the guide's measured pair,
  "7.0 KB a token against int8's 11.8" (docs/models/qwen4-35b-a3b.md:86), read as
  decimal kB (the convention of the same doc's 1.2 kB a cell against 1.16 GiB at
  1,048,576 cells, :132). `fp16: 23600` is the `kv` row's stated halving
  (docs/configuration/index.md:120). Upstream states no figure for `q4_0`, `k8v4`
  or `k8v5` on this model (they "are accepted as on Flash-Next and are not
  measured", :86), so those three price this row's own int8 term at their code
  widths, 1/2, 3/4 and 13/16, the way the Flash-Next row prices its unmeasured
  formats. The pair sitting above the bare K+V geometry (10 QSA layers by 2 KV
  heads by 256 head-dim at a byte an element, :51) is the indexer's keys, and the
  comment records that reading.
- One card: `maxGpus` is 1, so no split or peer variant, and the comment says so.

Same file, the `qwen38-flash-next` row: the format the facts table declares and
the row did not price was **`nvfp4`**. It now carries `nvfp4: 55296`, 9/16 of the
row's own int8 term (E2M1 4-bit codes with an E4M3 scale per 16 values, 4.5 bits
an element, docs/configuration/index.md:120), and the comment names the measured
Qwen4-35B-A3B share (0.593) the row declines to borrow.

Count restatements were reworded out rather than corrected: the vram.ts module
header's "ten loadable" and "eight new packs"; the `BASALT_VRAM_MODELS` doc
block's "four KV formats (fp16, int8, q4_0, k8v4, k8v5)", which also miscounted
the five it listed; and both `model-defaults.ts` sites, now "one row per loadable
`.basalt` artifact" with the hand-listed model names gone. No `defaultValue`,
parameter spec, test file, or `docs/basalt-api-gap.md` edit.

### Presets and default rows needed no edit

The Basalt preset rows do project from the facts table: `BASALT_PRESETS` maps
`Object.entries(BASALT_MODEL_FACTS)`, so TASK-008's row already produced the
eleventh preset (11 Basalt presets, 16 registered total, matching TASK-008's
15 to 16). `basaltPresetKv` picks `int8` for `qwen4-35b-a3b`, the pack's
recommended narrow format, so the pick still fits and `presets.ts` is unchanged.
`defaultModelsForEngine('basalt')` reads 11 rows in facts-table order with no
data edit there either.

### Checks and failure ledger

`pnpm build` and `pnpm typecheck` pass, and the build moved only the two
providers `src` files and their own `packages/providers/lib` artifacts, no
phantom churn elsewhere. Estimator, against a 32 GiB sm_120 card: a bare config
at the facts `kvDefault` (fp16) and 32,768 tokens at each of the six formats all
price, `source: 'estimated'`, none `not-measured`, ordered fp16 > int8 > k8v5 >
k8v4 > nvfp4 > q4_0. All seven report `over` on a 32 GiB card because the file
floor is 32.0 GiB; on a 48 GiB card the same calls report `fits` with
`largestFittingContext: 1048576`. Upstream runs the pack on 32 GB by streaming
the n-gram rows, credit the file-floor convention deliberately does not take.

`npx vitest run packages/providers`: **before 12 failed / 469 passed, after 9
failed / 472 passed**. Green with this commit: basalt.spec.ts "keys the default
models, VRAM rows, and presets to the table ids", basalt.spec.ts "registers one
estimated VRAM model per facts-table artifact", vram.spec.ts "registers one
estimated model per facts-table artifact", and the key-set assertion at
vram.spec.ts:233. Still failing, all TASK-012's pins over the new eleventh row:

- vram.spec.ts:240, the literal `toEqual` pinning the Flash-Next row's five kv
  formats. `prices every KV format the facts table accepts for the model` now
  fails there instead of at :233: one test pins five literals and demands the
  six-format key set, so it cannot clear until the literal gains `nvfp4`. This is
  the one assertion that turned from green to red, in a file I may not edit.
- model-defaults.spec.ts: default models 22 to 23, Basalt rows 10 to 11, the
  repo-url list gains `jesdga/Qwen4-35B-A3B-Basalt`.
- presets.spec.ts:36 Basalt presets 10 to 11; providers.spec.ts:33 registered
  presets 15 to 16 (same pin in bundle.spec.ts:65).
- The three pre-existing `parallel` config-input renders in basalt.spec.ts
  (since TASK-005), untouched by this change.

Outstanding, not mine to touch:

- The `kvResident` and `maxContext` spec descriptions and the vision option
  notes in `packages/providers/src/engines/basalt/basalt.ts` still predate
  Qwen4-35B-A3B: TASK-010 owns the option lists and those notes.
- vram.spec.ts:238 comments "the five formats the model takes" and pins five
  literals; TASK-012 owns the test edit that clears the ledger above.
- The one-card `over` verdict on 32 GiB cards is the Basalt row family's
  file-floor convention, not this row's defect; any change to it belongs to
  TASK-014's refactor pass.
