# TASK-003 Move spec-spelling helpers into core

**Phase 2. Goal:** the spec-to-output translators live in core beside the
`ParameterSpec` they consume, so the base class and every engine share one
implementation.

Steps:
1. Move `deployTargets`, `flagsFromSpecs`, `envFromSpecs`, `customArgFlags`,
   `customArgEnv`, `configFileFromSpecs`, `ConfigFileFormat`, and the private
   `configBlockEntry`, `renderEnv`, `envValue`, `renderYaml`,
   `ARRAY_BLOCK_PATTERN` from `packages/providers/src/adapters.ts` into a new
   core module `packages/core/src/spec-render.ts` (content and doc comments
   move with them; keep the module doc-comment style).
2. Export the public names from `packages/core/src/index.ts`.
3. Update every import site to the core barrel (questionnaire answer 4: no
   re-export shims). The real importers are the six engine adapters, the
   `packages/providers/src/index.ts` barrel (it re-exports four of the names
   and keeps that public surface by re-exporting from core), and the provider
   specs. TASK-001 confirmed no service, ui, tool, or orchestrator importer.
4. Move the matching unit tests out of `packages/providers/tests/adapters.spec.ts`
   into `packages/core/tests/spec-render.spec.ts` unchanged in assertions.

Definition of Done: no function body duplicated between core and providers;
`pnpm build`, `pnpm test`, `pnpm lint` green; the providers spec count is
unchanged apart from the moved block; commit
`refactor(core): Own the spec-to-target renderers in core (TASK-003)`.
