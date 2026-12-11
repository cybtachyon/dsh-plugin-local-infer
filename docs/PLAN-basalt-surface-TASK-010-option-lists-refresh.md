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
