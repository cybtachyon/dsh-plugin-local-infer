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

## Result (2026-12-10)

Landed under the commit `refactor(providers): drop the Basalt slot-refusal fact
and its dead entry gate`.

- `packages/providers/src/engines/basalt/basalt.ts`: deleted
  `BasaltModelFacts.parallelRefused` with its doc comment, and the
  `parallelRefused` value in all ten `BASALT_MODEL_FACTS` rows. Dropped
  "slot-family refusals" from the column list in the module doc paragraph on
  `BASALT_MODEL_FACTS`.
- `packages/providers/src/engines/basalt/basaltAdapter.ts`: deleted
  `if (facts?.parallelRefused === true) delete entry.parallel` together with
  the slot half of the comment above it. The `video-max-tokens` gate and the
  `kv` gate keep their code and their comments.
- `packages/providers/tests/basalt.spec.ts`: deleted the case "drops parallel
  from the entry for a model whose facts row refuses it". No rewrite; TASK-012
  adds the replacement invariant.

Facts comments removed, each asserting a slot family the 0.7.0 docs no longer
name for that model:

- Qwen3.8-Flash-Next: the "slot model is contested" note (KV-pool versus
  fixed-slot, with a `parallel` ceiling of 8).
- DeepSeek-V4.1-Flash: "KV-pool slots, most 8".
- Hy4-flash: "Fixed slots: `parallel` runs to 8".
- ERNIE-5.5-Flash: "Sequential: one slot per pass, takes no slot flag".
- Gemma 4: "All three are KV-pool with `parallel` refused; the 26B A4B caps
  `--max-running` at 16 for its size". Upstream keeps a 16 only for the
  `--no-kv-pool` slots (`docs/models/gemma4.md:88`), and the
  `docs/models/index.md:22` Parallel slots cell for Gemma 4 reads "not
  measured", so neither allowed source supports the claim.

Slot claims kept: Qwen3.8-27B "KV-pool, up to 64 requests"
(`docs/models/qwen38-27b.md:64`; `docs/models/index.md:22` reads "yes; each
slot drafts") and Inkling 2 Mini "KV-pool, 64 requests on one card". Both
models sit in the KV-pool list of `docs/changelog/0.7.0.md:50` (Upgrading).

Evidence for deleting the column rather than re-pointing it:
`docs/changelog/0.7.0.md:50` lists Qwen3.8-Flash-Next and Hy4-flash among the
models whose slots come from the KV pool with `--max-running` capping them, and
`docs/configuration/index.md:182` says only "GLM and ERNIE run one slot and
refuse it". No per-model column carries a rule beyond that sentence, which the
`maxRunning` spec description tells (TASK-006).

Checks:

- `pnpm build`: clean, `verify-emit: 788 tsc artifacts intact across 7 packages`.
- `pnpm typecheck` and `pnpm typecheck:tests`: clean.
- `npx vitest run packages/providers`: 3 failed, 478 passed (481). The three:
  "Basalt parameter surface > renders a representative config into a { server,
  models, engine } JSON object", "Basalt parameter surface > renders the spec
  defaults for unset settings and omits the defaultless gpu", and
  "BasaltAdapter.renderLaunch > renders a serve process plan with the v2 config
  envelope the surface renders". Each feeds a `parallel` config value and is
  TASK-012's; all three already failed before this change.
- `npx vitest run` (full suite): 3 failed, 2085 passed (2088), same three.
- `grep -rn "parallelRefused" packages`: no hits in `src` or `tests`, and none
  under `packages/providers/lib` after the build.

Pre-existing issues noticed and left alone:

- The DeepSeek row cites `docs/configuration/index.md:97` for its 920 B figure.
  Line 97 is now the server `script` row; the figure lives at
  `docs/configuration/index.md:120` (the `kv` row) and
  `docs/models/deepseek41.md:78`. TASK-008 and TASK-009 re-cite the rows.
- The Inkling row cites `docs/changelog/index.md:9`, which is the 0.7.1 table
  row; the pool-and-64 rule is `docs/changelog/0.7.0.md` Upgrading (:50).
- The `maxRunning` and `kvPool` specs cite `docs/configuration/index.md#slots:154`
  and `#slots:156`; those rows sit at :182 and :183, and the `maxRunning`
  comment still claims a per-model most of "DeepSeek 8". TASK-006 owns both
  specs.
