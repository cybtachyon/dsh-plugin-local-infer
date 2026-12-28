/**
 * Service Definition for the local-inference capability seam (`ctx.localInfer`):
 * the engine, preset, guideline, VramModel, and dep-plan registries plus the
 * orchestration entry points that turn a config and a hardware profile into an
 * estimate, a set of warnings, a dependency plan, a launch, and a registered
 * DSH model.
 *
 * Providers register against the registries; the tool package and the UI call
 * the entry points. Registration is order-independent and a duplicate id is a
 * loud conflict, so hot-reload order never changes routing. `estimate` is
 * built over the core estimator, `guidelines` over the core guideline
 * engine, `deps`, `installString`, and `runInstall` over the core
 * provisioner, `launch` and `stop` over the registered engine adapters,
 * `registerModel` and `removeModel` over the dsh settings seam, and
 * `resolveDefaults` and `fetchPreset` over the core defaults resolver and
 * the mod-search bridge.
 * @module dsh-plugin-local-infer/service
 */

import { execFile, spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Dirent } from 'node:fs'
import { availableParallelism, cpus, homedir, platform, release, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { Context, Service } from '@deepseek-ai/cordis'
// Relative, not the root package subpath: a self-referencing bare specifier
// only resolves when the package sits inside a node_modules tree, so a
// local-path or pnpm-linked install of this repo would fail the import.
import {
  AGENT_DEFAULT_MODEL_NAMESPACE,
  agentDefaultOps,
  agentDefaultPointsAt,
  agentDefaultUnsetOps,
  buildModelEntry,
  commandLogLine,
  detectHardware as detectHardwareFromProbes,
  detectPackageManager,
  evaluateGuidelines,
  estimateVram,
  guardSudoCommand,
  hfChatTemplateCommand,
  hfDatasetsCacheDirectory,
  hfDownloadCommand,
  hfHubCacheDirectory,
  isGpuBusy,
  LLM_PI_AI_NAMESPACE,
  matchLaunchSignature,
  modelGuidelines,
  reLinkRecord,
  computeProviderStatuses,
  modelRowsFrom,
  parseNvidiaSmiGpu,
  parseNvidiaSmiGpuUsage,
  presetFromFetch,
  providerRegistrationOps,
  providerRemovalOps,
  removeModelRow,
  renderInstallString,
  resolveDefaults as resolveDefaultsFromPresets,
  resolveOsReserve,
  runInstall,
  SUDO_PROBE_COMMAND,
  sudoFailureDetail,
} from '../../core/lib/index.js'
import type {
  BuildMode,
  CommandLogger,
  CommandOutcome,
  CommandRunner,
  Config,
  DefaultModel,
  ModelCacheEntry,
  ModelDirectoryEntry,
  EngineAdapter,
  EngineDepPlan,
  EngineLaunchSignature,
  EnginePlatformConfig,
  GpuUsageProbe,
  Guideline,
  GuidelineResult,
  GpuProbe,
  HardwareProfile,
  HardwareProbes,
  InstallResult,
  LaunchPlan,
  ModelRow,
  ParameterSpec,
  Preset,
  PresetSource,
  ProcessExitInfo,
  ProcessHandle,
  ProcessLine,
  ProviderLaunchRecord,
  ProviderRef,
  ProviderStatus,
  ReLinkOutcome,
  RegisterResult,
  ReserveResolution,
  ResolvedDefaults,
  RunningEngineRef,
  SettingsOp,
  SudoGuard,
  SystemDep,
  VramModel,
} from 'dsh-plugin-local-infer/core'
import type {
  DetectOsReserveOptions,
  DownloadModelOptions,
  DownloadResult,
  EngineDeathEvent,
  EstimateResult,
  FetchPresetOptions,
  FetchPresetResult,
  HfCliOptions,
  LaunchOptions,
  LaunchResult,
  LocalInferService,
  ProviderStatusOptions,
  RegisterModelOptions,
  RunInstallOptions,
  RunLogListener,
  RunLogSnapshot,
  SettingsDescribeResult,
  SettingsForms,
  SettingsNamespaceDescriptor,
  SettingsRemoteResponse,
} from './types.ts'
import { RunLogStore, runLogKey } from './run-logs.ts'
import { findLaunchTarget } from './launch-target.ts'

export { RunLogStore, runLogKey, findLaunchTarget }
export type {
  DetectOsReserveOptions,
  DownloadModelOptions,
  DownloadResult,
  EngineDeathEvent,
  EstimateResult,
  FetchPresetOptions,
  FetchPresetResult,
  HfCliOptions,
  LaunchOptions,
  LaunchResult,
  LaunchTargetEntry,
  LocalInferService,
  ProviderStatusOptions,
  RegisterModelOptions,
  RunInstallOptions,
  RunLogAppendEvent,
  RunLogEndEvent,
  RunLogEvent,
  RunLogListener,
  RunLogResetEvent,
  RunLogSnapshot,
  SettingsDescribeResult,
  SettingsForms,
  SettingsNamespaceDescriptor,
} from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    localInfer: LocalInferService
  }
}

/**
 * Local-inference failure. Extends Error with a stable `code`
 * (`LOCAL_INFER_CONFLICT`, `LOCAL_INFER_INVALID_ENGINE`,
 * `LOCAL_INFER_INVALID_MODEL`, `LOCAL_INFER_SETTINGS_UNAVAILABLE`) that
 * callers route on instead of parsing the message.
 */
export class LocalInferError extends Error {
  readonly code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'LocalInferError'
    this.code = code
  }
}

/**
 * The probe timeout. A hung nvidia-smi or docker must not hang the panel, so
 * every probe command is killed after this many milliseconds and read as
 * "not available" instead.
 */
const PROBE_TIMEOUT_MS = 5000

/**
 * The page-fetch deadline the modsearch CLI is told to cap itself with (its
 * --deadline argument, milliseconds as text): the CLI kills its own fetch
 * past this, so the spawned bridge process returns instead of sitting on an
 * unreachable URL.
 */
const MODSEARCH_DEADLINE_ARG = '60000'

/**
 * The adopted-process poll interval. A re-adopted engine (a surviving process
 * with no ChildProcess after a DSH restart) is watched for death through a
 * liveness probe on this cadence: fast enough that a pkill settles the
 * provider's state within seconds, slow enough that a signal-0 send per
 * watched engine is free.
 */
const PROCESS_WATCH_MS = 5000

/**
 * `ctx.localInfer`. Holds the engine, preset, guideline, and VramModel
 * reservations; the registries are read per call so a provider that unloads
 * mid-session stops serving without leaving a stale route behind.
 */
export class LocalInfer extends Service implements LocalInferService {
  private readonly engineRegistry = new Map<string, EngineAdapter>()
  private readonly presetRegistry = new Map<string, Preset>()
  private readonly guidelineRegistry = new Map<string, Guideline>()
  private readonly vramModelRegistry = new Map<string, VramModel>()
  private readonly depPlanRegistry = new Map<string, EngineDepPlan>()
  private readonly platformConfigRegistry = new Map<string, EnginePlatformConfig>()
  // The engine ids this service's launch step started. A plugin-launched
  // engine's footprint is already priced by the estimator, so the OS-reserve
  // resolver keeps its 3 GiB default for it instead of pricing the GPU's
  // used VRAM on top. The set resets on a host restart, which reads as
  // "nothing is plugin-launched" on a fresh start.
  private readonly launchedEngines = new Set<string>()
  // The port-to-model map of the engines this service's launch step started.
  // The provider-status detector matches a running engine's port against it to
  // confirm which model a live engine serves: a port the plugin launched reads
  // as that model, a port it did not launch (a foreign engine) has no entry and
  // reads as "engine running, model unknown". The map resets on a host
  // restart, so a fresh start tracks only the launches it made itself. A full
  // PID cache is a future refinement.
  private readonly launchedModels = new Map<number, { engineId: string; modelId: string }>()
  // The live ports tracked per launched engine (launches and adopted re-links
  // both register). The death handler clears the engine's plugin-launched flag
  // only when its last live port dies, so one provider's engine stopping does
  // not un-flag a second provider's still-running engine on another port.
  private readonly launchedPorts = new Map<string, Set<number>>()
  // The poll watchers for processes adopted from stored launch records: a
  // re-adopted engine has no ChildProcess to listen on after a DSH restart, so
  // a liveness poll stands in for the exit event. Keyed by port; each entry
  // holds the disposer that stops its poll (the std:timer interval on a
  // host that mounts the timer plugin, an unref'd setInterval otherwise).
  private readonly engineWatchers = new Map<number, { pid: number; dispose: () => void }>()
  // The pids whose death this process already watches through a live child
  // handle. A summary re-link that adopts this DSH's own launch record must
  // not stack a poll watcher on top of the handle's close event.
  private readonly handledPids = new Set<number>()
  // The engine keys (engineId:port) whose launch this service is in flight
  // for: the deploy has started and the health poll has not settled. While a
  // key is here the provider-status detector keeps the provider's linked read
  // (running, not unsure), so an engine that sizes its own model (Strata, no
  // model tie) or a launch mid-poll never flashes the "Unable to link" banner.
  // The key clears when the launch settles (a healthy poll, a failed deploy).
  private readonly launchingEngines = new Set<string>()
  // The engine keys (engineId:port) whose stop this service is in flight for:
  // the stop step signalled the engine and the process has not died yet. While
  // a key is here the detector keeps the linked read, so a stop never reads as
  // an unlinked provider for the moment the engine takes to shut down. The key
  // clears when the process dies (the death observer) or the detector sees the
  // process down (a stop of an engine it cannot watch).
  private readonly stoppingEngines = new Set<string>()
  // The route-registered hook for engine process deaths (a crash, a pkill, or
  // a poll-detected death of an adopted process). The observer persists the
  // provider entry's cleared state; a headless profile registers none and the
  // service still settles its own live state.
  private deathObserver: ((event: EngineDeathEvent) => void) | undefined
  // The run-registered hooks for sudo commands the guard found waiting for a
  // password on the CLI, one slot per run key (the runLogKey rule every run
  // path shares). A guarded command announces through notifySudoNeeded to
  // every registered observer (one CLI password wait blocks every plugin
  // run), so concurrent runs keep their own note routing and a settle
  // clears only its own slot. A headless profile registers none and the
  // guard still announces internally and caps the wait.
  private readonly sudoObservers = new Map<string, (command: string) => void>()
  // The shared per-run live log hub every provider process writes its output
  // to, keyed by the runLogKey rule so the run paths and the streaming logs
  // route predict one key per provider.
  private readonly runLogs = new RunLogStore()

  constructor(ctx: Context) {
    super(ctx, 'localInfer')
  }

  registerEngine(adapter: EngineAdapter): () => void {
    const id = adapter.id
    if (id.trim() === '') {
      throw new LocalInferError('an engine adapter id must be a non-empty string', 'LOCAL_INFER_INVALID_ENGINE')
    }
    if (this.engineRegistry.has(id)) {
      throw new LocalInferError(`an engine adapter with id "${id}" is already registered`, 'LOCAL_INFER_CONFLICT')
    }

    const dispose = this.ctx.effect(function* (this: LocalInfer) {
      this.engineRegistry.set(id, adapter)
      yield () => {
        this.engineRegistry.delete(id)
      }
    }.bind(this), 'localInfer.registerEngine()')
    // ctx.effect's disposer returns Promise<void>; the registry disposer is a
    // synchronous fire-and-forget, so discard the (always-resolved) promise.
    return () => void dispose()
  }

  registerPreset(preset: Preset): () => void {
    const key = presetKey(preset)
    if (this.presetRegistry.has(key)) {
      throw new LocalInferError(`a preset for "${key}" is already registered`, 'LOCAL_INFER_CONFLICT')
    }

    const dispose = this.ctx.effect(function* (this: LocalInfer) {
      this.presetRegistry.set(key, preset)
      yield () => {
        this.presetRegistry.delete(key)
      }
    }.bind(this), 'localInfer.registerPreset()')
    return () => void dispose()
  }

