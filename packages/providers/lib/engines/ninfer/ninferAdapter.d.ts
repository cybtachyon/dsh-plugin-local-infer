/**
 * The NInfer engine adapter. NInferModelArtifact is the per-model deploy data:
 * the `.ninfer` artifact file, the Hugging Face repo the model download pulls
 * it from, and the `--model-id` alias the server advertises. The data is the
 * surface; adding a model is a data edit here, never an adapter rewire.
 * NInferAdapter is the canonical both-capable engine. `renderLaunch` renders a
 * local `ninfer-serve` process or a `docker run` of the ghcr image from the
 * same spec surface; the base process deploy syncs the engine checkout and
 * spawns it, with `beforeSpawn` downloading the model into the model
 * directory and rewriting the chat template first, and the docker plan
 * starting through the base `deployDockerPlan` pulling the declared
 * `dockerImage`; the base healthCheck polls the health URL with the tracked
 * handle; `stop` signals the tracked process and stops the named container.
 * @module dsh-plugin-local-infer/providers/engines/ninfer/ninferAdapter
 */
import { EngineAdapter } from '../../../../core/lib/index.js';
import type { BeforeSpawnOptions, Config, DeployResult, EngineAcquirer, HardwareProfile, LaunchPlan, LifecycleHost, ModelArtifactRef, ParameterSpec } from '../../../../core/lib/index.js';
/**
 * NInferModelArtifact is the per-model deploy data: the `.ninfer` artifact
 * file, the Hugging Face repo the model download pulls it from, and the
 * `--model-id` alias the server advertises. The data is the surface; adding a
 * model is a data edit here, never an adapter rewire.
 */
export interface NInferModelArtifact {
    file: string;
    repo: string;
    modelId: string;
}
/**
 * The NInfer model artifacts, keyed by the model registry id. The 27B entry
 * is the default the DEFAULT_MODELS list names; the 35B-A3B entries are the
 * Qwen3.8 measured artifact (`qwen3-35b`) and the Qwen3.6 default
 * (`qwen36-35b`).
 */
export declare const NINFER_MODEL_ARTIFACTS: Record<string, NInferModelArtifact>;
/**
 * The NInfer docker image the adapter pulls and runs. The engineFork platform
 * config overrides the git source for a local build; the image stays the
 * upstream ghcr artifact.
 */
export declare const NINFER_DOCKER_IMAGE = "ghcr.io/iamwavecut/ninfer-all";
/**
 * NInferAdapter is the canonical both-capable engine. `renderLaunch` renders a
 * local `ninfer-serve` process or a `docker run` of the ghcr image from the
 * same spec surface; the base process deploy syncs the engine checkout and
 * spawns it, with `beforeSpawn` downloading the model into the model
 * directory and rewriting the chat template first, and the docker plan
 * starting through the base `deployDockerPlan` pulling the declared
 * `dockerImage`; the base healthCheck polls the health URL with the tracked
 * handle; `stop` signals the tracked process and stops the named container.
 */
export declare class NInferAdapter extends EngineAdapter {
    readonly id = "ninfer";
    readonly supports: {
        docker: boolean;
        local: boolean;
    };
    /**
     * The `.ninfer` artifact extension (the const also seeding the scan
     * declaration): the hub-cache scan offers cached repos holding it, and
     * the model rule reads a model key ending in it as a file the user owns,
     * not a registry key.
     */
    readonly modelFileExtensions: readonly string[];
    /** The flat model-directory scan lists `.ninfer` files. */
    readonly modelScanExtensions: readonly string[];
    /**
     * The port a bare config launches on: 18020, the port the ninfer-serve
     * CLI binds by default.
     */
    protected readonly defaultPort = 18020;
    /** The ghcr image the base `deployDockerPlan` pulls and the docker plan runs. */
    protected dockerImage(): string;
    constructor(host?: LifecycleHost, acquire?: EngineAcquirer);
    parameters(): readonly ParameterSpec[];
    modelRef(config: Config): {
        id: string;
        name: string;
    };
    /**
     * signatureBinary: the docker plan's host process is docker run of the ghcr
     * image (the base image arm); the local plan runs the ninfer-serve binary,
     * the command-line marker the reserve probe matches on.
     */
    protected signatureBinary(config: Config): string;
    renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan;
    /**
     * The NInfer model artifacts, read at the plan's model key by the base
     * `ensureModelDownloads` (TASK-014).
     */
    protected modelArtifacts(): Record<string, ModelArtifactRef>;
    /**
     * beforeSpawn runs the base model-artifact download and then the
     * chat-template rewrite, the order the deleted deploy body ran them; the
     * base then resolves argv against the engine directory and spawns. The hook
     * options ride into both steps, so each reports its own 'download' phase
     * only when its download actually runs.
     */
    protected beforeSpawn(plan: LaunchPlan, options?: BeforeSpawnOptions): Promise<DeployResult>;
    /**
     * resolveChatTemplate rewrites a --chat-template flag that carries an HF repo
     * reference into the local file the engine reads. A value with a slash that
     * is not an absolute path (the combo control's known choices) is a repo the
     * deploy step downloads into the model directory; an already-local path is
     * left as-is. The download is best-effort: a template that is already on
     * disk is used without a re-fetch, and a missing hf CLI leaves the flag
     * untouched so the engine reports the missing template itself. The
     * 'download' progress phase lands inside the branch that runs the command,
     * the same placement rule the base `ensureModelDownloads` beat follows.
     */
    private resolveChatTemplate;
}
//# sourceMappingURL=ninferAdapter.d.ts.map
