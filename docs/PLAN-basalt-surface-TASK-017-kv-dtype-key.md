# TASK-017 Route the Basalt KV format into the estimator

## Objective

A Basalt card's VRAM meter always answers `not-measured` with "no KV format in the
config", so a user picking a KV format on a Basalt card sees no price change. Rename the
plugin-side key to the one the estimator reads, the way every other engine spells it.

## Evidence

- `packages/core/src/estimator.ts:287-291` reads `config.kvDtype`; when it is not a
  string the estimate returns `notMeasured('no KV format in the config')`.
- The Basalt surface declares `key: 'kv'` with `deploy: { block: 'engine', key: 'kv' }`,
  so a Basalt config never carries `kvDtype`.
- `packages/providers/src/engines/infernix/infernix.ts:324` and
  `packages/providers/src/engines/ninfer/ninfer.ts:117` declare `key: 'kvDtype'`, and
  `packages/providers/src/presets.ts:48` and `:70` write `kvDtype`. The convention is
  that the plugin-side `key` is the estimator's name and `deploy.key` is the file's
  spelling. Basalt is the only engine that broke it.
- TASK-015's probe, in `docs/PLAN-basalt-surface-TASK-015-declared-defaults-settle.md`,
  shows the meter row `kvDtype=null source=not-measured` on two different packs both
  before and after its change, and shows the same call pricing correctly once `kvDtype`
  is spelled from the resolved `kv`. That is the defect and the fix's expected shape.

## Work

1. Rename the Basalt spec's plugin-side key from `kv` to `kvDtype`. Leave
   `deploy: { block: 'engine', key: 'kv' }` alone: the config file keeps the upstream
   spelling, and `docs/configuration/index.md`'s `kv` row stays the citation.
2. Follow the rename through every Basalt-side reader: `basaltPresetKv` and the Basalt
   preset rows in `presets.ts`, the adapter's KV gate in
   `packages/providers/src/engines/basalt/basaltAdapter.ts`, and any place in
   `model-defaults.ts` or the engine file that reads `config.kv`.
3. Persistence check, and report it whatever you find: a card that had pinned a KV
   format stored `kv`. If this repo has a migration or a read-side alias for renamed
   spec keys, use it and cite the mechanism. If it has neither, say plainly in the
   Result section that an existing Basalt card loses its pinned format and starts
   rendering the pack's own default, and record that as the cost of the fix. Do not
   invent a migration layer for one key without saying so.
4. Prove the fix with the meter itself: before and after, call the estimate for the
   default card and for a DeepSeek-V4.1-Flash card with `kvDtype` set to a format each
   pack accepts, and show the meter row going from `not-measured` to a priced verdict.

## Out of scope

Do not change the estimator, the option list, the `kv` default ruling that TASK-015
settled, or any other engine.

## Definition of done

- `grep -rn "key: 'kv'" packages/providers/src/engines/basalt/` returns nothing.
- The estimate for a Basalt card with a KV format set is no longer `not-measured`, and
  the two probe transcripts are in the Result section.
- `pnpm build`, `pnpm typecheck`, `pnpm lint` pass. Report every test that turns red on
  the rename with its file, line, and expected value; do not edit tests, TASK-012 owns
  them.

## Result, 2026-12-10 (agent-10)

Landed in the commit whose subject is
`fix(providers): route the Basalt KV format into the VRAM estimator`.

### The rename and its readers

| File | Change |
| --- | --- |
| [basalt.ts](/home/derek/src/dsh-plugin-local-infer/packages/providers/src/engines/basalt/basalt.ts) | spec `key: 'kv'` to `key: 'kvDtype'`; the `deploy` row gains an explicit `key: 'kv'`; the spec comment names the estimator read and the file spelling; the `BasaltKvFormat` doc comment now names the card's `kvDtype` field |
| [presets.ts](/home/derek/src/dsh-plugin-local-infer/packages/providers/src/presets.ts) | `basaltPresetKv` to `basaltPresetKvDtype`; every Basalt preset row's format key `kv` to `kvDtype`; the two doc comments drop the retired `kv` key and the fp16 surface default TASK-015 removed |
| [basaltAdapter.ts](/home/derek/src/dsh-plugin-local-infer/packages/providers/src/engines/basalt/basaltAdapter.ts) | no code change; the facts-row gate reads the block's rendered `kv` key, which is the spec's `deploy.key`, so the gate is correct as written. Its comment now says which spelling it reads |
| model-defaults.ts | no change: it reads no `config.kv` (its only Basalt read is `BASALT_MODEL_FACTS`) |