  registerGuideline(guideline: Guideline): () => void {
    if (this.guidelineRegistry.has(guideline.id)) {
      throw new LocalInferError(`a guideline with id "${guideline.id}" is already registered`, 'LOCAL_INFER_CONFLICT')
    }

    const dispose = this.ctx.effect(function* (this: LocalInfer) {
      this.guidelineRegistry.set(guideline.id, guideline)
      yield () => {
        this.guidelineRegistry.delete(guideline.id)
      }
    }.bind(this), 'localInfer.registerGuideline()')
    return () => void dispose()
  }

  registerVramModel(model: VramModel): () => void {
    const id = model.id
    if (id.trim() === '') {
      throw new LocalInferError('a VramModel id must be a non-empty string', 'LOCAL_INFER_INVALID_MODEL')
    }
    if (this.vramModelRegistry.has(id)) {
      throw new LocalInferError(`a VramModel with id "${id}" is already registered`, 'LOCAL_INFER_CONFLICT')
    }

    const dispose = this.ctx.effect(function* (this: LocalInfer) {
      this.vramModelRegistry.set(id, model)
      yield () => {
        this.vramModelRegistry.delete(id)
      }
    }.bind(this), 'localInfer.registerVramModel()')
    return () => void dispose()
  }

  registeredEngines(): readonly EngineAdapter[] {
    return [...this.engineRegistry.values()]
  }

  registeredPresets(): readonly Preset[] {
    return [...this.presetRegistry.values()]
  }

  registeredGuidelines(): readonly Guideline[] {
    return [...this.guidelineRegistry.values()]
  }

  registeredVramModels(): readonly VramModel[] {
    return [...this.vramModelRegistry.values()]
  }

  /**
   * registerDepPlan reserves the per-engine dep plan (the per-OS SystemDep
   * records the providers derive from the engine OS profiles). The deps entry
   * point asks a registered adapter's systemDeps first and falls back to this
   * plan for the engine id, so an adapter that declares its own toolchain
   * wins.
   */
  registerDepPlan(engineId: string, plan: EngineDepPlan): () => void {
    if (engineId.trim() === '') {
      throw new LocalInferError('a dep plan engine id must be a non-empty string', 'LOCAL_INFER_INVALID_ENGINE')
    }
    if (this.depPlanRegistry.has(engineId)) {
      throw new LocalInferError(`a dep plan for engine "${engineId}" is already registered`, 'LOCAL_INFER_CONFLICT')
    }

    const dispose = this.ctx.effect(function* (this: LocalInfer) {
      this.depPlanRegistry.set(engineId, plan)
      yield () => {
        this.depPlanRegistry.delete(engineId)
      }
    }.bind(this), 'localInfer.registerDepPlan()')
    return () => void dispose()
  }

  registeredDepPlans(): ReadonlyMap<string, EngineDepPlan> {
    return this.depPlanRegistry
  }

  /**
   * launchedEngineIds lists the engine ids this service's launch step
   * started and has not stopped. The OS-reserve resolver reads the list to
   * keep the 3 GiB default for a plugin-launched engine, whose footprint the
   * estimator already prices.
   */
  launchedEngineIds(): readonly string[] {
    return [...this.launchedEngines]
  }

  /**
   * registerEnginePlatformConfig stores the per-engine platform config (the
   * Engine Directory and Engine Fork the user adds for a specific engine). The
   * launch and deploy steps resolve it against the global modelDirectory to
   * produce the clone/build/download plan. A duplicate id replaces the stored
   * config, because a user editing the fields for an engine re-saves the whole
   * config rather than reserving a second slot.
   */
  registerEnginePlatformConfig(config: EnginePlatformConfig): () => void {
    const id = config.engineId
    if (id.trim() === '') {
      throw new LocalInferError(
        'an engine platform config id must be a non-empty string',
        'LOCAL_INFER_INVALID_ENGINE',
      )
    }
    this.platformConfigRegistry.set(id, config)
    return () => {
      this.platformConfigRegistry.delete(id)
    }
  }

  /**
   * enginePlatformConfig reads the stored platform config for an engine id, or
   * undefined when none is stored, which the deploy step reads as "use the
   * adapter's default source and a managed cache directory".
   */
  enginePlatformConfig(engineId: string): EnginePlatformConfig | undefined {
    return this.platformConfigRegistry.get(engineId)
  }

  /**
   * estimate prices a config against the resolved VramModel and the detected
   * hardware. The OS reserve resolves dynamically (the resolution order:
   * explicit config value, then the plugin-launched / foreign-process /
   * GPU-usage probes), so the meter, the verdict, and the DSH contextWindow
   * all price the same usable budget. The result carries the reserve's
   * source, so the meter's readout names where the number came from.
   */
  async estimate(config: Config, hw: HardwareProfile, engineId?: string): Promise<EstimateResult> {
    const model = this.resolveVramModel(config)
    const reserve = await this.resolveReserveFor(config, engineId)
    const estimate = estimateVram(model, config, hw, undefined, { osReserveMiB: reserve.reserveMiB })
    return {
      breakdown: estimate.breakdown,
      verdict: estimate.verdict,
      source: estimate.source,
      reserveSource: reserve.source,
    }
  }

  /**
   * detectHardware runs the host probes (nvidia-smi, docker, WSL2, OS, CPU,
   * RAM) and turns their results into the HardwareProfile every relationship
   * consumes. A probe that fails or times out degrades to "not available"
   * for that capability, so detection never throws on a bare host.
   */
  async detectHardware(): Promise<HardwareProfile> {
    const probes = await runHardwareProbes()
    return detectHardwareFromProbes(probes)
  }

  /**
   * detectOsReserve runs the OS-reserve probes and resolves the
   * reserve: the plugin-launched check against this service's launched
   * engines, the process-signature match of the running process table
   * against every registered adapter's launch signature (the engine binary
   * or docker image, the port, the env keys), and the GPU-usage reading.
   * The resolution order is the core resolver's: a plugin-launched engine
   * keeps the 3 GiB default, a detected foreign engine raises the reserve to
   * the GPU's used VRAM, and the 75%-usage fallback raises it further when
   * no process signature matched. The options inject the probe results, so
   * a test prices a busy card without a live nvidia-smi or ps.
   */
  async detectOsReserve(
    config?: Config,
    options?: DetectOsReserveOptions,
  ): Promise<ReserveResolution> {
    const engineId = options?.engineId
    const pluginLaunched = engineId !== undefined && this.launchedEngines.has(engineId)
    const signatures = this.collectLaunchSignatures(config)
    let foreignProcess = false
    if (!pluginLaunched) {
      const processes =
        options?.processes !== undefined
          ? options.processes
          : await probeProcesses(signatures.map(signature => signature.binary))
      for (const signature of signatures) {
        if (processes.some(line => matchLaunchSignature(line, signature))) {
          foreignProcess = true
          break
        }
      }
    }
    const gpuUsage = options?.gpuUsage !== undefined ? options.gpuUsage : await probeGpuUsage()
    return resolveOsReserve({ pluginLaunched, foreignProcess, gpuUsage })
  }

  /**
   * providerStatuses resolves the running-state the card paints each saved
   * provider's status dot from. It prices each provider's own launch signature
   * through the registered adapter (the build mode's binary, the port the
   * provider's config binds, the env keys), so an engine the plugin launched
   * on a non-default port matches its config instead of reading forever as a
   * process no signature covers, and ties the matched port to the model the
   * plugin launched it with (the launched-models map). A pid tied to one
   * model is excluded from every other provider's match, so a second config
   * of the same engine on the same port does not inherit the live engine's
   * match. The GPU-usage reading
   * feeds the busy-card rule. The answer is the core resolver's: a busy card
   * or no engine running reads as unsure for every provider, an engine the
   * detector saw but could not tie to a model reads as unsure for its configs
   * and stopped for the rest, and a confirmed engine-plus-model reads as
   * running. The options inject the probe results, so a test prices a busy
   * card or a foreign engine without a live nvidia-smi or ps.
   */
  async providerStatuses(
    providers: readonly ProviderRef[],
    options?: ProviderStatusOptions,
  ): Promise<Record<string, ProviderStatus>> {
    const signatures: (EngineLaunchSignature | undefined)[] = providers.map((provider) => {
      const adapter = this.engineRegistry.get(provider.engine)
      return adapter?.launchSignature(provider.config ?? {})
    })
    const markers: string[] = []
    for (const signature of signatures) {
      if (signature !== undefined && !markers.includes(signature.binary)) {
        markers.push(signature.binary)
      }
    }
    const processes =
      options?.processes !== undefined ? options.processes : await probeProcesses(markers)
    const running: RunningEngineRef[] = []
    // A process the launched-models map ties to a model is one provider's
    // engine, not every provider that shares its (binary, port) signature:
    // two saved configs of one engine on one port are alternative configs of
    // a single process, and only the tied model is live. The tied pid is
    // therefore excluded from every other provider's probe match, so a
    // second config of the same engine reads from the card state (stopped
    // on a quiet card) instead of inheriting the first provider's match and
    // reading unsure. An untied match (a foreign engine the plugin never
    // launched) stays visible to every provider, so all of them read unsure.
    // The ownership test is order-free: the tie names the model, so the
    // provider naming that model (or no model) owns the pid, whoever prices
    // first. The linked-pid set is built from every provider's signature, so
    // a provider later in the list never claims a pid an earlier one owned.
    const linkedPids = new Set<number>()
    for (const [index, provider] of providers.entries()) {
      const signature = signatures[index]
      if (signature?.port === undefined) continue
      const launched = this.launchedModels.get(signature.port)
      if (launched === undefined || launched.engineId !== provider.engine) continue
      for (const line of processes) {
        if (matchLaunchSignature(line, signature)) linkedPids.add(line.pid)
      }
    }
    for (const [index, provider] of providers.entries()) {
      const signature = signatures[index]
      if (signature === undefined) continue
      const ownsLinkedPid = (line: { pid: number }): boolean => {
        if (!linkedPids.has(line.pid) || signature.port === undefined) return true
        const launched = this.launchedModels.get(signature.port)
        return (
          launched !== undefined &&
          launched.engineId === provider.engine &&
          (provider.model === undefined || provider.model === '' || launched.modelId === provider.model)
        )
      }
      const match = processes.find(
        (line) => matchLaunchSignature(line, signature) && ownsLinkedPid(line),
      )
      if (match === undefined) continue
      const entry: RunningEngineRef = { engineId: provider.engine }
      if (signature.port !== undefined) {
        entry.port = signature.port
        const launched = this.launchedModels.get(signature.port)
        if (launched !== undefined && launched.engineId === provider.engine) {
          entry.modelId = launched.modelId
        }
      }
      running.push(entry)
    }
    const gpuUsage = options?.gpuUsage !== undefined ? options.gpuUsage : await probeGpuUsage()
    // The provider's resolved port rides into the resolver so two configs of
    // one engine on different ports confirm only against the engine running
    // on their own port.
    const priced = providers.map((provider, index) => {
      const port = signatures[index]?.port
      return port !== undefined ? { ...provider, port } : provider
    })
    const statuses = computeProviderStatuses({ providers: priced, running, gpuBusy: isGpuBusy(gpuUsage) })
    // The in-flight launch and stop state machine: a provider the launch or
    // stop step is in flight for keeps its linked read (running, not unsure)
    // while the engine process is still up, so neither a stop (the record is
    // cleared but the process is still shutting down) nor a launch (an engine
    // that sizes its own model carries no model tie) flashes the "Unable to
    // link" banner. A stopped provider whose process is down reads as stopped,
    // and the stopping flag clears with it, so a stop of an engine the service
    // cannot watch (no death event) never leaves a stale flag behind.
    for (const provider of priced) {
      const key = this.engineKey(provider.engine, provider.port)
      const launching = this.launchingEngines.has(key)
      const stopping = this.stoppingEngines.has(key)
      if (!launching && !stopping) continue
      if (statuses[provider.id] === 'unsure') {
        statuses[provider.id] = 'running'
      } else if (stopping) {
        this.stoppingEngines.delete(key)
      }
    }
    return statuses
  }

