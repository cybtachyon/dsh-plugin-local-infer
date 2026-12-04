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
