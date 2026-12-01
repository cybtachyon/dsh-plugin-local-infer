import {
  auditRun,
  autoRebuildEnabled,
  downloadModelArtifact,
  modelDownloadEntry,
  pollHealth,
  resolveLaunchArgv,
  stopProcessPlan,
  trackChild,
} from './deploy-steps.ts'
import {
  formatComposeDownCommand,
  formatLaunchCommand,
  stampComposeArgs,
} from './launch-command.ts'
import { engineConfigFilePath } from './infer-cache.ts'
import { modelDownloadTarget } from './hf-cache.ts'
import { modelArtifactPresent } from './models.ts'
import { configFileFromSpecs } from './spec-render.ts'
import type { ConfigFileFormat } from './spec-render.ts'
import type { ModelArtifactRef } from './models.ts'
import type { CommandOutcome } from './deps.ts'
import type { Config } from './config.ts'
import type { DebugLogger } from './debug.ts'
import type { HardwareProfile } from './hardware.ts'
import type { ParameterSpec } from './parameter.ts'
import type { SystemDep } from './deps.ts'
import type { EngineLaunchSignature } from './reserve.ts'

/**
 * BuildMode is the deploy mode an engine renders a plan for: a docker
 * container, a local source build, or a prebuilt binary install (the Strata
 * Terminal the install script places on the path). The adapter reads it from
 * the config `buildMode` field and renders the matching plan.
 */
export type BuildMode = 'docker' | 'local' | 'binary'

/**
 * LaunchPlan is the engine-neutral result of rendering a config: how to start
 * the engine (a local process, a docker container, or a compose file), the
 * port it serves on, and the URL to poll for health. The `engineId` stamps the
 * adapter that rendered it, so the service routes launch, stop, and register
 * to the right adapter without a second lookup. `profile` names the compose
 * profile for a compose plan; `containerName` names the docker container the
 * stop step targets.
 */
export interface LaunchPlan {
  engineId: string
  kind: 'process' | 'docker' | 'compose'
  argv?: string[]
  env?: Record<string, string>
  composeFile?: string
  profile?: string
  // The user's compose arguments (the card's docker-tag field for a compose
  // engine, e.g. `--profile single`): the flags the up step runs before the
  // required `up -d`. Absent when the user leaves the field empty, so the
  // up step falls back to the engine's default profile.
  composeArgs?: string
  containerName?: string
  modelId?: string
  modelDirectory?: string
  // The model artifact the engine serves, stamped by renderLaunch from the
  // config's model field: a file name (a registry key's artifact, a directory
  // scan's .basalt name, the engine default) or a path the user typed. The
  // deploy step downloads exactly this file (its basename) and points the
  // engine's model flag at it, so the download and the launch target one
  // artifact without the deploy step re-parsing the rendered argv. Absent for
  // engines that name no single artifact file.
  modelFile?: string
  port: number
  healthUrl: string
  // The host OS the plan renders for, stamped by renderLaunch from the
  // detected HardwareProfile. The deploy step's build step reads it to pick
  // the OS-appropriate engine build steps (the Windows vcpkg route versus the
  // Linux cmake route) when the user carries no build-command override.
  os?: 'linux' | 'windows' | 'macos'
  // The rendered config file the base process deploy writes before the
  // spawn: the path it lands at and the content the writeFile step writes.
  // renderLaunch stamps it from the adapter's renderConfigFile, which composes
  // the engine's declared configFileName and configFormat with its parameter
  // surface; the path's default home is engineConfigFilePath (the plugin
  // config cache directory in the per-engine subdirectory). Absent for
  // engines that carry every setting in argv or env.
  configFile?: { path: string; content: string }
  // The engine process pid the stop step signals when the adapter tracks no
  // child handle for it: an engine a DSH restart re-adopted from a stored
  // launch record carries no in-memory handle, so the route stamps the record's
  // pid here and the stop step kills it through the host. Absent when the
  // stop targets nothing the record names (a fresh stop of an idle engine).
  pid?: number
}

/**
 * EnginePlatformConfig is the per-engine platform config the user adds for a
 * specific engine: where the engine platform lives locally (the checkout and
 * build location) and the git repo that overrides the engine's default
 * upstream for this config. The deploy step consumes both: it clones the fork
 * (or the default upstream) into the engine directory. `buildCommands`
 * overrides the engine's local build command (the local build mode) and
 * `dockerTag` overrides the docker image tag the docker deploy pulls (the
 * docker build mode); each rides the platform map, so an engine switch keeps
 * them.
 */
export interface EnginePlatformConfig {
  engineId: string
  engineDirectory?: string
  engineFork?: string
  buildCommands?: string
  dockerTag?: string
}

/**
 * ProcessExitInfo is the one-shot answer to a spawned process's lifetime end:
 * the exit code (null when a signal or a spawn failure ended it), the signal
 * name (null when the process exited on its own), and the spawn error message
 * when the child never ran (a missing binary). The host emits it exactly once
 * per child, from the close event or the error event, so a crash or a pkill
 * reaches the plugin's state through one seam instead of an uncaughtException.
 */
export interface ProcessExitInfo {
  code: number | null
  signal: string | null
  error?: string
}

