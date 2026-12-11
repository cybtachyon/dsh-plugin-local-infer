# TASK-010 Refresh the option lists and per-model notes of the existing specs

## Objective

Bring the value sets and the per-model notes the surface already publishes up to
the baseline rows. Curation rule from the plan: the Custom Arguments rows keep
carrying the settings the surface does not name, and a new spec only enters for a
setting whose latest row changes the meaning of a value the card already renders.

## Sites (`packages/providers/src/engines/basalt/basalt.ts`)

1. `GPU_MODE_OPTIONS`: add `pool`. `docs/configuration/gpus.md#request-pooling:56`
   says "With `basalt serve --gpu 0,1 --gpu-mode pool`, the server runs one
   single-GPU engine per selected card ... The slot limit `max-running` applies per
   replica. Pool mode has no `gpu-share` setting." The plugin always launches
   `basalt serve`, so the server-only mode belongs in the list. Refresh the peer and
   split notes against the `docs/configuration/gpus.md#modes` table, and keep the
   `tensor` row's "the name is reserved; no model runs it".
2. `prefill` spec: the latest row gives `auto`, `auto:N` with N one of 8192, 16384,
   32768, or a token count. The description and placeholder must show the `auto:N`
   spelling.
3. `kvResident` spec: the row now names "Qwen3.8-Flash-Next, Qwen4-35B-A3B and
   Qwen3.8-27B", with the 20,480-cell floor on "Flash-Next and Qwen4-35B-A3B". The
   description's "Qwen3.8-Flash-Next and Qwen3.8-27B only" is short one model.
4. `BASALT_KV_OPTIONS`: re-point every note at the current `kv` row so each format
   names the models that take it, including Qwen4-35B-A3B and Flash-Next `nvfp4`,
   and the per-cell figures the row quotes.
5. `REASONING_EFFORT_OPTIONS`: the `docs/models/index.md` reasoning row gives Inkling
   2 Mini `none, minimal, low, medium, high, xhigh, max` or a 1-to-100 number. The
   list already publishes Inkling-only `xhigh`, so add `minimal` with a note naming
   the model, or record in the note why it stays a Custom Arguments value. Give
   Qwen4-35B-A3B its own clause: "`none`, `low`, `medium` and `high` (`high`), `max`
   (`xhigh`); a number is refused".
6. `spec` spec: the drafting row's default list is "8 (MTP), 6 (DeepSeek DSpark /
   Hy4 DFly2), 16 (Qwen3.8-27B), 8 (Inkling 2 Mini / ERNIE-5.5 DSpark), else 0", and
   the new `drafter` key (`dflash2`, `mtp`) picks between the two drafters a
   Qwen4-35B-A3B pack holds. Update the description's per-model list to include
   Qwen4-35B-A3B, and record `drafter` as a Custom Arguments value unless a spec for
   it is decided in TASK-011.
7. `BasaltSpecDefault`, `BasaltKvFormat`, and `BasaltModelInput` unions: confirm
   they still cover every value the docs name for the eleven models.

## Definition of done

- Each list and note cites the baseline row it came from, at the line the TASK-003
  sweep confirmed.
- No option value appears that the baseline does not document, and no documented
  value of a published setting is missing without a recorded reason.
- `pnpm typecheck` and `npx vitest run packages/providers` pass except the residue
  earlier tasks recorded.

## Result (2026-12-10)

One file moved: `packages/providers/src/engines/basalt/basalt.ts` and the four
`packages/providers/lib/engines/basalt/basalt.*` artifacts the build emits for
it. Every line number below was re-derived by grep against the clone at
`354868317e0a41d0bb64210a915d813ecc85e2ba`.

### Option lists, before and after