  /**
   * unsureBannerKillCommands returns the stop commands for the engine
   * processes the detector saw holding VRAM, for the "unsure" banner the card
   * shows when no provider is confirmed running but at least one reads as
   * unsure. A process is included when its command line carries an engine
   * binary marker and the card's VRAM usage is above 30% of the total (the
   * threshold below which a foreign engine is not considered to be holding
   * the card). The command form switches on the host OS: one
   * `Stop-Process -Id <pid>` per matching process on Windows (the PowerShell
   * cmdlet the banner's text area runs), one `kill <pid>` on Linux and macOS,
   * in pid order. An empty list means no matching process was seen, so the
   * banner's text area renders empty.
   */
  async unsureBannerKillCommands(
    options?: { processes?: ProcessLine[]; gpuUsage?: GpuUsageProbe | null },
  ): Promise<string[]> {
    const markers: string[] = []
    for (const adapter of this.engineRegistry.values()) {
      const signature = adapter.launchSignature()
      if (signature !== undefined) markers.push(signature.binary)
    }
    const processes =
      options?.processes !== undefined ? options.processes : await probeProcesses(markers)
    const gpuUsage = options?.gpuUsage !== undefined ? options.gpuUsage : await probeGpuUsage()
    // The 30% threshold: below it the card is not busy enough to attribute
    // to a foreign engine, so no kill command is offered.
    if (
      gpuUsage === null ||
      gpuUsage === undefined ||
      gpuUsage.totalMiB <= 0 ||
      gpuUsage.usedMiB / gpuUsage.totalMiB < 0.3
    ) {
      return []
    }
    // The stop command form follows the host OS: Stop-Process on Windows,
    // kill on Linux and macOS.
    const isWindows = platform() === 'win32'
    const commands: string[] = []
    for (const line of processes) {
      if (markers.some((marker) => line.command.includes(marker))) {
        commands.push(isWindows ? `Stop-Process -Id ${line.pid}` : `kill ${line.pid}`)
      }
    }
    return commands
  }

  /**
   * guidelines runs the full guideline engine over a config and a hardware
   * profile: the registered named guidelines, every per-spec hardware
   * constraint of the registered engines, and the model-aware rules that
   * price against the resolved VramModel (the estimator-backed "exceeds
   * usable VRAM" and "spec needs draft weights" rules). The result list is
   * the single source the UI banner and the inline red warnings render from.
   */
  async guidelines(config: Config, hw: HardwareProfile, engineId?: string): Promise<GuidelineResult[]> {
    const results = evaluateGuidelines(
      this.registeredGuidelines(),
      this.collectSpecs(),
      config,
      hw,
    )
    const model = this.resolveVramModel(config)
    if (model !== undefined) {
      // The model-aware rules price the same usable budget the estimate
      // does, so the red "exceeds VRAM" warning and the meter verdict agree.
      const reserve = await this.resolveReserveFor(config, engineId)
      for (const result of modelGuidelines(model, config, hw, { osReserveMiB: reserve.reserveMiB })) {
        results.push(result)
      }
    }
    return results
  }

  /**
   * deps resolves the host deps an engine's deploy step needs for a build
   * mode. A registered adapter that declares systemDeps wins; the provider-
   * registered plan for the engine id is the fallback, and an engine with
   * neither plans an empty list (nothing to install, the gate passes). Every
   * mode's plan entry is per-OS: a host reads its own OS entry (a Windows
   * host the winget route the engine's Windows profile declares), and an OS
   * with no entry (macOS) reads the linux entry, so the System dependencies
   * section shows the right commands for the host.
   */
  async deps(engineId: string, buildMode: BuildMode, hw: HardwareProfile): Promise<readonly SystemDep[]> {
    const adapter = this.engineRegistry.get(engineId)
    if (adapter !== undefined && typeof adapter.systemDeps === 'function') {
      return adapter.systemDeps(buildMode, hw)
    }
    const plan = this.depPlanRegistry.get(engineId)
    if (plan === undefined) return []
    // One resolution rule for every mode: own OS entry, else the linux entry
    // (the macOS fallback), else nothing to install.
    const perOs = plan[buildMode]
    return perOs?.[hw.os] ?? perOs?.linux ?? []
  }

  /**
   * installString renders the copy/paste block for the resolved dep plan,
   * keyed to the detected package manager, with the by-hand note for a dep
   * the manager has no commands for.
   */
  async installString(engineId: string, buildMode: BuildMode, hw: HardwareProfile): Promise<string> {
    const deps = await this.deps(engineId, buildMode, hw)
    return renderInstallString(deps, hw)
  }

  /**
   * runInstall is the Play/Run path: it runs the resolved dep plan's commands
   * through the guarded shell runner and re-probes each dep. The runner
   * captures the per-command exit, so a failure names the command that broke,
   * and a declared-sudo command whose probe finds no cached credentials
   * announces the CLI prompt through the sudo observer and fails at the
   * sudo deadline. options.onLog is the install run's log sink: the command
   * line reaches it as a `$ <command>` line before the guarded runner spawns
   * the child (and before the sudo guard's probe announces), so the run text
   * carries the command ahead of the per-dep results. options.runner injects
   * the command runner so a test reads the command lines without a real shell.
   */
  async runInstall(
    engineId: string,
    buildMode: BuildMode,
    hw: HardwareProfile,
    options?: RunInstallOptions,
  ): Promise<InstallResult> {
    const deps = await this.deps(engineId, buildMode, hw)
    // The guarded runner is built per call so every sudo announcement
    // reaches the observers registered when this call runs.
    const runner = options?.runner ?? guardedShellRunner((command) => this.notifySudoNeeded(command))
    // The audit wrapper logs each command the core provisioner actually runs
    // (a satisfied dep never runs, so it never logs) before delegating to the
    // runner. Keeping the wrapper here leaves the core provisioner pure.
    const loggedRunner: CommandRunner = (command, runOptions) => {
      options?.onLog?.(commandLogLine(command))
      return runner(command, runOptions)
    }
    return runInstall(deps, hw, loggedRunner)
  }

  /**
   * launch is the lifecycle entry point: it resolves the adapter that rendered
   * the plan (by the plan's engineId), runs the adapter's deploy step (build
   * or pull, download the model, start the engine) with the stored platform
   * config, then polls the health URL until the engine reports 200. A deploy
   * failure or a health timeout reads as not-healthy with the detail, so the
   * UI shows the broken step rather than a blank panel.
   */
  async launch(plan: LaunchPlan, options?: LaunchOptions): Promise<LaunchResult> {
    const adapter = this.engineRegistry.get(plan.engineId)
    if (adapter === undefined) {
      throw new LocalInferError(
        `no engine adapter is registered for "${plan.engineId}"`,
        'LOCAL_INFER_INVALID_ENGINE',
      )
    }
    const platform = this.platformConfigRegistry.get(plan.engineId)
    // The deploy step reports its download and build sub-steps through the
    // progress sink, so the card's button reads the phase that is running.
    const onProgress = options?.onProgress
    // The trust gate and the auto-rebuild flag ride into the deploy step,
    // which reads them to decide whether a rebuild's missing-binary symlink
    // runs (gate on) or is written to the card's Logs section (off), and
    // whether the git sync (fetch, rebase, rebuild) runs at all.
    // exactOptionalPropertyTypes: only pass the option object when a key is
    // present.
    const hasDeployOptions =
      options?.allowRunDeps !== undefined ||
      options?.autoRebuild !== undefined ||
      options?.onLog !== undefined
    const deployOptions = hasDeployOptions
      ? {
          ...(options?.allowRunDeps !== undefined ? { allowRunDeps: options.allowRunDeps } : {}),
          ...(options?.autoRebuild !== undefined ? { autoRebuild: options.autoRebuild } : {}),
          ...(options?.onLog !== undefined ? { onLog: options.onLog } : {}),
        }
      : undefined
    // The in-flight launch flag: the provider-status detector keeps this
    // provider's linked read while the deploy and health poll run, so an engine
    // that sizes its own model (no model tie) never flashes "Unable to link".
    const launchKey = this.engineKey(plan.engineId, plan.port)
    this.launchingEngines.add(launchKey)
    const deployResult = await adapter.deploy(plan, platform, onProgress, deployOptions)
    if (!deployResult.ok) {
      // A failed deploy settles the launch: clear the in-flight flag so the
      // provider reads from the process state (stopped), not a stuck launch.
      this.launchingEngines.delete(launchKey)
      // exactOptionalPropertyTypes: only write the detail key when it is present.
      const result: LaunchResult = { plan, healthy: false }
      if (deployResult.detail !== undefined) {
        result.detail = deployResult.detail
      }
      // A failed deploy still carries the build decision and output it captured,
      // so the card's Logs section shows the step that broke.
      if (deployResult.logs !== undefined && deployResult.logs !== '') {
        result.logs = deployResult.logs
      }
      return result
    }
    // A successful deploy means the engine process is running, so the
    // OS-reserve resolver keeps the 3 GiB default for it: its footprint is
    // already priced by the estimator, and pricing the GPU's used VRAM on
    // top would double-count.
    this.launchedEngines.add(plan.engineId)
    if (plan.port !== undefined) {
      // A fresh launch on a port replaces any adopted-process watcher left
      // over from the engine this launch displaced on that port.
      this.stopEngineWatcher(plan.port)
      const ports = this.launchedPorts.get(plan.engineId) ?? new Set<number>()
      ports.add(plan.port)
      this.launchedPorts.set(plan.engineId, ports)
    }
    // The provider-status detector ties a running engine's port to the model
    // the plugin launched it with, so a live engine the plugin started reads
    // as that model (green) rather than "engine running, model unknown".
    if (plan.modelId !== undefined && plan.port !== undefined) {
      this.launchedModels.set(plan.port, { engineId: plan.engineId, modelId: plan.modelId })
    }
    // The exit watch attaches before the health poll, so an engine that
    // crashes mid-startup (or is pkill'd during the poll) settles the live
    // state and reaches the death observer instead of leaving the port tied
    // to a model that is no longer serving.
    if (deployResult.handle !== undefined) {
      this.watchLaunchedHandle(deployResult.handle, plan)
    }
    // The health poll is the launch phase: the rebuild (download, build) is
    // done and the engine process is up, so the card's button reads
    // "Launching..." while it waits for the engine to report ready.
    onProgress?.('launch')
    const health = await adapter.healthCheck(plan, options)
    // The launch has settled (a healthy poll, a failed one, or a download that
    // the card re-polls): clear the in-flight flag so the provider reads from
    // the model tie (a healthy launch) or the process state (a failed one).
    this.launchingEngines.delete(launchKey)
    const launchResult: LaunchResult = { plan, healthy: health.healthy }
    if (health.detail !== undefined) {
      launchResult.detail = health.detail
    }
    // The start phase the poll observed (downloading, starting, ready, failed)
    // rides the result so the card reads a long model download as in progress
    // instead of a broken launch.
    if (health.state !== undefined) {
      launchResult.state = health.state
    }
    // The launch record the route persists for the provider config entry: the
    // engine's pid and the DSH process pid that launched it. The parent pid is
    // only written when the host process identifies as DSH, so a non-DSH host
    // never claims an engine it did not launch (the re-link rule reads a
    // missing parent as foreign after a restart).
    const handlePid = deployResult.handle?.pid
    if (handlePid !== undefined && handlePid > 0) {
      launchResult.pid = handlePid
      if (dshProcessIdentifies(process.pid)) {
        launchResult.parentPid = process.pid
      }
    }
    // Read the engine's captured output after the health poll, so the result
    // carries the log lines the engine printed while it came up. The deploy
    // step's own captured output (the rebuild decision, the build command, and
    // its output) is kept separate in buildLogs, so the route orders the launch
    // command after a build (or a direct launch) and before the engine output.
    const buildLogs = deployResult.logs ?? ''
    const handleLogs = deployResult.handle?.logs ?? ''
    if (buildLogs !== '') {
      launchResult.buildLogs = buildLogs
    }
    if (handleLogs !== '') {
      launchResult.logs = handleLogs
    }
    return launchResult
  }

