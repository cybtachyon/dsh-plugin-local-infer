# TASK-011 Reproduce the coverage partition in the capture doc

## Objective

Re-run the settings-coverage diff against the finished surface and write its
numbers, from the script's own output, into `docs/basalt-api-gap.md`.

## Numbers already verified by the parent agent

A re-run at the current surface, saved whole at `/tmp/basalt/coverage-current.txt`:

- upstream settings keys: 143
- plugin specs: 48, of which one declares no config target
- config keys the surface renders: 47
- partition: covered 47 plus deferred 96 equals 143, with no rendered key missing from
  the upstream tables

Re-run the script to confirm it still reproduces this, then use the saved run's list of
the 96 deferred keys rather than re-deriving it. If your run disagrees with these
figures, your run wins and the disagreement is the finding: say which key moved.

## Method

The parent agent left a working extractor at `/tmp/basalt/coverage-diff.mjs`. Run
it as `node /tmp/basalt/coverage-diff.mjs <clone>/docs/configuration/index.md
packages/providers/src/engines/basalt/basalt.ts`; it already expands the bundled
rows, maps each spec through its `deploy.key` or its dashed key, skips the specs
that declare no config target, and prints the partition so that
`covered + deferred = upstream` reproduces on a re-run. Verify it against the
clone before trusting it, and keep its output in the commit message.

1. Script the extraction: the first cell of every settings row of
   `docs/configuration/index.md` at the baseline, expanding the bundled rows
   (`temperature ... seed`, `tfs ... smoothing-curve`, `cost-*`, `rope-*`,
   `yarn-*`, `conversation-cache-*`, `ple-*`, `adapt-*`), to get the upstream key
   set.
2. Script the plugin side: map every `BASALT_PARAMETERS` spec key through its
   `deploy.key`, or its dashed key when the spec declares none, and drop the
   plugin-side keys that declare no config target.
3. Diff both ways and classify:
   - covered by a spec,
   - published by the card through `customArgs` (the deferred set),
   - refused or removed upstream.
   Report each count and the total. The partition must add up to the upstream key
   count, and the same arithmetic must reproduce it on a re-run.
4. Write the partition into the capture doc where the earlier partition table
   stands, row by row, with each upstream key's Where column value.
5. Set the `basalt.ts` module header's spec count to the number the script prints.

## Decision record

List in the doc the settings a reader is most likely to ask about and that stay
deferred, each with the reason: `api-key` (command line only), `gpu-mode pool`
(covered by the GPU mode list), `drafter`, `script-filter`,
`thinking-max-codeblocks`, `health-loading`, `session-headers`, `gbnf-grammar`,
`more-samplers`, `totals-*`, `cost-*`, `conversation-cache-*`, `ple-*`, `adapt-*`,
`vram-elastic`, `mock-engine`, and the diagnostic flags. If a setting earns a spec
instead, add it here with its citation and the block it lands in.

## Definition of done

- The doc's counts equal the script's output, quoted in the commit message.
- The header's spec count equals the script's plugin-side count.
- The plan's verification rule holds: no hand-written count anywhere in the doc.
