/**
 * The llama.cpp engine adapter. LlamaCppAdapter is the llama.cpp engine,
 * both-capable like NInfer. `renderLaunch` renders a local `llama-server`
 * process or a `docker run` of the ggml image from the same
 * `LLAMACPP_PARAMETERS` surface; `deploy` builds the engine in the engine
 * directory and downloads the GGUF model into the model directory before
 * starting the engine, while the docker plan starts through the base
 * `deployDockerPlan` pulling the declared `dockerImage`; the base healthCheck
 * polls the health URL with the tracked handle; `stop` signals the tracked
 * process and stops the named container.
 * @module dsh-plugin-local-infer/providers/engines/llamacpp/llamacppAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { Config, DeployOptions, DeployResult, EngineLaunchSignature, EnginePlatformConfig, HardwareProfile, LaunchPlan, LaunchProgress, LifecycleHost, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * The llama.cpp docker image the adapter pulls and runs. The engineFork
 * platform config overrides the git source for a local build; the image stays
 * the upstream ggml artifact.
 */
export declare const LLAMACPP_DOCKER_IMAGE = "ghcr.io/ggml-org/llama.cpp";
/**
 * LlamaCppAdapter is the llama.cpp engine, both-capable like NInfer.
 * `renderLaunch` renders a local `llama-server` process or a `docker run` of
 * the ggml image from the same `LLAMACPP_PARAMETERS` surface; `deploy` builds
 * the engine in the engine directory and downloads the GGUF model into the
 * model directory before starting the engine, while the docker plan starts
 * through the base `deployDockerPlan` pulling the declared `dockerImage`; the
 * base healthCheck polls the health URL with the tracked handle; `stop`
 * signals the tracked process and stops the named container.
 */
export declare class LlamaCppAdapter extends EngineAdapter {
    readonly id = "llamacpp";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The port a bare config launches on: 8080, the port the llama-server
     * CLI binds by default.
     */
    protected readonly defaultPort = 8080;
    /** The ggml image the base `deployDockerPlan` pulls and the docker plan runs. */
    protected dockerImage(): string;
    constructor(host?: LifecycleHost);
    parameters(): readonly ParameterSpec[];
    modelRef(config: Config): {
        id: string;
        name: string;
    };
    launchSignature(config?: Config): EngineLaunchSignature;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    deploy(plan: LaunchPlan, platform?: EnginePlatformConfig, onProgress?: LaunchProgress, options?: DeployOptions): Promise<DeployResult>;
    private downloadModel;
}
//# sourceMappingURL=llamacppAdapter.d.ts.map
