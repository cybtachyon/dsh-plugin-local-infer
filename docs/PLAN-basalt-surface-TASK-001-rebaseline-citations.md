# TASK-001 Re-cite the Basalt surface to the new upstream baseline

## Objective

Point every upstream citation in the Basalt engine source at the commit this
re-baseline read, and record in the module header what changed upstream, so a
reader knows which upstream text the surface reflects.

## Baseline

Depth-one clone of `jesdga95/basalt` `main`, commit
`354868317e0a41d0bb64210a915d813ecc85e2ba` (2026-12-11), latest release 0.7.3.

## Files and sites

- `packages/providers/src/engines/basalt/basalt.ts`:
  - The module header cites "clone commit `d7c2f0c9`" and the spec count. Name
    `3548683` as the capture commit and state the 0.7.0 removal in one sentence:
    "`--batch`, `--slots` and the config's `parallel` are gone (#1286); every
    model with more than one slot makes its slots from its KV pool, and
    `max-running` caps them (up to 64)" (`docs/changelog/0.7.0.md`, Upgrading).
  - The `BasaltModelFacts` doc comment cites `d7c2f0c9`; re-cite it.
- `packages/providers/src/engines/basalt/basaltAdapter.ts`: re-cite any Slots or
  models citation in the `basaltConfigContent` comment to the new baseline.

Leave the `d7c2f0c9` citations in the sibling dependency and platform modules
(`basaltPython.ts`, `basaltWindows.ts`, `basaltFfmpeg.ts`) alone. They attest
other upstream pages that this pass did not re-read.

## Definition of done

- `grep -n "d7c2f0c9" packages/providers/src/engines/basalt/basalt.ts` returns
  nothing, and each new citation names the upstream file it came from.
- No behavior change: `pnpm typecheck` and `npx vitest run packages/providers`
  pass exactly as before.
- `pnpm build` runs before the commit: JSDoc edits move the tracked `.d.ts`
  outputs, and `scripts/build-format.mjs` normalizes them.

## Result (2026-12-10)

Done. No behavior change: the edits are comments only.

- `packages/providers/src/engines/basalt/basalt.ts` now names clone commit
  `3548683` (branch `main`, 2026-12-11, latest release 0.7.3) in the module
  header and in the `BasaltModelFacts` comment, and the header carries the
  0.7.0 slot-surface sentence quoted from `docs/changelog/0.7.0.md#upgrading:50`
  (the removal line) with the "a config that still has `parallel` stops at
  start" rule from the same line.
- `packages/providers/src/engines/basalt/basaltAdapter.ts`, the
  `basaltConfigContent` comment: the Slots citation moved from the retired
  `index.md#slots:155-156` to the baseline rows `index.md#slots:182-183`
  (`max-running` at 182, `kv-pool` at 183, `## Slots` heading at 178), naming
  the carrier "GLM and ERNIE run one slot and refuse it" at :182, and it names
  `docs/changelog/0.7.0.md#upgrading:50` for the removed `parallel`. The
  `docs/models/index.md:17` and `:18` cites re-verified unchanged (Video row
  17, `--kv` row 18).

Carriers re-verified by `grep -n` against the clone at
`354868317e0a41d0bb64210a915d813ecc85e2ba`, not from memory.

Checks: `grep -n "d7c2f0c9" packages/providers/src/engines/basalt/basalt.ts`
empty. `pnpm typecheck` clean. `npx vitest run packages/providers` 21 files, 482
tests passed. `pnpm build` clean, and the tracked
`packages/providers/lib/engines/basalt/basalt.{d.ts,js}` plus the `basaltAdapter`
map artifacts moved with the JSDoc.

Left for their owners: the `parallel` spec and its Concurrency comment, the
`parallelRefused` column and the adapter gate (TASK-004, TASK-005), the stale
`index.md#slots:154-156` cites in the spec comments at `basalt.ts` and the
module header's slot framing (TASK-007), the `d7c2f0c9` cites in
`basaltPython.ts`, `basaltWindows.ts` and `basaltFfmpeg.ts`, and
`docs/basalt-api-gap.md` (TASK-002, TASK-003).

Finding for the plan owner: the `parallel` spec carries `defaultValue: 1`, and
`specConfigValue` falls back to the spec default, so an untouched Basalt config
renders `"parallel": 1` into the `models[]` entry today (verified through
`configFileFromSpecs(BASALT_PARAMETERS, {}, 'json')` on the built `lib`). The
0.7.0 Upgrading line says a config that still has `parallel` stops at start, so
TASK-004 is the fix for a live break against upstream 0.7.x, not only a surface
cleanup.
