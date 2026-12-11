# TASK-015 Settle the specs that override a per-model upstream default

## Objective

`specConfigValue` is `config[spec.key] ?? spec.defaultValue`, so a spec that
declares a `defaultValue` ships that value whether or not the user touched the
field. The plan's own rule is that a spec declares no default when upstream's rule
is "absent", "off by leaving it out", or "the model's own". Two specs no longer
satisfy that rule, and one carries a ruling that needs restating at the new
baseline.

## Evidence (scripted, at upstream `3548683`)

25 of the 49 specs carried a `defaultValue`; two of those matches are comment text
that the extractor's regex picked up (`kvPool`, `penaltyLastN`, which declare no
default), and `parallel` was the one whose default named a key upstream removed.
The remaining review items:

- `videoMaxTokens` declares `defaultValue: 8192`. The latest `video-max-tokens` row
  gives the default as "the model's own video budget, else 8192". The plugin's
  pinned 8192 overrides the pack's own budget for every model.
- `vram-reserve-mib` declares `defaultValue: 700`. The latest
  `vram-reserve-mib` row changed shape: "unset: each model's own spare (700 on
  Flash-Next, which lowers it to 300 on a card with too few slots; 1 GiB on Gemma 4
  and Inkling-2-Mini; 1536 on Hy4-flash with one card, 512 a card on a split)". 700
  was a flat engine default at the old baseline; it is now one model's figure, and
  the plugin pins it over the others.
- `residentExperts` declares `defaultValue: true` against "on with a profile". The
  spec comment already records the forced true as the accepted alternative. Confirm
  that ruling still reads correctly against the row and leave the value.
- `kv` declares `defaultValue: 'fp16'` against per-model defaults (DeepSeek and
  ERNIE-5.5-Flash default fp8). The spec comment reasons from the engine-block
  rule; every model accepts `kv`, so that reasoning needs checking against
  `docs/configuration/models.md#checks-at-start` before it is kept.

## Decision each spec needs

Either drop the `defaultValue`, which lets the renderer omit the key and the pack's
own rule apply, or keep it and state in the spec comment what the pinned value buys
that the model's own rule does not. Say which, and why, in the commit message. Do
not change a value without settling its default.

## Owner's ruling, 2026-12-10

The four specs are found in `packages/providers/src/engines/basalt/basalt.ts` by their
deploy key, which is kebab-case: `video-max-tokens`, `kv`, the resident-experts spec, and
`vram-reserve-mib`. The camel names used in this file are the plugin-side `key` fields.

Drop the declared default on all four: `videoMaxTokens` (8192), `kv` ('fp16'),
`residentExperts` (true), and `vram-reserve-mib` (700). Three reasons.

- It is the same shape as the defect that broke Basalt. A declared default always
  ships, so the plugin decides on the pack's behalf.
- Two specs in the neighbouring group, `maxRunning` and `kvPool`, already ship no
  default precisely because upstream's rule is on-by-absence. Consistency is worth
  more than a pre-filled field.
- `kv` is the worst of the four: `models.json` gives each pack its own `kvDefault`, and
  DeepSeek-V4.1-Flash's is `fp8`. Pinning `fp16` costs that pack memory on every launch.

Drop only where the probe proves it is safe. Before and after each change, print the
rendered config for the default card and for a DeepSeek-V4.1-Flash card, and run the
VRAM estimate for both at the same token count. A drop that leaves an estimate unable
to price the card, or a client field that requires a value, is a regression: keep the
default there, name the constraint in the spec comment, and say so in the Result.
Absence must mean "the pack decides" in the card's copy, not "unset".

## One bound that travels with the `videoMaxTokens` ruling

TASK-010 reported, and the parent confirmed: the spec's form cap is `max: 65536` and
its description says "64 to 65536", while `docs/configuration/index.md:223` now gives
the range as 64 to 262144. This task owns that spec, so it owns the bound. Whatever you
decide about the `defaultValue`, the form cap and the description's stated range must
match the row, or the card refuses a value the engine accepts.

## Definition of done

- Each of the four specs above either declares no default or carries a comment that
  names the upstream default it overrides.
- Re-run the default comparison (`defaultValue` per spec against the row's Default
  column) and record in the commit that every remaining difference is a stated
  ruling.
- `pnpm build`, `pnpm typecheck`, and `npx vitest run packages/providers` pass, and
  the config-render tests in `packages/providers/tests/basalt.spec.ts` reflect any
  key that stopped rendering by default.

## Result, 2026-12-10 (agent-9)

Landed in the commit whose subject is
`fix(providers): let Basalt packs set their own video, kv, expert, and reserve defaults`.
Touched: the four spec objects in
[basalt.ts](/home/derek/src/dsh-plugin-local-infer/packages/providers/src/engines/basalt/basalt.ts)
and the emitted `packages/providers/lib/engines/basalt/basalt.{js,js.map,d.ts.map}`.

