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

import { join } from 'node:path'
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
  INFERNIX_MODEL_ARTIFACTS,
  INFERNIX_PARAMETERS,
  infernixArtifactFor,
  infernixDraftModelPath,
  infernixModelKey,
} from './infernix.ts'
import { infernixLinuxBinary } from './infernixLinux.ts'
import { infernixMacOSBinary } from './infernixMacOS.ts'
import { infernixWindowsBinary } from './infernixWindows.ts'

/**
 * The Infernix engine binary is OS-specific (the .exe on Windows, where the
 * published release zip ships the server and its DLLs), so the launch binary
 * comes from the host OS's binary function. The adapter's renderLaunch reads
 * this map by the hardware profile's os, keeping the per-OS name in its own OS
 * file.
 */
const INFERNIX_BINARY: Record<'linux' | 'windows' | 'macos', () => string> = {
  linux: infernixLinuxBinary,
  macos: infernixMacOSBinary,
  windows: infernixWindowsBinary,
}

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
export class InfernixAdapter extends EngineAdapter {
  readonly id = 'infernix'
  readonly supports = { docker: false, local: true }

  /**
   * The port a bare config launches on: 8080, the infernix-serve CLI
   * default the card's port field also seeds.
   */
  protected readonly defaultPort = 8080

  constructor(host: LifecycleHost = nodeLifecycleHost, acquire: EngineAcquirer = syncEngineForDeploy) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return INFERNIX_PARAMETERS
  }

  override modelRef(config: Config): { id: string; name: string } {
    // The engine serves the model under the artifact's advertised id, so the
    // registrar publishes that alias and a chat turn routes to it. A model
    // key that names a local artifact file (a directory-scanned model)
    // reuses the 27B alias, the same fallback the NInfer adapter applies.
    const artifact = infernixArtifactFor(infernixModelKey(config))
    return { id: artifact.modelId, name: artifact.modelId }
  }

  override launchSignature(config: Config = {}): EngineLaunchSignature {
    // The local plan runs the infernix-serve binary (the .exe on Windows),
    // so the binary name is the command-line marker the reserve probe
    // matches on, and the port the plan binds rides along.
    return { binary: 'infernix-serve', port: this.port(config) }
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const modelKey = infernixModelKey(config)
    const artifact = infernixArtifactFor(modelKey)
    // A model key that names a local artifact file (a directory-scanned
    // model, a .ninfer or .infernix name) overrides the artifact map's file,
    // so a file the user has on disk launches as-is.
    const file =
      modelKey.endsWith('.ninfer') || modelKey.endsWith('.infernix')
        ? modelKey
        : artifact.file
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    // The hub-cache layout (the model directory is the plugin default)
    // resolves the concrete snapshot file the engine reads; a user override
    // keeps the flat model-directory path. A not-yet-downloaded model falls
    // back to the bare file name, the same as the flat layout's missing-file
    // case.
    const modelPath =
      modelDirectory === ''
        ? (hubCacheSnapshotFilePath(hfHubCacheDirectory(), artifact.repo, file) ?? file)
        : join(modelDirectory, file)
    // The engine binary is the .exe on a Windows host, where the published
    // release zip ships the server and its DLLs. The name comes from the host
    // OS's binary function, so the .exe spelling has one home in the OS file.
    const binary = INFERNIX_BINARY[_hw.os]()
    const flags = flagsFromSpecs(INFERNIX_PARAMETERS, config)
    // The dflash2 backend always loads a drafter through --draft-model, so the
    // flag is spelled here from the resolved path (the selected DFlash2 preset,
    // or the Custom Draft model field) rather than by a spec toArgv. A config
    // that names no drafter path is the misconfiguration the dflash2
    // guideline names, so the flag is spelled only when a path resolves.
    if (config.spec === 'dflash2') {
      const draftPath = infernixDraftModelPath(config)
      if (draftPath !== null) {
        flags.push('--draft-model', draftPath)
      }
    }
    const customArgs = customArgFlags(config)
    return {
      engineId: this.id,
      kind: 'process',
      argv: [
        binary,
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
      modelId: modelKey,
      ...(modelDirectory === '' ? {} : { modelDirectory }),
      port,
      healthUrl: `http://127.0.0.1:${port}/health`,
      os: _hw.os,
    }
  }

  /**
   * The Infernix model artifacts, read at the plan's model key by the base
   * `ensureModelDownloads` (TASK-014). The multi-file Flash-Next entry
   * downloads its whole repo through the shared `modelDownloadEntry` rule, so
   * the n-gram volume lands beside the shards the engine loads.
   */
  protected override modelArtifacts(): Record<string, ModelArtifactRef> {
    return INFERNIX_MODEL_ARTIFACTS
  }

  /**
   * beforeSpawn runs the base model-artifact download (the multi-file
   * Flash-Next entry pulls its whole repo, n-gram volume included, via the
   * shared entry rule); the base then resolves argv against the engine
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
