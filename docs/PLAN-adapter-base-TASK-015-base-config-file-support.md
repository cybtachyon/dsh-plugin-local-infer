# TASK-015 Base config-file support

**Phase 3. Goal (the user's config-file requirement):** a new engine gets
config-file support from the base: it renders the file from its parameter
surface, the plan carries it, and the base deploy writes it before the spawn.

Steps:
1. Add to `packages/core/src/adapter.ts`:
   - `protected configFileName(): string | undefined` (absent means the engine
     carries every setting in argv/env) and
     `protected configFileFormat(): ConfigFileFormat` (default `'json'`).
   - `protected renderConfigFile(config: Config): string` =
     `configFileFromSpecs(this.parameters(), config, this.configFileFormat())`
     (the TASK-003 core renderer), so a spec surface with `config` deploy
     targets is all a new engine declares.
   - `protected defaultConfigFile(config, hw)` composing
     `engineConfigFilePath(this.id, this.configFileName())` (TASK-005) with
     `renderConfigFile`; returns `undefined` when `configFileName()` is
     absent.
   - `protected async writeConfigFile(plan): Promise<string | null>` =
     Basalt's current rule (no config file is a no-op; a host without
     `writeFile` returns `'the host cannot write the config file'`).
2. The base `deployProcessPlan` (TASK-012) calls `writeConfigFile` after
   `beforeSpawn` (so a stamp in the hook lands in the written bytes) and
   before the argv resolution, returning the failure detail through `withLogs`.
   Per the Q3 answer.
3. Migrate Basalt: delete its local `writeConfigFile`, its inline
   `join(dshConfigCacheDirectory(), ...)` (already `engineConfigFilePath`
   after TASK-005), and its hand-written envelope build where the base
   renderer already covers it; keep `basaltConfigContent` only for the v2
   envelope's key order and the `alias` stamp, expressed as an override of
   `renderConfigFile`.
4. Update the `LaunchPlan.configFile` doc comment in core so it names the base
   default home and the base write step as the rule.
5. Core spec: a synthetic adapter with `config` deploy-target specs gets a
   rendered file, the base write lands it, and the failure path reports a
   host that cannot write.

Definition of Done: a new engine's config-file support is a `configFileName`
declaration plus spec targets; Basalt behavior unchanged; `pnpm build`,
`pnpm test`, `pnpm lint` green; commit
`refactor(core): Render and write engine config files from the base (TASK-015)`.