### Rulings carried out

All four declared defaults dropped, none refused. Each spec now reads like
`maxRunning` and `kvPool`: no `defaultValue`, and the comment names whose rule
absence hands back.

| Spec (deploy key) | Dropped | The rule absence hands back |
| --- | --- | --- |
| `videoMaxTokens` (`video-max-tokens`) | `8192` | "the model's own video budget, else 8192" (`docs/configuration/index.md:223`) |
| `kv` (`kv`) | `'fp16'` | each pack's own format; `fp8` on DeepSeek-V4.1-Flash and ERNIE-5.5-Flash (`index.md:120`, `docs/models/index.md:18`) |
| `residentExperts` (`resident-experts`) | `true` | upstream's automatic `resident` sizing (`index.md:132` "on with a profile", `index.md:49`) |
| `vram-reserve-mib` (`vram-reserve-mib`) | `700` | each model's own spare: 700 Flash-Next, 1 GiB Gemma 4 and Inkling-2-Mini, 1536 or 512 a card Hy4-flash (`index.md:131`) |

Two spec comments carried reasoning the row no longer supports, and the
replacement records why:

- `kv` argued from "a flag the model lacks is left out of the `engine` block".
  Checked against `docs/configuration/models.md#checks-at-start:33-40`: a flag
  a model lacks is left out from the engine block, but a *value* the model
  refuses stops the start from either block. The pinned `fp16` was only safe
  because every documented pack accepts it, and it charged the two `fp8` packs
  memory on every launch. An explicit choice a pack refuses is still dropped
  by the adapter's facts-row gate (`basaltAdapter.ts` `basaltConfigContent`).
- `residentExperts` recorded the forced `true` as "the deferred alternative" to
  upstream's automatic sizing. That ruling is reversed here: the key now goes
  absent and the automatic sizing (`index.md:49`) rules, which is the row's
  "on with a profile".

### The video bound that travelled with the ruling

`videoMaxTokens.form` cap `65536` to `262144`, and the description's stated
range "64 to 65536" to "64 to 262144", matching `docs/configuration/index.md:223`
and the `video_tokens` argparse type (`serve/config.py:610-618`), which accepts
64 to 262144. The spec comment's stale citations (`#vision:189`,
`serve/config.py:596-604`) moved to `#vision:223` and `:610-618`.

### The probe

One node script against the built `lib` (throwaway; it lived at
`/tmp/basalt-task015/probe.mjs`, outside the repo, and is deleted; nothing in
the repo carries it). For each of the two cards it prints the
`configFileFromSpecs` block map, the `BasaltAdapter.configFileContent` v2
envelope, the sealed entry with the plugin `video` switch on, the
`resolveDefaults` config with its per-key provenance, and the `estimateVram`
result at 32768 tokens on a 24 GiB SM 86 profile with a 3 GiB OS reserve. The
BEFORE half is the same script run with `RESTORE=1`, which sets the four
`defaultValue` fields (`8192`, `'fp16'`, `true`, `700`) back on the loaded spec
objects; `specConfigValue` reads `spec.defaultValue` at call time, so it
reproduces the pre-change surface. A run of the unmodified script against the
untouched tree (before any edit) agreed line for line with the `RESTORE=1`
output for every rendered key, the provenance rows, and the meter estimate;
only the rows the newer script adds differ.

### BEFORE (four defaults declared)

default card (Qwen3.8-Flash-Next, no field touched), sealed envelope:

```json
{
  "version": 2,
  "models": [
    {
      "vision": "off",
      "max-context": 8192,
      "reasoning-budget-tokens": 0,
      "thinking-loop-tokens": 256,
      "answer-room": "auto",
      "fit-max-tokens": false,
      "grammar": true,
      "model": "/home/derek/.cache/huggingface/hub/Qwen3.8-FN-NVFP4-DQ6_K.basalt",
      "alias": "Qwen3.8-Flash-Next NVIDIA-NVFP4"
    }
  ],
  "engine": {
    "peer-reserve-mib": 600,
    "prefill": "auto",
    "stall-seconds": 60,
    "vram-reserve-mib": 700,
    "kv": "fp16",
    "kv-resident": 0,
    "expert-cache": "auto",
    "resident-experts": true
  },
  "server": { "port": 8080, "host": "127.0.0.1", "image-remote-only": false, "lazy": false, "max-payload-mib": 256 }
}
```

sealed entry with the `video` switch on: `"video-max-tokens": 8192`
provenance: `videoMaxTokens` spec-default, `residentExperts` spec-default,
`vram-reserve-mib` spec-default, `kv` Basalt built-in preset
estimates at 32768 tokens:

