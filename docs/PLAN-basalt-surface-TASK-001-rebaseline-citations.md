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
