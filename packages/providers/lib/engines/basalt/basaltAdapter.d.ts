/**
 * The Basalt engine adapter. BasaltAdapter is the Basalt engine (the
 * C++/CUDA serve/ server for the Qwen3.8-Flash-Next and DeepSeek-V4.1-Flash
 * MoE models, Blackwell-only).
 * `renderLaunch` renders a `basalt serve --config --engine-bin` process
 * plan: the binary name comes from the host OS profile, every setting and
 * the served model land in the `basalt_config.json` the plan's `configFile`
 * carries (the spec surface rendered with `configFileFromSpecs` into the
 * versioned v2 envelope the 0.3.0 serve CLI accepts), and the argv carries
 * the CLI-only `--engine-bin` flag plus the card's Custom Arguments rows
 * (`customArgFlags`), so it stays fixed no matter how many settings the form
 * offers. The base process deploy builds the engine in the
 * checkout (the acquisition build steps), lands the config file, and spawns
 * the serve command, with `beforeSpawn` downloading the `.basalt` model into
 * the model directory and stamping the artifact path into the config entry
 * before the base writes the file.
 * `healthCheck` polls the health URL and reports the start phase from the
 * tracked process output. `stop` signals the tracked process.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { BeforeSpawnOptions, Config, DeployResult, EngineAcquirer, EngineLaunchSignature, HealthCheckOptions, HealthResult, HardwareProfile, LaunchPlan, LifecycleHost, ParameterSpec } from '../../../../core/lib/index.js';
export { BASALT_MODEL_FILE, BASALT_MODEL_REPO } from './basalt.ts';
/**
 * The config file name the deploy step writes. It lands in the plugin's
 * config cache home in the per-engine subdirectory (Basalt takes the path
 * via `--config`, so it carries no placement requirement of its own), never
 * the model directory, the hub cache, or the engine checkout.
 */
export declare const BASALT_CONFIG_FILE = "basalt_config.json";
/**
 * BasaltAdapter is the Basalt engine. `renderLaunch` renders a
 * `basalt serve --config --engine-bin` process plan (the settings and the
 * served model ride the versioned config file the base renders from the
 * adapter's declared config file name; the argv carries the CLI-only
 * `--engine-bin` flag plus the card's Custom Arguments rows); the base
 * process deploy syncs the engine, with
 * `beforeSpawn` downloading the model and stamping the artifact path into
 * the config entry, then lands the stamped config file, resolves the
 * build-tree argv, and spawns the serve command; `healthCheck` polls the
 * health URL and reports the start phase from the tracked process output;
 * `stop` signals the tracked process.
 */
export declare class BasaltAdapter extends EngineAdapter {
    readonly id = "basalt";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The `.basalt` artifact extension (the const also driving the module
     * model rule): the hub-cache scan offers cached repos holding it, and the
     * model rule reads a model key ending in it as a file the user owns. The
     * flat model-directory scan lists nothing; the dropdown offers the
     * defaults list and the hub cache.
     */
    readonly modelFileExtensions: readonly string[];
    /**
     * The port a bare config launches on: the port the basalt serve CLI
     * binds by default.
     */
    protected readonly defaultPort = 8080;
    /**
     * configFileName names the v2 config file the serve CLI reads through
     * --config; the base composes its landing path, renders the plan entry
     * through the configFileContent override, and writes it before the spawn.
     * The base's json configFormat default is the format the serve CLI reads,
     * so the adapter declares no format of its own.
     */
    protected configFileName(): string;
    constructor(host?: LifecycleHost, acquire?: EngineAcquirer);
    parameters(): readonly ParameterSpec[];
    modelRef(config: Config): {
        id: string;
        name: string;
    };
    modelInput(config: Config): string[];
    /**
     * signatureBinary: the local plan runs the basalt binary, the command-line
     * marker the reserve probe matches on.
     */
    protected signatureBinary(): string;
    /**
     * signatureExtras: the serve CLI binds the port from the
     * basalt_config.json server block, so the argv never carries the number
     * and the matcher skips the port element; the port stays the model-tie
     * key for the launched-models map.
     */
    protected signatureExtras(): Partial<EngineLaunchSignature>;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * configFileContent seals the block map the shared spec renderer produces
     * from the Basalt surface into the v2 envelope the 0.3.0 serve CLI accepts
     * (the version stamp plus the three blocks, in the key order upstream
     * documents). The surface's raw `model` value is a registry key or file
     * name, but the entry must carry an absolute artifact path, so the single
     * models entry is restamped with the download-target placeholder before
     * the envelope is sealed (the deploy step replaces it with the concrete
     * artifact path after the model download). The entry also carries the
     * deterministic API name as `alias`: without one the server reports the
     * artifact's stored `meta.name`, which the plugin cannot know for
     * arbitrary packs, so the entry stamps the same basaltServedName string
     * modelRef publishes and `/v1/models` always lists what DSH routes to.
     */
    protected configFileContent(config: Config): string;
    /**
     * beforeSpawn runs the pre-spawn steps in the order the deleted deploy
     * body ran them: the model-artifact download through the shared core steps
     * (the presence gate, the gated and audited hf download, and the concrete
     * artifact path) and the stamp of that path into the config entry. The
     * base acquires the checkout before this hook and lands the stamped config
     * file right after it, so the artifact path rides the written bytes; the
     * base then resolves argv (the default rule: Basalt's argv is the
     * build-tree path `bin/basalt`, a relative path the shared rule joins,
     * never a bare PATH name) and spawns.
     */
    protected beforeSpawn(plan: LaunchPlan, options?: BeforeSpawnOptions): Promise<DeployResult>;
    healthCheck(plan: LaunchPlan, options?: HealthCheckOptions): Promise<HealthResult>;
}
//# sourceMappingURL=basaltAdapter.d.ts.map