/**
 * ProcessHandle is the handle to a spawned engine process: its pid and a kill
 * the stop step calls. A docker run and a compose up spawn a process the host
 * tracks; a local engine spawn is the process the adapter owns. `logs`, when
 * the host captures the child's stdout and stderr, is the accumulated output
 * the launch step surfaces in the card's Logs section and writes to the log
 * file. A host that does not capture streams (a container it cannot read)
 * omits it. `onExit`, when the host watches the child, registers a listener
 * fired once with the ProcessExitInfo when the child ends (a crash, a signal
 * like a pkill, or a clean stop); a listener registered after the child has
 * already ended fires immediately. A host that cannot watch (a stub, or a
 * container it cannot read) omits it. `hasExited`, when the host tracks the
 * child's exit state, reports whether the child has settled (exited, been
 * signalled, or failed to spawn): a state read a poll can check between
 * attempts, separate from the one-shot onExit listener. A handle that cannot
 * report its exit state (a stub) omits it, and a caller that cannot check
 * falls back to the full poll.
 */
export interface ProcessHandle {
  pid: number
  kill(): void
  logs?: string
  onExit?(listener: (exit: ProcessExitInfo) => void): void
  hasExited?(): boolean
}

/**
 * FetchResult is the answer to a health poll: the HTTP status and whether it
 * read as a success. A 200 is the healthy signal the launcher mirrors.
 */
export interface FetchResult {
  status: number
  ok: boolean
}

/**
 * RunOptions tunes a host command run: `shell` names the shell the command
 * line runs in, read from the engine OS profile (the Windows vcpkg build route
 * names pwsh.exe, because its steps set $env: variables). Absent runs
 * the host's default shell. `signal` is the card's cancel: an abort kills the
 * in-flight child (SIGINT, then SIGTERM), so a canceled Get/Launch download
 * stops instead of running on behind the card. `graceMs` overrides the 5 s
 * SIGTERM escalation window of that abort path, so a test can exercise the
 * escalation without waiting. `needsSudo` declares that the command line runs
 * sudo, stated by the caller (a hand-written link line), never parsed from
 * the command text; the host applies the sudo-prompt rule to a declared run.
 */
export interface RunOptions {
  shell?: string
  signal?: AbortSignal
  graceMs?: number
  needsSudo?: boolean
}

/**
 * LifecycleHost is the injectable execution surface an adapter drives its
 * deploy, health-check, and stop steps through. The providers ship a node
 * implementation (child_process plus fetch); the tests stub it, so no real
 * build, docker, or network run in CI. `debug`, when present, receives every
 * command the host issues (each `run` line and each `spawn` argv), so a host in
 * DSH debug mode captures the full build-to-launch sequence the plugin runs.
 */
export interface LifecycleHost {
  run(command: string, options?: RunOptions): Promise<CommandOutcome>
  /**
   * Optional: run a command line and stream each stdout/stderr chunk to
   * onOutput while it runs, so the Get step can append build output to the
   * card's Logs section as it lands. A host that cannot stream omits it,
   * and the caller falls back to run. No overall timeout: a full CUDA
   * build legitimately runs past any fixed cap, and the card prices a
   * stalled step with its own output-idle watchdog.
   */
  runStream?(
    command: string,
    onOutput: (chunk: string) => void,
    options?: RunOptions,
  ): Promise<CommandOutcome>
  spawn(argv: readonly string[], env: Record<string, string>, cwd?: string): ProcessHandle
  /**
   * Optional: write a file to the host, creating missing parent directories.
   * The base process deploy calls it to land the rendered config file the
   * plan's `configFile` names before the spawn, so the engine's config flag
   * points at a path that exists. A host that cannot write files (a test
   * stub) omits it, and a deploy whose plan carries a config file then fails
   * with `the host cannot write the config file`.
   */
  writeFile?(path: string, content: string): Promise<void>
  fetch(url: string): Promise<FetchResult>
  debug?: DebugLogger
}

/**
 * HealthCheckOptions tunes the poll: the interval between attempts and the
 * attempt cap. The service passes the config's healthPollMs and
 * healthMaxAttempts through; the adapter's defaults keep a bare call working.
 * `onLog` is the launch run's log sink (the same sink LaunchOptions and
 * DeployOptions carry): the health poll writes its `> GET <healthUrl>` line
 * through it once before the first request and the settled verdict after, so
 * the live run reads what the poll is waiting for. Absent (a headless poll)
 * and the poll runs without logging.
 */
export interface HealthCheckOptions {
  pollMs?: number
  maxAttempts?: number
  onLog?: CommandLogger
}

/**
 * LaunchStep is the phase of a launch the card's Launch control prices: the
 * system-dependency install (prereqs), the model and git checkout download
 * (download), the source build or image pull (build), and the health poll that
 * waits for the engine to come ready (launch). The service and the adapters
 * report the step as each phase begins, so the card's button reads the phase
 * that is actually running instead of a single "Launching..." for the whole
 * rebuild. The card times out only the launch step; the rebuild steps (prereqs,
 * download, build) run as long as they need to. The union derives from the
 * LAUNCH_STEPS tuple below, the one runtime home of the four names.
 */
export type LaunchStep = (typeof LAUNCH_STEPS)[number]

/**
 * LAUNCH_STEPS is the step-name tuple the LaunchStep union derives from: the
 * one runtime home of the four phase names. The client machine mirrors the
 * tuple as its LAUNCH_PHASE_STATES (the card bundle carries no core code); the
 * ui suite pins the two sides equal so a name added on one side without the
 * other fails a test, not the button.
 */
export const LAUNCH_STEPS = ['prereqs', 'download', 'build', 'launch'] as const

/**
 * LaunchProgress is the callback the launch flow calls as each phase begins.
 * The route threads it from the streamed launch response through the service
 * and the adapter's deploy step; a launch with no progress sink omits it.
 */
export type LaunchProgress = (step: LaunchStep) => void

/**
 * CommandLogger receives the `$ <command>` line of each mutating command the
 * deploy and stop steps run, before the child spawns, so the run's log reads
 * command first and the CLI's output after. The launch and stop run paths
 * thread their run-log sink through this seam; a caller with no run log (a
 * headless service call) passes none and the steps run as they did before.
 */
