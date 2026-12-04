# TASK-007 models-defaults

Phase 3 - Implementation. Depends on: TASK-002.

**Scope additions (parent rulings):**

- Create the Basalt-local per-model facts table in `basalt.ts` (model id ->
  context ceiling, accepted kv set + default, inputs incl. video, default
  spec, parallel refusal (KV-pool) flag, build id, pack repo + artifact
  file + served name), single source for the pack constants below and for
  TASK-004's envelope gating.
- Price the new kv formats (`k8v5`, `nvfp4`, `fp8`) per model in the VRAM
  rows wherever the form now offers them.
- Add the open-host guideline: engine basalt + `host` `0.0.0.0` warns that
  `api-key` is CLI-only and required for network serving.

- `model-defaults.ts`: add Basalt default rows for the new models, each
  citing its `docs/models/models.json` line (pack repo) and model guide
  (artifact file name): Qwen3.8-27B (jesdga/Qwen3.8-27B-Basalt),
  Qwen3.6-35B-A3B (jesdga/Qwen3.6-35B-A3B-Basalt), Hy4-flash
  (jesdga/Hy4-flash-Basalt), Inkling-2-Mini (jesdga/Inkling-2-Mini-Basalt),
  ERNIE-5.5-Flash (florian862-art/ERNIE-5.5-Flash-Preview-Basalt), the Q4
  Gemma 4 variant(s) (jesdga/Gemma-4-Basalt), GLM-5.3-Flash per Q5.
- DSpark support: where a guide names a DSpark-drafter-attached pack (or the
  default pack carries dspark.* / the bundled drafter, e.g. ERNIE's
  "bundled DSpark drafter"), record the exact artifact file name so the
  default row downloads the DSpark pack; note in the row comment.
- `vram.ts`: add Basalt `VramModel` rows for the new models per Q6
  (estimated, following the existing Basalt estimation comment).
- `presets.ts`: add/adjust Basalt preset rows where per-model context/KV
  defaults differ (e.g. ERNIE fp8 default, 1M-context families).
- `basalt.ts`: new per-pack registry-key / served-id / file constants
  following the two existing packs' pattern; extend `basaltServedName`.
- `guidelines.ts`: `basalt-needs-blackwell` accepts sm 120 and 121.

**Decision (Q4):** all three Gemma 4 sizes: Gemma-4-26B-A4B, Gemma-4-31B,
Gemma-4-12B (one pack repo jesdga/Gemma-4-Basalt; three artifact files).
**Decision (Q5):** no GLM-5.3-Flash default row (pack: null upstream); note
the manual-conversion path in a comment and let README (TASK-010) carry it.
**Decision (Q6):** add estimated VramModel rows, labeled estimates, from the
models.json geometry (params, expert counts, context windows).

## Definition of Done

- Every new row cites its upstream line; `defaultModelsForEngine('basalt')`
  lists the full set.
- `pnpm typecheck` passes.
