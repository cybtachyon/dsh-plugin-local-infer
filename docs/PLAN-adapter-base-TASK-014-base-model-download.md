# TASK-014 Base model-artifact download

**Phase 3. Goal:** the Hugging Face download rule (resolved layout, presence
check, gated `hf download`, failure detail, and the concrete artifact path)
exists once; engines only declare what to fetch.

Steps:
1. Add to `EngineAdapter`:
   - `protected modelDownloads(plan): readonly Required<ModelDownloadSource>[]`
     returning `[]` by default (one entry per artifact file; multi-file
     artifacts list their files and the whole-repo source).
   - `protected async ensureModelDownloads(plan, options): Promise<DeployResult>`
     implementing, per source: `modelDownloadTarget(plan.modelDirectory)`,
     `modelArtifactPresent` short-circuit, `onProgress?.('download')`,
     `auditRun(this.host, hfDownloadCommand(...), options?.onLog)`, and the
     `model download failed: ...` detail. It returns the resolved artifact
     paths to the caller through `this.modelArtifactPaths(plan)` (core
     `modelArtifactPath` / `hubCacheSnapshotFilePath` rule: hub-cache snapshot
     for the default layout, flat join for an override).
   - `protected async modelArtifactPathOf(source): Promise<string | null>`
     shared by the download step and Basalt's stamp, so the "where the file
     landed" rule has one home (the Basalt `ensureModelArtifact` return path
     is this rule).
2. Wire it into the base process deploy: `ensureModelDownloads` runs inside
   `beforeSpawn` for the engines that declare downloads.
3. Delete `downloadModel` from NInfer, llama.cpp, and Infernix (each keeps a
   `modelDownloads` that reads its artifact map; Infernix keeps the
   multi-file `files ?? [artifact.file]` rule in that data read), and delete
   Basalt's `ensureModelArtifact` (it keeps `basaltDownloadEntry` as data and
   stamps the returned path).
4. Pin the "not yet downloaded falls back to the bare file name" behavior in a
   core spec, since it is now the base's rule.

Definition of Done: one download rule and one artifact-path rule; four engines
declare data only; `pnpm build`, `pnpm test`, `pnpm lint` green; commit
`refactor(core): Fetch model artifacts from the adapter base (TASK-014)`.
