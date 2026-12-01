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
import type { BeforeSpawnOptions, Config, DeployResult, EngineAcquirer, EngineLaunchSignature, HardwareProfile, LaunchPlan, LifecycleHost, ParameterSpec } from '../../../../core/lib/index.js';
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
    launchSignature(config?: Config): EngineLaunchSignature;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * beforeSpawn runs the model download the deleted deploy body ran (and the
     * n-gram volume for the multi-file Flash-Next repo); the base then resolves
     * argv against the engine directory (a no-op today: the OS binary functions
     * return bare names that resolve on the PATH) and spawns.
     */
    protected beforeSpawn(plan: LaunchPlan, options?: BeforeSpawnOptions): Promise<DeployResult>;
    private downloadModel;
}
//# sourceMappingURL=infernixAdapter.d.ts.map
