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
