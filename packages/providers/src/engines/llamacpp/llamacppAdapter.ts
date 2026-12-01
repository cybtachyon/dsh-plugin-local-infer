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

import { basename, dirname, join } from 'node:path'
import {
  EngineAdapter,
  artifactForModelKey,
  customArgFlags,
  dockerRunArgv,
  flagsFromSpecs,
  isLocalArtifactName,
  renderModelArtifactPath,
} from '../../../../core/lib/index.js'
import type {
  BeforeSpawnOptions,
  Config,
  DeployResult,
  EngineAcquirer,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ModelArtifactRef,
  ParameterSpec,
} from '../../../../core/lib/index.js'
import { nodeLifecycleHost } from '../../adapters.ts'
import { engineBinary, syncEngineForDeploy } from '../../acquire.ts'
import {
  LLAMACPP_MODEL_ARTIFACTS,
  LLAMACPP_PARAMETERS,
  llamaCppModelKey,
} from './llamacpp.ts'
import type { LlamaCppModelArtifact } from './llamacpp.ts'

/** The artifact-map key the unknown-key fallback resolves to (the 27B entry). */
const DEFAULT_ARTIFACT_KEY = 'qwen3-27b'

/**
 * The GGUF artifact extension, the initializer of both declared scan fields
 * on the adapter: the artifacts this engine loads are exactly the files the
 * flat model-directory scan lists, so the two declarations share one
 * spelling (the providers pin keeps them honest).
 */
const GGUF_ARTIFACT_EXTENSIONS = ['.gguf']

/**
 * The llama.cpp docker image the adapter pulls and runs. The engineFork
 * platform config overrides the git source for a local build; the image stays
 * the upstream ggml artifact.
 */
export const LLAMACPP_DOCKER_IMAGE = 'ghcr.io/ggml-org/llama.cpp'

/**
 * llamaCppArtifact resolves the artifact a model key deploys through the
 * shared artifact-lookup rule, over this engine's map and 27B fallback key.
 */
function llamaCppArtifact(modelKey: string | undefined): LlamaCppModelArtifact {
  return artifactForModelKey(LLAMACPP_MODEL_ARTIFACTS, modelKey, DEFAULT_ARTIFACT_KEY)
}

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
export class LlamaCppAdapter extends EngineAdapter {
  readonly id = 'llamacpp'
  readonly supports = { docker: true, local: true }

  /**
   * The GGUF artifact extension (the const also seeding the scan
   * declaration): the hub-cache scan offers cached repos holding it, and
   * the model rule reads a model key ending in it as a file the user owns,
   * not a registry key.
   */
  override readonly modelFileExtensions: readonly string[] = GGUF_ARTIFACT_EXTENSIONS

  /** The flat model-directory scan lists `.gguf` files. */
  override readonly modelScanExtensions: readonly string[] = GGUF_ARTIFACT_EXTENSIONS

  /**
   * The port a bare config launches on: 8080, the port the llama-server
   * CLI binds by default.
   */
  protected readonly defaultPort = 8080

  /** The ggml image the base `deployDockerPlan` pulls and the docker plan runs. */
  protected override dockerImage(): string {
    return LLAMACPP_DOCKER_IMAGE
  }

  constructor(host: LifecycleHost = nodeLifecycleHost, acquire: EngineAcquirer = syncEngineForDeploy) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return LLAMACPP_PARAMETERS
  }

  override modelRef(config: Config): { id: string; name: string } {
    // The engine serves the model under the artifact's advertised id, so the
    // registrar publishes that alias and a chat turn routes to it.
    return this.modelRefFor(llamaCppArtifact(llamaCppModelKey(config)).modelId)
  }

  /**
   * signatureBinary: the docker plan's host process is docker run of the ggml
   * image (the base image arm); the local plan runs the llama-server binary,
   * the command-line marker the reserve probe matches on.
   */
  protected override signatureBinary(config: Config): string {
    return super.signatureBinary(config) ?? 'llama-server'
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const modelId = llamaCppModelKey(config)
    const artifact = llamaCppArtifact(modelId)
    // A model key that names a local GGUF file (a directory-scanned model)
    // overrides the artifact map's file, so a file the user has on disk
    // launches as-is.
    const file = isLocalArtifactName(modelId, this.modelFileExtensions) ? modelId : artifact.file
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    const flags = flagsFromSpecs(LLAMACPP_PARAMETERS, config)
    if (this.buildMode(config) === 'docker') {
      const modelPath = modelDirectory === '' ? file : join(modelDirectory, file)
      const containerModelPath = `/models/${basename(file)}`
      const modelMount =
        modelDirectory === ''
          ? `${file}:${containerModelPath}`
          : `${dirname(modelPath)}:/models`
      const containerName = this.containerName(port)
      const customArgs = customArgFlags(config)
      return {
        engineId: this.id,
        kind: 'docker',
        argv: dockerRunArgv({
          image: LLAMACPP_DOCKER_IMAGE,
          port,
          head: ['--rm', '--gpus', 'all', '--name', containerName],
          tail: ['-v', modelMount],
          command: ['--model', containerModelPath, ...flags, ...customArgs],
        }),
        env: {},
        containerName,
        modelId,
        ...(modelDirectory === '' ? {} : { modelDirectory }),
        port,
        healthUrl: this.healthUrl(port),
        os: _hw.os,
      }
    }
    // The hub-cache layout (the model directory is the plugin default)
    // resolves the concrete snapshot file the engine reads; a user override
    // keeps the flat model-directory path. A not-yet-downloaded model falls
    // back to the bare file name, the same as the flat layout's missing-file
    // case.
    const modelPath = renderModelArtifactPath(artifact.repo, file, modelDirectory)
    const customArgs = customArgFlags(config)
    return {
      engineId: this.id,
      kind: 'process',
      argv: [
        // The launch binary is the host OS profile's name (engineBinary, the
        // read the symlink step shares); the profile data declares the binary
        // on every OS of this engine.
        engineBinary(this.id, _hw.os)!,
        '--model',
        modelPath,
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        ...flags,
        ...customArgs,
      ],
      env: {},
      modelId,
      ...(modelDirectory === '' ? {} : { modelDirectory }),
      port,
      healthUrl: this.healthUrl(port),
      os: _hw.os,
    }
  }

  /**
   * The llama.cpp model artifacts, read at the plan's model key by the base
   * `ensureModelDownloads` (TASK-014).
   */
  protected override modelArtifacts(): Record<string, ModelArtifactRef> {
    return LLAMACPP_MODEL_ARTIFACTS
  }

  /**
   * beforeSpawn runs the base model-artifact download (the download the
   * deleted deploy body ran); the base then resolves argv against the engine
   * directory (a no-op today: the profile binary is a bare name that
   * resolves on the PATH) and spawns.
   */
  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    return this.ensureModelDownloads(plan, options)
  }
}
