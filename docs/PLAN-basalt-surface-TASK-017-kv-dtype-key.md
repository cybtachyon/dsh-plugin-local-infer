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