export type CommandLogger = (line: string) => void

/**
 * EngineLaunchState is the phase of an engine start the health poll reports:
 * downloading (the engine is fetching its engine or model files, the health
 * endpoint is not up yet), starting (the files are in place and the engine is
 * coming up), ready (the health endpoint reports 200), and failed (the start
 * did not reach readiness). An engine that downloads before it can serve (the
 * Strata Terminal) spends a long time in downloading, so the poll reports the
 * phase instead of timing out and reading the start as broken.
 */
export type EngineLaunchState = 'downloading' | 'starting' | 'ready' | 'failed'

/**
 * HealthResult is the answer to a /health poll: whether the engine is up, the
 * HTTP status, a detail string for the UI, and the start phase the poll
 * observed (absent for an engine whose start has no download phase).
 */
export interface HealthResult {
  healthy: boolean
  status?: number
  detail?: string
  state?: EngineLaunchState
}

/**
 * DeployOptions tunes a deploy run: `allowRunDeps` is the Play/Run trust gate
 * (the card's "Allow one-click install (sudo)" checkbox). A local deploy that
 * rebuilds the engine and leaves its binary out of the path links it into
 * /usr/local/bin; the gate decides whether that sudo link runs (on) or is
 * written to the card's Logs section for the user to run (off). `autoRebuild`
 * is the card's "Auto Rebuild" checkbox: when false, the engine acquisition
 * steps (the git sync with its fetch, rebase, and conditional rebuild, the
 * docker image pull, and the Strata binary installer) are skipped and the
 * already-present checkout, image, or binary launches as-is. Absent reads as
 * true (the acquisition runs), the rule every guard prices through
 * autoRebuildEnabled. `onLog` is the launch run's
 * log sink: a deploy that runs a mutating command (an image pull, a model
 * download) writes its `$ <command>` line through it before the child spawns,
 * so the launch's live run reads the command first. Absent (a headless
 * launch) and the deploy runs without logging them.
 */
export interface DeployOptions {
  allowRunDeps?: boolean
  autoRebuild?: boolean
  onLog?: CommandLogger
}

/**
 * DeployResult reports whether a build-or-pull succeeded, with a detail for the
 * UI. `handle` is the spawned engine process when the deploy step started one
 * locally: the service reads its accumulated `logs` after the health poll, so
 * the launch result carries the engine's output for the card's Logs section and
 * the log file, and attaches the handle's `onExit` listener to learn of a crash
 * or a pkill. A deploy that starts no process (a compose up) omits it. `logs`
 * is the deploy step's own captured output (the rebuild decision, the build
 * command, and its output) the service prepends to the engine's output, so the
 * card's Logs section shows the build a launch ran. A deploy that runs no
 * rebuild (a docker pull, a compose up) omits it.
 */
export interface DeployResult {
  ok: boolean
  detail?: string
  handle?: ProcessHandle
  logs?: string
}

/**
 * EngineAcquireRequest names the checkout the base process deploy brings up
 * to date: the engine, its directory, the platform entry carrying the fork
 * and the build-command override, the run's options (the trust gate and the
 * log sink), the host OS the plan rendered for (the build steps read the
 * engine's Windows route on a Windows host), and the progress sink the card's
 * button reads (the git sync reports 'download', a rebuild reports 'build').
 */
export interface EngineAcquireRequest {
  engineId: string
  directory: string
  platform?: EnginePlatformConfig
  options?: DeployOptions
  os?: 'linux' | 'windows' | 'macos'
  onProgress?: LaunchProgress
}

/**
 * EngineAcquireResult reports a checkout acquisition: whether it passed, a
 * detail for a failure, and the captured build output (the rebuild decision,
 * the build command, and its output) the base deploy threads onto every
 * later result so the card's Logs section shows the build a launch ran.
 */
export interface EngineAcquireResult {
  ok: boolean
  detail?: string
  buildLogs: string
}

/**
 * EngineAcquirer is the injectable checkout-acquisition collaborator the base
 * process deploy calls when the platform names an engine directory and Auto
 * Rebuild is on. The providers bind it to the git sync: every concrete
 * adapter's constructor defaults its acquire parameter to syncEngineForDeploy
 * (the ENGINE_SOURCES build data stays in the providers), so a registration
 * or a test can inject an alternate acquirer without touching an adapter.
 */
export type EngineAcquirer = (
  host: LifecycleHost,
  request: EngineAcquireRequest,
) => Promise<EngineAcquireResult>

/**
 * BeforeSpawnOptions is what the base hands the beforeSpawn hook: the run's
 * DeployOptions plus the progress sink, so a pre-spawn step (a model
 * download, the chat-template rewrite) logs its commands and reports its
 * phase exactly where the per-adapter deploy bodies reported them before the
 * base dispatcher owned the sequence.
 */
export interface BeforeSpawnOptions extends DeployOptions {
  onProgress?: LaunchProgress
}

