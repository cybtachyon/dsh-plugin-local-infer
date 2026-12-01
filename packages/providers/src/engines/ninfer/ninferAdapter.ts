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

import { basename, dirname, join } from 'node:path'
import {
  CHAT_TEMPLATE_FILE,
  EngineAdapter,
  artifactForModelKey,
  auditRun,
  chatTemplateArtifactPath,
  chatTemplatePresent,
  customArgFlags,
  dockerRunArgv,
  flagsFromSpecs,
  hfChatTemplateCommand,
  hubCacheSnapshotFilePath,
  isLocalArtifactName,
  modelDownloadTarget,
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
import { engineBinary, engineBuildDir, syncEngineForDeploy } from '../../acquire.ts'
import { NINFER_PARAMETERS } from './ninfer.ts'

/** The artifact-map key the unknown-key fallback resolves to (the 27B entry). */
const DEFAULT_ARTIFACT_KEY = 'qwen3-27b'

/**
 * The `.ninfer` artifact extension, the initializer of both declared scan
 * fields on the adapter: the artifacts this engine loads are exactly the
 * files the flat model-directory scan lists, so the two declarations share
 * one spelling (the providers pin keeps them honest).
 */
const NINFER_ARTIFACT_EXTENSIONS = ['.ninfer']

/**
 * NInferModelArtifact is the per-model deploy data: the `.ninfer` artifact
 * file, the Hugging Face repo the model download pulls it from, and the
 * `--model-id` alias the server advertises. The data is the surface; adding a
 * model is a data edit here, never an adapter rewire.
 */
export interface NInferModelArtifact {
  file: string
  repo: string
  modelId: string
}

/**
 * The NInfer model artifacts, keyed by the model registry id. The 27B entry
 * is the default the DEFAULT_MODELS list names; the 35B-A3B entries are the
 * Qwen3.8 measured artifact (`qwen3-35b`) and the Qwen3.6 default
 * (`qwen36-35b`).
 */
export const NINFER_MODEL_ARTIFACTS: Record<string, NInferModelArtifact> = {
  'qwen3-27b': {
    file: 'qwen3_8_27b_nvfp4.ninfer',
    repo: 'neroued/Qwen3.8-27B-nvfp4-NInfer',
    modelId: 'Qwen3.8-27B',
  },
  // The Swift 1.5 ablated 27B the local launcher bootstraps: the nvfp4-full
  // DFlash2 artifact the qwen-ninfer script serves. It reuses the 27B model id
  // the engine advertises, so a chat turn routes to the same alias.
  'qwen3-27b-swift15': {
    file: 'qwen3_8_27b_swift15abl_nvfp4full-dflash2.ninfer',
    repo: 'kaushikvira/Qwen3.8-27B-swift15-uncensored-ajgazin-nvfp4full-dflash2-NInfer-v3',
    modelId: 'Qwen3.8-27B',
  },
  'qwen3-35b': {
    file: 'qwen3_8_35b_a3b.ninfer',
    repo: 'Neroued/Qwen3.8-35B-A3B-NInfer',
    modelId: 'Qwen3.8-35B-A3B',
  },
  'qwen36-35b': {
    file: 'qwen3_6_35b_a3b.ninfer',
    repo: 'neroued/Qwen3.6-35B-A3B-NInfer',
    modelId: 'Qwen3.6-35B-A3B',
  },
}

/**
 * artifactFor resolves the artifact a model id deploys through the shared
 * artifact-lookup rule, over this engine's map and 27B fallback key.
 */
function artifactFor(modelId: string | undefined): NInferModelArtifact {
  return artifactForModelKey(NINFER_MODEL_ARTIFACTS, modelId, DEFAULT_ARTIFACT_KEY)
}

/**
 * The NInfer docker image the adapter pulls and runs. The engineFork platform
 * config overrides the git source for a local build; the image stays the
 * upstream ghcr artifact.
 */
export const NINFER_DOCKER_IMAGE = 'ghcr.io/iamwavecut/ninfer-all'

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
export class NInferAdapter extends EngineAdapter {
  readonly id = 'ninfer'
  readonly supports = { docker: true, local: true }

  /**
   * The `.ninfer` artifact extension (the const also seeding the scan
   * declaration): the hub-cache scan offers cached repos holding it, and
   * the model rule reads a model key ending in it as a file the user owns,
   * not a registry key.
   */
  override readonly modelFileExtensions: readonly string[] = NINFER_ARTIFACT_EXTENSIONS

  /** The flat model-directory scan lists `.ninfer` files. */
  override readonly modelScanExtensions: readonly string[] = NINFER_ARTIFACT_EXTENSIONS

  /**
   * The port a bare config launches on: 18020, the port the ninfer-serve
   * CLI binds by default.
   */
  protected readonly defaultPort = 18020

  /** The ghcr image the base `deployDockerPlan` pulls and the docker plan runs. */
  protected override dockerImage(): string {
    return NINFER_DOCKER_IMAGE
  }

  constructor(host: LifecycleHost = nodeLifecycleHost, acquire: EngineAcquirer = syncEngineForDeploy) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return NINFER_PARAMETERS
  }

  override modelRef(config: Config): { id: string; name: string } {
    // The id the engine advertises on its OpenAI endpoint is the artifact's
    // --model-id alias, not the VramModel registry key the config names, so
    // the registrar publishes the alias and a chat turn routes to it.
    return this.modelRefFor(
      artifactFor(typeof config.model === 'string' ? config.model : DEFAULT_ARTIFACT_KEY).modelId,
    )
  }

  /**
   * signatureBinary: the docker plan's host process is docker run of the ghcr
   * image (the base image arm); the local plan runs the ninfer-serve binary,
   * the command-line marker the reserve probe matches on.
   */
  protected override signatureBinary(config: Config): string {
    return super.signatureBinary(config) ?? 'ninfer-serve'
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const modelId = typeof config.model === 'string' ? config.model : DEFAULT_ARTIFACT_KEY
    const artifact = artifactFor(modelId)
    // A model key that names a local artifact file (a directory-scanned
    // model) overrides the artifact map's file, so a file the user has on
    // disk launches as-is.
    const file = isLocalArtifactName(modelId, this.modelFileExtensions) ? modelId : artifact.file
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    const flags = flagsFromSpecs(NINFER_PARAMETERS, config)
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
          image: NINFER_DOCKER_IMAGE,
          port,
          head: ['--rm', '--gpus', 'all', '--name', containerName],
          tail: ['--ulimit', 'memlock=-1', '-v', 'ninfer-cache:/cache', '-v', modelMount],
          command: ['serve', containerModelPath, '--model-id', artifact.modelId, ...flags, ...customArgs],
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
    // The launch binary is the host OS profile's name (engineBinary, the read
    // the symlink step shares; the .exe on Windows). The Windows vcpkg route
    // writes the Release binary into the Windows build tree rather than
    // leaving it for the PATH, so the launch token carries the profile's
    // buildDir prefix on that OS only.
    const binary = engineBinary(this.id, _hw.os)!
    const launchBinary =
      _hw.os === 'windows' ? join(engineBuildDir(this.id, 'windows'), binary) : binary
    const customArgs = customArgFlags(config)
    return {
      engineId: this.id,
      kind: 'process',
      argv: [
        launchBinary,
        modelPath,
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--model-id',
        artifact.modelId,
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
   * The NInfer model artifacts, read at the plan's model key by the base
   * `ensureModelDownloads` (TASK-014).
   */
  protected override modelArtifacts(): Record<string, ModelArtifactRef> {
    return NINFER_MODEL_ARTIFACTS
  }

  /**
   * beforeSpawn runs the base model-artifact download and then the
   * chat-template rewrite, the order the deleted deploy body ran them; the
   * base then resolves argv against the engine directory and spawns. The hook
   * options ride into both steps, so each reports its own 'download' phase
   * only when its download actually runs.
   */
  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    const download = await this.ensureModelDownloads(plan, options)
    if (!download.ok) return download
    // A chat template the user picked as an HF repo reference (the combo
    // control's known choices) is not a path the engine can read, so the
    // deploy step downloads it into the model directory and rewrites the
    // --chat-template flag to the local file before the spawn.
    return this.resolveChatTemplate(plan, options)
  }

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
  private async resolveChatTemplate(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    const argv = plan.argv
    if (argv === undefined) return { ok: true }
    const index = argv.indexOf('--chat-template')
    if (index === -1) return { ok: true }
    const value = argv[index + 1]
    if (value === undefined) return { ok: true }
    // An absolute path (a leading /) is already local; a value with no slash
    // is a bare file name the engine resolves against its own directory.
    if (value.startsWith('/') || !value.includes('/')) return { ok: true }
    // An HF repo reference: download the template file and point the flag at
    // the local copy. The hub-cache layout (the model directory is the plugin
    // default) resolves the concrete snapshot file path the hf CLI writes; a
    // user override keeps the flat model-directory path. The flat path is
    // built with join (the host's path module normalizes the separators), so
    // the flag the engine reads resolves on Windows, Linux, and macOS alike.
    const { baseDir, useHubCache } = modelDownloadTarget(plan.modelDirectory)
    // The hub-cache branch resolves the deterministic snapshot file; the flat
    // branch asks the shared presence predicate for the template join.
    const resolvePath = (): string | null =>
      useHubCache
        ? hubCacheSnapshotFilePath(baseDir, value, CHAT_TEMPLATE_FILE)
        : chatTemplatePresent(value, baseDir)
          ? chatTemplateArtifactPath(baseDir)
          : null
    let localPath = resolvePath()
    // A template already on disk skips the re-fetch; the hf CLI is optional,
    // so a download failure is reported but does not abort the launch.
    if (localPath === null) {
      // The 'download' phase lands only when this branch runs the hf command,
      // so a template already on disk announces no download.
      options?.onProgress?.('download')
      const download = await auditRun(
        this.host,
        hfChatTemplateCommand(value, baseDir, useHubCache),
        options?.onLog,
      )
      if (!download.ok) {
        return {
          ok: false,
          detail: `chat template download failed: ${download.detail ?? 'unknown'}`,
        }
      }
      localPath = resolvePath()
      if (localPath === null) {
        return { ok: false, detail: 'chat template download failed' }
      }
    }
    argv[index + 1] = localPath
    return { ok: true }
  }
}
