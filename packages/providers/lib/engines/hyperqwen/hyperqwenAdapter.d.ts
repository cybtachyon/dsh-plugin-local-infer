/**
 * The Hyper-Qwen engine adapter. HyperQwenAdapter is the docker-compose
 * engine. `renderLaunch` renders a compose plan (the compose file, the
 * profile, and the `.env` the spec surface maps to); `deploy` runs
 * `docker compose up`; the base healthCheck polls the health URL (the compose
 * engine tracks no child for the poll to ride); `stop` runs
 * `docker compose down`.
 * @module dsh-plugin-local-infer/providers/engines/hyperqwen/hyperqwenAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { CommandLogger, Config, DeployOptions, DeployResult, EngineAcquirer, EngineLaunchSignature, EnginePlatformConfig, HardwareProfile, LaunchPlan, LaunchProgress, LifecycleHost, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * HyperQwenAdapter is the docker-compose engine. `renderLaunch` renders a
 * compose plan (the compose file, the profile, and the `.env` the spec surface
 * maps to); `deploy` runs `docker compose up`; the base healthCheck polls the
 * health URL (the compose engine tracks no child for the poll to ride);
 * `stop` runs `docker compose down`.
 */
export declare class HyperQwenAdapter extends EngineAdapter {
    readonly id = "hyperqwen";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The port a bare config launches on: 18020, the same number the card's
     * port field seeds as its default.
     */
    protected readonly defaultPort = 18020;
    constructor(host?: LifecycleHost, acquire?: EngineAcquirer);
    parameters(): readonly ParameterSpec[];
    modelRef(_config: Config): {
        id: string;
        name: string;
    };
    launchSignature(config?: Config): EngineLaunchSignature;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    deploy(plan: LaunchPlan, platform?: EnginePlatformConfig, onProgress?: LaunchProgress, options?: DeployOptions): Promise<DeployResult>;
    stop(plan: LaunchPlan, log?: CommandLogger): Promise<void>;
    private profile;
}
//# sourceMappingURL=hyperqwenAdapter.d.ts.map