/**
 * EngineAdapter is the abstract base one subclass implements per engine. The
 * base owns the lifecycle mechanics as template methods: `deploy` dispatches
 * the plan kind to the process, docker, and compose rules, and the base also
 * holds the health poll, the stop sequence, the children map (`track`,
 * `tracked`, `untrack`), the model-artifact download, the config-file render
 * and write, and the port, build-mode, container-name, health-URL, and
 * launch-signature resolutions. A subclass supplies `id`, `supports`,
 * `parameters`, and `renderLaunch` (plus the optional `modelRef`), and
 * declares its engine data and policy through the protected hooks
 * (`defaultPort`, `defaultBuildMode`, `dockerImage`, `signatureBinary`,
 * `signatureExtras`, `modelArtifacts`, `configFileName`, `configFormat`,
 * `configFileContent`, `stopCommands`, `requiresEngineDirectory`,
 * `launchBinaryInCheckout`) and through the public model-scan data
 * (`modelFileExtensions`, `modelScanExtensions`,
 * `modelScanRepoDirectories`) the Model dropdown scans read. An override
 * of a template method is reserved for
 * a step the shared sequence cannot carry (Strata's binary-install deploy and
 * download-phase health, Basalt's start-phase health map). `deploy` takes the
 * platform config so it clones the fork into the engine directory;
 * `healthCheck` takes poll options so the service prices the poll from the
 * config.
 */
export abstract class EngineAdapter {
  abstract readonly id: string
  abstract readonly supports: { docker: boolean; local: boolean; binary?: boolean }

  /**
   * modelFileExtensions are the model artifact file extensions this engine
   * loads. The hub-cache model scan offers a cached repo whose snapshot
   * holds one of them, and the local-artifact-name rule
   * (isLocalArtifactName) reads a config model key ending in one as a file
   * the user owns rather than a registry key. The default is empty: an
   * engine that recognizes no artifact extension declares none, and the
   * scans offer it nothing its declaration does not name.
   */
  readonly modelFileExtensions: readonly string[] = []

  /**
   * modelScanExtensions are the extensions the flat model-directory scan
   * lists in the Model dropdown: the top-level artifact files the engine
   * serves straight out of the directory. The default is empty, the form
   * for an engine whose models never come from a directory listing (its
   * dropdown offers the defaults list and the hub cache only).
   */
  readonly modelScanExtensions: readonly string[] = []

  /**
   * modelScanRepoDirectories declares the directory form of the flat
   * model-directory scan: the listing offers the top-level Hugging Face
   * repo directories that hold a `.safetensors` weight file (the
   * ModelDirectoryEntry weight marker) instead of files matched against
   * modelScanExtensions. An engine whose server consumes a repo directory
   * (Hyper-Qwen's vLLM) declares true and leaves modelScanExtensions
   * empty; the default false keeps the file form.
   */
  readonly modelScanRepoDirectories: boolean = false

  /**
   * The port the engine binds when the config names none: declared per
   * engine as the port its own serve CLI binds by default.
   */
  protected abstract readonly defaultPort: number

  /**
   * The build mode the engine renders when the config names no mode the
   * engine supports: 'local' (the source build), except for an engine whose
   * documented one-line install is the prebuilt binary (Strata declares
   * 'binary').
   */
  protected readonly defaultBuildMode: BuildMode = 'local'

  abstract parameters(): readonly ParameterSpec[]
  abstract renderLaunch(config: Config, hw: HardwareProfile): LaunchPlan

  /**
   * deploy dispatches the rendered plan to the shared rule for its kind: the
   * docker plan through deployDockerPlan, the compose plan through
   * deployComposePlan, and the process plan through deployProcessPlan. The
   * base owns the whole sequence; an adapter overrides only a build mode the
   * shared rules cannot carry (Strata's binary install) and delegates the
   * rest through super.
   */
  async deploy(
    plan: LaunchPlan,
    platform?: EnginePlatformConfig,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    if (plan.kind === 'docker') {
      return this.deployDockerPlan(plan, onProgress, options)
    }
    if (plan.kind === 'compose') {
      return this.deployComposePlan(plan, platform, onProgress, options)
    }
    return this.deployProcessPlan(plan, platform, onProgress, options)
  }

  /**
   * Optional: the host deps this engine's deploy step needs for a build mode,
   * declared by the adapter that knows its own toolchain. The service asks a
   * registered adapter first and falls back to the provider-registered plan
   * for the engine id when the adapter declares none.
   */
  systemDeps?(buildMode: BuildMode, hw: HardwareProfile): readonly SystemDep[]

  /**
   * Optional: the model the engine serves under a config: the id the engine
   * advertises on its OpenAI endpoint and the display name the registrar
   * publishes. The registrar's model row must match the id the engine serves,
   * so a chat turn routes to the right model. An adapter without per-model
   * data omits it, and the route falls back to the plan's model id.
   */
  modelRef?(config: Config): { id: string; name: string } | undefined

  /**
   * Optional: the model the running engine actually serves, read live from the
   * engine (a terminal query against its model endpoint) rather than derived
   * from the config. An engine that sizes and picks the model itself publishes
   * the served id this returns instead of the config-derived modelRef; it
   * returns undefined when the engine is not up, the answer cannot be read, or
   * the config names a model, and the route falls back to modelRef. The
   * register, save-sync, unregister, and summary paths await it, so it must
   * never reject.
   */
  discoverModel?(config: Config): Promise<{ id: string; name: string } | undefined>

  /**
   * Optional: the request modalities the engine serves under a config, the
   * input types the DSH model row carries. An engine whose vision control is
   * not the plain boolean flag (Strata's on|off|gpu|cpu enum, on by default)
   * declares this so the Image input follows the engine's own vocabulary; an
   * engine that declares none keeps the register step's boolean rule.
   */
  modelInput?(config: Config): string[] | undefined

  /**
   * launchSignature is the launch signature the engine's toArgv/toEnv produce
   * for a config: the command marker signatureBinary names, the port it binds,
   * and the extra fields signatureExtras adds. The service's OS-reserve probe
   * matches running processes against these signatures to detect a foreign
   * local inference the plugin did not launch. An engine whose process leaves
   * no host process declares no signatureBinary marker, this returns
   * undefined, and the reserve falls back to the GPU-usage rule.
   */
  launchSignature(config: Config = {}): EngineLaunchSignature | undefined {
    const binary = this.signatureBinary(config)
    if (binary === undefined) {
      return undefined
    }
    return { binary, port: this.port(config), ...this.signatureExtras(config) }
  }

