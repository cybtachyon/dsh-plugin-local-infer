# TASK-004: Declare per-engine model artifact extensions on the adapters

Finding B3, first half. Per-engine file-extension lists live in three places
today: the `engineId` switches in `packages/core/src/models.ts`
(`modelEntriesForEngine`, `modelCacheEntriesForEngine`), and the module-private
`*_ARTIFACT_EXTENSIONS` consts in the adapters (`ninferAdapter.ts`,
`infernixAdapter.ts`, `basaltAdapter.ts`, and `GGUF_EXTENSIONS` in
`llamacppAdapter.ts`) that feed `isLocalArtifactName`.

## Baseline data (verified from the two switches at head `609bae2`)

| engine     | flat dir scan offers                       | hub cache scan offers            | local-name detect       |
| ---------- | ------------------------------------------ | -------------------------------- | ----------------------- |
| ninfer     | `.ninfer` files                            | repos holding `.ninfer`          | `.ninfer`               |
| infernix   | `.ninfer` + `.infernix` files              | repos holding either             | both                    |
| llamacpp   | `.gguf` files                              | repos holding `.gguf`            | `.gguf`                 |
| hyperqwen  | directories holding a `.safetensors`       | repos holding `.safetensors`     | none                    |
| strata     | nothing                                    | repos holding `.gguf`/`.safetensors` | none                |
| basalt     | nothing                                    | repos holding `.basalt`          | `.basalt`               |

The three columns are not one list per engine, so the declaration is at least
two members. Chosen shape (Question 2, answer A: the adapters declare, the core
filters take the data, and no engine id stays in core):

- `modelFileExtensions: readonly string[]` on `EngineAdapter`: the artifact
  extensions the engine loads (drives the hub-cache scan and the
  local-artifact-name detection; replaces the four private consts).
- `modelScanExtensions: readonly string[]`: extensions the flat model-directory
  scan lists (`[]` for Basalt and Strata; Hyper-Qwen's repo-directory form
  declared by a third boolean or by reusing `modelFileExtensions`).
- Adapters keep their local consts only as aliases of the declaration.

## Files

- `packages/core/src/adapter.ts` (the declarations, documented defaults)
- `packages/providers/src/engines/*/[engine]Adapter.ts` (six declarations)
- `packages/core/lib/**`, `packages/providers/lib/**`

## Definition of Done

- Every engine's three baseline columns are expressed by declarations, with no
  `engineId` string appearing in `packages/core/src/models.ts` after TASK-005.
- Each adapter's local `*_ARTIFACT_EXTENSIONS` const is gone or is the
  declaration's initializer.
- A providers spec pins each registered engine's declared extensions against the
  baseline table (one case per engine), so a declaration edit that changes a
  dropdown is a deliberate act.
- `pnpm build`, `pnpm test`, `pnpm lint` green; no behavior change in this task
  (the core switches still answer the ui calls until TASK-005).

## Question answers

- Question 1 (scope): all six findings run in this plan.
- Question 2 (data shape): answer A, the adapters declare the extension sets and
  the core scans take them as data; core keeps no engine id and keeps the
  engine-neutral filters (TASK-005).

## Record (implemented at TASK-004)

- The repo-directory form took the third-boolean option, not the
  `modelFileExtensions` reuse: a boolean `modelScanRepoDirectories` (default
  false) sits beside the two extension arrays on the base. Reuse would give
  Hyper-Qwen `modelScanExtensions = ['.safetensors']` and force the TASK-005
  filter to add a directory arm keyed on the literal `.safetensors`, and it
  would also start listing a top-level `.safetensors` file the baseline flat
  scan does not offer. The boolean reproduces all three baseline columns
  from declarations alone: files match `modelScanExtensions`; directories
  match the `ModelDirectoryEntry.hasSafetensors` marker only when the flag
  is declared.
- `BASALT_ARTIFACT_EXTENSIONS` stays as the declaration's initializer (the
  DoD allows it): the module-level `basaltModelFileName` rule reads the same
  array the adapter declares. The other three consts are gone; their
  adapters call `isLocalArtifactName` with `this.modelFileExtensions`.
- The providers pin is `packages/providers/tests/model-extensions.spec.ts`,
  one case per engine against the baseline table.
