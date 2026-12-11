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

## Result (2026-12-10)

Done. The surface declares no `parallel`, so no config the plugin writes can
carry the key upstream 0.7.0 refuses at start.

### Defect, measured before and after

One probe, run against the built `lib` on both sides of the edit:
`configFileFromSpecs(BASALT_PARAMETERS, {}, 'json')` for the renderer, and
`BasaltAdapter.renderLaunch(config, hw)` for the sealed envelope the deploy step
writes.

Before (`packages/providers/lib` at the pre-task commit):

- 49 specs, `parallel` present.
- Empty config: `models[0].parallel` is `1`. `specConfigValue`
  (`packages/core/src/spec-render.ts:53-55`) falls back to the spec's
  `defaultValue: 1`, so an untouched config shipped the key.
- Sealed envelope: the `qwen38-flash-next` (default) and `hy4-flash` entries
  carried `"parallel": 1`. They are the only two rows with
  `parallelRefused: false`, so the gate at `basaltAdapter.ts:127` stripped the
  key for the other eight packs and for nothing else. Against upstream 0.7.x
  both packs stop at start (`docs/changelog/0.7.0.md#upgrading:50`).

After (same probe on the rebuilt `lib`):

- 48 specs, no `parallel` entry.
- Empty config: `parallel` is absent from the `models`, `engine` and `server`
  blocks.
- Sealed envelope: `parallel` is absent for the default pack, for `hy4-flash`,
  for the KV-pool pack, and for a custom artifact whose config still passes
  `parallel: 2`. A `parallel` value a user saved before this change no longer
  reaches the written file either, so an existing config stops breaking the
  launch without a migration. `video-max-tokens` 8192 and `vram-reserve-mib` 700
  still render; their defaults are untouched (TASK-015 owns them).

### Edits

- `packages/providers/src/engines/basalt/basalt.ts`: the `parallel` spec (the
  Concurrency group's first entry, `defaultValue: 1`, `models[]` target) is
  deleted. The group comment states the current rule with baseline cites:
  `max-running` caps the pool slots, `kv-pool` decides how a slot's KV cells are
  backed (`docs/configuration/index.md#slots:182-183`, re-verified in the
  `3548683` clone), with the removal line cited to
  `docs/changelog/0.7.0.md#upgrading:50`. The module header count reads 48, and
  its slot sentence no longer claims the group names the removed lever.
- `packages/providers/tests/basalt.spec.ts`: the two enumerating assertions drop
  `parallel` (the key list at line 60, the `configBlock` map at line 118).
- `packages/providers/lib/engines/basalt/basalt.{js,js.map,d.ts,d.ts.map}`: the
  artifacts `pnpm build` moved with the JSDoc and the array.

### Checks

- `pnpm build`: clean, `verify-emit: 788 tsc artifacts intact across 7 packages`.
- `pnpm typecheck`: clean.
- `npx vitest run packages/providers`: 21 files, 482 tests, 4 failed, all four in
  `basalt.spec.ts` and all named below. Whole repo `npx vitest run`: 104 files,
  2089 tests, the same 4 failures and no others.
- `prek run --files` over the seven paths above: clean.

### Named residue (left failing for their owners)

Current spec-file line numbers; the Method section's 301 / 332 / 379 / 892 / 953
shifted up by the two deleted enumeration lines.

- `Basalt parameter surface > renders a representative config into a { server,
  models, engine } JSON object`: feeds `parallel: 2` (299) and expects it in the
  entry (330). TASK-012.
- `Basalt parameter surface > renders the spec defaults for unset settings and
  omits the defaultless gpu`: expects the deleted default as `parallel: 1` (377).
  TASK-012.
- `BasaltAdapter.renderLaunch > renders a serve process plan with the v2 config
  envelope the surface renders`: feeds `parallel: 2` (890) and expects it in the
  envelope (951). TASK-012.
- `BasaltAdapter.renderLaunch > drops parallel from the entry for a model whose
  facts row refuses it` (1117): the slot-gate case; it asserts the declared
  default renders `1`, which no spec can produce now. TASK-005 removes the gate
  and the `parallelRefused` column; TASK-012 owns the case's `parallel` inputs.

Left in place on instruction: the gate at `basaltAdapter.ts:127`, the
`parallelRefused` column and its doc comment, the facts-table comments still
reading a `parallel` ceiling, the `#slots:15x` cites, and the `--parallel 4`
prose in the `vram-reserve-mib` description (TASK-005, TASK-006, TASK-007).

### Notes for the plan owner

- The two packs that shipped the break are exactly the two
  `parallelRefused: false` rows, and the 0.7.0 Upgrading line lists both
  Qwen3.8-Flash-Next and Hy4-flash among the models that "make their slots from
  their KV pool". That is TASK-005's basis for deleting the column rather than
  re-pointing it.
- `docs/basalt-api-gap.md` still describes a `parallel` spec (its 146 row and its
  408 item cite `basalt.ts:221-229`, a range this edit removed). The gap-doc
  tasks own that row.