  /** The LifecycleHost the adapter drives its run, spawn, and fetch steps through. */
  protected readonly host: LifecycleHost

  /**
   * The engine processes this adapter spawned, keyed by planKey: track
   * fills it, tracked reads it, and untrack or the child's own exit empties
   * it.
   */
  protected readonly children: Map<string, ProcessHandle> = new Map()

  /**
   * The checkout acquirer the base process deploy runs when the platform
   * names an engine directory and Auto Rebuild is on; undefined for an
   * adapter that never syncs a checkout (a core fixture, an engine with no
   * git source), whose deploy then skips the acquisition step.
   */
  protected readonly acquire?: EngineAcquirer

  /**
   * requiresEngineDirectory declares an engine whose process launch cannot
   * start without the platform's engine directory: the base deploy reports
   * the engine-directory failure before any acquisition or spawn. Default
   * false (a missing directory only skips the sync step); Strata's
   * source-build wrapper runs from inside the checkout, so it declares true.
   */
  protected readonly requiresEngineDirectory: boolean = false

  /**
   * launchBinaryInCheckout declares an engine whose launch command is a bare
   * name living inside the checkout (Strata's setup.sh / START-HERE.bat:
   * spawn resolves a bare name against the PATH, not the cwd): the shared
   * argv rule joins a bare first token against the engine directory too.
   * Default false keeps the rule of joining only a relative path that
   * carries a separator, the shape whose binaries resolve on the PATH.
   */
  protected readonly launchBinaryInCheckout: boolean = false

  /**
   * EngineAdapter binds the LifecycleHost the adapter drives its deploy,
   * health-check, and stop steps through, the optional checkout acquirer the
   * base process deploy runs for an engine-directory sync, and starts the
   * children map empty. Every subclass supplies its own host: each concrete
   * adapter's constructor defaults its host parameter to the node host and
   * its acquire parameter to the provider git sync and forwards both here,
   * and the test fixtures forward a stub.
   */
  protected constructor(host: LifecycleHost, acquire?: EngineAcquirer) {
    this.host = host
    if (acquire !== undefined) {
      this.acquire = acquire
    }
  }

  /**
   * planKey is the children-map key an adapter tracks a spawned engine
   * process under: the plan's engine id and port, the pair that identifies
   * one running engine. The base class owns the rule, so every adapter
   * tracks and stops the exact process it started.
   */
  protected planKey(plan: LaunchPlan): string {
    return `${plan.engineId}:${plan.port}`
  }

  /**
   * track records a spawned handle for a plan through the shared trackChild
   * rule: the map entry dies with the child, so a later stop never signals
   * a pid a recycled process has taken over.
   */
  protected track(plan: LaunchPlan, handle: ProcessHandle): void {
    trackChild(this.children, this.planKey(plan), handle)
  }

  /**
   * tracked returns the handle recorded for a plan, or undefined when the
   * adapter tracks no live child for it (never spawned, or the child ended).
   */
  protected tracked(plan: LaunchPlan): ProcessHandle | undefined {
    return this.children.get(this.planKey(plan))
  }

  /** untrack drops the entry recorded for a plan once its stop killed the handle. */
  protected untrack(plan: LaunchPlan): void {
    this.children.delete(this.planKey(plan))
  }

  /**
   * port is the port a plan binds: the config's numeric port, or this
   * engine's declared defaultPort when the config carries no number. The
   * base owns the rule, so every adapter renders the same config-or-default
   * read.
   */
  protected port(config: Config): number {
    return typeof config.port === 'number' ? config.port : this.defaultPort
  }

  /**
   * healthUrl is the URL the health poll reads for an engine bound to a
   * port: loopback-only (`127.0.0.1`), never the wildcard interface, with
   * the engine's `/health` endpoint. renderLaunch stamps the result on the
   * plan, so the plan's URL and the poll's URL are one spelling (the rule
   * ten render branches used to carry, drift row 15).
   */
  protected healthUrl(port: number): string {
    return `http://127.0.0.1:${port}/health`
  }

  /**
   * buildMode is the deploy mode a plan renders for: the config's buildMode
   * when it names a mode this engine's supports allows, or this engine's
   * declared defaultBuildMode. The gate reads supports, so a two-mode
   * engine renders the declared default for a mode it lacks (and for any
   * unrecognized value), the rule the deleted per-engine copies spelled.
   */
  protected buildMode(config: Config): BuildMode {
    const mode = config.buildMode
    if ((mode === 'docker' || mode === 'local' || mode === 'binary') && this.supports[mode]) {
      return mode
    }
    return this.defaultBuildMode
  }

  /**
   * dockerImage is the image this engine's docker plans pull and run. The
   * default is undefined, meaning the engine ships no docker image: its
   * docker deploy fails instead of spawning nothing. A docker-capable
   * engine declares its image here and inherits the whole pull-and-start
   * rule from deployDockerPlan.
   */
  protected dockerImage(): string | undefined {
    return undefined
  }

  /**
   * containerName is the docker container a plan names for a port: the
   * `<engineId>-<port>` rule renderLaunch stamps onto the plan, and the
   * base stop signals the plan's name, so the launched container and the
   * container the stop step targets are one spelling (the rule three render
   * bodies used to carry, drift row 17).
   */
  protected containerName(port: number): string {
    return `${this.id}-${port}`
  }

