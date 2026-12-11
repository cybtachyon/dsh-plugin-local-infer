# TASK-004 Drop the `parallel` spec from the Basalt surface

## Objective

Remove the `parallel` `ParameterSpec` from `BASALT_PARAMETERS`
(`packages/providers/src/engines/basalt/basalt.ts`, the first entry of the
Concurrency group) and rewrite the group comment for the levers that remain.

## Upstream basis

- `docs/changelog/0.7.0.md`, Upgrading: "`--batch`, `--slots` and the config's
  `parallel` are gone (#1286). Every model with more than one slot ... makes its
  slots from its KV pool, and `--max-running` caps them (up to 64). A config that
  still has `parallel` stops at start; `tools/migrations/config_v1_to_v2.py` drops
  it."
- `docs/configuration/index.md`, Slots table: `max-running` and `kv-pool` rows
  only.

## Method

Delete the spec object, then fix the two assertions in
`packages/providers/tests/basalt.spec.ts` that enumerate the surface: the key list
(around line 75) and the `configBlock` map (around line 134). Both name `parallel`
today. The config-snapshot cases (around lines 301, 332, 379, 892, 953) feed a
`parallel` value into a config; TASK-012 retires those inputs.

## Definition of done

- No `parallel` entry in `BASALT_PARAMETERS`, and the module header's spec count
  says 48.
- The Concurrency comment states the current rule: `max-running` caps the pool
  slots, `kv-pool` decides how a pool slot's cells are backed.
- `pnpm typecheck` passes. `npx vitest run packages/providers/tests/basalt.spec.ts`
  fails only on the `parallel` config inputs and the slot-gate case that TASK-005
  and TASK-012 own; name that residue in the commit message.