`GPU_MODE_OPTIONS` (basalt.ts:507). Values before: `peer`, `split`,
`tensor`. Values after: `peer`, `split`, `pool`, `tensor`. `pool` joins
because the settings row names it as server only
(`docs/configuration/index.md:111`) and this engine always starts
`basalt serve`; `docs/configuration/gpus.md:54-59` is the Request pooling
section (one single-GPU engine per selected card, `max-running` per replica,
no `gpu-share`). `tensor` keeps its entry with the refusal stated
(`docs/configuration/gpus.md:39`). The peer and split notes now carry all
eleven packs: peer up to 4 for Flash-Next and Qwen4-35B-A3B (not measured on
the latter), 5 for DeepSeek, 4 for Hy4-flash and ERNIE-5.5-Flash, 2 for
Qwen3.8-27B and Inkling 2 Mini, refused for Qwen3.6-35B-A3B and Gemma 4; split
up to 8 for Flash-Next, Qwen4-35B-A3B and Qwen3.8-27B, 2 for DeepSeek,
Hy4-flash, Inkling 2 Mini and ERNIE-5.5-Flash, refused for Qwen3.6-35B-A3B and
Gemma 4 (`docs/configuration/gpus.md:41-49`, `docs/models/index.md:19-20`).
GLM-5.3-Flash left the notes: it has no pack row here, and its peer card count
now sits in the constant's doc comment.

`REASONING_EFFORT_OPTIONS` (basalt.ts:550). Values before and after: `none`,
`low`, `medium`, `high`, `xhigh`, `max`, unchanged, exactly the six the
settings row accepts (`docs/configuration/index.md:86`) and the six the
argument list names (`serve/config.py:746`). Notes rewritten: `high` names the
four models that take it for max and DeepSeek's 75; `low` and `medium` keep
DeepSeek and Hy4-flash; `xhigh` stays Inkling-only; `max` gives Qwen4-35B-A3B
its own clause (max renders its xhigh template level, per
`docs/models/index.md:15`). `minimal` was NOT added: it is a level of the
Inkling chat template (`docs/models/inkling2.md:250`, 0.1 on its own scale)
reachable from a request's own reasoning field, not from this setting, so the
list stays at six and the reason is recorded in the constant's comment and in
the field description. The old `max` note claimed the 1-to-100 number could be
spelled in Custom Arguments; the argument list refuses it, so both the number
and `minimal` are now described as request-side only.

`BASALT_KV_OPTIONS` (basalt.ts:414). Values before and after: `fp16`,
`int8`, `q4_0`, `k8v4`, `k8v5`, `nvfp4`, `fp8`, unchanged, the union of the
per-model sets at `docs/configuration/index.md:120` and
`docs/models/index.md:18`. Every note re-pointed at that row so each format
names the models that take it and the figures the row quotes: `q4_0` and
`k8v4` are Flash-Next plus Qwen4-35B-A3B accepted and unmeasured; `k8v5`
lists Flash-Next 928 B per cell (45.3% of fp16), Qwen3.8-27B 29 KiB against
int8 at 33 KiB and Qwen3.6-35B-A3B 9.1 KiB against 10.3 KiB; `int8` and
`nvfp4` name five models each with Qwen4-35B-A3B's recommendation and
measured status; `fp8` names DeepSeek (920 B), ERNIE-5.5-Flash (~4.5 KB
against ~8.7 KB in fp16), Hy4-flash, Inkling-2-Mini and Gemma 4; `fp16` keeps
its default claim and gains the two fp8-default comparisons.

`BASALT_VISION_OPTIONS` (basalt.ts:461). Values unchanged: `off`, `dynamic`,
`cpu`. The `dynamic` note now names every image model but Flash-Next that
reads it as its only mode, adding Qwen3.8-27B, Qwen4-35B-A3B and
Qwen3.6-35B-A3B to DeepSeek, Hy4-flash, Inkling 2 Mini and Gemma 4
(`docs/models/index.md:16`), and the constant's comment records that the Gemma
4 12B pack reads text only.

`BASALT_EXPERT_CACHE_OPTIONS` (`auto`), `ROPE_SCALING_OPTIONS` (`none`,
`linear`, `yarn`) and `ANSWER_ROOM_OPTIONS` (`auto`) are unchanged: the rows
at `docs/configuration/index.md:145`, `:122` and `:90` name no value the list
lacks.

Unions confirmed against the eleven rows and `docs/models/models.json`, no
edit: `BasaltKvFormat` (basalt.ts:135) already covers the seven published
formats; `BasaltModelInput` (basalt.ts:138) covers the only three `input`
values models.json lists; `BasaltSpecDefault` (basalt.ts:146) covers every
documented window (8, 6, 16, 8, 0) plus the Gemma rule.

### Per-model notes inside the spec descriptions