  /**
   * signatureBinary is the command-line marker the reserve probe matches the
   * engine's process on: the resolved buildMode's declared dockerImage (a
   * docker run command line carries the image name), otherwise the engine's
   * declared local marker (the binary name its launch argv runs). The default
   * is undefined on both arms: an engine that declares no marker leaves no
   * matchable host process and launchSignature reports no signature. A
   * docker-capable engine overrides with `super.signatureBinary(config) ??
   * '<marker>'` to inherit the image arm; a local-only or compose engine
   * returns its marker directly.
   */
  protected signatureBinary(config: Config): string | undefined {
    if (this.buildMode(config) === 'docker') {
      return this.dockerImage()
    }
    return undefined
  }

  /**
   * signatureExtras are the engine-specific signature fields the base merge
   * adds beside binary and port: Basalt's portInArgv false (its serve CLI
   * binds the port from the config file, so the matcher never sees the number
   * in the command line) and Hyper-Qwen's envKeys (the toEnv names of the
   * .env its compose file reads). The default adds none.
   */
  protected signatureExtras(_config: Config): Partial<EngineLaunchSignature> {
    return {}
  }

  /**
   * deployDockerPlan starts a docker plan through the shared pull-and-start
   * rule: while the launch's Auto Rebuild flag is on it reports the 'build'
   * progress phase and pulls this engine's dockerImage through auditRun,
   * returning a failed result before any spawn when the pull fails; then it
   * spawns the plan's raw argv and env and tracks the handle. The argv
   * stays raw because `docker` resolves on the PATH. The engine supplies
   * the image through dockerImage; one that declares none gets a failed
   * result, never a silent no-op spawn.
   */
  protected async deployDockerPlan(
    plan: LaunchPlan,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    const image = this.dockerImage()
    if (image === undefined) {
      return { ok: false, detail: `${this.id} ships no docker image` }
    }
    if (autoRebuildEnabled(options?.autoRebuild)) {
      onProgress?.('build')
      const pull = await auditRun(this.host, `docker pull ${image}`, options?.onLog)
      if (!pull.ok) {
        return { ok: false, detail: `docker pull failed: ${pull.detail ?? 'unknown'}` }
      }
    }
    const handle = this.host.spawn(plan.argv ?? [], plan.env ?? {})
    this.track(plan, handle)
    return { ok: true, handle }
  }

  /**
   * deployComposePlan starts a compose plan through the shared up rule: the
   * shared stampComposeArgs rule stamps the platform's docker-tag field onto
   * the plan as the card's compose arguments (the profile the up step
   * selects), so the up line and the card's Logs section agree; the core
   * `formatLaunchCommand` is the single source of the up line, whose Auto
   * Rebuild `--pull` rule starts the already-present image when the flag is
   * off; the run reports the 'build' progress phase only when the rebuild is
   * on, the rule the pull-guarded docker deploy follows; and auditRun logs
   * the `$ <command>` line through the run's log sink before the child
   * spawns. A compose up is a short-lived
   * command, so a successful result carries no tracked handle, and the
   * health poll polls the plan's URL with nothing to ride.
   */
  protected async deployComposePlan(
    plan: LaunchPlan,
    platform?: EnginePlatformConfig,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    stampComposeArgs(plan, platform)
    const autoRebuild = autoRebuildEnabled(options?.autoRebuild)
    const command = formatLaunchCommand(plan, autoRebuild)
    if (command === undefined) {
      return { ok: false, detail: 'compose plan carries no command' }
    }
    if (autoRebuild) {
      onProgress?.('build')
    }
    const up = await auditRun(this.host, command, options?.onLog)
    if (!up.ok) {
      return { ok: false, detail: `compose up failed: ${up.detail ?? 'unknown'}` }
    }
    return { ok: true }
  }

  /**
   * modelArtifacts is the per-model deploy data this engine's process deploy
   * downloads from: the map from the model registry key (the plan's modelId)
   * to the artifact (its repo, artifact file, optional full file list, and
   * advertised model id) that ensureModelDownloads reads. The maps are
   * provider data (each engine's own `*_MODEL_ARTIFACTS`), so the engine
   * supplies its map here and the base never imports the providers. The
   * default is undefined: an engine whose artifact path is resolved from the
   * plan's model file rather than a registry key (Basalt) declares none and
   * drives the shared download steps itself.
   */
  protected modelArtifacts(): Record<string, ModelArtifactRef> | undefined {
    return undefined
  }

  /**
   * modelRefFor renders the modelRef pair for one advertised id: the id the
   * engine serves on its OpenAI endpoint is also the display name the
   * registrar publishes, so id and name carry the same string (the shape the
   * five artifact-lookup and served-name modelRef bodies spelled; an engine
   * whose entry id differs from its display name, like Hyper-Qwen's fixed
   * pair, composes the object itself).
   */
  protected modelRefFor(advertisedId: string): { id: string; name: string } {
    return { id: advertisedId, name: advertisedId }
  }