One correction to the Evidence. The surface did not declare
`deploy: { block: 'engine', key: 'kv' }`; it declared
`deploy: { target: 'config', block: 'engine' }` and the writer spelled the block
key from `deployTarget.key ?? spec.key` (`packages/core/src/spec-render.ts:201`).
The file's `kv` was inherited from the spec key, which is exactly why the rename
could not stop at the `key` field. The work list's instruction holds in spirit and
in output: `key: 'kv'` is now written explicitly in the `deploy` row, the written
config is unchanged, and `docs/configuration/index.md:120` stays the citation.

Definition-of-done grep, with the one honest exception. The literal
`grep -rn "key: 'kv'" packages/providers/src/engines/basalt/` returns exactly one
line, `basalt.ts:906` `deploy: { target: 'config', block: 'engine', key: 'kv' }`,
the row this task was told to keep. What is gone is the plugin-side declaration:
`grep -rn "^    key: 'kv'," packages/providers/src/engines/basalt/` returns
nothing, and no Basalt spec key or reader names `kv` any more.

Nothing outside the Basalt half reads the old key. A repo-wide read of `config.kv`
and `.kv` over `packages/{core,service,providers,ui,client,tool,orchestrator}/src`
leaves the estimator's `kvDtype`, the meter's `kv` breakdown bucket
(`packages/ui/src/meter.ts:83`, a bucket name, not a config key), and Hyper-Qwen's
own spec.

### The probe

One node script against the built `lib` (throwaway; it lived at
`/tmp/basalt-task017/probe.mjs` with its two output files, outside the repo, and is
deleted). Per card it walks the card's own meter path (`resolveDefaults` over
`BUILTIN_PRESETS` and `BASALT_PARAMETERS`, then `estimateVram` with the
`basaltVramModel` row, on a 24 GiB SM 86 profile with a 3 GiB OS reserve, exactly
as `packages/ui/src/viewmodels/summary.ts:257` and
`packages/service/src/index.ts:445` do) and renders the engine block twice: once
from the resolved config (what the meter prices) and once from the stored config
alone (what the deploy step writes). BEFORE is the same script and the same process
with `RESTORE=1`, which puts the pre-change spelling back on the loaded objects (the
spec's `key` and `deploy`, and the Basalt preset rows' format key); the renderer,
resolver, and estimator all read those at call time. An earlier run of the script
against the untouched tree, before any edit, agreed with the `RESTORE=1` output on
every meter, provenance, and written-`kv` row.

BEFORE (pre-change spelling restored):

