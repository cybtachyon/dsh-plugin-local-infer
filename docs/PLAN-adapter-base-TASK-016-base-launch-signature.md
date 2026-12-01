# TASK-016 Base launch-signature derivation

**Phase 3. Goal:** the reserve-probe signature (the command marker plus the
bound port) derives from the engine's declared `dockerImage()` and a declared
local binary instead of six hand-written methods.

Steps:
1. Add to `EngineAdapter`:
   - `protected localBinary(): string | undefined`
   - `launchSignature(config = {})` implementing: when the resolved
     `buildMode(config)` is `docker` and `dockerImage()` is present,
     `{ binary: <image>, port: this.port(config) }`; else when
     `localBinary()` is present `{ binary: <name>, port }`; else `undefined`.
2. Keep the engine-specific extras as overrides that call the base and extend
   the result: Basalt adds `portInArgv: false`; Hyper-Qwen returns
   `{ binary: 'docker compose', port, envKeys }` (its marker is the compose
   command, so it keeps a small override); Strata and the two serve engines
   declare `localBinary()` and delete their methods.
3. Verify against `packages/core/src/reserve.ts` `matchLaunchSignature` and
   the service reserve specs that no marker changed shape.

Definition of Done: signature markers still match the spawned command lines
(one spec case per engine); `pnpm build`, `pnpm test`, `pnpm lint` green;
commit
`refactor(core): Derive launch signatures from the adapter base (TASK-016)`.
