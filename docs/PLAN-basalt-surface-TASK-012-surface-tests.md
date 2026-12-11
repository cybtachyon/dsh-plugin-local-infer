# TASK-012 Bring the test suite onto the re-baselined surface

## Objective

Close every test residue the earlier tasks recorded, and pin the new invariants so
the surface cannot drift back.

## Sites

- `packages/providers/tests/basalt.spec.ts`:
  - The surface key list and the `configBlock` map drop `parallel`.
  - The two config-snapshot cases and the `renderLaunch` envelope case stop passing
    a `parallel` value and stop expecting a `parallel` key.
  - New case: a config that still carries `parallel: 4`, the shape an earlier
    install saved, renders a `models[0]` entry with no `parallel` key. The renderer
    walks the declared specs, so an undeclared key cannot reach the file.
  - New case: the `gpuMode` spec accepts `pool`, and the spec's option list matches
    the modes `docs/configuration/gpus.md#modes` names.
  - New case: `BASALT_MODEL_FACTS` carries eleven rows, `qwen4-35b-a3b` among them,
    and `Object.values(BASALT_MODEL_FACTS)` exposes no `parallelRefused` key.
  - New case: the default model list, the Basalt `VramModel` list, and the Basalt
    preset list each carry one entry per facts row.
- Sweep every other test that counts the Basalt surface or names a Basalt model:
  `packages/providers/tests/{providers,adapters,adapter-parity,model-defaults,vram,presets,model-extensions,engine-os,deps,acquire,guidelines,platform}.spec.ts`,
  `packages/service/tests/local-infer.spec.ts`, `packages/ui/tests/summary.spec.ts`,
  and `packages/core/tests/spec-render.spec.ts`. Its `parallel` fixtures are a
  generic spec, not the Basalt engine, so leave them unless a count breaks.
- Any test that asserts a rendered Basalt config's exact key set needs the new
  eleventh model considered.

## Red set handed to this task, enumerated by the tasks that made it

Eleven assertions are red on the current tree. Each is a pin on a fact that changed,
not a defect. Verify each against the shipped data before editing, and add anything this
list missed.

- `packages/providers/tests/basalt.spec.ts`, three config renders: fixtures around lines
  299, 330, 377, 890, and 951 feed a `parallel` value or expect a `parallel` key. The
  key is gone from the surface, so the expectation goes. The invariant to add in its
  place is that a rendered `models[]` entry names no key the upstream tables do not
  publish.
- `packages/providers/tests/vram.spec.ts:240` toEqual pins the Flash-Next VRAM row's
  five kv literals. TASK-009 added `nvfp4: 55296`, so the pin takes the sixth entry, and
  the comment above it still says "the five formats".
- `packages/providers/tests/model-defaults.spec.ts`, three: total models 22 to 23,
  Basalt rows ten to eleven, and the repo-url list gains `jesdga/Qwen4-35B-A3B-Basalt`.
  One of the three also carries a hand-written list of model ids; prefer deriving it
  from `BASALT_MODEL_FACTS` over extending the literal.
- `packages/providers/tests/presets.spec.ts:36` pins ten Basalt presets: now eleven.
- `packages/providers/tests/providers.spec.ts:33` and
  `packages/bundle/tests/bundle.spec.ts:65` both pin the registered preset total at
  fifteen: now sixteen. Same change, two files.

A count pin that restates a derived collection is the weaker form of the bug that broke
Basalt: a literal that silently disagrees with data. Where a test can assert against the
source of truth instead of a number, do that and say so in the Result section.

## Definition of done

- `npx vitest run` over the whole repo passes, with no skipped or deleted case that
  covered a real invariant. Record any case removed and why.
- The new cases fail when reverted by hand, checked by running each one twice.
- Coverage thresholds in `vitest.config.ts` still hold: run `pnpm test:coverage`.

## Second batch of pins, from TASK-017's KV key rename

TASK-017 renamed the Basalt spec key `kv` to `kvDtype`, keeping the written file spelling
`kv`. Fifteen assertions are red in `packages/providers`, sixteen whole-suite. Three are
new key-name pins, and the rename also deepened several already-red tests:

- `basalt.spec.ts:60` surface key list: expects `'kv'` between `'vram-reserve-mib'` and
  `'kvResident'`; the key is `'kvDtype'`.
- `basalt.spec.ts:118` block-placement map: expects `kv: 'engine'`; now `kvDtype`.
- `basalt.spec.ts:691` Blackwell preset: expects `{ kv: 'int8', ... }`; now `kvDtype`.
- Same rename inside already-red tests, which need the same edit once their baseline
  failure is cleared: `basalt.spec.ts:302`, `:347`, `:360`, `:391`, `:893`, `:973`,
  `:695`, and `:1126`, `:1135`, `:1139` in "omits a kv format the model does not accept".
- `presets.spec.ts:44` and `:53`: Basalt preset `values` spell the format `kvDtype`.
  `presets.spec.ts:31` is Hyper-Qwen's own `kv` key and stays.
