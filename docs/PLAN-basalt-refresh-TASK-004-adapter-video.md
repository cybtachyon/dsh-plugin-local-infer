# TASK-004 adapter-video

Phase 3 - Implementation. Depends on: TASK-003, TASK-007.

**Scope additions (parent rulings after TASK-003):**

- Wire `customArgFlags(config)` (the established adapters helper) into the
  serve argv after `--engine-bin`, mirroring the other local-build engines.
- Per-model key suppression in the envelope seal (`basaltConfigContent`),
  driven by the TASK-007 facts table: drop `parallel` for models whose rule
  is refusal (KV-pool models), drop model-unsupported `vision` spellings,
  and gate `video-max-tokens` on the `video` switch plus per-model video
  support (off/unsupported = key absent; on = the configured value).
- The `alias` entry key keeps the adapter's `basaltServedName` stamp (the
  surface field is documented-subordinate).

Update `packages/providers/src/engines/basalt/basaltAdapter.ts` and
`basalt.ts` helpers:

- `modelInput`: report `video` alongside `image` when the video toggle is
  on; keep `off` vision reading neither.
- Config envelope (`basaltConfigContent`): render the Q3 video semantics
  (which keys land in the models entry when video is on/off) and confirm the
  envelope key order and `BASALT_CONFIG_VERSION` (2) against the updated
  upstream docs.
- `basaltModelFileName` / `basaltDownloadEntry` / `basaltServedName`: resolve
  the new default packs added by TASK-007 (registry key, file name, served
  alias) so each artifact downloads from its own repo and publishes its
  published served name.

## Definition of Done

- New/updated unit tests cover: video on/off config rendering, modelInput
  per vision+video state, one new-pack modelRef/renderLaunch case, the
  parallel suppression row, and the customArgs argv merge.
- `pnpm typecheck` passes.

## Result (2026-12-03)

All changes are in `basaltAdapter.ts` plus `basalt.spec.ts`; no `basalt.ts`
data, parameter surface, OS profile, dep, default, VRAM, preset, or
guideline file was touched.

Envelope per-model gating (`basaltConfigContent`): a new `basaltFactsRow`
resolves the `BASALT_MODEL_FACTS` row from the artifact file the config's
model resolves to (registry key, file name, or the engine default; a custom
`.basalt` path has no row and gates nothing). The seal then drops `parallel`
from the entry when the row sets `parallelRefused` (TASK-003 issue 1), and
renders `video-max-tokens` only when the `video` switch is on AND the row's
`inputs` lists video (TASK-003 issue 7: the spec's 8192 default no longer
reaches the file for an unsupported pack or a switched-off card). A `kv`
value outside the row's `kvFormats` gets the key omitted, not shipped
(a refusal stops the start, `docs/models/index.md:18`), leaving the pack's
`kvDefault` in charge. The `configContentWithModelPath` stamping and the
placeholder/alias flow are untouched.

`modelInput`: reports `video` beside `text`/`image` only when vision is on,
the `video` switch is on, and the resolved row lists the input; off vision
reports `text` alone (upstream gates video on vision); a row-less custom
artifact keeps `text, image` because the switch cannot verify an unlisted
pack's capability.

`renderLaunch` now merges `customArgFlags(config)` into the serve argv after
the `--engine-bin` pair, the infernix/ninfer call pattern. The
`basaltServedName` stamp still overrides the surface's `alias` value (the
stamp is written after the entry spread), pinned by a new precedence test
covering a table pack and a Gemma 4 row.

Gates: `pnpm build` (verify-emit 788 artifacts; the tree names only the six
intended files, no phantom churn), `npx vitest run packages/providers` 482
passed, full suite 104 files 2089 passed, `pnpm typecheck`,
`pnpm typecheck:tests`, and `pnpm lint` clean.