  /**
   * reLinkProviders re-links the engines a previous DSH process started for
   * the stored provider config entries, so a DSH restart re-adopts a
   * surviving engine instead of reading it as a foreign process. Each record
   * is priced by the core re-link rule: the engine pid must be alive and its
   * command line must still carry the record's launch arguments, and the
   * record's parent pid must be the current DSH pid or a previous DSH pid
   * that is no longer running (a live previous pid is a DSH clone that owns
   * the engine, and an unknown parent is a user-launched engine). An adopted
   * engine is re-marked plugin-launched (the OS-reserve default) and tied to
   * its model (the provider-status detector's green dot); a dead engine
   * reads as dead, so the caller clears the record and a recycled pid cannot
   * re-link. The options inject the process probes, so a test prices a live
   * or dead engine without a live process table.
   */
  async reLinkProviders(
    entries: readonly { id: string; record: ProviderLaunchRecord }[],
    options?: {
      processAlive?: (pid: number) => boolean
      commandLine?: (pid: number) => string | undefined
    },
  ): Promise<Record<string, ReLinkOutcome>> {
    const processAlive = options?.processAlive ?? isProcessAlive
    const commandLine = options?.commandLine ?? readProcessCommandLine
    const outcomes: Record<string, ReLinkOutcome> = {}
    for (const entry of entries) {
      const outcome = reLinkRecord({
        record: entry.record,
        currentDshPid: process.pid,
        processAlive,
        commandLine,
      })
      outcomes[entry.id] = outcome
      if (outcome === 'adopted') {
        // The re-adopted engine is plugin-launched again, so the OS-reserve
        // resolver keeps its 3 GiB default and the provider-status detector
        // ties its port to the model the record names.
        this.launchedEngines.add(entry.record.engineId)
        if (entry.record.port !== undefined) {
          const ports = this.launchedPorts.get(entry.record.engineId) ?? new Set<number>()
          ports.add(entry.record.port)
          this.launchedPorts.set(entry.record.engineId, ports)
          if (entry.record.modelId !== undefined) {
            this.launchedModels.set(entry.record.port, {
              engineId: entry.record.engineId,
              modelId: entry.record.modelId,
            })
          }
          // Re-attach the exit watch the restart dropped: the adopted child
          // has no ChildProcess to listen on, so the poll stands in and the
          // death settles the state the same way a live child's close event
          // does. A repeat summary call keeps the existing watcher.
          this.watchAdoptedEngine(entry.record, processAlive)
        }
      }
    }
    return outcomes
  }

  /**
   * setEngineDeathObserver registers the route's hook for engine process
   * deaths: a crash or pkill seen through a launched handle's exit event, or a
   * poll-detected death of a process adopted from a stored launch record. The
   * observer persists the provider entry's cleared state so the card reads the
   * provider stopped instead of carrying a stale record. Passing undefined
   * clears it, which the route's effect does on dispose.
   */
  setEngineDeathObserver(observer: ((event: EngineDeathEvent) => void) | undefined): void {
    this.deathObserver = observer
  }

  /**
   * registerSudoObserver reserves `key`'s slot (the runLogKey rule every run
   * path shares) for one run's hook for commands the sudo guard found
   * waiting for a password on the launching CLI: the observer lands core's
   * SUDO_CLI_NOTE line while the command waits. Registering a key that is
   * taken replaces the old hook (a re-launch under the same key owns the
   * note), and the disposer removes only its own hook, so a stale run's
   * settle never clears a live one's routing. The run calls the disposer in
   * a finally.
   */
  registerSudoObserver(key: string, observer: (command: string) => void): () => void {
    this.sudoObservers.set(key, observer)
    return () => {
      if (this.sudoObservers.get(key) === observer) {
        this.sudoObservers.delete(key)
      }
    }
  }

  /**
   * notifySudoNeeded announces one guarded command to every registered sudo
   * observer (the shared CLI password wait can block any run, and the
   * announce seam does not name the run that triggered it). A throwing
   * observer is isolated per announce: the note is a log courtesy, and a
   * broken route must not fail the install that is already racing the sudo
   * deadline. Published on the service surface so a command runner outside
   * this package (the providers' lifecycle host) reports through the same
   * seam.
   */
  notifySudoNeeded(command: string): void {
    for (const observer of [...this.sudoObservers.values()]) {
      try {
        observer(command)
      } catch {
        // The sudo deadline still settles a passwordless wait.
      }
    }
  }

  /**
   * beginRun starts one provider process's live run-log run under the key
   * runLogKey names: the buffer resets to the seed separator line, the
   * running flag goes true, the seq restarts, and subscribers get the reset
   * notice a mid-run attached reader needs to replace its display.
   */
  beginRun(key: string, seed: string): void {
    this.runLogs.begin(key, seed)
  }

  /**
   * appendRunLog appends one chunk to the key's live log (tail-capped to
   * LOG_TAIL_BYTES) and notifies subscribers. Appending with no open run
   * opens one lazily without a seed, so a late note (an engine-death line)
   * still lands.
   */
  appendRunLog(key: string, text: string): void {
    this.runLogs.append(key, text)
  }

  /**
   * readRunLog answers the key's catch-up snapshot: the seq reached, the
   * bounded tail text, and the running flag, the data a mid-run page
   * refresh or a late-opened Logs pane renders from.
   */
  readRunLog(key: string): RunLogSnapshot {
    return this.runLogs.read(key)
  }

  /**
   * subscribeRunLog registers a listener for the key's run-log events and
   * returns the disposer (the route calls it when its stream closes).
   * Listeners are independent per connection; none can block a writer.
   */
  subscribeRunLog(key: string, listener: RunLogListener): () => void {
    return this.runLogs.subscribe(key, listener)
  }

  /**
   * endRun settles the key's run: the running flag clears and subscribers
   * get the end event. The text stays readable until the next beginRun, so
   * a late Logs pane still shows the finished run.
   */
  endRun(key: string): void {
    this.runLogs.end(key)
  }

  /**
   * watchLaunchedHandle ties a launched child's one-shot exit to the live
   * state: the host's close/error event (a crash, a pkill, or the stop kill)
   * reports through observeEngineDeath. A handle whose host cannot watch (no
   * onExit, a stub) is left to the re-link rule to price after a restart.
   */
  private watchLaunchedHandle(handle: ProcessHandle, plan: LaunchPlan): void {
    if (typeof handle.onExit !== 'function') return
    if (handle.pid > 0) {
      this.handledPids.add(handle.pid)
    }
    handle.onExit((exit: ProcessExitInfo) => {
      this.handledPids.delete(handle.pid)
      this.observeEngineDeath({
        engineId: plan.engineId,
        ...(plan.port !== undefined ? { port: plan.port } : {}),
        ...(plan.modelId !== undefined ? { modelId: plan.modelId } : {}),
        ...(handle.pid > 0 ? { pid: handle.pid } : {}),
        code: exit.code,
        signal: exit.signal,
        ...(exit.error !== undefined ? { detail: exit.error } : {}),
      })
    })
  }

  /**
   * watchAdoptedEngine re-attaches the exit watch for a process this DSH did
   * not spawn: a surviving engine adopted from a stored launch record has no
   * ChildProcess to listen on after a restart, so a poll on the liveness
   * probe stands in for the exit event. When the pid dies the watcher stops
   * itself and reports through observeEngineDeath, so the provider's state
   * settles without waiting for the next summary re-link to price the record
   * dead. The poll runs through the host timer service (`std:timer`, mixed
   * onto ctx as `ctx.interval`) when the host mounts it, so disposal rides
   * the timer fiber; a context without the timer service (a bare test
   * Context, a headless profile without the plugin) falls back to an unref'd
   * setInterval, which never keeps the host or a test alive. A record with
   * no pid names no process to poll (a compose launch started no tracked
   * child): such a record is already 'foreign' to the re-link rule, so it
   * is never adopted here, and the compose stack's liveness stays priced by
   * the health probe, not by a process poll.
   */
  private watchAdoptedEngine(
    record: ProviderLaunchRecord,
    processAlive: (pid: number) => boolean,
  ): void {
    /* istanbul ignore if -- defense in depth: the only caller is the
       reLinkProviders 'adopted' branch, and reLinkRecord answers 'foreign'
       for a pid-less record before any adoption, so only pid-bearing
       records reach here. */
    if (record.pid === undefined) return
    /* istanbul ignore if -- the same call site guards record.port before
       the call, so an unnamed port never reaches here either. */
    if (record.port === undefined) return
    if (this.engineWatchers.has(record.port)) return
    // A launch this DSH made itself already has the child handle's close
    // event; a poll watcher would only double-report the same death.
    if (this.handledPids.has(record.pid)) return
    const port = record.port
    // The poll's closure reads a local: the guard above already settled the
    // record's optional pid, and a captured const keeps that fact typed.
    const pid = record.pid
    const poll = (): void => {
      if (processAlive(pid)) return
      this.observeEngineDeath({
        engineId: record.engineId,
        port,
        ...(record.modelId !== undefined ? { modelId: record.modelId } : {}),
        pid,
        code: null,
        signal: null,
        detail: 'the adopted engine process exited outside this DSH session',
      })
    }
    // std:timer mixes interval onto the context only where the host mounts
    // the timer plugin. The context proxy throws on an undeclared property
    // read, so the probe catches that as "no timer service".
    let interval: ((callback: () => void, delay: number) => () => void) | undefined
    try {
      interval = (this.ctx as Context & {
        interval?: (callback: () => void, delay: number) => () => void
      }).interval
    } catch {
      interval = undefined
    }
    let dispose: () => void
    if (typeof interval === 'function') {
      dispose = interval.call(this.ctx, poll, PROCESS_WATCH_MS)
    } else {
      const timer = setInterval(poll, PROCESS_WATCH_MS)
      timer.unref()
      dispose = () => clearInterval(timer)
    }
    this.engineWatchers.set(port, { pid, dispose })
  }

  /**
   * engineKey is the in-flight state machine's key for one engine: the engine
   * id plus its port when the plan names one, so two configs of one engine on
   * different ports are distinct engines. A plan with no port keys on the
   * engine id alone.
   */
  private engineKey(engineId: string, port?: number): string {
    return port !== undefined ? `${engineId}:${port}` : engineId
  }

  /**
   * stopEngineWatcher cancels one port's adopted-process poll, if it has one.
   */
  private stopEngineWatcher(port: number): void {
    const watcher = this.engineWatchers.get(port)
    if (watcher === undefined) return
    watcher.dispose()
    this.engineWatchers.delete(port)
  }

