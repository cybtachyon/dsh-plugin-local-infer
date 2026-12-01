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
6. **Render-side model path plus the local-file key rule** (drift row 16,
   reassigned from TASK-014 by TASK-018): the `hubCacheSnapshotFilePath(
   hfHubCacheDirectory(), repo, file) ?? file` triple and the "a model key
   ending in the engine's file extension is a local artifact name" rule appear
   in `ninfer:184,237-240`, `llamacpp:135,182-185`, `infernix:127-130,137-140`,
   and `basalt:153-157`. TASK-014 unified the deploy-side download; this item
   unifies the `renderLaunch`-side read that decides which path a flag names.
   `modelArtifactFilePath` from TASK-014 is the starting point; a render-side
   helper needs the engine's cache directory rather than a plan's.
7. **NInfer's unconditional `download` beat before the chat-template rewrite**
   (TASK-014 finding 1): `packages/providers/src/engines/ninfer/ninferAdapter.ts`
   announces `download` even when the template is a local path or absent, which
   is the beat placement TASK-014 rejected for model artifacts. Gate it on the
   actual template download, or record the reason to keep it.
8. Any remaining pair you find while grepping (for example the repeated
   `healthUrl: \`http://127.0.0.1:${port}/health\`` and
   `env: {}` plan stamping): subsume into a base `planBase(config, hw)` helper
   if it removes a rule engines must remember.

Rules: behavior-preserving; the parity spec plus each engine spec stay green;
a "keep" verdict needs a one-line reason.

Definition of Done: table complete; every subsume implemented; `pnpm build`,
`pnpm test`, `pnpm lint` green; commit
`refactor(providers): Generalize the remaining engine duplicates (TASK-018)`.