```
path=meter (resolveDefaults config) kvDtype=null source=not-measured detail=no KV format in the config totalGiB=0.00 largestFittingContext=null
path=priced (resolved config + kvDtype from resolved kv) kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available. totalGiB=25.86 kvGiB=3.00 weightsGiB=22.35 overheadGiB=0.01 workspaceGiB=0.50 reserveGiB=3.00 largestFittingContext=0
```

DeepSeek-V4.1-Flash card, same two views (envelope differs only by the entry's
`model` and `alias`, its engine block is byte-identical to the default card's,
which is the defect):

```
engine: {"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"vram-reserve-mib":700,"kv":"fp16","kv-resident":0,"expert-cache":"auto","resident-experts":true}
sealed entry with the video switch on: absent (its facts row reads no video)
provenance: same four spec-default / preset rows
path=meter (resolveDefaults config) kvDtype=null source=not-measured detail=no KV format in the config totalGiB=0.00 largestFittingContext=null
path=priced (resolved config + kvDtype from resolved kv) kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available. totalGiB=122.51 kvGiB=0.40 weightsGiB=121.07 overheadGiB=0.03 workspaceGiB=1.00 reserveGiB=3.00 largestFittingContext=0
```

### AFTER (four defaults dropped)

default card, sealed envelope (only the two blocks that differ are repeated):

```json
{
  "version": 2,
  "models": [
    {
      "vision": "off",
      "max-context": 8192,
      "reasoning-budget-tokens": 0,
      "thinking-loop-tokens": 256,
      "answer-room": "auto",
      "fit-max-tokens": false,
      "grammar": true,
      "model": "/home/derek/.cache/huggingface/hub/Qwen3.8-FN-NVFP4-DQ6_K.basalt",
      "alias": "Qwen3.8-Flash-Next NVIDIA-NVFP4"
    }
  ],
  "engine": {
    "peer-reserve-mib": 600,
    "prefill": "auto",
    "stall-seconds": 60,
    "kv-resident": 0,
    "expert-cache": "auto"
  },
  "server": { "port": 8080, "host": "127.0.0.1", "image-remote-only": false, "lazy": false, "max-payload-mib": 256 }
}
```

