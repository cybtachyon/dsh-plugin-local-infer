# PLAN: Muse Glimmer 1.5 default support for the Basalt engine

Objective: add the Basalt engine's Muse Glimmer 1.5 30B pack
(`jesdga/Muse-Glimmer-1.5-Basalt`, `Muse-Glimmer-1.5-30B-NVFP4.basalt`,
architecture id `museglimmer`) to the plugin's default model support: the
`BASALT_MODEL_FACTS` row, the `BasaltModelId` union, the VRAM estimate row, the
model-scoped surface notes, the pinned test lists, and the README/gap-doc
captures. Source: https://github.com/jesdga95/basalt/blob/main/docs/models/museglimmer.md
(fetched 2026-12-19) plus the shared `docs/models/index.md` column. No new
`ParameterSpec` keys are needed: the pack uses only settings the surface
already declares (`spec` up to 16, the four declared kv formats, `gpu-mode
split`, `vision dynamic`, video, `max-running` up to 64).

## Verification guidelines

- The three registries (model defaults, VRAM rows, presets) project
  `BASALT_MODEL_FACTS`, so the pinned lists in
  `packages/providers/tests/basalt.spec.ts` (facts-table keys test) and
  `packages/providers/tests/providers.spec.ts` (registered presets triples and
  registered VramModel ids) are the proof the addition landed coherently.
- Gates per AGENTS.md: `pnpm build`, `pnpm typecheck:tests`, `pnpm test`,
  `pnpm lint`, `prek run --files <paths>` before each commit.
- Host-side change: it activates only after the user reloads DSH with the
  updated plugin; the card's Model dropdown must then list
  "Basalt Muse Glimmer 1.5 30B (NVFP4)" as the last Basalt row.

## Open questions (answered 2026-12-19)

1. Registry model id for the new row.
   **Answer: `muse-glimmer-15-30b`** (user chose the size-carrying form).
2. VRAM row weights basis.
   **Answer: the guide's published 14.6 GiB on-card weights figure.**
3. Source conflict: upstream `docs/models/models.json` says text-only input,
   `pack: null`, `maxGpus: 1` for `Muse-Glimmer-1.5-30B`; the `museglimmer.md`
   guide (the requested source) says text+image+video, a published pack, split
   to 8 cards.
   **Answer: follow the guide.**

## Micro-tasks

Ordered; each is the smallest unit with a checkable Definition of Done.
Task files carry the full data payloads so each is self-contained.

### Phase 1: data model

- [x] [TASK-01-add-facts-row](docs/PLAN-muse-glimmer-TASK-01-add-facts-row.md)
- [x] [TASK-02-surface-notes](docs/PLAN-muse-glimmer-TASK-02-surface-notes.md)
- [x] [TASK-03-vram-row](docs/PLAN-muse-glimmer-TASK-03-vram-row.md)

### Phase 2: pinned lists

- [x] [TASK-04-test-lists](docs/PLAN-muse-glimmer-TASK-04-test-lists.md)

### Phase 3: user-facing capture

- [x] [TASK-05-docs-capture](docs/PLAN-muse-glimmer-TASK-05-docs-capture.md)

### Phase 4: full gates

- [ ] [TASK-06-full-verify](docs/PLAN-muse-glimmer-TASK-06-full-verify.md)

## Task dependencies

- TASK-01 must land before TASK-02 and TASK-03 (both key off the new id and
  facts row).
- TASK-04 goes green only with TASK-01 and TASK-03 both landed (the
  registry-keys test compares the facts table, the default list, the VRAM rows,
  and the presets in one assertion).
- TASK-05 is independent of code and can run any time after TASK-01.
- TASK-06 runs last; it emits and commits the tracked `lib/` outputs.

## Refactor-task decision

No `Refactor:` task is injected. The change is a pure data addition along the
repo's established "adding a model is a data edit" pattern (single source of
truth in `BASALT_MODEL_FACTS`; the defaults list, presets, and adapter gates
project it). It adds no methods, no classes, and no duplicated logic; the VRAM
byte literals each carry their citation comment, per the file's convention.

## Answers (from the questionnaire)

User answers of 2026-12-19, already reflected in the task files: id
`muse-glimmer-15-30b`; VRAM weights 14.6 GiB on-card; the `museglimmer.md`
guide rules over the stale `models.json` row.
