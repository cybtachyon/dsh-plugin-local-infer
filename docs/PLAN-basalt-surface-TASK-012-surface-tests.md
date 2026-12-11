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

## Definition of done

- `npx vitest run` over the whole repo passes, with no skipped or deleted case that
  covered a real invariant. Record any case removed and why.
- The new cases fail when reverted by hand, checked by running each one twice.
- Coverage thresholds in `vitest.config.ts` still hold: run `pnpm test:coverage`.
