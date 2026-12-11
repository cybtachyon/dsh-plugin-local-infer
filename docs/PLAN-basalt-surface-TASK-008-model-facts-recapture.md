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

## Result (2026-12-10)

All eleven rows verified against the clone at `354868317e0a41d0bb64210a915d813ecc85e2ba`
(`docs/models/models.json`, `docs/models/index.md`, the per-model guides, the
changelog, and the live hub listings of the new row's repo checked 2026-12-10).

### Per-row verdict

| Facts row | `contextCeiling` | `kvFormats` | `kvDefault` | `inputs` | `specDefault` | `buildId` | `repo` / `file` | `servedName` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen38-flash-next | match 262144 | FIXED: `nvfp4` added in index order (index.md:18, changelog/0.6.1.md:20 `--kv nvfp4` #675, configuration/index.md:120) | match fp16 | match | match 8 | match qwen4exp | match | kept historical (interface note) |
| deepseek-v41-flash | match 1048576 | match fp8, fp16 | match fp8 | match | match 6 | match deepseek41 | match | kept historical |
| qwen38-27b | match 262144 | match | match fp16 | match | match 16 | match qwen35 | match | match models.json:5 |
| qwen4-35b-a3b | NEW 1048576 (models.json:6) | NEW fp16, int8, nvfp4, q4_0, k8v4, k8v5 (index.md:18; q4_0/k8v4/k8v5 accepted and not measured) | NEW fp16 | NEW text, image, video | NEW 8 (index.md:13) | NEW qwen4exp (index.md:9) | NEW jesdga/Qwen4-35B-A3B-Basalt, Qwen4-35B-A3B-NVFP4.basalt | NEW 'Qwen4 35B A3B' (models.json:6 `name`) |
| qwen36-35b-a3b | match 262144 | match | match fp16 | match | match 8 | match qwen35moe | match | match models.json:7 |
| hy4-flash | match 1048576 | match fp16, fp8 | match fp16 | match | match 6 | match hy4flash | match | match models.json:8 |
| inkling-2-mini | match 1048576 | match | match fp16 | match | match 8 | match inkling2 | match (MX8 only published pack, DQ8 note kept) | match models.json:9 |
| ernie-55-flash | match 1048576 | match fp8, fp16 | match fp8 | match text | match 8 | match ernie55 | match | match models.json:10 |
| gemma-4-26b-a4b | match 262144 | match fp16, fp8 | match fp16 | match | match drafts-plus-anchor | match gemma4 | match | match models.json:11 |
| gemma-4-31b | match 262144 | match | match fp16 | match | match drafts-plus-anchor | match gemma4 | match | match models.json:12 |
| gemma-4-12b | match 262144 | match | match fp16 | match text | match drafts-plus-anchor | match gemma4 | match | match models.json:13 |

GLM-5.3-Flash stays out (`models.json:14` `pack: null`, the recorded Q5 ruling).

### Changes landed

- `packages/providers/src/engines/basalt/basalt.ts`: `qwen4-35b-a3b` row added
  after `qwen38-27b` (docs order) with `nvfp4` row comment for the published
  0.7.2 MXFP8 pack (hub: NVFP4 34,384,266,513 bytes default, MXFP8
  61,871,688,510 bytes, verified through the hub metadata API 2026-12-10);
  `BasaltModelId` gained `| 'qwen4-35b-a3b'` in the same position (the union is
  hand-written; the `Record<BasaltModelId, BasaltModelFacts>` follows it, no
  other union or exhaustive record is keyed by the id, so the VRAM and preset
  files typecheck unchanged); Flash-Next `kvFormats` fixed; the
  `BASALT_KV_OPTIONS` notes for int8, q4_0, k8v4, k8v5, nvfp4 gained
  Qwen3.8-Flash-Next/Qwen4-35B-A3B where the added row changed the value
  lists; the three "ten" counts in file comments now read eleven, and the
  `basaltServedName` doc's "ten artifacts the default list carries" now reads
  eleven (the list is derived from the table, so it carries eleven with this
  commit).
- `docs/basalt-api-gap.md` section 11: the Qwen4-35B-A3B row added between
  Qwen3.8-27B and Qwen3.6-35B-A3B, with both published pack files and sizes.
  Section 6's "does not scale to ten models" is the pre-TASK-007 Plugin-state
  column, a historical statement, left untouched.

### Checks and failure ledger

`pnpm build` and `pnpm typecheck` pass. `npx vitest run packages/providers`:
12 failed of 481 (9 new, plus the 3 pre-existing `parallel` config-input
renders at basalt.spec.ts:326/:374/:947, TASK-012's). The 9 new failures
(tests not edited per plan):

- model-defaults.spec.ts:17 `DEFAULT_MODELS` 22 to 23; :23 basalt rows 10 to 11;
  :62 the hand-written ten-id order list; :35 the repo-url list gains
  `jesdga/Qwen4-35B-A3B-Basalt`. TASK-012.
- presets.spec.ts:36 basalt presets 10 to 11; providers.spec.ts:33 and the same
  pin in packages/bundle/tests/bundle.spec.ts:65: registered presets 15 to 16.
  TASK-012.
- basalt.spec.ts:625/:706, vram.spec.ts:213: `BASALT_VRAM_MODELS` still ten
  ids, missing `qwen4-35b-a3b`. TASK-009's VRAM row.
- vram.spec.ts:233: the Flash-Next VRAM row prices five kv formats, the fixed
  facts set is six. TASK-009's Flash-Next nvfp4 price.

Handed on: model-defaults.ts:10 and :120 "ten `.basalt` artifacts" comments are
stale with the derived list now at eleven (TASK-009 owns that file); the
`kvResident` and `maxContext` spec descriptions and the vision option notes in
basalt.ts still predate Qwen4-35B-A3B (TASK-010).