sealed entry with the `video` switch on: absent (the pack's own budget rules)
provenance: only `kv` remains, from the Basalt built-in preset
estimates at 32768 tokens:

```
path=meter (resolveDefaults config) kvDtype=null source=not-measured detail=no KV format in the config totalGiB=0.00 largestFittingContext=null
path=priced (resolved config + kvDtype from resolved kv) kvDtype=int8 source=estimated status=over detail=Over budget by 4.86 GiB. 25.86 GiB needed, 21.00 GiB available. totalGiB=25.86 kvGiB=3.00 weightsGiB=22.35 overheadGiB=0.01 workspaceGiB=0.50 reserveGiB=3.00 largestFittingContext=0
```

DeepSeek-V4.1-Flash card:

```
engine: {"peer-reserve-mib":600,"prefill":"auto","stall-seconds":60,"kv-resident":0,"expert-cache":"auto"}
sealed entry with the video switch on: absent
provenance: only `kv` remains, from the Basalt built-in preset
path=meter (resolveDefaults config) kvDtype=null source=not-measured detail=no KV format in the config totalGiB=0.00 largestFittingContext=null
path=priced (resolved config + kvDtype from resolved kv) kvDtype=fp8 source=estimated status=over detail=Over budget by 101.51 GiB. 122.51 GiB needed, 21.00 GiB available. totalGiB=122.51 kvGiB=0.40 weightsGiB=121.07 overheadGiB=0.03 workspaceGiB=1.00 reserveGiB=3.00 largestFittingContext=0
```

### What the probe settles

- Each dropped key disappeared from the written config in both cards' engine
  block (`vram-reserve-mib`, `kv`, `resident-experts`) and, with the `video`
  switch on a video-capable pack, from the model entry
  (`video-max-tokens: 8192` to no key). Nothing else moved:
  `kv-resident: 0`, `expert-cache: auto`, `peer-reserve-mib: 600`,
  `prefill: auto`, `stall-seconds: 60` all still render.
- Pricing is unchanged to the byte in both states. `estimateVram` reads the
  format from `config.kvDtype` and the reserve from `config.reserveMiB`
  (`packages/core/src/estimator.ts:287` and `:181`); the Basalt surface names
  those keys `kv` and `vram-reserve-mib`, so neither spec default ever reached
  the estimator. The `kv` the card starts from now comes only from the
  Basalt built-in preset (`basaltPresetKv`: `int8` for Flash-Next, `fp8` for
  DeepSeek), which is why the priced rows are identical before and after.
- No client field requires a value. `packages/ui/src/form.ts:138` is
  `raw === undefined ? spec.defaultValue : raw`, so an untouched field with no
  default renders empty, exactly as the three precedents with the same form
  kinds already do: `maxRunning` (number), `kvPool` (boolean), `ropeScaling`
  (enum). No ruling was refused.
- Baseline finding, not caused and not fixed here: the Basalt card's own meter
  reads `not-measured / "no KV format in the config"` in both states, because
  the estimator wants `kvDtype` and the Basalt surface declares `kv`. The
  `priced` row above is the same call with `kvDtype` spelled from the resolved
  `kv`. Someone should decide whether that belongs to TASK-012's red set, to
  TASK-016, or to a gap row.

### Red set, before and after

`npx vitest run packages/providers`, before this change: 9 failed, 472 passed.
After: 12 failed, 469 passed.

Before (all pre-existing): the three `parallel` config renders
(`basalt.spec.ts` `renders a serve process plan with the v2 config envelope the
surface renders`, `renders a representative config into a { server, models,
engine } JSON object`, `renders the spec defaults for unset settings and omits
the defaultless gpu`) and the six TASK-012 count and identity pins
(`model-defaults.spec.ts` x3, `presets.spec.ts` x1, `providers.spec.ts` x1,
`vram.spec.ts` x1).

Three new reds, all assertions this task is forbidden to edit, so each is a
pin for TASK-012:

1. `packages/providers/tests/basalt.spec.ts:212-241`
   `declares no default where the upstream rule is absence`: expects the
   26-key array `'gpu', 'gpuMode', 'gpuShare', 'spec', 'imageUrlHost',
   'imageDir', 'maxRunning', 'kvPool', 'ropeScaling', 'ropeScale',
   'temperature' ... 'alias'`. Received that array plus `'videoMaxTokens'`
   (after `'spec'`), `'vram-reserve-mib'` and `'kv'` (after `'kvPool'`), and
   `'residentExperts'` (after `'ropeScale'`).
2. `packages/providers/tests/basalt.spec.ts:1080`, `:1085`, `:1088`, `:1111`
   (`renders video-max-tokens only when the video switch meets a
   video-capable model`): each expects `8192` for an untouched budget; all now
   read `undefined`. The `videoMaxTokens: 4096` case at `:1113` and every
   switch-off and no-video case still passes.
3. `packages/providers/tests/basalt.spec.ts:1127` (`omits a kv format the
   model does not accept instead of shipping a refusal`): expects
   `engine.kv === 'fp16'` for `{ model: 'qwen38-27b' }`; now `undefined`. The
   explicit-format cases all still pass.

Four more expectations in the two already-red renders are stale for the same
reason and need the same edit: `:329` `'video-max-tokens': 8192`, `:376`
`'video-max-tokens': 8192`, `:390` `'vram-reserve-mib': 700`, `:394`
`'resident-experts': true`.

Whole-suite check: 13 failed of 2088 after the change, 10 before. The extra
file outside `packages/providers` is a pre-existing pin unchanged by this work:
`packages/bundle/tests/bundle.spec.ts:65` expects 15 registered presets and
gets 16 (the Qwen4-35B-A3B row from TASK-008).

### Default comparison (definition of done)

`BASALT_PARAMETERS` is 48 specs; 18 declare a `defaultValue` after the four
drops. Seventeen equal their row's `Default` column digit for digit: `port`
8080 (`index.md:62`), `host` `127.0.0.1` (`:61`), `peerReserveMib` 600 (`:113`),
`vision` `off` (`:218`), `prefill` `auto` (`:156`), `imageRemoteOnly` off
(`:222`), `stallSeconds` 60 (`:189`), `kvResident` 0 (`:121`), `maxContext` 8192
(`:119`), `expertCache` `auto` (`:145`), `reasoningBudgetTokens` 0 (`:87`),
`thinkingLoopTokens` 256 (`:88`), `answerRoom` `auto` (`:90`), `lazy` off
(`:69`), `maxPayloadMib` 256 (`:76`), `fitMaxTokens` off (`:67`), `grammar` on
(`:74`). The eighteenth is `video: false`, the plugin-side switch with no
upstream key, whose stated ruling is the Q3 decision in its own comment. So
every remaining declared default is either the row's own figure or a stated
ruling.

### Checks

`pnpm build` (788 artifacts intact), `pnpm typecheck`, `pnpm lint`,
`prek run --files <the four paths>`: pass. `npx vitest run packages/providers`:
12 failed, all reported above. No test file, no option list, no
`docs/basalt-api-gap.md`, and no `vram.ts` was touched. The scratch probe and
its output files lived under `/tmp/basalt-task015/` and are deleted.