```
KV spec: {"key":"kv","deploy":{"target":"config","block":"engine"}}

=== default card (Qwen3.8-Flash-Next) (int8) ===
[untouched field] explicit={}
  provenance : kv <- Basalt built-in (Blackwell long-context starting config)
  written kv : "int8"
  meter      : kvDtype=null source=not-measured status=not-measured detail=no KV format in the config
  totals     : totalGiB=0.00 kvGiB=0.00 weightsGiB=0.00 largestFittingContext=null
[user picked, key kv] explicit={"kv":"int8"}
  provenance : kv <- user
  written kv : "int8"
  meter      : kvDtype=null source=not-measured status=not-measured detail=no KV format in the config
[user picked, key kvDtype] explicit={"kvDtype":"int8"}
  provenance : kv <- Basalt built-in (Blackwell long-context starting config)
  written kv : "int8"
  meter      : kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available.
  totals     : totalGiB=25.86 kvGiB=3.00 weightsGiB=22.35 largestFittingContext=0
[stale pin under old key] explicit={"kv":"nvfp4"}
  written kv : "nvfp4"
  meter      : kvDtype=null source=not-measured status=not-measured detail=no KV format in the config
  file   [pin under old key] stored={"kv":"nvfp4"} engine={"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv":"nvfp4","kv-resident":0,"expert-cache":"auto"}

=== DeepSeek-V4.1-Flash card (fp8) ===
[untouched field] explicit={}
  provenance : kv <- Basalt built-in (Blackwell long-context starting config)
  written kv : "fp8"
  meter      : kvDtype=null source=not-measured status=not-measured detail=no KV format in the config
[user picked, key kv] explicit={"kv":"fp8"}
  written kv : "fp8"
  meter      : kvDtype=null source=not-measured status=not-measured detail=no KV format in the config
[user picked, key kvDtype] explicit={"kvDtype":"fp8"}
  written kv : "fp8"
  meter      : kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available.
  totals     : totalGiB=122.51 kvGiB=0.40 weightsGiB=121.07 largestFittingContext=0
  file   [pin under old key] stored={"kv":"fp16"} engine={"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv":"fp16","kv-resident":0,"expert-cache":"auto"}
```

AFTER (the shipped tree):

```
KV spec: {"key":"kvDtype","deploy":{"target":"config","block":"engine","key":"kv"}}

=== default card (Qwen3.8-Flash-Next) (int8) ===
[untouched field] explicit={}
  provenance : kvDtype <- Basalt built-in (Blackwell long-context starting config)
  written kv : "int8"
  meter      : kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available.
  totals     : totalGiB=25.86 kvGiB=3.00 weightsGiB=22.35 largestFittingContext=0
[user picked, key kvDtype] explicit={"kvDtype":"int8"}
  provenance : kvDtype <- user
  written kv : "int8"
  meter      : kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available.
  file   [pin under new key] stored={"kvDtype":"int8"} engine={"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv":"int8","kv-resident":0,"expert-cache":"auto"}
[stale pin under old key] explicit={"kv":"nvfp4"}
  provenance : kv <- user
  written kv : "int8"
  meter      : kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available.
  file   [pin under old key] stored={"kv":"nvfp4"} engine={"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv-resident":0,"expert-cache":"auto"}

=== DeepSeek-V4.1-Flash card (fp8) ===
[untouched field] explicit={}
  provenance : kvDtype <- Basalt built-in (Blackwell long-context starting config)
  written kv : "fp8"
  meter      : kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available.
  totals     : totalGiB=122.51 kvGiB=0.40 weightsGiB=121.07 largestFittingContext=0
[user picked, key kvDtype] explicit={"kvDtype":"fp8"}
  provenance : kvDtype <- user
  written kv : "fp8"
  meter      : kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available.
  file   [pin under new key] stored={"kvDtype":"fp8"} engine={"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv":"fp8","kv-resident":0,"expert-cache":"auto"}
[stale pin under old key] explicit={"kv":"fp16"}
  written kv : "fp8"
  meter      : kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available.
```

What the two halves settle:

- Every `not-measured` meter row becomes a priced `estimated` row, at the identical
  figures TASK-015 recorded for its hand-spelled `priced` view (25.86 GiB with
  `int8` on Qwen3.8-Flash-Next, 122.51 GiB with `fp8` on DeepSeek-V4.1-Flash). The
  meter now prices the format the card already had, with no hand-spelling.
- The written config is unchanged. In both halves the block key is `kv`, and for a
  config that carries the format the whole `engine` block is byte-identical before
  and after (`{"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv":…,"kv-resident":0,"expert-cache":"auto"}`).
  The upstream citation still describes what the plugin writes.
- The facts-row gate still works: it reads the block's `kv`, so a format the pack
  refuses is still dropped before the file is written.

### Persistence: what an existing card pays

