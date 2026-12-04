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