  /**
   * observeEngineDeath settles one engine process's death against the live
   * state: the port-to-model tie drops when the dead engine still owns the
   * port, the port leaves the engine's live ledger, the plugin-launched flag
   * clears with the engine's last live port, the adopted-process watcher for
   * the port stops, and the registered death observer (the route's persistence
   * hook) receives the event. The launch record itself is the route's: the
   * observer clears the provider entry's record so the card reads the provider
   * stopped, not stale.
   */
  private observeEngineDeath(event: EngineDeathEvent): void {
    if (event.port !== undefined) {
      // The process is down: the in-flight stop (if one was in flight) has
      // settled, so drop the flag and the deferred port-to-model tie the stop
      // step kept for the provider's linked read.
      this.stoppingEngines.delete(this.engineKey(event.engineId, event.port))
      const tracked = this.launchedModels.get(event.port)
      if (tracked !== undefined && tracked.engineId === event.engineId) {
        this.launchedModels.delete(event.port)
      }
      this.stopEngineWatcher(event.port)
      const ports = this.launchedPorts.get(event.engineId)
      if (ports !== undefined) {
        ports.delete(event.port)
        if (ports.size === 0) {
          this.launchedPorts.delete(event.engineId)
        }
      }
    }
    const remaining = event.port !== undefined ? this.launchedPorts.get(event.engineId) : undefined
    if (remaining === undefined || remaining.size === 0) {
      this.launchedEngines.delete(event.engineId)
    }
    this.deathObserver?.(event)
  }

  /**
   * stop signals the engine a launch started: it resolves the adapter by the
   * plan's engineId and runs the adapter's stop step (kill the tracked process,
   * stop the named container, or compose down). The optional `log` is the
   * stop run's log sink: the adapter writes the `$ <command>` line of every
   * command it runs (compose down, docker stop, a pid signal) through it
   * before the child runs, so the stop's live run reads the command first.
   */
  async stop(plan: LaunchPlan, log?: CommandLogger): Promise<void> {
    const adapter = this.engineRegistry.get(plan.engineId)
    if (adapter === undefined) {
      throw new LocalInferError(
        `no engine adapter is registered for "${plan.engineId}"`,
        'LOCAL_INFER_INVALID_ENGINE',
      )
    }
    // The in-flight stop flag: the provider-status detector keeps this
    // provider's linked read while the engine shuts down, so a stop never
    // flashes the "Unable to link" banner for the moment the process takes to
    // die. The flag clears when the process dies (the death observer) or the
    // detector sees the process down (a stop of an engine it cannot watch).
    const stopKey = this.engineKey(plan.engineId, plan.port)
    this.stoppingEngines.add(stopKey)
    try {
      await adapter.stop(plan, log)
    } catch (error) {
      // A stop that failed (a kill the host could not deliver) settles the
      // in-flight state: the flag clears, so the provider reads from the
      // process state, not a stop stuck in flight.
      this.stoppingEngines.delete(stopKey)
      throw error
    }
    // Clear the live-port ledger and the plugin-launched flag, and cancel any
    // adopted-process watcher standing on the port. The port-to-model tie is
    // deferred to the death observer, so the provider keeps its linked read
    // (running, not unsure) for the moment the engine is still shutting down;
    // the observer drops it the instant the process is down.
    if (plan.port !== undefined) {
      this.stopEngineWatcher(plan.port)
      const ports = this.launchedPorts.get(plan.engineId)
      if (ports !== undefined) {
        ports.delete(plan.port)
        if (ports.size === 0) {
          this.launchedPorts.delete(plan.engineId)
        }
      }
      // The engine is no longer plugin-launched only when it has no other
      // live port: a second provider's engine on another port keeps the
      // OS-reserve default.
      const remaining = this.launchedPorts.get(plan.engineId)
      if (remaining === undefined || remaining.size === 0) {
        this.launchedEngines.delete(plan.engineId)
      }
    } else {
      // A plan with no port (a compose profile the stop step signalled down)
      // clears the flag outright.
      this.launchedEngines.delete(plan.engineId)
    }
  }

  /**
   * registerModel publishes a confirmed-working engine as a DSH model. It
   * builds the entry from the plan (the provider id, the base URL, and the
   * API-key env name derive from the engine id), reads the llm-pi-ai section
   * through the settings seam, and upserts the provider's models list with a
   * path-addressed mutate guarded by the section's revision, so a stale
   * write is refused rather than overwriting a concurrent edit. Re-running
   * with the same model replaces the row in place, never duplicating it.
   * With agentDefault, the agent default model section points at the new
   * provider and model, so a new session starts from the local engine.
   */
  async registerModel(
    plan: LaunchPlan,
    model: ModelRow,
    options?: RegisterModelOptions,
  ): Promise<RegisterResult> {
    const settings = this.settings()
    const entry = buildModelEntry(plan, model)
    const llm = await this.descriptor(settings, LLM_PI_AI_NAMESPACE)
    const rows = modelRowsFrom(llm?.value, entry.providerId)
    await this.mutateSettings(settings, LLM_PI_AI_NAMESPACE, providerRegistrationOps(entry, rows), llm?.revision)
    if (options?.agentDefault === true) {
      const agent = await this.descriptor(settings, AGENT_DEFAULT_MODEL_NAMESPACE)
      await this.mutateSettings(settings, AGENT_DEFAULT_MODEL_NAMESPACE, agentDefaultOps(entry.providerId, model.id), agent?.revision)
    }
    return { ok: true, entry }
  }

  /**
   * removeModel removes a registered model from its provider: the models
   * list without the row, the whole provider when the row was the last one,
   * and the agent default section cleared when it pointed at the removed
   * pair. Removing a model the provider does not carry is a no-op, so a
   * stop with nothing registered stays quiet.
   */
  async removeModel(providerId: string, modelId: string): Promise<void> {
    const settings = this.settings()
    const llm = await this.descriptor(settings, LLM_PI_AI_NAMESPACE)
    const rows = modelRowsFrom(llm?.value, providerId)
    // A provider the section does not carry removes nothing: a stop with
    // nothing registered stays quiet, so no write and no revision bump.
    if (rows.length > 0) {
      const ops = providerRemovalOps(providerId, removeModelRow(rows, modelId))
      await this.mutateSettings(settings, LLM_PI_AI_NAMESPACE, ops, llm?.revision)
    }
    const agent = await this.descriptor(settings, AGENT_DEFAULT_MODEL_NAMESPACE)
    if (agent !== undefined && agentDefaultPointsAt(agent.value, providerId, modelId)) {
      await this.mutateSettings(settings, AGENT_DEFAULT_MODEL_NAMESPACE, agentDefaultUnsetOps(), agent.revision)
    }
  }

  /**
   * resolveDefaults resolves the starting Config for an engine, model, and
   * detected hardware over the registered presets and the engine's parameter
   * surface. The resolution order (explicit value, exact-class preset,
   * built-in preset, spec default) and the per-key provenance are the core
   * resolver's, so the meter, the form, and the DSH contextWindow all price
   * the same starting config.
   */
  async resolveDefaults(
    engineId: string,
    modelId: string,
    hw: HardwareProfile,
    explicit?: Config,
  ): Promise<ResolvedDefaults> {
    const specs = this.specsForEngine(engineId)
    return resolveDefaultsFromPresets(
      this.registeredPresets(),
      specs,
      engineId,
      modelId,
      hw,
      explicit,
    )
  }

  /**
   * fetchPreset is the mod-search fetch path: it runs the bridge over the
   * source's URL, extracts the values with the source's pure extractor, tags
   * the result with the URL and the fetch date, persists it to the preset
   * store, and registers it so the next resolveDefaults uses it. When the
   * bridge is unavailable (no CLI, a failed fetch) it degrades to a
   * not-stored, degraded answer so the caller falls back to the built-in
   * presets and says so.
   */
  async fetchPreset(
    source: PresetSource,
    options?: FetchPresetOptions,
  ): Promise<FetchPresetResult> {
    const cliPath = await this.resolveModsearchCli(options?.cliPath)
    if (cliPath === null) {
      return {
        preset: undefined,
        stored: false,
        degraded: true,
        detail: 'the modsearch CLI is not available; the built-in presets apply',
      }
    }
    let content: string
    try {
      content = await this.fetchPage(source.url, cliPath)
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      return {
        preset: undefined,
        stored: false,
        degraded: true,
        // The URL rides the caller-visible detail: fetchPreset is not a
        // provider process (no run-log key to write a `> GET` line into), so
        // the audited rule is served by naming the queried URL here instead.
        detail: `the modsearch fetch failed for ${source.url}: ${detail}; the built-in presets apply`,
      }
    }
    const preset = presetFromFetch(source, content, todayIso())
    this.storePreset(preset)
    this.registerIfNew(preset)
    return { preset, stored: true, degraded: false }
  }

  /**
   * defaultModelDirectory is the plugin's model download directory: the
   * Hugging Face hub cache the hf CLI and huggingface_hub share (HF_HUB_CACHE
   * when set, then $HF_HOME/hub, then ~/.cache/huggingface/hub), so a model
   * the plugin pulls lands where every other HF tooling looks. The directory
   * is created when absent, so the field's default is always a real path the
   * deploy step can target.
   */
  defaultModelDirectory(): string {
    const directory = hfHubCacheDirectory()
    mkdirSync(directory, { recursive: true })
    return directory
  }

  /**
   * defaultDatasetDirectory is the plugin's dataset download directory: the
   * Hugging Face datasets cache (HF_DATASETS_CACHE when set, then
   * $HF_HOME/datasets, then ~/.cache/huggingface/datasets). Created when
   * absent, for the same reason the model directory is.
   */
  defaultDatasetDirectory(): string {
    const directory = hfDatasetsCacheDirectory()
    mkdirSync(directory, { recursive: true })
    return directory
  }

  /**
   * hfCliAvailable probes for the hf CLI the model download runs: an
   * injected cliPath wins, then the `hf` binary on PATH. None found reads as
   * null, which the card renders as the no-CLI row with the model URL.
   */
  async hfCliAvailable(options?: HfCliOptions): Promise<string | null> {
    const injected = options?.cliPath
    if (injected !== undefined && injected.trim() !== '') return injected
    // The presence probe is `which` on Linux/macOS and `where` on Windows, so
    // an installed hf CLI is found on every host.
    const probe = platform() === 'win32' ? 'where' : 'which'
    const which = await runCommand(probe, ['hf'])
    if (which.ok && which.stdout.trim() !== '') return which.stdout.trim()
    return null
  }

  /**
   * downloadModel runs the hf CLI download for one default model into the
   * model directory: it creates the target directory when absent (the
   * recursive flag covers the parents too), renders the command through the
   * core builder (the single source the card shows), logs the rendered
   * command's `$ <command>` line through options.onLog before the runner
   * spawns the child (so every caller's run reads command first, output
   * after, and the line is written once, here), and runs it through the
   * injected runner when one is given, so a test captures the command without
   * a live hf. A failure keeps the runner's detail, so the card names the
   * broken step.
   */
  async downloadModel(
    entry: DefaultModel,
    directory: string,
    options?: DownloadModelOptions,
  ): Promise<DownloadResult> {
    mkdirSync(directory, { recursive: true })
    const runner = options?.runner ?? downloadRunner
    const command = hfDownloadCommand(entry, directory, options?.useHubCache === true)
    options?.onLog?.(commandLogLine(command))
    const result = await runner(command, options?.signal, options?.onChunk)
    if (result.ok) return { ok: true }
    return { ok: false, detail: `model download failed: ${result.detail ?? 'unknown'}` }
  }

  /**
   * downloadChatTemplate pulls the chat template file for one HF repo
   * reference into the model directory, so a selected template (the Froggeric
   * set, a custom repo) works out of the box. It shares the model download's
   * recursive directory creation, runner, log line before the spawn, and long
   * timeout: a template is a small file, but the hf CLI's cold start and auth
   * are the same cost.
   */
  async downloadChatTemplate(
    repo: string,
    directory: string,
    options?: DownloadModelOptions,
  ): Promise<DownloadResult> {
    mkdirSync(directory, { recursive: true })
    const runner = options?.runner ?? downloadRunner
    const command = hfChatTemplateCommand(repo, directory, options?.useHubCache === true)
    options?.onLog?.(commandLogLine(command))
    const result = await runner(command, options?.signal, options?.onChunk)
    if (result.ok) return { ok: true }
    return { ok: false, detail: `chat template download failed: ${result.detail ?? 'unknown'}` }
  }

