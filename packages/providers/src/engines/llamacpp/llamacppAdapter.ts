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
  customArgFlags,
  flagsFromSpecs,
  hfHubCacheDirectory,
  hubCacheSnapshotFilePath,
} from '../../../../core/lib/index.js'
import type {
  BeforeSpawnOptions,
  Config,
  DeployResult,
  EngineAcquirer,
  EngineLaunchSignature,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ModelArtifactRef,
  ParameterSpec,
} from '../../../../core/lib/index.js'
import { nodeLifecycleHost } from '../../adapters.ts'
import { syncEngineForDeploy } from '../../acquire.ts'
import {
  LLAMACPP_MODEL_ARTIFACTS,
  LLAMACPP_PARAMETERS,
  llamaCppModelKey,
} from './llamacpp.ts'
import type { LlamaCppModelArtifact } from './llamacpp.ts'
import { llamacppLinuxBinary } from './llamacppLinux.ts'
import { llamacppMacOSBinary } from './llamacppMacOS.ts'
import { llamacppWindowsBinary } from './llamacppWindows.ts'

/**
 * The llama.cpp engine binary is OS-specific (the .exe on Windows), so the
 * launch binary comes from the host OS's binary function. The adapter's
 * renderLaunch reads this map by the hardware profile's os, keeping the per-OS
 * name in its own OS file.
 */
const LLAMACPP_BINARY: Record<'linux' | 'windows' | 'macos', () => string> = {
  linux: llamacppLinuxBinary,
  macos: llamacppMacOSBinary,
  windows: llamacppWindowsBinary,
}

/**
 * The llama.cpp docker image the adapter pulls and runs. The engineFork
 * platform config overrides the git source for a local build; the image stays
 * the upstream ggml artifact.
 */
export const LLAMACPP_DOCKER_IMAGE = 'ghcr.io/ggml-org/llama.cpp'

/**
 * llamaCppArtifact resolves the artifact a model key deploys. A key no entry
 * names falls back to the 27B artifact, so a bare config always renders a plan.
 */
function llamaCppArtifact(modelKey: string | undefined): LlamaCppModelArtifact {
  const artifact = modelKey !== undefined ? LLAMACPP_MODEL_ARTIFACTS[modelKey] : undefined
  return artifact ?? LLAMACPP_MODEL_ARTIFACTS['qwen3-27b']!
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
    const artifact = llamaCppArtifact(llamaCppModelKey(config))
    return { id: artifact.modelId, name: artifact.modelId }
  }

  override launchSignature(config: Config = {}): EngineLaunchSignature {
    // The local plan runs the llama-server binary; the docker plan's host
    // process is docker run of the ggml image, so the image name is the
    // command-line marker the reserve probe matches on.
    const port = this.port(config)
    if (this.buildMode(config) === 'docker') {
      return { binary: LLAMACPP_DOCKER_IMAGE, port }
    }
    return { binary: 'llama-server', port }
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const modelId = llamaCppModelKey(config)
    const artifact = llamaCppArtifact(modelId)
    // A model key that names a local GGUF file (a directory-scanned model)
    // overrides the artifact map's file, so a file the user has on disk
    // launches as-is.
    const file = modelId.endsWith('.gguf') ? modelId : artifact.file
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    const flags = flagsFromSpecs(LLAMACPP_PARAMETERS, config)
    if (this.buildMode(config) === 'docker') {
      const modelPath = modelDirectory === '' ? file : join(modelDirectory, file)
      const containerModelPath = `/models/${basename(file)}`
      const modelMount =
        modelDirectory === ''
          ? `${file}:${containerModelPath}`
          : `${dirname(modelPath)}:/models`
      const containerName = `llamacpp-${port}`
      const customArgs = customArgFlags(config)
      return {
        engineId: this.id,
        kind: 'docker',
        argv: [
          'docker',
          'run',
          '--rm',
          '--gpus',
          'all',
          '--name',
          containerName,
          '-p',
          `127.0.0.1:${port}:8080`,
          '-v',
          modelMount,
          LLAMACPP_DOCKER_IMAGE,
          '--model',
          containerModelPath,
          ...flags,
          ...customArgs,
        ],
        env: {},
        containerName,
        modelId,
        ...(modelDirectory === '' ? {} : { modelDirectory }),
        port,
        healthUrl: `http://127.0.0.1:${port}/health`,
        os: _hw.os,
      }
    }
    // The hub-cache layout (the model directory is the plugin default)
    // resolves the concrete snapshot file the engine reads; a user override
    // keeps the flat model-directory path. A not-yet-downloaded model falls
    // back to the bare file name, the same as the flat layout's missing-file
    // case.
    const modelPath =
      modelDirectory === ''
        ? (hubCacheSnapshotFilePath(hfHubCacheDirectory(), artifact.repo, file) ?? file)
        : join(modelDirectory, file)
    const customArgs = customArgFlags(config)
    return {
      engineId: this.id,
      kind: 'process',
      argv: [
        // The engine binary is OS-specific (the .exe on Windows), so the name
        // comes from the host OS's binary function.
        LLAMACPP_BINARY[_hw.os](),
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
      healthUrl: `http://127.0.0.1:${port}/health`,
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
   * directory (a no-op today: the OS binary functions return bare names that
   * resolve on the PATH) and spawns.
   */
  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    return this.ensureModelDownloads(plan, options)
  }
}
