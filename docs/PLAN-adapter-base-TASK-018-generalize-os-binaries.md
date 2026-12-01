# TASK-018 Generalize the remaining near-duplicate methods

**Phase 4. Goal:** finish the user's "a more generalized method subsumes the
total methods' functionality" evaluation across the whole provider surface.

Produce a decision table (subsume or keep, with the reason) in
`PLAN-adapter-base.md` under `## Subsumption decisions` for each pair below,
then implement every "subsume":
1. **OS binary maps vs `engineBinary`.** The four `X_BINARY` maps call
   per-OS functions that each return `X_OS.binary ?? '<literal>'`, the same
   read `engineBinary(engineId, os)` in `acquire.ts` performs. Confirm the
   strings match for all twelve pairs, then delete the maps and the per-OS
   functions that nothing else uses, and read the binary through the profile
   (a base `protected engineBinaryName(hw)` helper or the existing
   `engineBinary`, whichever keeps the dependency direction clean).
2. **`modelRef` shapes.** NInfer, llama.cpp, and Infernix return
   `{ id: artifact.modelId, name: artifact.modelId }` from an artifact lookup.
   Subsume into one base helper that takes the artifact's advertised id.
3. **Docker render blocks.** NInfer and llama.cpp build nearly identical
   `docker run --rm --gpus all --name <id>-<port> -p ...` argv; Strata's
   differs by flags. Evaluate a shared `dockerRunArgv({ image, containerName,
   port, mounts, envFlags, command })` builder in core; keep engine-specific
   flag lists as data. Skip the subsume if the argv differences outweigh the
   shared shape (record the diff count you used to decide).
4. **`containerName` rule** (`<engineId>-<port>`) appearing in three render
   bodies: subsume into the base (it must stay equal to what `stop` signals).
5. **`launchSignature` extras** (`portInArgv`, `envKeys`) versus the base
   derivation from TASK-016: keep or fold.
6. Any remaining pair you find while grepping (for example the repeated
   `healthUrl: \`http://127.0.0.1:${port}/health\`` and
   `env: {}` plan stamping): subsume into a base `planBase(config, hw)` helper
   if it removes a rule engines must remember.

Rules: behavior-preserving; the parity spec plus each engine spec stay green;
a "keep" verdict needs a one-line reason.

Definition of Done: table complete; every subsume implemented; `pnpm build`,
`pnpm test`, `pnpm lint` green; commit
`refactor(providers): Generalize the remaining engine duplicates (TASK-018)`.
