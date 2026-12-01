# TASK-014 Base model-artifact download

**Phase 3. Goal:** the Hugging Face download rule (resolved layout, presence
check, gated `hf download`, failure detail, and the concrete artifact path)
exists once; engines only declare which artifact map to read.

## Current state (measured before the task)

- NInfer `downloadModel` and llama.cpp `downloadModel` are byte-identical
  except the artifact map constant. Infernix's copy adds one rule: a multi-file
  artifact downloads the repo (`files ?? [artifact.file]`, and the `file` key is
  dropped from the entry when there is more than one).
- Basalt's `ensureModelArtifact` is a different shape: same presence check and
  download, then it resolves the concrete path (hub-cache snapshot through
  `hubCacheSnapshotFilePath`, flat `join(baseDir, file)` otherwise) and returns
  `{ ok, path }` so its `beforeSpawn` can stamp the config. It also fires
  `onProgress?.('download')` only when a download actually runs, while NInfer,
  llama.cpp, and Infernix fire the beat in `beforeSpawn` before the lookup.
- The four copies each build the same `DefaultModel` entry from an artifact
  (`url: \`https://huggingface.co/${artifact.repo}\``) and each write the same
  `model download failed: ${detail ?? 'unknown'}` detail.
- The artifact maps are provider data (`NINFER_MODEL_ARTIFACTS`,
  `LLAMACPP_MODEL_ARTIFACTS`, `INFERNIX_MODEL_ARTIFACTS`), so core must receive
  them through a hook; core cannot import providers.

## Steps

1. Add three host-driven steps to `packages/core/src/deploy-steps.ts`, exported
   from the core barrel (they belong with `auditRun`, which they call, and next
   to the pure cache rules in `hf-cache.ts` and `models.ts`):
   - `modelDownloadEntry(engineId, modelId, artifact)` building the
     `DefaultModel` entry once, including the multi-file rule (omit `file` when
     the artifact lists more than one file).
   - `downloadModelArtifact(host, entry, baseDir, useHubCache, log?)` running
     the audited `hf download` and returning `DeployResult` with the shared
     failure detail.
   - `modelArtifactFilePath(entry, baseDir, useHubCache)` returning the concrete
     path or `null` (hub-cache snapshot versus the flat join). Basalt's inline
     rule becomes this call.
2. Add to `EngineAdapter`:
   - `protected modelArtifacts(): Record<string, ModelArtifactRef> | undefined`
     returning `undefined`; `ModelArtifactRef` is the shared artifact shape
     (`repo`, `file`, optional `files`, `modelId`) that all three engine maps
     already satisfy.
   - `protected async ensureModelDownloads(plan, log?): Promise<DeployResult>`
     reading the map at `plan.modelId`; an absent artifact is a local file name
     the user owns and returns `ok: true`; then `modelDownloadTarget`,
     `modelDownloadEntry`, the `modelArtifactPresent` short-circuit, and
     `downloadModelArtifact`.
3. Progress-beat placement: check the consumers of the launch progress phases
   (`packages/service/src` and `packages/client/src`). If a phase is only a
   button label, unify all four engines to fire `onProgress?.('download')` only
   when a download actually runs (Basalt's current placement, the accurate one)
   and record it as the task's one deliberate behavior change with the pinned
   phase sequences updated in the same commit. If any consumer requires a
   `download` phase to be present, keep the beat in each `beforeSpawn` and
   record the divergence with that consumer as the evidence.
4. NInfer, llama.cpp, and Infernix delete `downloadModel` and declare
   `modelArtifacts()`; their `beforeSpawn` calls `ensureModelDownloads`. NInfer
   keeps the chat-template step after it. Basalt deletes `ensureModelArtifact`
   in favor of steps 1's three helpers and keeps its config stamp.
5. Pin the local-file-name rule (`plan.modelId` not in the map launches as-is,
   zero host calls) in a core spec, since it is now a base rule.

Definition of Done: one download rule, one entry builder, and one artifact-path
rule; four engines declare data only; `pnpm build`, `pnpm test`, `pnpm lint`
green; commit
`refactor(core): Fetch model artifacts from the adapter base (TASK-014)`.
