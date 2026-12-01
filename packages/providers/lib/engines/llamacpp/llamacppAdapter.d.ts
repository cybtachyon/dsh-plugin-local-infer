/**
 * The llama.cpp engine adapter. LlamaCppAdapter is the llama.cpp engine,
 * both-capable like NInfer. `renderLaunch` renders a local `llama-server`
 * process or a `docker run` of the ggml image from the same
 * `LLAMACPP_PARAMETERS` surface; the base process deploy syncs the engine
 * checkout and spawns it, with `beforeSpawn` downloading the GGUF model into
 * the model directory first, and the docker plan starting through the base
 * `deployDockerPlan` pulling the declared `dockerImage`; the base healthCheck
 * polls the health URL with the tracked handle; `stop` signals the tracked
 * process and stops the named container.
 * @module dsh-plugin-local-infer/providers/engines/llamacpp/llamacppAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { BeforeSpawnOptions, Config, DeployResult, EngineAcquirer, HardwareProfile, LaunchPlan, LifecycleHost, ModelArtifactRef, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * The llama.cpp docker image the adapter pulls and runs. The engineFork
 * platform config overrides the git source for a local build; the image stays
 * the upstream ggml artifact.
 */
export declare const LLAMACPP_DOCKER_IMAGE = "ghcr.io/ggml-org/llama.cpp";
/**
 * LlamaCppAdapter is the llama.cpp engine, both-capable like NInfer.
 * `renderLaunch` renders a local `llama-server` process or a `docker run` of
 * the ggml image from the same `LLAMACPP_PARAMETERS` surface; the base
 * process deploy syncs the engine checkout and spawns it, with `beforeSpawn`
 * downloading the GGUF model into the model directory first, and the docker
 * plan starting through the base `deployDockerPlan` pulling the declared
 * `dockerImage`; the base healthCheck polls the health URL with the tracked
 * handle; `stop` signals the tracked process and stops the named container.
 */
export declare class LlamaCppAdapter extends EngineAdapter {
    readonly id = "llamacpp";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The GGUF artifact extension (the const also seeding the scan
     * declaration): the hub-cache scan offers cached repos holding it, and
     * the model rule reads a model key ending in it as a file the user owns,
     * not a registry key.
     */
    readonly modelFileExtensions: readonly string[];
    /** The flat model-directory scan lists `.gguf` files. */
    readonly modelScanExtensions: readonly string[];
    /**
     * The port a bare config launches on: 8080, the port the llama-server
     * CLI binds by default.
     */
    protected readonly defaultPort = 8080;
    /** The ggml image the base `deployDockerPlan` pulls and the docker plan runs. */
    protected dockerImage(): string;
    constructor(host?: LifecycleHost, acquire?: EngineAcquirer);
    parameters(): readonly ParameterSpec[];
    modelRef(config: Config): {
        id: string;
        name: string;
    };
    /**
     * signatureBinary: the docker plan's host process is docker run of the ggml
     * image (the base image arm); the local plan runs the llama-server binary,
     * the command-line marker the reserve probe matches on.
     */
    protected signatureBinary(config: Config): string;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * The llama.cpp model artifacts, read at the plan's model key by the base
     * `ensureModelDownloads` (TASK-014).
     */
    protected modelArtifacts(): Record<string, ModelArtifactRef>;
    /**
     * beforeSpawn runs the base model-artifact download (the download the
     * deleted deploy body ran); the base then resolves argv against the engine
     * directory (a no-op today: the profile binary is a bare name that
     * resolves on the PATH) and spawns.
     */
    protected beforeSpawn(plan: LaunchPlan, options?: BeforeSpawnOptions): Promise<DeployResult>;
}
//# sourceMappingURL=llamacppAdapter.d.ts.map