This repo has no migration and no read-side alias for a renamed spec key. The
searches: `grep -rniE "migrat|legacy|renam|deprecat" packages/*/src` returns only
unrelated hits (the client's theme-token fallbacks, the "un-migrated `deploy`"
fallback in `spec-render.ts`, `joinBareName`, and the `autoRebuild` note in
`routes/save.ts`); `Config` is a plain `Record<string, unknown>`
(`packages/core/src/config.ts:7`) with no key registry, no schema, and no version
stamp on a stored provider entry. Every consumer reads `config[spec.key]` directly:
`specConfigValue` in the renderer, `resolveDefaults` for the preset overlay,
`estimateVram`, and `packages/ui/src/form.ts:138`. So a rename silently retires the
stored key, and no layer was invented here to soften it.

The cost, in plain terms:

- A Basalt card that had pinned a KV format stored that format under `kv`, inside
  its provider entry in `~/.dsh/local-infer/config.json`. The card saves its draft
  whole (`packages/ui/src/routes/save.ts:99-104`) and `ui/src/config.ts` keeps the
  record verbatim.
- After the rename nothing reads that value. The card's KV format field draws empty
  (the form reads `raw === undefined ? spec.defaultValue : raw`, and the spec has
  declared no default since TASK-015), so the user sees a blank field where their
  choice used to be.
- The stale value is not repaired and not removed. The next Save round-trips the
  draft, which still carries `kv`, so the dead key sits in the file indefinitely.
- Launch falls back to nothing in the file, which means the pack's own rule runs.
  The deploy step writes the stored config, not the resolver's copy, and the spec
  has no default, so the rendered `engine` block simply carries no `kv` key (the
  AFTER `file [pin under old key]` rows above; the BEFORE row shows the same stored
  entry rendering `"kv":"nvfp4"` and `"kv":"fp16"`). The engine then starts on the
  pack's format: fp16 for Qwen3.8-Flash-Next, fp8 for DeepSeek-V4.1-Flash, per the
  facts table's `kvDefault` column.
- The meter does not show that pack default. It prices the Basalt built-in preset's
  format (`int8` where the pack takes it, else `fp8`), because the resolver overlays
  that preset. So after the update an untouched pinned card reads a priced verdict
  for a format the running engine is not using. That gap between the meter's preset
  and the file's absence predates this change (TASK-015's Result records it) and the
  rename neither creates nor fixes it.
- Recovery is one user action: re-pick the format in the card. The pick now stores
  under `kvDtype`, reaches the file, and moves the meter. Nothing tells the user to
  do that, and nothing warns them the pin went away.

### Red set, before and after

`npx vitest run packages/providers`: before, 12 failed / 469 passed; after, 15
failed / 466 passed. Whole suite: before, 13 failed of 2088; after, 16 of 2088. The
three new reds are all in `packages/providers/tests/basalt.spec.ts`; no package
outside providers gains a red, and `packages/bundle/tests/bundle.spec.ts:65` (15
registered presets, gets 16) stays as TASK-012 left it.

The 12 baseline reds, present and identical in both runs: `basalt.spec.ts`
`declares no default where the upstream rule is absence`, `renders a representative
config into a { server, models, engine } JSON object`, `renders the spec defaults
for unset settings and omits the defaultless gpu`, `renders a serve process plan
with the v2 config envelope the surface renders`, `renders video-max-tokens only
when the video switch meets a video-capable model`, `omits a kv format the model
does not accept instead of shipping a refusal`; `model-defaults.spec.ts` its three
count and identity pins; `presets.spec.ts` `ships the Basalt Blackwell
long-context preset per model on the wildcard class`; `providers.spec.ts` `loads
alongside the service and registers the built-in guidelines`; `vram.spec.ts` `prices
every KV format the facts table accepts for the model`.

Three new reds, each a key-name pin (file, line, expected, received):

1. `packages/providers/tests/basalt.spec.ts:60` (`ships the basalt config surface,
   one spec per setting, in form order`), fixture literal at `:79`: expects the key
   list element `'kv'` between `'vram-reserve-mib'` and `'kvResident'`; receives
   `'kvDtype'`.
