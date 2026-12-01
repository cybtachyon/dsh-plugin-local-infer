/**
 * The Infernix engine adapter. InfernixAdapter is the local-only engine for
 * Infernix, the C++/CUDA fork of NInfer (https://github.com/wallawalla47/infernix)
 * tuned for Qwen models on a single RTX 50-series GPU. `renderLaunch` renders a
 * local `infernix-serve` process from the `INFERNIX_PARAMETERS` surface (the
 * Infernix-only fields, from `--ngram-volume` to the quality routes, spell
 * onto the argv only for this engine); the base process deploy syncs the
 * engine directory (the engine's own cmake preset) and starts the engine,
 * with `beforeSpawn` downloading the model artifact (and the n-gram volume,
 * for the multi-file Flash-Next repo) into the model directory first; the
 * base healthCheck polls the health URL with the tracked handle; `stop`
 * signals the tracked process.
 * The engine ships no docker image,
 * so the adapter supports the local build mode only.
 * @module dsh-plugin-local-infer/providers/engines/infernix/infernixAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { BeforeSpawnOptions, Config, DeployResult, EngineAcquirer, HardwareProfile, LaunchPlan, LifecycleHost, ModelArtifactRef, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * InfernixAdapter is the local-only engine for Infernix, the C++/CUDA fork
 * of NInfer (https://github.com/wallawalla47/infernix) tuned for Qwen models
 * on a single RTX 50-series GPU. `renderLaunch` renders a local
 * `infernix-serve` process from the `INFERNIX_PARAMETERS` surface (the
 * Infernix-only fields, from `--ngram-volume` to the quality routes, spell
 * onto the argv only for this engine); the base process deploy syncs the
 * engine directory (the engine's own cmake preset) and starts the engine,
 * with `beforeSpawn` downloading the model artifact (and the n-gram volume,
 * for the multi-file Flash-Next repo) into the model directory first; the
 * base healthCheck polls the health URL with the tracked handle; `stop`
 * signals the tracked process.
 * The engine ships no docker image,
 * so the adapter supports the local build mode only.
 */
export declare class InfernixAdapter extends EngineAdapter {
    readonly id = "infernix";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The Infernix artifact extensions (`.ninfer` shards plus the engine's
     * own `.infernix` multi-file form): the hub-cache scan offers cached
     * repos holding either, and the model rule reads a model key ending in
     * one as a file the user owns, not a registry key.
     */
    readonly modelFileExtensions: readonly string[];
    /** The flat model-directory scan lists `.ninfer` and `.infernix` files. */
    readonly modelScanExtensions: readonly string[];
    /**
     * The port a bare config launches on: 8080, the infernix-serve CLI
     * default the card's port field also seeds.
     */
    protected readonly defaultPort = 8080;
    constructor(host?: LifecycleHost, acquire?: EngineAcquirer);
    parameters(): readonly ParameterSpec[];
    modelRef(config: Config): {
        id: string;
        name: string;
    };
    /**
     * signatureBinary: the local plan runs the infernix-serve binary (the .exe
     * on Windows), the command-line marker the reserve probe matches on.
     */
    protected signatureBinary(): string;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * The Infernix model artifacts, read at the plan's model key by the base
     * `ensureModelDownloads` (TASK-014). The multi-file Flash-Next entry
     * downloads its whole repo through the shared `modelDownloadEntry` rule, so
     * the n-gram volume lands beside the shards the engine loads.
     */
    protected modelArtifacts(): Record<string, ModelArtifactRef>;
    /**
     * beforeSpawn runs the base model-artifact download (the multi-file
     * Flash-Next entry pulls its whole repo, n-gram volume included, via the
     * shared entry rule); the base then resolves argv against the engine
     * directory (a no-op today: the profile binary is a bare name that
     * resolves on the PATH) and spawns.
     */
    protected beforeSpawn(plan: LaunchPlan, options?: BeforeSpawnOptions): Promise<DeployResult>;
}
//# sourceMappingURL=infernixAdapter.d.ts.map
