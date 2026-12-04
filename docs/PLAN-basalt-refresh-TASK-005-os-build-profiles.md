# TASK-005 os-build-profiles

Phase 3 - Implementation. Depends on: TASK-002.

The updated upstream configure requires `-DBASALT_MODELS` (docs/building.md
"Building only some models"): a configure that leaves it out stops. Update:

- `basaltLinux.ts` and `basaltWindows.ts` `buildSteps`: add
  `-DBASALT_MODELS=all` to each `cmake -S ... -B ...` configure (Windows:
  inside the vcvars64 cmd line).
- `basaltMacOS.ts`: inherits from Linux; refresh its comment only if
  upstream now documents an Apple route (it does not: still NVIDIA-only).
- `platform.ts` `BASALT_BUILD_COMMAND` and `deps.ts`
  `engineDepPlan('basalt')`: confirm they consume the profile steps (they do
  via `engineBuildSteps`), refresh any baked strings.
- Refresh the file-header comments (model list, arm64 note).

## Definition of Done

- `packages/providers/tests/engine-os.spec.ts` basalt rows assert the new
  configure flags for linux and windows.
- `pnpm typecheck` passes.

## Result (2026-12-03)

Both Basalt configure invocations now pass the required model list and nothing
else in the step strings changed: Linux/macOS gained
`-DBASALT_MODELS=all` after `-DCMAKE_BUILD_TYPE=Release`, and Windows gained
the same option on the configure inside the existing
`cmd /c "call ...vcvars64.bat" && ...` step with `-G Ninja` kept. macOS is the
Linux profile object, so it inherits the change.

`all` over a per-model list: the card's model choice is not a build input, and
a build that leaves a model out refuses that pack at load
(`docs/building.md#building-only-some-models:20`, `building.md:44-47`). Both
file headers now carry the eight architecture ids (`qwen4exp`, `deepseek41`,
`qwen35`, `qwen35moe`, `hy4flash`, `inkling2`, `ernie55`, `glm5next`,
`building.md:23-32`) as the narrower hand-edited alternative, and the arm64
limitation with upstream's reason it is harmless: CMake picks Arm64 from the
machine and defaults the capability to 121 there, so
`-DCMAKE_CUDA_ARCHITECTURES=121` "only says it" (`docs/arm64.md:23-24`), while
the plugin has no CPU-architecture concept and adds no architecture flag.

`platform.ts` (`engineBuildSteps('basalt')`, and `engineBuildSteps(engineId,
os)` for the OS-specific default) and `deps.ts` (`engineDepPlan('basalt')`)
already derive entirely from the profiles; no baked Basalt command string
existed to reroute. The macOS header gained upstream's platform list
(`docs/platforms.md:3-4`: Linux x64, Windows x64, Linux Arm64, no Apple route).

Assertions: the Basalt build step is pinned in `packages/providers/tests/
basalt.spec.ts` (the 'Basalt OS profiles' describe), not in
`engine-os.spec.ts`, whose only Basalt rows cover mode deps and whose one cmake
string is a type-check fixture. The exact-match Linux assertion and the Windows
`toContain` pair now carry the flag, and a new test pins that both routes name
every model and that neither grows a `-DCMAKE_CUDA_ARCHITECTURES` flag.

Gates: `pnpm build` (verify-emit 784 artifacts, 16 files dirty and all
intended), `npx vitest run packages/providers` 468 passed, full suite 2075
passed, `pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint` clean.