2. `packages/providers/tests/basalt.spec.ts:118` (`places every spec in the block
   its upstream Where column names`), fixture literal at `:137`: expects
   `kv: 'engine'`; receives `kvDtype: 'engine'`. The block itself is unchanged.
3. `packages/providers/tests/basalt.spec.ts:691` (`ships a Basalt Blackwell
   long-context preset per artifact on the wildcard class`): expects
   `{ kv: 'int8', maxContext: 32768 }`; receives
   `{ kvDtype: 'int8', maxContext: 32768 }`.

Already-red tests that gained more stale `kv` lines from the rename. Each fails
earlier on its baseline assertion, so vitest never reaches these, and they need the
same edit as the three above:

- `basalt.spec.ts:302` and `:347` (`renders a representative config …`): the input
  config spells the format `kv: 'int8'`, so the `engine` expectation's `kv: 'int8'`
  now receives no `kv` key. Baseline failure at `:326`.
- `basalt.spec.ts:360` and `:391` (`renders the spec defaults …`): same shape, the
  input `{ model: 'm.basalt', kv: 'int8' }` and the `engine` row `kv: 'int8'`.
  Baseline failure at `:374`.
- `basalt.spec.ts:893` and `:973` (`renders a serve process plan …`): the input
  `kv: 'int8'` and the `envelope.engine` row `kv: 'int8'`. Baseline failure at
  `:947`.
- `basalt.spec.ts:695` (the DeepSeek row of the preset test): expects
  `{ kv: 'fp8', maxContext: 32768 }`. Masked behind `:691`.
- `basalt.spec.ts:1126`, `:1135`, `:1139` (`omits a kv format the model does not
  accept …`): the fixtures spell the pick `kv`, so `engine.kv` reads `undefined`
  where `:1126` expects `'nvfp4'`, `:1135` expects `'fp8'`, `:1139` expects
  `'q4_0'`. The `undefined` expectations at `:1130` and `:1132` still pass, and the
  baseline failure is still `:1127` (`'fp16'`, TASK-015's dropped default).
- `packages/providers/tests/presets.spec.ts:44` and `:53` (inside the already-red
  Basalt count pin at `:36`): preset `values` spelled `kv`, now `kvDtype`. The
  Hyper-Qwen row at `:31` (`huge?.values.kv`) is another engine's key and still
  passes.

### Checks

`pnpm build` (788 artifacts intact), `pnpm typecheck`, `pnpm lint`,
`prek run --files` over every changed path: pass. Touched: the three `src` files
above, the ten `packages/providers/lib/**` artifacts the build moved, and this
file. Not
touched: the estimator, the option lists, `vram.ts`, another engine, any test file,
`docs/basalt-api-gap.md`, and any `defaultValue`. The scratch probe and its outputs
lived under `/tmp/basalt-task017/` and are deleted.

### Two adjacent findings, not fixed here

- Basalt's reserve spec has the same key mismatch one step over: the surface
declares `key: 'vram-reserve-mib'` (`basalt.ts:866`) while `resolveReserveMiB` and
`LocalInferService.resolveReserveFor` read `config.reserveMiB` / `config.reserveGiB`
(`packages/core/src/estimator.ts:180-187`, `packages/service/src/index.ts`). A
reserve a user sets on a Basalt card never reaches the meter. Out of TASK-017's
scope; same defect family, and the same persistence cost applies if it is renamed.
- `packages/providers/src/engines/hyperqwen/hyperqwen.ts:100` also declares its
plugin-side key as `kv`. Hyper-Qwen registers no VramModel today, so its meter reads
`no VramModel registered for this model` rather than the KV row, which is why nobody
has noticed. The plan's Evidence line that Basalt is the only engine that broke the
convention is not quite right: NInfer and Infernix spell `kvDtype`, Hyper-Qwen does
not.
- `packages/providers/src/vram.ts:319` still reads "the form's kv default (fp16)".
Stale since TASK-015 dropped that default and now naming a retired key. Comment text
only, and `vram.ts` is not this task's file.