  /**
   * modelIsRegistered reports whether a provider entry with the named model is
   * already registered in the DSH settings, so the save route can sync the
   * registered model's input types (the vision flag) without duplicating a
   * fresh registration. A provider the section does not carry reads as
   * unregistered.
   */
  async modelIsRegistered(providerId: string, modelId: string): Promise<boolean> {
    const settings = this.settings()
    const llm = await this.descriptor(settings, LLM_PI_AI_NAMESPACE)
    const rows = modelRowsFrom(llm?.value, providerId)
    return rows.some((row) => row.id === modelId)
  }

  /**
   * listModelDirectory lists the top-level entries of a model directory, the
   * data the Model dropdown's directory scan draws from. Dot entries (the
   * `.cache` the hf CLI keeps) never name a model, so they are skipped. A
   * directory entry carries the `hasSafetensors` marker the Hyper-Qwen
   * filter reads: a repo folder with a weight file is a usable local model.
   * A missing or unreadable directory reads as an empty list, which the
   * route renders as "no local models".
   */
  listModelDirectory(directory: string): ModelDirectoryEntry[] {
    let dirents: Dirent[]
    try {
      dirents = readdirSync(directory, { withFileTypes: true })
    } catch {
      return []
    }
    const entries: ModelDirectoryEntry[] = []
    for (const dirent of dirents) {
      if (dirent.name.startsWith('.')) continue
      const isDirectory = dirent.isDirectory()
      entries.push({
        name: dirent.name,
        isDirectory,
        ...(isDirectory
          ? { hasSafetensors: hasSafetensorsIn(join(directory, dirent.name)) }
          : {}),
      })
    }
    return entries
  }

  /**
   * listModelCache lists the hub cache's `models--*` directories, the data the
   * per-engine model dropdown's cache scan draws from when the model directory
   * is the plugin default (the hub cache). Each entry carries the repo id the
   * directory names (the `{namespace}/{name}` decoded from the
   * `models--{ns}--{name}` form) and the artifact file names its snapshots
   * hold (the union across every commit). A missing or unreadable cache reads
   * as an empty list, which the route renders as "no cached models".
   */
  listModelCache(): ModelCacheEntry[] {
    const hub = hfHubCacheDirectory()
    let dirents: Dirent[]
    try {
      dirents = readdirSync(hub, { withFileTypes: true })
    } catch {
      return []
    }
    const entries: ModelCacheEntry[] = []
    for (const dirent of dirents) {
      if (!dirent.isDirectory() || !dirent.name.startsWith('models--')) continue
      // Decode models--{ns}--{name} back to {ns}/{name}: the name is the
      // segment after the last --, the namespace everything before it.
      const body = dirent.name.slice('models--'.length)
      const separator = body.lastIndexOf('--')
      if (separator <= 0) continue
      const repoId = `${body.slice(0, separator)}/${body.slice(separator + 2)}`
      entries.push({ repoId, files: this.snapshotFiles(hub, dirent.name) })
    }
    return entries
  }

  /**
   * snapshotFiles unions the file names across every commit directory under a
   * `models--*` dir's `snapshots/`, the artifact set the per-engine cache scan
   * filters. A missing snapshots folder reads as an empty set.
   */
  private snapshotFiles(hub: string, modelDir: string): string[] {
    const snapshots = join(hub, modelDir, 'snapshots')
    let commits: Dirent[]
    try {
      commits = readdirSync(snapshots, { withFileTypes: true })
    } catch {
      return []
    }
    const files = new Set<string>()
    for (const commit of commits) {
      if (!commit.isDirectory()) continue
      let commitFiles: Dirent[]
      try {
        commitFiles = readdirSync(join(snapshots, commit.name), { withFileTypes: true })
      } catch {
        continue
      }
      for (const file of commitFiles) {
        if (file.isFile()) files.add(file.name)
      }
    }
    return [...files]
  }

  /**
   * specsForEngine reads the parameter surface of the registered adapter for
   * an engine id, so the defaults resolver floors the result on that engine's
   * own spec defaults. An engine no adapter serves floors on an empty
   * surface, which reads as "no spec defaults" rather than a collision.
   */
  private specsForEngine(engineId: string): readonly ParameterSpec[] {
    const adapter = this.engineRegistry.get(engineId)
    if (adapter === undefined) return []
    return adapter.parameters()
  }

  /**
   * resolveModsearchCli finds the modsearch CLI script the fetch path spawns.
   * An injected cliPath wins, then the MODSEARCH_CLI env, then the modsearch
   * bin on PATH. None found reads as the bridge being unavailable, which
   * fetchPreset degrades on.
   */
  private async resolveModsearchCli(cliPath?: string): Promise<string | null> {
    if (cliPath !== undefined && cliPath.trim() !== '') return cliPath
    const env = process.env.MODSEARCH_CLI
    if (env !== undefined && env.trim() !== '') return env
    // The presence probe is `which` on Linux/macOS and `where` on Windows.
    const probe = platform() === 'win32' ? 'where' : 'which'
    const which = await runCommand(probe, ['modsearch'])
    if (which.ok && which.stdout.trim() !== '') return which.stdout.trim()
    return null
  }

  /**
   * fetchPage runs the modsearch CLI over one URL and reads the fetched page
   * content out of its JSON answer. The CLI's fetch schema carries a
   * `content` string; a non-JSON answer or a nonzero exit reads as a failed
   * fetch, which the caller degrades on.
   */
  private fetchPage(url: string, cliPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn(
        'node',
        [cliPath, 'search', '-u', url, '--deadline', MODSEARCH_DEADLINE_ARG],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      )
      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8')
      })
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8')
      })
      child.on('error', (error) => {
        reject(new Error(`the modsearch CLI failed to start: ${error.message}`))
      })
      child.on('close', (code) => {
        if (code === 0) {
          try {
            // The CLI's fetch answer nests the page under results[0].content;
            // a top-level content (a search answer) is read the same way.
            const parsed = JSON.parse(stdout) as {
              content?: unknown
              results?: readonly { content?: unknown }[]
            }
            const first = parsed.results?.[0]
            const content = typeof parsed.content === 'string' ? parsed.content : first?.content
            resolve(typeof content === 'string' ? content : '')
          } catch (error) {
            reject(new Error(`the modsearch CLI returned non-JSON output: ${(error as Error).message}`))
          }
          return
        }
        reject(new Error(`the modsearch CLI exited ${code}: ${stderr.trim().slice(-512)}`))
      })
    })
  }

  /**
   * storePreset persists a fetched preset to the preset store, replacing any
   * stored preset with the same (engine, model, class) key so a re-fetch
   * refreshes in place rather than duplicating.
   */
  private storePreset(preset: Preset): void {
    const path = presetStorePath()
    mkdirSync(dirname(path), { recursive: true })
    const key = presetKey(preset)
    const next = this.readPresetStore().filter((entry) => presetKey(entry) !== key)
    next.push(preset)
    writeFileSync(path, JSON.stringify(next, null, 2))
  }

  /**
   * readPresetStore reads the stored presets, degrading a missing or broken
   * file to an empty list so a first fetch starts a fresh store.
   */
  private readPresetStore(): Preset[] {
    const path = presetStorePath()
    if (!existsSync(path)) return []
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown
      return Array.isArray(parsed) ? (parsed as Preset[]) : []
    } catch {
      return []
    }
  }

  /**
   * registerIfNew registers a fetched preset with the seam, skipping the
   * write when the preset's key is already reserved, so a re-fetch of a
   * built-in triple does not trip the duplicate-id conflict.
   */
  private registerIfNew(preset: Preset): void {
    if (this.presetRegistry.has(presetKey(preset))) return
    this.registerPreset(preset)
  }

  /**
   * settings narrows the context to the dsh settings service the registrar
   * writes through. A profile without the service (a headless install) fails
   * loudly with a stable code, so a caller never mistakes "no seam" for a
   * published model.
   */
  private settings(): SettingsForms {
    // Read the dsh settings service through the typert remote `settings`
    // namespace, the seam the Web UI's settings controller exposes. A direct
    // `ctx.settings` read throws "cannot get property without inject" when the
    // seam is absent; the remote accessor returns undefined instead, which the
    // stable code a headless profile should surface.
    // The typert remote accessor is added at runtime by the dsh settings
    // controller, so it is not on the cordis Context type. Cast through
    // unknown to reach it, and read it in a try so a profile without the
    // typert protocol (a headless install) falls through to the stable code.
    // A test context without a typert remote exposes the seam through the
    // reflect store instead, so the reflect lookup is the fallback.
    let remote: { settings?: SettingsForms } | undefined
    try {
      remote = (this.ctx as unknown as { remote?: { settings?: SettingsForms } }).remote
    } catch {
      remote = undefined
    }
    const settings =
      remote?.settings ?? (this.ctx.reflect.get('settings') as SettingsForms | undefined)
    if (settings === undefined) {
      throw new LocalInferError(
        'the dsh settings service is not available in this profile',
        'LOCAL_INFER_SETTINGS_UNAVAILABLE',
      )
    }
    return settings
  }

  /**
   * descriptor reads one settings entry by namespace key. The read requests
   * secret redaction, because the registrar prices the section it edits and
   * a secret value must never ride into the core's pure ops.
   */
  private async descriptor(
    settings: SettingsForms,
    ns: string,
  ): Promise<SettingsNamespaceDescriptor | undefined> {
    // The dsh settings seam answers describe in three contracts, so the read
    // is awaited and the namespace list unwrapped before the entry is picked:
    // the typert remote envelope carries the result under `value`, a host that
    // predates the envelope answers with the plain object, and the SettingsForms
    // service the reflect fallback reaches answers with the bare descriptor
    // array. Read all three, so the registrar works against any seam.
    const response = await settings.describe({ redactSecrets: true })
    let namespaces: readonly SettingsNamespaceDescriptor[] | undefined
    if (Array.isArray(response)) {
      namespaces = response
    } else if ('namespaces' in response) {
      namespaces = (response as SettingsDescribeResult).namespaces
    } else {
      namespaces = (response as SettingsRemoteResponse<SettingsDescribeResult>).value?.namespaces
    }
    return namespaces?.find((entry) => entry.ns === ns)
  }

  /**
   * mutateSettings applies a path-addressed edit through the typert remote
   * settings seam and surfaces a refusal as a stable code. The controller
   * classifies provider refusals (a conflict, a rejected write) into the
   * envelope's message, so the registrar reports the reason, not a bare throw.
   */
  private async mutateSettings(
    settings: SettingsForms,
    ns: string,
    ops: readonly SettingsOp[],
    expectedRevision?: number,
  ): Promise<void> {
    const response = await settings.mutate(ns, ops, expectedRevision)
    // A seam that answers with no envelope (a host that predates the typert
    // remote settings namespace) reports a successful write by returning
    // nothing; only a { ok: false, error } envelope is a refusal.
    if (response !== undefined && !response.ok) {
      throw new LocalInferError(
        response.error?.message ?? 'settings mutation failed',
        'LOCAL_INFER_SETTINGS_MUTATE_FAILED',
      )
    }
  }

  /**
   * Picks the VramModel an estimate prices against: the one the config names
   * by `model`, or the single registered model when the config names none.
   * Zero or several candidates with no name leave the estimate not-measured
   * rather than a guess.
   */
  private resolveVramModel(config: Config): VramModel | undefined {
    if (typeof config.model === 'string') {
      return this.vramModelRegistry.get(config.model)
    }
    const models = [...this.vramModelRegistry.values()]
    return models.length === 1 ? models[0] : undefined
  }

  /**
   * collectLaunchSignatures gathers the launch signatures of every registered
   * adapter for a config, so the OS-reserve probe matches the running process
   * table against each engine's own toArgv/toEnv spelling. An adapter without
   * a signature (one whose engine leaves no host process) contributes none.
   */
  private collectLaunchSignatures(config?: Config): EngineLaunchSignature[] {
    const signatures: EngineLaunchSignature[] = []
    for (const adapter of this.engineRegistry.values()) {
      const signature = adapter.launchSignature(config)
      if (signature !== undefined) {
        signatures.push(signature)
      }
    }
    return signatures
  }

  /**
   * resolveReserveFor resolves the OS reserve an estimate prices: an explicit
   * config value (reserveMiB or reserveGiB) wins and reads as 'explicit'
   * without running a probe, else the resolution over the probes
   * (the plugin-launched check, the foreign-process match, the GPU-usage
   * reading). The answer is the single source the meter, the verdict, and
   * the DSH contextWindow price.
   */
  private async resolveReserveFor(config: Config, engineId?: string): Promise<ReserveResolution> {
    if (typeof config.reserveMiB === 'number' && Number.isFinite(config.reserveMiB)) {
      return { reserveMiB: config.reserveMiB, source: 'explicit' }
    }
    if (typeof config.reserveGiB === 'number' && Number.isFinite(config.reserveGiB)) {
      return { reserveMiB: config.reserveGiB * 1024, source: 'explicit' }
    }
    // exactOptionalPropertyTypes: build the options with only the key that is
    // present, so an absent engine id never writes `undefined`.
    const options: DetectOsReserveOptions = {}
    if (engineId !== undefined) {
      options.engineId = engineId
    }
    return this.detectOsReserve(config, options)
  }

  /**
   * collectSpecs gathers the parameter surfaces of every registered engine,
   * deduped by key in registration order. A key two engines share (spec,
   * draftTokens, vision) keeps the first engine's spec, so a config warning
   * reads from one surface, not a collision.
   */
  private collectSpecs(): readonly ParameterSpec[] {
    const seen = new Set<string>()
    const specs: ParameterSpec[] = []
    for (const engine of this.engineRegistry.values()) {
      for (const spec of engine.parameters()) {
        if (seen.has(spec.key)) continue
        seen.add(spec.key)
        specs.push(spec)
      }
    }
    return specs
  }

}

