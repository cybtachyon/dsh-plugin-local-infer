/**
 * The Hyper-Qwen engine adapter. HyperQwenAdapter is the docker-compose
 * engine. `renderLaunch` renders a compose plan (the compose file, the
 * profile, and the `.env` the spec surface maps to); the base `deploy` runs
 * `docker compose up`, the base healthCheck polls the health URL (the compose
 * engine tracks no child for the poll to ride), and the base `stop` runs
 * `docker compose down`.
 * @module dsh-plugin-local-infer/providers/engines/hyperqwen/hyperqwenAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { Config, EngineAcquirer, EngineLaunchSignature, HardwareProfile, LaunchPlan, LifecycleHost, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * HyperQwenAdapter is the docker-compose engine: it renders the compose plan
 * and carries the parameter and profile data, and inherits the compose up
 * (the dockerTag stamp and the Auto Rebuild `--pull` rule included), the
 * health poll, and the compose down from the base.
 */
export declare class HyperQwenAdapter extends EngineAdapter {
    readonly id = "hyperqwen";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The `.safetensors` weight extension: the hub-cache scan offers cached
     * repos holding it. The engine loads no single artifact file a config
     * model key could name, so the local-artifact-name rule never reads this.
     */
    readonly modelFileExtensions: readonly string[];
    /**
     * The flat model-directory scan lists the repo directories holding a
     * `.safetensors` weight file: vLLM consumes a Hugging Face repo directory,
     * not a top-level file, so the scan takes the directory form and lists no
     * files.
     */
    readonly modelScanRepoDirectories = true;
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
    /**
     * signatureBinary: the compose host process is `docker compose ... up`, so
     * the marker is the command, not an image.
     */
    protected signatureBinary(): string;
    /**
     * signatureExtras: the toEnv keys (SPEC, CTX, KV, ...) name the .env the
     * compose file reads, not the host process env, so they ride along as the
     * env-key element the matcher checks when a process line carries env data.
     */
    protected signatureExtras(config: Config): Partial<EngineLaunchSignature>;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * profile is the compose profile a config selects: the card's profile
     * field, or the shared compose default the launch-command formatter
     * falls back to (one constant, so the rendered plan and the formatter can
     * never disagree on the default).
     */
    private profile;
}
//# sourceMappingURL=hyperqwenAdapter.d.ts.map
