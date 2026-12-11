# TASK-008 Recapture BASALT_MODEL_FACTS and add Qwen4-35B-A3B

## Objective

Re-verify every column of `BASALT_MODEL_FACTS`
(`packages/providers/src/engines/basalt/basalt.ts`) against `docs/models/index.md`
and `docs/models/models.json` at the baseline, then add the model the surface is
missing: Qwen4-35B-A3B.

## The new row

Key it `qwen4-35b-a3b` and place it after `qwen38-27b`, the order
`docs/models/index.md` and `models.json` use. The facts, each from the named
source:

- `label`: 'Basalt Qwen4-35B-A3B (NVFP4)', the local label pattern.
- `contextCeiling`: 1048576 (`models.json` `maxContext`; `docs/models/index.md`
  Context row: "up to 1,048,576").
- `kvFormats`: `['fp16', 'int8', 'nvfp4', 'q4_0', 'k8v4', 'k8v5']`, the order of
  the `kv` row, which bundles "Flash-Next and Qwen4-35B-A3B". The `docs/models/index.md`
  `--kv` row marks `q4_0`, `k8v4`, `k8v5` "accepted and not measured", and `int8`
  "recommended".
- `kvDefault`: `fp16` ("fp16 (default)").
- `inputs`: `['text', 'image', 'video']` (`models.json` `input`).
- `specDefault`: 8 ("DFlash 2 block drafter in the pack ... `--spec` default 8").
- `buildId`: `qwen4exp` (`docs/models/index.md` Architecture id; the same engine as
  Qwen3.8-Flash-Next).
- `repo`: `jesdga/Qwen4-35B-A3B-Basalt`, `file`: `Qwen4-35B-A3B-NVFP4.basalt`.
  Both files published: `Qwen4-35B-A3B-NVFP4.basalt` (34,384,266,513 bytes) and
  `Qwen4-35B-A3B-MXFP8.basalt` (61,871,688,510 bytes, the 8-bit pack from 0.7.2).
  Record the MXFP8 alternative in the row comment, the Inkling DQ8 precedent.
- `servedName`: 'Qwen4 35B A3B' (`models.json` `name`).

## Re-verify the ten existing rows

`/tmp/basalt/facts-baseline.md` holds the parent agent's extract of every
`docs/models/models.json` row and the `docs/models/index.md` rows for Context,
Drafting, Images, Video, `--kv`, Parallel slots, Architecture id, Reasoning effort,
and Cards by default, taken at the baseline. Work from it, then confirm any cell you
rely on against the clone itself before you write it into a row.

Check each row's `contextCeiling`, `kvFormats`, `kvDefault`, `inputs`,
`specDefault`, `buildId`, `repo`, `file`, and `servedName` against the same two
sources, and record the outcome per row in the commit message. One known gap: the
Qwen3.8-Flash-Next row lists `['fp16', 'int8', 'q4_0', 'k8v4', 'k8v5']` while the
`kv` row and the 0.6.1 release notes give Flash-Next `nvfp4` as well. Fix the set
and the matching `BASALT_KV_OPTIONS` note if the docs support it.

## Definition of done

- `BasaltModelId` and `BASALT_MODEL_FACTS` carry eleven members, in the docs' order.
- Each row's facts match the two upstream sources, with the citation in the row
  comment where the fact is not obvious from the column name.
- `pnpm typecheck` passes, and any test that pins the facts-table size or the model
  count (search `BASALT_MODEL_FACTS` under `packages/providers/tests`) is noted for
  TASK-012 rather than left failing without a note.