  /**
   * ensureModelDownloads runs the shared model-artifact download rule once for
   * a process plan: it reads this engine's modelArtifacts() map at the plan's
   * modelId, and an unmapped key is a local artifact file name the user owns
   * (a directory-scanned model) that launches as-is with no download and no
   * host call. A mapped artifact resolves the download target (the hub-cache
   * layout for the default model directory, the flat `--local-dir` target for
   * a user override), builds the one download entry, and short-circuits on
   * the shared presence gate: a model the Get steps already downloaded (the
   * deterministic snapshot, never a bare blobs folder) launches without a
   * re-fetch, so a launch after a Get downloads nothing. Only when a download
   * actually runs does it report the 'download' progress phase (the accurate
   * placement the plan asked every engine to share) and run the gated,
   * audited hf download; a failure returns through the shared detail.
   */
  protected async ensureModelDownloads(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    const artifacts = this.modelArtifacts()
    const modelId = plan.modelId
    const artifact = artifacts !== undefined && modelId !== undefined ? artifacts[modelId] : undefined
    if (artifact === undefined || modelId === undefined) {
      // A plan that names no model key, or one the map does not name, is a
      // local file name (the renderLaunch rule stamps it), not a registry
      // artifact: the file the user already has on disk launches untouched.
      return { ok: true }
    }
    // The hub-cache layout (no --local-dir) applies when the model directory
    // is the plugin default; a user override keeps the flat --local-dir target.
    const { baseDir, useHubCache } = modelDownloadTarget(plan.modelDirectory)
    const entry = modelDownloadEntry(this.id, modelId, artifact)
    // A model the shared Get-steps routine already downloaded is on disk, so
    // the deploy step skips the re-fetch and a launch after a Get does no
    // duplicate download. Presence is the deterministic snapshot the resolved
    // layout holds (modelArtifactPresent), never a bare blobs folder: a cache
    // whose snapshot links are missing re-runs the cheap hf download, which
    // reuses the blobs and writes the links.
    if (modelArtifactPresent(entry, baseDir, useHubCache)) {
      return { ok: true }
    }
    // The 'download' phase is reported only when a download actually runs, so
    // a launch whose artifact is already on disk reports no download step.
    options?.onProgress?.('download')
    return downloadModelArtifact(this.host, entry, baseDir, useHubCache, options?.onLog)
  }

  /**
   * configFileName is the name of the config file this engine's deploy
   * writes, inside the engine's config cache subdirectory: the base composes
   * the landing path (configFilePath), renders the content from the
   * parameter surface (configFileContent), lands it in the process deploy,
   * and renderLaunch stamps the pair onto the plan. The default is
   * undefined: an engine that carries every setting in argv or env declares
   * no file, and the base renders and writes nothing.
   */
  protected configFileName(): string | undefined {
    return undefined
  }

  /**
   * configFormat is the on-disk format configFileContent renders: 'json' for
   * every shipped engine today; an engine whose config file is YAML or a
   * flat .env document declares that format here.
   */
  protected configFormat(): ConfigFileFormat {
    return 'json'
  }

  /**
   * configFilePath is where this engine's config file lands: the shared
   * engineConfigFilePath home composed with the engine id and the declared
   * configFileName, the one home of the path rule. Undefined for an engine
   * that declares no config file name.
   */
  protected configFilePath(): string | undefined {
    const fileName = this.configFileName()
    return fileName === undefined ? undefined : engineConfigFilePath(this.id, fileName)
  }

  /**
   * configFileContent renders this engine's config-file body through the
   * shared configFileFromSpecs renderer over its own parameter surface in
   * the declared configFormat: the specs with a `config` deploy target are
   * the whole render declaration. An engine whose file needs a shape the
   * block map cannot carry (Basalt's versioned envelope) overrides this.
   */
  protected configFileContent(config: Config): string {
    return configFileFromSpecs(this.parameters(), config, this.configFormat())
  }

  /**
   * renderConfigFile composes the plan's `configFile` pair: the declared
   * landing path and the rendered content. renderLaunch stamps the result,
   * and the base process deploy writes it before the spawn. Undefined for
   * an engine that declares no config file name: that declaration is how an
   * engine opts out of config-file support.
   */
  protected renderConfigFile(config: Config): LaunchPlan['configFile'] {
    const path = this.configFilePath()
    if (path === undefined) {
      return undefined
    }
    return { path, content: this.configFileContent(config) }
  }

  /**
   * beforeSpawn runs the engine's pre-spawn steps in the shared process
   * sequence: a model download, a config artifact stamp, a chat-template
   * rewrite. The default passes; the options carry the run's log sink and
   * progress sink, so a step logs its `$ <command>` line and reports its
   * 'download' phase where the deleted per-adapter bodies did. A failed
   * result returns through the build-log wrapper and skips the spawn.
   */
  protected async beforeSpawn(
    _plan: LaunchPlan,
    _options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    return { ok: true }
  }

  /**
   * resolveProcessArgv resolves a process plan's launch argv against the
   * engine directory through the shared resolveLaunchArgv rule: a relative
   * path is joined into an absolute one, and a bare first token joins too
   * only when the engine declares launchBinaryInCheckout.
   */
  protected resolveProcessArgv(plan: LaunchPlan, engineDir: string | undefined): string[] {
    return resolveLaunchArgv(engineDir, plan.argv, {
      joinBareName: this.launchBinaryInCheckout,
    })
  }