/**
 * The stable registry key for a preset: its exact (engine, model, hardware
 * class) triple plus its label. A preset is only trusted for the triple it
 * was sourced for, and the label keeps the distinct tiers that share a triple
 * (the Hyper-Qwen speed, long-context, and huge-context presets) from
 * collapsing into one key.
 */
function presetKey(preset: Preset): string {
  return `${preset.engineId}/${preset.modelId}/${preset.hardwareClass}/${preset.label ?? ''}`
}

/**
 * presetStorePath is where fetched presets persist: under the dsh home so a
 * web user and a CLI user share one store, the way the config file does.
 */
function presetStorePath(): string {
  return join(homedir(), '.dsh', 'local-infer', 'presets.json')
}

/**
 * todayIso is the fetch date a fetched preset is tagged with, in the
 * YYYY-MM-DD form the UI renders beside the source.
 */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * runCommand runs one probe command and reports whether it exited clean. A
 * missing binary or a timeout reads as not-ok, which the probes map to the
 * "capability not available" state.
 */
function runCommand(cmd: string, args: string[]): Promise<{ ok: boolean; stdout: string }> {
  return new Promise(resolve => {
    execFile(cmd, args, { timeout: PROBE_TIMEOUT_MS }, (error, stdout) => {
      resolve({ ok: error === null, stdout: stdout ?? '' })
    })
  })
}

/**
 * The tail of the output the shell runner keeps on a failure. The full log
 * of a CUDA toolkit download is noise in a UI note; the last kilobyte names
 * the broken line.
 */
const INSTALL_OUTPUT_TAIL = 1024

/**
 * The high-water mark the streaming output trims to: the collected output
 * passes the mark only for a chatty command, and the trim keeps the last
 * kilobyte the failure detail shows, the same rule the providers' streaming
 * host applies.
 */
const INSTALL_OUTPUT_HIGH_WATER = INSTALL_OUTPUT_TAIL * 2

/**
 * tailOutput keeps a bounded tail of a streamed command's combined output:
 * append grows the buffer and trims it to the high-water mark, and tail
 * returns the trimmed last kilobyte a failure detail shows. The install and
 * download runners share it, so a chatty failure stays readable without
 * growing the host's memory.
 */
function tailOutput(): { append: (text: string) => void; tail: () => string } {
  let output = ''
  return {
    append: (text: string): void => {
      output += text
      if (output.length > INSTALL_OUTPUT_HIGH_WATER) {
        output = output.slice(-INSTALL_OUTPUT_HIGH_WATER)
      }
    },
    tail: (): string => output.trim().slice(-INSTALL_OUTPUT_TAIL),
  }
}

/**
 * sudoProbe answers whether sudo already holds cached (or NOPASSWD)
 * credentials: it runs SUDO_PROBE_COMMAND non-interactively through the
 * probe timeout and reads a clean exit as "no prompt is coming". A refused
 * -n, a missing sudo, and a hung probe all read as "a prompt is coming",
 * the safe side: the run announces and caps instead of dead-locking on a
 * TTY the card user cannot see.
 */
export async function sudoProbe(): Promise<boolean> {
  const [command, ...args] = SUDO_PROBE_COMMAND
  if (command === undefined) return false
  const { ok } = await runCommand(command, [...args])
  return ok
}

/**
 * sudoGuardFor is the service-side binding of core's guardSudoCommand: it
 * supplies sudoProbe, so this package's install runner and the providers'
 * lifecycle host drive one probe and one rule from one function. Calling
 * it is itself the sudo declaration (needsSudo is true); callers gate on
 * their own needsSudo fact first and never run a plain command through it.
 */
export function sudoGuardFor(
  command: string,
  notify: (command: string) => void,
  kill: () => void,
  timeoutMs?: number,
): Promise<SudoGuard> {
  return guardSudoCommand({
    needsSudo: true,
    command,
    probe: sudoProbe,
    notify,
    kill,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  })
}

/**
 * guardedShellRunner builds the Play/Run runner: it runs one command line
 * through the system shell and reports the exit. stdin stays closed. When
 * core hands the command the dep's sudo declaration and sudoProbe finds no
 * cached credentials, core's guard announces the CLI prompt through notify
 * and arms the password deadline; its fire signals the child through the
 * shared signalChild rule (SIGINT, then SIGTERM; the group signal reaches a
 * sudo survivor of a compound line) and the run settles with
 * sudoFailureDetail instead of the shell's bare signal exit. The guard adds
 * only probe, notify, and deadline to the existing spawn; the copy/paste
 * path stays the fallback for a passwordless host.
 */
