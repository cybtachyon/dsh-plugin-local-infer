# TASK-006 Refresh the Concurrency specs against the latest Slots rows

## Objective

Rewrite the two Concurrency specs that survive in
`packages/providers/src/engines/basalt/basalt.ts`, plus the one slot sentence in
`maxContext`, so they state what the latest Slots table says.

## Upstream basis (`docs/configuration/index.md`, Slots)

- `max-running`: entry, `1..64`, default `1`. "The most requests that run at once,
  vLLM's `max_num_seqs`. 1 given is the same as leaving it out, on every model. The
  batch windows and the slots' shared buffers are sized for it at start, so more
  slots reserve more memory. Slots come from the model's KV pool, made beside one
  conversation of the whole `max-context`, on one card or several: a card that
  cannot hold them all beside it gets fewer (the start log says how many), never a
  smaller context. GLM and ERNIE run one slot and refuse it."
- `kv-pool`: entry, switch, default on. Unchanged upstream: off takes
  `max-running` 2 or more, and DeepSeek refuses off.

## Definition of done

- `maxRunning` keeps `form: { kind: 'number', min: 1, max: 64, ... }` and keeps no
  `defaultValue`, because the docs' default of 1 equals an absent key. Its
  description drops "for a model whose slots come from its KV pool", names the
  models that refuse it above 1 (ERNIE-5.5-Flash, and GLM-5.3-Flash, which has no
  card row), and says a card that cannot hold every slot gets fewer rather than a
  smaller context.
- `kvPool`'s description drops the fixed-slot contrast and keeps the DeepSeek
  refusal and the `max-running` 2 or more rule.
- `maxContext`'s sentence about slots reaching the whole context reads against pool
  slots, not fixed lanes.
- Each new claim cites its docs row in the comment beside the spec, and no claim
  about a fixed-slot family survives in these three specs.
- `npx vitest run packages/providers/tests/basalt.spec.ts` shows no new failures
  beyond the residue TASK-005 recorded.

## Result (2026-12-10)

Landed under the commit `docs(providers): match the Basalt slot specs to the
0.7.x Slots rows`. Upstream basis verified at `3548683` in `/tmp/basalt/repo`.

- `maxRunning` (`packages/providers/src/engines/basalt/basalt.ts`): the
  description now restates the `max-running` row
  (`docs/configuration/index.md#slots:182`): 1 to 64, vLLM's `max_num_seqs`
  (`docs/running.md:13`), giving 1 equals leaving it out on every model, the
  batch windows and the slots' shared buffers are sized for it at start, and the
  slots come from the model's KV pool beside one conversation of the whole
  `max-context`, on one card or several, so a card that cannot hold them all gets
  fewer and never a smaller context. Dropped: "for a model whose slots come from
  its KV pool (Qwen3.6-35B-A3B, ...)" and "A model with fixed slots refuses this
  key". The refusals name both models upstream names: ERNIE-5.5-Flash and
  GLM-5.3-Flash (`docs/changelog/0.7.0.md:54`, `docs/models/ernie55.md:120`,
  `docs/models/glm-5-3-flash.md:40`). GLM-5.3-Flash has no card row here (the
  facts comment at the `BASALT_MODEL_FACTS` table notes `pack: null`), so the
  comment records that only a manual conversion reaches the key. The comment
  citation moved `#slots:154` to `#slots:182`, the per-model ceiling claim
  ("the model's own most (64, DeepSeek 8)") is gone, and `serve/config.py:629`
  (`running_count`) and `:22` (`RUNNING_MAX = 64`) back the form's 1..64. The
  `form: { kind: 'number', min: 1, max: 64, step: 1, unit: 'requests' }` line and
  the absence of a `defaultValue` are unchanged, so the two
  `packages/providers/tests/basalt.spec.ts` key lists (the full-order list and the
  defaultless list) still hold.
- `kvPool`: the description keeps the pool behavior as the upstream default and
  drops the "the way a KV-pool model runs by default" framing that implied a
  fixed-slot family. It keeps the off rule (`max-running` 2 or more, with the
  row's own reason) and the DeepSeek-V4.1-Flash refusal. Citation moved
  `#slots:156` to `#slots:183`, and `serve/config.py:638` is named for the
  `--kv-pool` help carrying the 2-or-more bound. Still no `defaultValue`.
- `maxContext`: the slot sentence no longer says the context "is shared across
  the lanes when several requests run at once". It now reads: every slot reaches
  the full length, the KV pool always holds one conversation at it and the other
  slots come from that pool beside it, so a card short on room runs fewer slots
  rather than a shorter context (`#slots:182`; `docs/running.md:13-14` and
  `serve/config.py:631-632` carry the same "beside one conversation" reading).
  The comment citation for the row itself moved `#context-and-kv-cache:96` to
  `#context-and-kv-cache:119`, which is where the `max-context` row sits at this
  baseline; the 8192 default and `include/basalt/program/options.hpp:19` both
  re-checked.
- No other spec, no `defaultValue` anywhere, `docs/basalt-api-gap.md` untouched.
  `grep -rn "slots:15[0-9]" packages/providers/src/engines/basalt` returns
  nothing. The two surviving "fixed-slot" mentions are the module header (line 7)
  and the Concurrency group comment (line 757), both about the removed `parallel`
  key: TASK-007's sites.

Checks:

- `pnpm build`: clean, `verify-emit: 788 tsc artifacts intact across 7 packages`.
- `pnpm typecheck`: clean. `pnpm lint`: clean (the
  `local-infer/behavior-first-description` rule covers both new descriptions).
- `npx vitest run packages/providers`: 3 failed, 478 passed (481). The three are
  the pre-existing `parallel` residue TASK-005 recorded, each feeding a
  `parallel` config value and owned by TASK-012:
  "Basalt parameter surface > renders a representative config into a { server,
  models, engine } JSON object", "Basalt parameter surface > renders the spec
  defaults for unset settings and omits the defaultless gpu", and
  "BasaltAdapter.renderLaunch > renders a serve process plan with the v2 config
  envelope the surface renders". All three failed identically before the change;
  no fourth failure.
- `prek run --files packages/providers/src/engines/basalt/basalt.ts
  packages/providers/lib/engines/basalt/basalt.js
  packages/providers/lib/engines/basalt/basalt.d.ts.map
  packages/providers/lib/engines/basalt/basalt.js.map`: all hooks passed.

Pre-existing issues noticed and left alone:

- `ropeScaling` cites `docs/configuration/index.md#context-and-kv-cache:99`; that
  line is now inside the `max-context` neighborhood of the moved section, so the
  RoPE rows need the same re-count. No task names it; it sits with the Memory
  group's owners.
- `vram-reserve-mib` still cites `#expert-cache-and-memory:108` and
  `docs/running.md#memory-floors:202`, and its description still carries the
  `--parallel 4` floor sentence. Both are TASK-007's listed sites.
- `stallSeconds` cites `#stalled-requests:162`; the row sits at :189 at this
  baseline. Unowned drift.