  /**
   * deployProcessPlan runs the local-build sequence once for every engine:
   * the requiresEngineDirectory gate, the gated checkout acquisition (the
   * captured build logs wrap every later result through withLogs), the
   * beforeSpawn hook, the plan configFile write, the launch argv resolution
   * stamped onto plan.argv before the spawn (the launch record must name the
   * argv the spawn really ran, the re-link rule), then the tracked spawn.
   */
  protected async deployProcessPlan(
    plan: LaunchPlan,
    platform?: EnginePlatformConfig,
    onProgress?: LaunchProgress,
    options?: DeployOptions,
  ): Promise<DeployResult> {
    const engineDir = platform?.engineDirectory
    if (this.requiresEngineDirectory && engineDir === undefined) {
      // Strata's hard-fail message, kept verbatim: a source build cannot
      // run its OS wrapper without the Get-step checkout.
      return {
        ok: false,
        detail: 'the source build needs an engine directory (the Get step checkout) to run the OS wrapper',
      }
    }
    let buildLogs = ''
    if (engineDir !== undefined && autoRebuildEnabled(options?.autoRebuild)) {
      const acquire = this.acquire
      if (acquire !== undefined) {
        const sync = await acquire(this.host, {
          engineId: this.id,
          directory: engineDir,
          // engineDir is platform?.engineDirectory, so the enclosing
          // engineDir guard has already settled platform: the else arm can
          // never spread.
          ...(platform !== undefined ? { platform } : /* istanbul ignore next */ {}),
          ...(options !== undefined ? { options } : {}),
          // The host OS the plan rendered for: a Windows host reads the
          // engine's Windows build steps (the vcpkg route) when the user
          // carries no build-command override.
          ...(plan.os !== undefined ? { os: plan.os } : {}),
          ...(onProgress !== undefined ? { onProgress } : {}),
        })
        buildLogs = sync.buildLogs
        if (!sync.ok) {
          return { ok: false, detail: sync.detail ?? 'unknown', logs: buildLogs }
        }
      }
    }
    // Drift row 14: the identical build-log wrapper leaves the five adapters
    // and lives here; an engine whose sync captured output rides it onto
    // every later result, ok or failed.
    const withLogs = (result: DeployResult): DeployResult =>
      buildLogs !== '' ? { ...result, logs: buildLogs } : result
    const hookOptions: BeforeSpawnOptions = {
      ...options,
      ...(onProgress !== undefined ? { onProgress } : {}),
    }
    const before = await this.beforeSpawn(plan, hookOptions)
    if (!before.ok) {
      return withLogs(before)
    }
    if (plan.configFile !== undefined) {
      // The base lands the plan's config file here: after beforeSpawn, so a
      // content stamp inside the hook (Basalt's model path) rides into the
      // written bytes, and before the argv resolution and spawn, so the
      // engine's config flag points at a path that exists (Questionnaire
      // answer 3: no adapter calls the write step itself).
      if (this.host.writeFile === undefined) {
        return withLogs({ ok: false, detail: 'the host cannot write the config file' })
      }
      await this.host.writeFile(plan.configFile.path, plan.configFile.content)
    }
    const resolvedArgv = this.resolveProcessArgv(plan, engineDir)
    const originalArgv = plan.argv ?? []
    if (
      resolvedArgv.length !== originalArgv.length ||
      resolvedArgv.some((token, index) => token !== originalArgv[index])
    ) {
      // The launch record reads plan.argv, and the re-link rule matches the
      // record against the live spawn: the stamp keeps them naming the same
      // command (findings 1 and 3).
      plan.argv = resolvedArgv
    }
    const handle = this.host.spawn(resolvedArgv, plan.env ?? {}, engineDir)
    this.track(plan, handle)
    return withLogs({ ok: true, handle })
  }

  /**
   * healthCheck polls the plan's health URL through the shared pollHealth
   * loop until a 200 or the attempt cap, riding the tracked child handle
   * into the poll: a child that exits (a crash, a pkill, a spawn failure)
   * ends the poll at once with the failed result instead of burning the
   * whole cap. This is the default health reading; the override point is an
   * engine whose start has a phase to read from it (Basalt maps the verdict
   * onto the start phase through healthStateFromPoll, Strata reads its
   * download phase from the tracked process output); the poll loop itself is
   * shared.
   */
  async healthCheck(plan: LaunchPlan, options?: HealthCheckOptions): Promise<HealthResult> {
    return pollHealth(this.host, plan, options, this.tracked(plan))
  }

  /**
   * stop runs the shared stop sequence for the plan: the named container's
   * `docker stop` (a docker plan that names one) or the compose plan's
   * `formatComposeDownCommand` line, then the engine's `stopCommands` lines,
   * then the tracked handle's kill with its map entry dropped, or for an
   * untracked plan the pid tail: stopProcessPlan signals the pid a stored
   * launch record stamped, reaching a process this adapter instance did not
   * spawn (an engine a DSH restart re-adopted). The order is binding: a plan
   * that names both a container or compose stack and a re-adopted pid gets
   * both signals, so the stop never returns after its head. An engine adds
   * its own stop lines through `stopCommands`. The optional `log` is the stop
   * run's log sink: every command writes its `$ <command>` line through it
   * before the child runs, so the stop's live run reads the command first; a
   * stop that only signals a tracked handle logs nothing.
   */
  async stop(plan: LaunchPlan, log?: CommandLogger): Promise<void> {
    if (plan.kind === 'docker' && plan.containerName !== undefined) {
      await auditRun(this.host, `docker stop ${plan.containerName}`, log)
    }
    if (plan.kind === 'compose') {
      // The down head is gated on the plan kind, so an engine that never
      // renders a compose plan never runs one, and the stop keeps going to
      // the handle kill or the pid tail below (finding 7's order).
      await auditRun(this.host, formatComposeDownCommand(plan), log)
    }
    for (const command of this.stopCommands(plan)) {
      await auditRun(this.host, command, log)
    }
    const handle = this.tracked(plan)
    if (handle !== undefined) {
      handle.kill()
      this.untrack(plan)
      return
    }
    await stopProcessPlan(this.host, plan, log)
  }

  /**
   * stopCommands returns the engine-specific stop command lines the base stop
   * runs (through auditRun, in order) after the container stop and before the
   * tracked-handle kill or the pid tail. The default is none; an engine whose
   * CLI carries its own stop command declares it here (Strata names
   * `strata launch --stop` for its binary plan).
   */
  protected stopCommands(_plan: LaunchPlan): readonly string[] {
    return []
  }
}