export function guardedShellRunner(notify: (command: string) => void): CommandRunner {
  return async (command, options) => {
    let child: ChildProcess | undefined
    const guard = options?.needsSudo === true
      ? await sudoGuardFor(command, notify, () => {
          if (child !== undefined) signalChild(child)
        })
      : undefined
    try {
      const outcome = await new Promise<CommandOutcome>((resolve) => {
        // The local keeps the spawn overload's non-null stream typing; the
        // outer child exists for the guard's kill. The shell spawns detached
        // so it leads its own process group and signalChild's negative-pid
        // signal reaches the whole line. libuv's detached spawn only changes
        // the process group (Node >= 22 ships libuv >= 1.48, which does not
        // create a session), so a sudo prompt still reaches the launching
        // terminal and the guard's whole point survives the detach.
        const started = spawn(command, {
          shell: true,
          detached: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        child = started
        detachedChildren.add(started)
        const tail = tailOutput()
        const append = (chunk: Buffer): void => {
          tail.append(chunk.toString('utf8'))
        }
        started.stdout.on('data', append)
        started.stderr.on('data', append)
        // Without a listener, a child that fails to start (a missing shell) emits
        // an unlistened 'error' and throws it as an uncaughtException through the
        // host. Read it as a failed command instead.
        started.on('error', (error) => {
          resolve({ ok: false, detail: error.message })
        })
        started.on('close', code => {
          if (code === 0) {
            resolve({ ok: true })
            return
          }
          resolve({ ok: false, detail: `exit ${code}: ${tail.tail()}` })
        })
      })
      if (guard !== undefined && guard.timedOut() && !outcome.ok) {
        // The password deadline killed the child: name the missed sudo
        // prompt instead of the shell's signal exit.
        return { ok: false, detail: sudoFailureDetail(command) }
      }
      return outcome
    } finally {
      guard?.disarm()
    }
  }
}

/**
 * The download timeout. A model download moves tens of GiB, so the cap is
 * hours, not the probe's seconds; a hung download must not kill the panel,
 * only the command.
 */
const DOWNLOAD_TIMEOUT_MS = 7_200_000

/**
 * The cancel grace period in ms: an aborted download gets SIGINT first, and a
 * child still alive after the grace period gets SIGTERM, so a stuck hf CLI
 * cannot keep the run open.
 */
const DOWNLOAD_ABORT_GRACE_MS = 5_000

/**
 * The shells spawned detached (process-group leaders: the guarded install
 * runner and the download runner). signalProcess reads the set so the
 * negative-pid group signal only ever targets a child that actually leads
 * its group, so a stray negative pid can never fan out beyond the child.
 */
const detachedChildren = new WeakSet<ChildProcess>()

/**
 * signalProcess delivers one signal to one child: a process-group leader
 * gets it through its negative pid, so a compound command line
 * (`a && sudo b`) dies whole instead of leaving sudo as a group survivor;
 * every other child gets the direct signal. A group that is already gone
 * (ESRCH) or a platform that rejects negative pids falls back to the direct
 * signal, which reaches the shell itself.
 */
function signalProcess(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid !== undefined && detachedChildren.has(child)) {
    try {
      process.kill(-child.pid, signal)
      return
    } catch {
      // Group gone or unsupported: the direct signal below still reaches the
      // shell, and a child that already exited no-ops the way ChildProcess
      // .kill always does.
    }
  }
  child.kill(signal)
}

/**
 * signalChild applies the cancel rule: SIGINT first, SIGTERM after the grace
 * period if the child is still alive. The child already marked killed or
 * exited is left alone. The optional graceMs overrides the 5 s constant so a
 * test can exercise the escalation without waiting. The abort watch and the
 * sudo deadline kill share this one rule, the mirror of the providers'
 * lifecycle host copy (packages/providers/src/adapters.ts, signalChild):
 * each package owns its child-process wiring, so a change to the escalation
 * rule lands in two places by design.
 */
function signalChild(child: ChildProcess, graceMs?: number): void {
  if (child.killed || child.exitCode !== null) return
  signalProcess(child, 'SIGINT')
  const escalate = setTimeout(() => {
    // A group signal never marks ChildProcess.kill, so the guard reads the
    // exit state: a child that has neither exited nor been signalled is
    // still alive and gets SIGTERM.
    if (child.exitCode === null && child.signalCode === null) signalProcess(child, 'SIGTERM')
  }, graceMs ?? DOWNLOAD_ABORT_GRACE_MS)
  escalate.unref()
}

/**
 * watchChildAbort kills the in-flight child when the signal aborts (the card's
 * cancel): SIGINT first, SIGTERM after the grace period if the child is still
 * alive, through the shared signalChild rule. A signal that is already
 * aborted kills immediately. A near-identical copy lives in the providers
 * package (packages/providers/src/adapters.ts, the lifecycle host's run and
 * runStream abort path): each package owns its own child-process wiring, and
 * the guard fix (the SIGTERM escalation) was applied to both copies, so a
 * change to the escalation rule lands in two places by design.
 */
function watchChildAbort(
  child: ChildProcess,
  signal?: AbortSignal,
  graceMs?: number,
): void {
  if (signal === undefined) return
  const onAbort = (): void => {
    signalChild(child, graceMs)
  }
  if (signal.aborted) {
    onAbort()
    return
  }
  signal.addEventListener('abort', onAbort, { once: true })
}

/**
 * downloadRunner is the model-download runner: it spawns the rendered hf CLI
 * command through the system shell and reports the exit. The spawned child's
 * stdout and stderr chunks stream to onChunk as they land (the hf CLI's tqdm
 * progress), while the output tail keeps the last kilobyte, the same rule the
 * install runner uses, so a failure names the broken line. An abort on the
 * optional signal interrupts the in-flight child (SIGINT, then SIGTERM), so a
 * canceled download stops instead of running to the timeout. The optional
 * graceMs overrides the 5 s SIGTERM escalation window for the abort path.
 */
export const downloadRunner = (
  command: string,
  signal?: AbortSignal,
  onChunk?: (chunk: string) => void,
  graceMs?: number,
): Promise<CommandOutcome> =>
  new Promise(resolve => {
    // The shell spawns detached so it leads its own process group and
    // signalProcess's negative-pid signal reaches the hf CLI child, not only
    // the shell (a dash shell forks the command instead of exec-ing it).
    // libuv's detached spawn only changes the process group (Node >= 22
    // ships libuv >= 1.48, which does not create a session), so a prompt
    // still reaches the launching terminal.
    const child = spawn(command, {
      shell: true,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    detachedChildren.add(child)
    const tail = tailOutput()
    const append = (chunk: Buffer): void => {
      const text = chunk.toString('utf8')
      tail.append(text)
      onChunk?.(text)
    }
    child.stdout.on('data', append)
    child.stderr.on('data', append)
    // spawn carries no timeout option that signals the group, so the
    // 2-hour cap is a timer that signals the group directly; the close
    // below settles the outcome the cap killed. Cleared on settle so a
    // settled download never signals a reused pid.
    const timeout = setTimeout(() => {
      signalProcess(child, 'SIGTERM')
    }, DOWNLOAD_TIMEOUT_MS)
    timeout.unref()
    // Without a listener, a child that fails to start (a missing shell) emits
    // an unlistened 'error' and throws it as an uncaughtException through the
    // host. Read it as a failed command instead.
    child.on('error', (error) => {
      clearTimeout(timeout)
      resolve({ ok: false, detail: error.message })
    })
    child.on('close', (code, killSignal) => {
      clearTimeout(timeout)
      if (code === 0) {
        resolve({ ok: true })
        return
      }
      const detail = tail.tail()
      const label = code !== null ? `exit ${code}` : `killed by ${killSignal ?? 'a signal'}`
      resolve({ ok: false, detail: detail === '' ? label : `${label}: ${detail}` })
    })
    watchChildAbort(child, signal, graceMs)
  })

/**
 * hasSafetensorsIn reports whether one directory holds a `.safetensors`
 * weight file, the marker the Hyper-Qwen filter uses to tell a model repo
 * folder from a template or cache directory. An unreadable directory reads
 * as no weights.
 */
function hasSafetensorsIn(directory: string): boolean {
  try {
    return readdirSync(directory).some((name) => name.endsWith('.safetensors'))
  } catch {
    return false
  }
}

/**
 * probeGpu reads the GPU through nvidia-smi's CSV query. Any failure (no
 * nvidia-smi, no GPU, a hung daemon) degrades to null, which detection reads
 * as "no GPU" and the estimator reads as a zero usable budget.
 */
async function probeGpu(): Promise<GpuProbe | null> {
  const result = await runCommand('nvidia-smi', [
    '--query-gpu=name,memory.total,compute_cap',
    '--format=csv,noheader',
  ])
  return result.ok ? parseNvidiaSmiGpu(result.stdout) : null
}

/**
 * probeGpuUsage reads the card's live VRAM usage (used and total MiB)
 * through nvidia-smi's CSV query. Any failure (no nvidia-smi, no GPU, a hung
 * daemon) degrades to null, which the reserve resolver reads as "no usage
 * reading" and falls back to the 3 GiB default.
 */
async function probeGpuUsage(): Promise<GpuUsageProbe | null> {
  const result = await runCommand('nvidia-smi', [
    '--query-gpu=memory.used,memory.total',
    '--format=csv,noheader',
  ])
  return result.ok ? parseNvidiaSmiGpuUsage(result.stdout) : null
}

/**
 * probeProcesses reads the running process table into process lines the
 * launch-signature matcher consumes. The path switches on the host OS:
 * Windows reads the table through PowerShell's Win32_Process CIM class (the
 * pid and the full command line), and Linux and macOS read it through
 * `ps -eo pid,args`. The env element of a line is read from the Linux /proc
 * environ, and only for a pid whose command line carries one of the engine
 * markers: a full table of env reads is slow, and the matcher's env-key
 * element only fires on a marker-matched process anyway. A host without /proc
 * (macOS, Windows) degrades to env-less lines, which the matcher reads as a
 * neutral env element.
 */
async function probeProcesses(markers: readonly string[]): Promise<ProcessLine[]> {
  if (platform() === 'win32') {
    return probeWindowsProcesses()
  }
  const result = await runCommand('ps', ['-eo', 'pid,args'])
  if (!result.ok) return []
  const lines: ProcessLine[] = []
  for (const raw of result.stdout.split('\n')) {
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('PID')) continue
    const space = trimmed.indexOf(' ')
    if (space <= 0) continue
    const pid = Number(trimmed.slice(0, space))
    const command = trimmed.slice(space + 1).trim()
    if (!Number.isFinite(pid) || command === '') continue
    const env = markers.some(marker => command.includes(marker))
      ? readProcEnviron(pid)
      : undefined
    lines.push({ pid, command, ...(env !== undefined ? { env } : {}) })
  }
  return lines
}

/**
 * parseWindowsProcessTable reads the `pid<TAB>commandLine` rows PowerShell's
 * Win32_Process probe emits into process lines the launch-signature matcher
 * consumes. Each row is split on its first tab: the pid is the left field, the
 * command line the right. A row with no tab (a system process with an empty
 * command line, trimmed to its pid alone) is skipped, and a non-numeric pid is
 * dropped. The env element stays undefined: Windows has no /proc environ to
 * read, and the matcher reads a missing env as neutral.
 */
export function parseWindowsProcessTable(stdout: string): ProcessLine[] {
  const lines: ProcessLine[] = []
  for (const raw of stdout.split('\n')) {
    const trimmed = raw.trim()
    if (trimmed === '') continue
    const tab = trimmed.indexOf('\t')
    if (tab <= 0) continue
    const pid = Number(trimmed.slice(0, tab))
    const command = trimmed.slice(tab + 1).trim()
    if (!Number.isFinite(pid) || command === '') continue
    lines.push({ pid, command })
  }
  return lines
}

/**
 * probeWindowsProcesses reads the running process table through PowerShell's
 * Win32_Process CIM class (the pid and the full command line), the Windows
 * binding for probeProcesses. The probe emits one `pid<TAB>commandLine` row
 * per process, which parseWindowsProcessTable turns into lines. A host without
 * the CIM service (a hung WMI) or a missing powershell degrades to an empty
 * table, which the detector reads as "no foreign engine" rather than a crash.
 */
async function probeWindowsProcesses(): Promise<ProcessLine[]> {
  const result = await runCommand('powershell', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    'Get-CimInstance Win32_Process | ForEach-Object { "{0}`t{1}" -f $_.ProcessId, $_.CommandLine }',
  ])
  if (!result.ok) return []
  return parseWindowsProcessTable(result.stdout)
}

/**
 * readProcEnviron reads one process's environment out of its /proc environ
 * file (NUL-separated KEY=VALUE entries). Any failure (no /proc, the process
 * exited, a permission) degrades to undefined, which the matcher reads as a
 * neutral env element rather than a no-match.
 */
function readProcEnviron(pid: number): Record<string, string> | undefined {
  let raw: string
  try {
    raw = readFileSync(`/proc/${pid}/environ`, 'utf8')
  } catch {
    return undefined
  }
  const env: Record<string, string> = {}
  for (const entry of raw.split('\0')) {
    const eq = entry.indexOf('=')
    if (eq > 0) {
      env[entry.slice(0, eq)] = entry.slice(eq + 1)
    }
  }
  return Object.keys(env).length > 0 ? env : undefined
}

/**
 * isProcessAlive reports whether a pid names a running process: a signal-0
 * send that throws ESRCH reads as dead, and EPERM (the process exists but the
 * signal is not permitted) reads as alive. The re-link rule prices the engine
 * pid and the record's parent pid through it.
 */
function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * readProcessCommandLine reads one process's command line out of its /proc
 * cmdline file (NUL-separated argv). Any failure (no /proc on macOS, the
 * process exited, a permission) degrades to undefined, which the re-link rule
 * reads as a neutral command-line element rather than a mismatch.
 */
function readProcessCommandLine(pid: number): string | undefined {
  let raw: string
  try {
    raw = readFileSync(`/proc/${pid}/cmdline`, 'utf8')
  } catch {
    return undefined
  }
  const args = raw.split('\0').filter((part) => part !== '')
  return args.length > 0 ? args.join(' ') : undefined
}

/**
 * dshProcessIdentifies reports whether a process's command line carries the
 * dsh marker (the host runs from the @deepseek-ai/dsh package, so its argv
 * names it). The launch step runs it on the host's own pid before writing
 * the record's parent pid, so a host that is not DSH never claims an engine
 * it did not launch. A pid the host cannot read degrades to its own argv
 * when it is the host process, so a host without /proc still prices itself.
 */
function dshProcessIdentifies(pid: number): boolean {
  const commandLine = readProcessCommandLine(pid)
  if (commandLine !== undefined) {
    return commandLine.toLowerCase().includes('dsh')
  }
  if (pid === process.pid) {
    return process.argv.join(' ').toLowerCase().includes('dsh')
  }
  return false
}

/**
 * probeDocker checks for the docker binary. `docker --version` needs no
 * running daemon, so the flag means "docker is installed", not "the daemon
 * is up"; the deploy step is where a down daemon surfaces.
 */
async function probeDocker(): Promise<boolean> {
  const result = await runCommand('docker', ['--version'])
  return result.ok
}

/**
 * probePackageManager checks whether a package-manager binary exists on the
 * host. The probe is `which` on Linux and macOS and `where` on Windows (the
 * OS's own presence probe), so each answer is a plain presence flag the pure
 * detectPackageManager mapping turns into the winner.
 */
async function probePackageManager(binary: string, os: 'linux' | 'windows' | 'macos'): Promise<boolean> {
  const probe = os === 'windows' ? 'where' : 'which'
  const result = await runCommand(probe, [binary])
  return result.ok
}

/**
 * runHardwareProbes collects the raw probe results the detector consumes: the
 * OS, CPU thread count, host RAM, the GPU reading, docker availability,
 * WSL2, and the package-manager winner. The WSL2 read is a kernel-release
 * check (WSL2 kernels carry a "microsoft-standard-WSL2" suffix), which needs
 * no child process.
 */
export async function runHardwareProbes(): Promise<HardwareProbes> {
  const osMap: Record<string, 'linux' | 'windows' | 'macos'> = {
    linux: 'linux',
    win32: 'windows',
    darwin: 'macos',
  }
  const os = osMap[platform()] ?? 'linux'
  const [gpu, dockerAvailable, apt, dnf, pacman, brew, winget] = await Promise.all([
    probeGpu(),
    probeDocker(),
    probePackageManager('apt-get', os),
    probePackageManager('dnf', os),
    probePackageManager('pacman', os),
    probePackageManager('brew', os),
    probePackageManager('winget', os),
  ])
  return {
    os,
    cpuThreads: availableParallelism() || cpus().length,
    dockerAvailable,
    wsl2: os === 'linux' && release().toLowerCase().includes('wsl'),
    hostRamGiB: totalmem() / 2 ** 30,
    gpu,
    packageManager: detectPackageManager({ os, apt, dnf, pacman, brew, winget }) ?? null,
  }
}

export default LocalInfer
