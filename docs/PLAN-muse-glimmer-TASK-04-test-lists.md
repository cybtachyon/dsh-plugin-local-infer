# TASK-04: move the pinned test lists (basalt.spec.ts, providers.spec.ts, model-defaults.spec.ts)

Files: `packages/providers/tests/basalt.spec.ts`,
`packages/providers/tests/providers.spec.ts`,
`packages/providers/tests/model-defaults.spec.ts`. Depends on TASK-01 and
TASK-03 (the facts row and the VRAM row must exist).

1. `basalt.spec.ts`, the "carries one row per published pack" test: add
   `'muse-glimmer-15-30b'` after `'gemma-4-12b'` in the expected
   `Object.keys(BASALT_MODEL_FACTS)` list. Update the test's leading comment:
   the table now carries twelve rows; the baseline sentence ("against the
   pack list docs/models/models.json publishes at the `3548683` baseline:
   twelve model rows (:3-14), of which GLM-5.3-Flash (:14) names no pack, so
   eleven remain, in table order") becomes: the baseline holds through the
   Gemma rows, and Muse Glimmer 1.5 joins from `docs/models/museglimmer.md`
   (fetched 2026-12-19); GLM-5.3-Flash names no pack and Mistral 5 Nano's
   newer published pack has no row until the surface re-baselines, so twelve
   remain.
2. `providers.spec.ts`, the registered-presets triple list: insert
   `'basalt/muse-glimmer-15-30b/*'` in the sorted list after
   `'basalt/inkling-2-mini/*'`.
3. `providers.spec.ts`, the `registeredVramModels()` id list: add
   `'muse-glimmer-15-30b'` after `'gemma-4-12b'` (registration order, not
   sorted).
4. `model-defaults.spec.ts`, the "names the exact default repos the plugin
   ships" test (the pinned literal URL list): append
   `'https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt'` after the third
   `jesdga/Gemma-4-Basalt` entry, and move any pinned entry count in that
   test or its comment so the list matches the projected `DEFAULT_MODELS`.
   Check the same file for any other pinned Basalt row count or list and
   move it the same way.

DoD: the whole providers test dir is green: `pnpm vitest run
packages/providers/tests` (covers basalt.spec, providers.spec,
model-defaults.spec, and the derived vram.spec projections, including the
"keys the default models, VRAM rows, and presets to the table ids" and
served-name-uniqueness tests).
Commit: `test(providers): pin Muse Glimmer 1.5 into the registry lists`,
staging the three test files, after `prek run --files` on them.
