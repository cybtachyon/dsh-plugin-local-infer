/**
 * The Hyper-Qwen engine adapter. HyperQwenAdapter is the docker-compose
 * engine. `renderLaunch` renders a compose plan (the compose file, the
 * profile, and the `.env` the spec surface maps to); the base `deploy` runs
 * `docker compose up`, the base healthCheck polls the health URL (the compose
 * engine tracks no child for the poll to ride), and the base `stop` runs
 * `docker compose down`.
 * @module dsh-plugin-local-infer/providers/engines/hyperqwen/hyperqwenAdapter
 */

import {
  COMPOSE_DEFAULT_FILE,
  COMPOSE_DEFAULT_PROFILE,
  EngineAdapter,
  customArgEnv,
  envFromSpecs,
} from '../../../../core/lib/index.js'
import type {
  Config,
  EngineAcquirer,
  EngineLaunchSignature,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ParameterSpec,
} from '../../../../core/lib/index.js'
import { nodeLifecycleHost } from '../../adapters.ts'
import { syncEngineForDeploy } from '../../acquire.ts'
import { HYPERQWEN_PARAMETERS } from './hyperqwen.ts'

/**
 * HyperQwenAdapter is the docker-compose engine: it renders the compose plan
 * and carries the parameter and profile data, and inherits the compose up
 * (the dockerTag stamp and the Auto Rebuild `--pull` rule included), the
 * health poll, and the compose down from the base.
 */
export class HyperQwenAdapter extends EngineAdapter {
  readonly id = 'hyperqwen'
  readonly supports = { docker: true, local: false }

  /**
   * The `.safetensors` weight extension: the hub-cache scan offers cached
   * repos holding it. The engine loads no single artifact file a config
   * model key could name, so the local-artifact-name rule never reads this.
   */
  override readonly modelFileExtensions: readonly string[] = ['.safetensors']

  /**
   * The flat model-directory scan lists the repo directories holding a
   * `.safetensors` weight file: vLLM consumes a Hugging Face repo directory,
   * not a top-level file, so the scan takes the directory form and lists no
   * files.
   */
  override readonly modelScanRepoDirectories = true

  /**
   * The port a bare config launches on: 18020, the same number the card's
   * port field seeds as its default.
   */
  protected readonly defaultPort = 18020

  constructor(host: LifecycleHost = nodeLifecycleHost, acquire: EngineAcquirer = syncEngineForDeploy) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return HYPERQWEN_PARAMETERS
  }

  override modelRef(_config: Config): { id: string; name: string } {
    // vLLM serves the model under the name the compose file passes, and the
    // plugin tracks no per-model data for Hyper-Qwen yet, so the engine id is
    // the stable entry the registrar publishes until that data lands.
    return { id: 'hyperqwen', name: 'Hyper-Qwen' }
  }

  /**
   * signatureBinary: the compose host process is `docker compose ... up`, so
   * the marker is the command, not an image.
   */
  protected override signatureBinary(): string {
    return 'docker compose'
  }

  /**
   * signatureExtras: the toEnv keys (SPEC, CTX, KV, ...) name the .env the
   * compose file reads, not the host process env, so they ride along as the
   * env-key element the matcher checks when a process line carries env data.
   */
  protected override signatureExtras(config: Config): Partial<EngineLaunchSignature> {
    return { envKeys: Object.keys(envFromSpecs(HYPERQWEN_PARAMETERS, config)) }
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const profile = this.profile(config)
    // The spec env and the card's Custom Arguments merge into one env map: the
    // spec keys are the .env the compose file reads, and the custom rows are
    // the user's own overrides appended after them.
    const env = { ...envFromSpecs(HYPERQWEN_PARAMETERS, config), ...customArgEnv(config) }
    const composeFile =
      typeof config.composeFile === 'string' ? config.composeFile : COMPOSE_DEFAULT_FILE
    return {
      engineId: this.id,
      kind: 'compose',
      env,
      composeFile,
      profile,
      port,
      healthUrl: this.healthUrl(port),
    }
  }

  /**
   * profile is the compose profile a config selects: the card's profile
   * field, or the shared compose default the launch-command formatter
   * falls back to (one constant, so the rendered plan and the formatter can
   * never disagree on the default).
   */
  private profile(config: Config): string {
    return typeof config.profile === 'string' ? config.profile : COMPOSE_DEFAULT_PROFILE
  }
}
