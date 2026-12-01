# TASK-008 Base port and build-mode resolution

**Phase 3. Goal:** the "config value or engine default" reads for `port` and
`buildMode` exist once; each engine declares its defaults as data.

Steps:
1. Add to `EngineAdapter`:
   - `protected readonly defaultPort: number` (declared per engine;
     NInfer 18020, llama.cpp 8080, Hyper-Qwen 18020, Infernix 8080, Strata
     8080, Basalt `BASALT_DEFAULT_PORT`).
   - `protected port(config: Config): number` implementing
     `typeof config.port === 'number' ? config.port : this.defaultPort`.
   - `protected buildMode(config: Config): BuildMode` reading
     `config.buildMode` when it is one the engine `supports` (docker/local/
     binary against `this.supports`) and falling back to
     `this.defaultBuildMode` (default `'local'`; Strata declares `'binary'`).
2. Delete the six `private port(config)` and three `private buildMode(config)`
   methods; update call sites to the inherited members. Basalt keeps
   importing `BASALT_DEFAULT_PORT` for its declaration only.
3. Keep every engine's rendered port and mode identical at the same config
   (the adapter specs must pass without behavioral edits; a spec that asserted
   an unsupported `buildMode` string going through is updated with a note in
   `PLAN-adapter-base.md`).

Definition of Done: zero per-engine `port`/`buildMode` bodies; the default and
the supports-gate have one home; `pnpm build`, `pnpm test`, `pnpm lint` green;
commit `refactor(core): Resolve port and build mode in the adapter base (TASK-008)`.
