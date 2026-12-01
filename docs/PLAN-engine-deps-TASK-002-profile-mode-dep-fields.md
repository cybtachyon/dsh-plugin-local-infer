# TASK-002 profile-mode-dep-fields

Extend the `EngineOsProfile` interface
(`packages/providers/src/engines/engineOs.ts`) so an engine OS profile can
declare the deps of every build mode, not only the local build
(questionnaire answer 1, option B).

Steps:

1. Add to `EngineOsProfile`:
   - `dockerDeps?: readonly SystemDep[]` (doc: host deps the docker deploy
     mode needs on this OS: the container runtime, the GPU toolkit, the model
     download CLI; absent when the engine ships no container image).
   - `binaryDeps?: readonly SystemDep[]` (doc: host deps the prebuilt-binary
     install needs on this OS; absent when the engine ships no binary
     install path).
   Keep the existing `deps` field as the local build list; do not rename it.
2. Update the module header comment: the profile owns the per-OS, per-mode
   dep selection; the per-engine plans are derived from these fields.
3. Extend `packages/providers/tests/engine-os.spec.ts` with a compile-time
   profile literal carrying `dockerDeps` and `binaryDeps` (mirroring the
   existing "accepts a deps array on a profile literal" pattern).
4. `pnpm build && pnpm test` green (nothing reads the fields yet); commit
   `src/` with rebuilt `lib/`.

Definition of Done: profile literals with the new fields type-check; zero
behavior change; suite green; commit includes `lib/`.

Dependencies: none. Blocks TASK-003 and TASK-005.
