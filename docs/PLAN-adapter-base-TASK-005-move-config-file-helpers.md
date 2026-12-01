# TASK-005 Move config-file content helpers into core

**Phase 2. Goal:** the config-file content rules an engine needs (where the
file lands, how the model path lands in the rendered payload) exist once, in
core, ready for the base class in TASK-015.

Steps:
1. Move `configContentWithModelPath` from
   `packages/providers/src/engines/basalt/basaltAdapter.ts` to
   `packages/core/src/deploy-steps.ts` (TASK-004 module) as a generalized
   helper named `configContentWithModelPath(content, modelPath, entryKey?)`:
   it stamps the concrete artifact path into the JSON payload's model entry.
   Keep Basalt's current shape as the default (`models[0].model`) so behavior
   is unchanged.
2. Add `engineConfigFilePath(engineId, fileName)` to core
   (`packages/core/src/infer-cache.ts` is the path home; it composes
   `dshConfigCacheDirectory()` with the per-engine subdirectory, the layout
   `LaunchPlan.configFile` documents). Replace the inline
   `join(dshConfigCacheDirectory(), this.id, BASALT_CONFIG_FILE)` in Basalt's
   `renderLaunch` with it.
3. Keep `BASALT_CONFIG_FILE` and the v2 envelope build in the Basalt engine
   (engine-specific data); only the generic stamping and path rules move.
4. Unit-test `configContentWithModelPath` (object payload, missing `models`,
   empty array, non-JSON content passthrough) and `engineConfigFilePath` in
   core specs.

Definition of Done: one implementation of each rule; Basalt behavior
unchanged (its spec green without edits to the config-content assertions);
`pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Own config-file path and model-path stamping in core (TASK-005)`.