- `gpuMode`: the description names `pool` beside peer, split and tensor.
- `prefill`: the description shows the `auto:8192`, `auto:16384`,
  `auto:32768` spelling as the ceiling `auto` may pick
  (`docs/configuration/index.md:156`, CLI help
  `src/program/cli/help.cpp:180-185`), says Qwen3.8-Flash-Next only, and the
  placeholder reads `auto or auto:N`. `defaultValue: 'auto'` and the text
  control are untouched.
- `spec`: Qwen4-35B-A3B joins the default-window 8 group
  (`docs/models/index.md:13`), and the description records the `drafter` key
  (`dflash2`, `mtp`; `docs/configuration/index.md:168`) as a Custom Arguments
  value with its one-card and layer-split rule, no spec for it here.
- `video`: Qwen4-35B-A3B joins the video-reading list (`docs/models/index.md:17`).
- `kvResident`: the description names the three readers the row gives, Qwen3.8-Flash-Next,
  Qwen4-35B-A3B and Qwen3.8-27B, and states the 20,480-cell floor as the two
  Qwen4-expert packs' floor (`docs/configuration/index.md:121`). The old text
  also carried a wrong restriction, "does not combine with the rotated formats
  (q4_0, k8v4, k8v5)": the row runs `int8`, `k8v5`, `q4_0` and `nvfp4`
  resident on Flash-Next and Qwen4-35B-A3B, and names only `k8v4` as
  incompatible (`docs/configuration/index.md:120`), while Qwen3.8-27B refuses
  it with `nvfp4` and `k8v5` (`docs/models/qwen38-27b.md:40`). The note now
  says exactly that.
- `maxContext`: Qwen4-35B-A3B joins the 1,048,576 ceiling group
  (`docs/models/index.md:12`).
- `reasoningEffort`: the per-model sentence gains Qwen4-35B-A3B's collapse and
  the record of why Inkling's `minimal` and any model's number cannot be sent
  from this field.

### Upstream conflict found, not resolved

`docs/models/index.md:20` says `gpu-mode split` is refused for
DeepSeek-V4.1-Flash, Hy4-flash and ERNIE-5.5-Flash, while the modes table the
`gpu-mode` row points at (`docs/configuration/gpus.md:44`, `:45`, `:48`) and
the three guides (`docs/models/deepseek41.md:85`,
`docs/models/hy4-flash.md:95`, `docs/models/ernie55.md:81`) all give two
cards. The notes follow the table and the guides, and the constant's comment
records the disagreement. The same table's peer cell for Qwen4-35B-A3B says
"the MTP drafts" beside a peer where `docs/models/qwen4-35b-a3b.md:88` and
`:112` say DFlash 2 runs beside a peer and the MTP only under a layer split;
the `spec` note follows the guide.

### Checks

`pnpm build`, `pnpm typecheck` and `pnpm lint` pass, and the build moved only
this src file and its own four lib artifacts. `npx vitest run
packages/providers`: 9 failed / 472 passed before and after, the same nine
names, so nothing new went red. The red set is all TASK-012's pins: the three
`parallel` config renders in basalt.spec.ts (:299, :330, :377, :890, :951 seed
the removed key), vram.spec.ts:240's five-format literal, the model-defaults
count and repo-list pins, presets.spec.ts:36's ten-preset pin and
providers.spec.ts:33's fifteen-preset pin.

### Left for other tasks

- `drafter` has no spec; if it earns one, TASK-011 decides.
- `videoMaxTokens` still describes "64 to 65536" and its form caps at 65536
  while `docs/configuration/index.md:223` now gives 64 to 262144. A form bound,
  so outside this task's rule.
- Citation drift in the regions this task did not touch, for TASK-016: the
  `gpu`, `gpuShare` and `peerReserveMib` comments cite
  `#model-and-gpus:87`, `:89`, `:90` for rows now at :110, :112, :113; the
  `vision`, `imageUrlHost`, `imageDir`, `imageRemoteOnly` and
  `videoMaxTokens` comments cite `#vision:185-189` for rows now at :218-223;
  the Server group comments cite `#server:58-73` for rows now at :60-76; the
  reasoning group cites `#server:77-80` for rows at :86-90.
  `packages/providers/tests/basalt.spec.ts:187` still cites the kv row at
  `#context-and-kv-cache:97`.
