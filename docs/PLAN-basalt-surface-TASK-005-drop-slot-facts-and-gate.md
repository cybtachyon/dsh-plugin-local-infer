# TASK-005 Remove the `parallelRefused` fact and the adapter's slot gate

## Objective

`BasaltModelFacts.parallelRefused`
(`packages/providers/src/engines/basalt/basalt.ts:181-186`) existed to keep the
removed `parallel` flag out of the entries of models that refuse it. The owner
ruled that the whole gate goes: no replacement column, no suppression in the
adapter. A value a model refuses stops the start with the engine's own message.

## Files

- `packages/providers/src/engines/basalt/basalt.ts`:
  - Drop the `parallelRefused` field from the `BasaltModelFacts` interface and
    from all ten `BASALT_MODEL_FACTS` rows.
  - Drop the per-row comments that assert a slot family the docs no longer name:
    the Qwen3.8-Flash-Next "slot model is contested" note, the DeepSeek "KV-pool
    slots, most 8" note, the Hy4-flash "Fixed slots: `parallel` runs to 8" note,
    the ERNIE "Sequential: one slot per pass, takes no slot flag" note, and the
    Gemma 4 "All three are KV-pool with `parallel` refused" note. Keep what the
    latest `docs/models/index.md` supports, and cite it there.
- `packages/providers/src/engines/basalt/basaltAdapter.ts`:
  - Delete `if (facts?.parallelRefused === true) delete entry.parallel` (line 124)
    and the half of its comment that explains the slot gate. The `video-max-tokens`
    and `kv` gates stay.
- `packages/providers/tests/basalt.spec.ts`: retire the case "drops parallel from
  the entry for a model whose facts row refuses it" (around line 1119). TASK-012
  adds the replacement invariant, so delete the case here rather than rewriting it.

## Upstream basis

- `docs/configuration/index.md`, `max-running` row: "GLM and ERNIE run one slot
  and refuse it."
- `docs/changelog/0.7.0.md`, Upgrading: "ERNIE-5.5-Flash and GLM-5.3-Flash run one
  slot and refuse `--max-running` above 1."

## Definition of done

- `grep -rn "parallelRefused" packages` returns nothing outside `lib/` build
  output, and `lib/` carries no reference after `pnpm build`.
- The facts table's remaining columns each still name an upstream rule; the
  interface comment no longer mentions slot families.
- `pnpm typecheck` passes, and the only remaining `basalt.spec.ts` failures are the
  `parallel` config inputs TASK-012 owns.
