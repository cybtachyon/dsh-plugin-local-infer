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
