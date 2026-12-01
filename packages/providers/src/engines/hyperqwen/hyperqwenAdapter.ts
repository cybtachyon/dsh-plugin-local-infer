/**
 * The Hyper-Qwen engine adapter. HyperQwenAdapter is the docker-compose
 * engine. `renderLaunch` renders a compose plan (the compose file, the
 * profile, and the `.env` the spec surface maps to); `deploy` runs
 * `docker compose up`; the base healthCheck polls the health URL (the compose
 * engine tracks no child for the poll to ride); `stop` runs
 * `docker compose down`.
 * @module dsh-plugin-local-infer/providers/engines/hyperqwen/hyperqwenAdapter
 */

import {
  EngineAdapter,
  auditRun,
  autoRebuildEnabled,
  customArgEnv,
  envFromSpecs,
  formatLaunchCommand,
} from '../../../../core/lib/index.js'
import type {
  CommandLogger,
  Config,
  DeployOptions,
  DeployResult,
  EngineAcquirer,
  EngineLaunchSignature,
  EnginePlatformConfig,
  HardwareProfile,
  LaunchPlan,
  LaunchProgress,
  LifecycleHost,
  ParameterSpec,
} from '../../../../core/lib/index.js'
import { nodeLifecycleHost } from '../../adapters.ts'
import { syncEngineForDeploy } from '../../acquire.ts'
import { HYPERQWEN_PARAMETERS } from './hyperqwen.ts'

/**
 * HyperQwenAdapter is the docker-compose engine. `renderLaunch` renders a
 * compose plan (the compose file, the profile, and the `.env` the spec surface
 * maps to); `deploy` runs `docker compose up`; the base healthCheck polls the
 * health URL (the compose engine tracks no child for the poll to ride);
 * `stop` runs `docker compose down`.
 */
export class HyperQwenAdapter extends EngineAdapter {
  readonly id = 'hyperqwen'
  readonly supports = { docker: true, local: false }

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

  override launchSignature(config: Config = {}): EngineLaunchSignature {
    // The compose host process is `docker compose ... up`, so the marker is
    // the command, not an image. The toEnv keys (SPEC, CTX, KV, ...) name the
    // .env the compose file reads, not the host process env, so they ride
    // along as the env-key element the matcher checks when a process line
    // carries env data.
    const port = this.port(config)
    const envKeys = Object.keys(envFromSpecs(HYPERQWEN_PARAMETERS, config))
    return { binary: 'docker compose', port, envKeys }
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const profile = this.profile(config)
    // The spec env and the card's Custom Arguments merge into one env map: the
    // spec keys are the .env the compose file reads, and the custom rows are
    // the user's own overrides appended after them.
    const env = { ...envFromSpecs(HYPERQWEN_PARAMETERS, config), ...customArgEnv(config) }
    const composeFile =
      typeof config.composeFile === 'string' ? config.composeFile : 'docker-compose.yml'
    return {
      engineId: this.id,
      kind: 'compose',
      env,
      composeFile,
      profile,
      port,
      healthUrl: `http://127.0.0.1:${port}/health`,
    }
  }

  override async deploy(
    plan: LaunchPlan,
    platform?: EnginePlatformConfig,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    // The card's docker-tag field carries the compose arguments (the profile
    // the up step selects); the deploy step applies it to the plan so the up
    // line and the card's Logs section agree.
    if (platform?.dockerTag !== undefined) {
      plan.composeArgs = platform.dockerTag
    }
    // The core formatter is the single source of the compose up line: the
    // card's Logs section prints the same string this run gets. Auto Rebuild
    // off (the card's checkbox) renders the `--pull missing` line, so the up
    // step starts the already-present image with the plan's parameters.
    const autoRebuild = autoRebuildEnabled(options?.autoRebuild)
    const command = formatLaunchCommand(plan, autoRebuild)
    if (command === undefined) {
      return { ok: false, detail: 'compose plan carries no command' }
    }
    if (autoRebuild) {
      // The compose up is the docker build step: the card's button reads
      // "Building..." for it. A spawn-only launch (Auto Rebuild off) acquires
      // nothing, so it announces no build phase, the same rule the
      // pull-guarded docker adapters follow. The `$ <command>` line reaches
      // the launch run's log sink before the child spawns, so the run reads
      // the command first.
      onProgress?.('build')
    }
    const up = await auditRun(this.host, command, options?.onLog)
    if (!up.ok) {
      return { ok: false, detail: `compose up failed: ${up.detail ?? 'unknown'}` }
    }
    return { ok: true }
  }

  override async stop(plan: LaunchPlan, log?: CommandLogger): Promise<void> {
    // The down step brings down the containers the up step started, so it
    // runs the same compose arguments (the profile the up selected); an
    // absent composeArgs falls back to the engine's default profile. The
    // `$ <command>` line reaches the stop run's log sink before the child.
    const composeArgs = plan.composeArgs?.split(/\s+/).filter((token) => token !== '')
    const args =
      composeArgs !== undefined && composeArgs.length > 0
        ? composeArgs.join(' ')
        : `--profile ${plan.profile ?? 'single'}`
    await auditRun(
      this.host,
      `docker compose -f ${plan.composeFile ?? 'docker-compose.yml'} ${args} down`,
      log,
    )
  }

  private profile(config: Config): string {
    return typeof config.profile === 'string' ? config.profile : 'single'
  }
}
