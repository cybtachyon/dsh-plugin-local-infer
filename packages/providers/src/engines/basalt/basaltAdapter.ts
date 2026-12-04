/**
 * The Basalt engine adapter. BasaltAdapter is the Basalt engine (the
 * C++/CUDA serve/ server for the Qwen3.8-Flash-Next and DeepSeek-V4.1-Flash
 * MoE models, Blackwell-only).
 * `renderLaunch` renders a `basalt serve --config --engine-bin` process
 * plan: the binary name comes from the host OS profile, every setting and
 * the served model land in the `basalt_config.json` the plan's `configFile`
 * carries (the spec surface rendered with `configFileFromSpecs` into the
 * versioned v2 envelope the 0.3.0 serve CLI accepts), and the argv carries
 * the CLI-only `--engine-bin` flag plus the card's Custom Arguments rows
 * (`customArgFlags`), so it stays fixed no matter how many settings the form
 * offers. The base process deploy builds the engine in the
 * checkout (the acquisition build steps), lands the config file, and spawns
 * the serve command, with `beforeSpawn` downloading the `.basalt` model into
 * the model directory and stamping the artifact path into the config entry
 * before the base writes the file.
 * `healthCheck` polls the health URL and reports the start phase from the
 * tracked process output. `stop` signals the tracked process.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltAdapter
 */

import { basename, join } from 'node:path'
import {
  EngineAdapter,
  configContentWithModelPath,
  configFileFromSpecs,
  customArgFlags,
  downloadModelArtifact,
  healthStateFromPoll,
  isLocalArtifactName,
  modelArtifactFilePath,
  modelArtifactPresent,
  modelDownloadTarget,
  pollHealth,
} from '../../../../core/lib/index.js'
import type {
  BeforeSpawnOptions,
  Config,
  DeployResult,
  EngineAcquirer,
  EngineLaunchSignature,
  HealthCheckOptions,
  HealthResult,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ModelDownloadSource,
  ParameterSpec,
} from '../../../../core/lib/index.js'
import { nodeLifecycleHost } from '../../adapters.ts'
import { engineBinary, engineBuildDir, syncEngineForDeploy } from '../../acquire.ts'
import { defaultModelFor, defaultModelsForEngine } from '../../model-defaults.ts'
import {
  BASALT_CONFIG_VERSION,
  BASALT_DEFAULT_MODEL_ID,
  BASALT_DEFAULT_PORT,
  BASALT_MODEL_FILE,
  BASALT_MODEL_FACTS,
  BASALT_MODEL_REPO,
  BASALT_PARAMETERS,
  basaltModelKey,
  basaltServedName,
} from './basalt.ts'
import type { BasaltKvFormat, BasaltModelFacts } from './basalt.ts'

/**
 * The `.basalt` artifact extension, the local-file marker in the model rule.
 * It is the initializer of the adapter's declared modelFileExtensions (the
 * module-level model rule below reads it, staying one array with the
 * declaration).
 */
const BASALT_ARTIFACT_EXTENSIONS = ['.basalt']

// The repo and file the deploy step downloads live in the leaf basalt.ts
// module (the default model list imports them from there, so defining them
// here would close a circular edge). Re-exported so the existing
// `basaltAdapter` import path keeps working.
export { BASALT_MODEL_FILE, BASALT_MODEL_REPO } from './basalt.ts'

/**
 * The config file name the deploy step writes. It lands in the plugin's
 * config cache home in the per-engine subdirectory (Basalt takes the path
 * via `--config`, so it carries no placement requirement of its own), never
 * the model directory, the hub cache, or the engine checkout.
 */
export const BASALT_CONFIG_FILE = 'basalt_config.json'

/**
 * BasaltConfigBlocks is the parsed block map `configFileFromSpecs` renders
 * from `BASALT_PARAMETERS`: the `server`, `models[]`, and `engine` blocks
 * the envelope render wraps into the versioned v2 shape. Every block's
 * specs declare defaults, so all three always render; the optionals keep
 * the envelope build total against a future surface edit.
 */
type BasaltConfigBlocks = {
  server?: Record<string, unknown>
  models?: Record<string, unknown>[]
  engine?: Record<string, unknown>
}

/**
 * basaltFactsRow returns the BASALT_MODEL_FACTS row of the resolved artifact
 * file, or undefined when no table row names it. Registry-key selections are
 * already mapped to their artifact file by `basaltModelFileName`, so the
 * lookup by resolved file covers every selection form; a custom `.basalt`
 * path with no row gates nothing (pass-through, the GLM-5.3-Flash manual
 * conversion route). The row drives the per-model envelope gates and the
 * `video` modality report.
 */
function basaltFactsRow(modelFile: string): BasaltModelFacts | undefined {
  const file = basename(modelFile)
  return Object.values(BASALT_MODEL_FACTS).find((facts) => facts.file === file)
}

/**
 * basaltConfigContent seals the block map the shared spec renderer produces
 * from `BASALT_PARAMETERS` into the versioned v2 envelope shape: the version
 * stamp plus the three blocks in the upstream key order, with the single
 * models entry restamped with the given artifact path and served alias. The
 * entry and the engine block are then gated per model through the resolved
 * artifact's facts row (a row-less custom artifact passes through). The
 * adapter's `configFileContent` override resolves both from the config and
 * carries the envelope rationale.
 */
function basaltConfigContent(config: Config, modelPath: string, modelFile: string): string {
  const blocks = JSON.parse(
    configFileFromSpecs(BASALT_PARAMETERS, config, 'json'),
  ) as BasaltConfigBlocks
  const facts = basaltFactsRow(modelFile)
  const entry: Record<string, unknown> = { ...blocks.models?.[0] }
  // A flag the model lacks stops the start from a model entry
  // (docs/configuration/models.md#checks-at-start), so the per-model keys
  // ride the resolved artifact's facts row: the KV-pool and one-sequence
  // models take no slot flag (docs/configuration/index.md#slots:155-156),
  // and `video-max-tokens` renders only when the plugin `video` switch is on
  // and the model reads video parts (docs/models/index.md:17; the Q3
  // ruling - the switch has no spec key, so this is its only renderer).
  if (facts?.parallelRefused === true) delete entry.parallel
  const videoReads = facts === undefined || facts.inputs.includes('video')
  if (!(config.video === true && videoReads)) delete entry['video-max-tokens']
  const engine: Record<string, unknown> = { ...blocks.engine }
  if (
    facts !== undefined &&
    typeof engine.kv === 'string' &&
    !facts.kvFormats.includes(engine.kv as BasaltKvFormat)
  ) {
    // Each model runs its own `kv` set and refuses a value outside it at
    // the start (docs/models/index.md:18); the form shows one union list for
    // every model (BASALT_KV_OPTIONS), so the row omits a refusal rather
    // than shipping a start-breaking value, leaving the pack's kvDefault
    // (no key) in charge.
    delete engine.kv
  }
  return JSON.stringify(
    {
      version: BASALT_CONFIG_VERSION,
      models: [{ ...entry, model: modelPath, alias: basaltServedName(modelFile) }],
      engine,
      server: blocks.server ?? {},
    },
    null,
    2,
  )
}

/**
 * basaltModelFileName resolves the `.basalt` artifact file name a config's
 * model field names: a value that is already a `.basalt` file name (a
 * directory-scan selection) passes through; a registry key (a default-model
 * selection, e.g. `qwen38-flash-next`) maps to its artifact file through the
 * default model list; and a bare config falls back to the engine's default
 * artifact. The deploy step resolves the file name to the concrete artifact
 * path after the model download.
 */
function basaltModelFileName(modelValue: string): string {
  if (isLocalArtifactName(modelValue, BASALT_ARTIFACT_EXTENSIONS)) return modelValue
  const entry = modelValue === '' ? undefined : defaultModelFor('basalt', modelValue)
  return entry?.file ?? BASALT_MODEL_FILE
}

/**
 * basaltDownloadEntry resolves the model download source whose Hugging Face
 * repo a `.basalt` artifact downloads from: the entry the plan's modelId
 * names (a registry-key selection), else the entry whose artifact file
 * matches modelFile (a directory-scan pick of a listed artifact), else the
 * default list entry (today's fallback for a custom `.basalt` file no list
 * entry names). The resolved entry supplies only the repo URL (the
 * download read), and the artifact being downloaded is stamped as `file`,
 * so the presence check, the hf command, and the hub-cache lookup all read
 * the resolved pair: the DeepSeek pack downloads from its own repo, not the
 * hardcoded Qwen one.
 */
function basaltDownloadEntry(
  modelId: string,
  modelFile: string,
): Required<ModelDownloadSource> {
  const byKey = modelId === '' ? undefined : defaultModelFor('basalt', modelId)
  const entry =
    byKey ??
    defaultModelsForEngine('basalt').find((item) => item.file === modelFile) ??
    defaultModelFor('basalt', BASALT_DEFAULT_MODEL_ID)
  // The bundled Qwen repo is the download home of a custom `.basalt` file
  // no list entry names; the literal only remains reachable if the list
  // lost its own default row.
  const source = entry ?? { url: `https://huggingface.co/${BASALT_MODEL_REPO}` }
  return { url: source.url, file: modelFile }
}

/**
 * BasaltAdapter is the Basalt engine. `renderLaunch` renders a
 * `basalt serve --config --engine-bin` process plan (the settings and the
 * served model ride the versioned config file the base renders from the
 * adapter's declared config file name; the argv carries the CLI-only
 * `--engine-bin` flag plus the card's Custom Arguments rows); the base
 * process deploy syncs the engine, with
 * `beforeSpawn` downloading the model and stamping the artifact path into
 * the config entry, then lands the stamped config file, resolves the
 * build-tree argv, and spawns the serve command; `healthCheck` polls the
 * health URL and reports the start phase from the tracked process output;
 * `stop` signals the tracked process.
 */
export class BasaltAdapter extends EngineAdapter {
  readonly id = 'basalt'
  readonly supports = { docker: false, local: true }

  /**
   * The `.basalt` artifact extension (the const also driving the module
   * model rule): the hub-cache scan offers cached repos holding it, and the
   * model rule reads a model key ending in it as a file the user owns. The
   * flat model-directory scan lists nothing; the dropdown offers the
   * defaults list and the hub cache.
   */
  override readonly modelFileExtensions: readonly string[] = BASALT_ARTIFACT_EXTENSIONS

  /**
   * The port a bare config launches on: the port the basalt serve CLI
   * binds by default.
   */
  protected readonly defaultPort = BASALT_DEFAULT_PORT

  /**
   * configFileName names the v2 config file the serve CLI reads through
   * --config; the base composes its landing path, renders the plan entry
   * through the configFileContent override, and writes it before the spawn.
   * The base's json configFormat default is the format the serve CLI reads,
   * so the adapter declares no format of its own.
   */
  protected override configFileName(): string {
    return BASALT_CONFIG_FILE
  }

  constructor(host: LifecycleHost = nodeLifecycleHost, acquire: EngineAcquirer = syncEngineForDeploy) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return BASALT_PARAMETERS
  }

  override modelRef(config: Config): { id: string; name: string } {
    // The serve server answers to the config entry's `alias` (and to the
    // artifact's own file name), so the registrar publishes exactly the
    // name renderLaunch stamps into the entry: basaltServedName resolves it
    // from the artifact file the config names (basaltModelFileName: registry
    // key, .basalt path, or the engine default). A bare config, the Qwen
    // registry key, and the bundled file name all publish the Qwen served
    // id; the DeepSeek key and file publish `DeepSeek-V4.1-Flash`; any
    // other `.basalt` pick publishes its file name, which the engine also
    // accepts. The chat turn then routes to a name the engine lists.
    const served = basaltServedName(basaltModelFileName(basaltModelKey(config)))
    return this.modelRefFor(served)
  }

  override modelInput(config: Config): string[] {
    // The vision control gates the image input. off (the default) reads
    // neither pictures nor video; every other value (dynamic, cpu, a pinned
    // GPU number spelled as a string or a number) reads pictures. Video
    // rides the image input: upstream gates it on vision plus FFmpeg
    // presence, and the plugin `video` switch additionally demands the
    // resolved artifact's facts row to list the input
    // (docs/models/index.md:17): a row without `video` refuses a video
    // part, and an artifact with no row keeps the text/image report
    // because the switch cannot verify an unlisted pack's capability.
    const vision = config.vision
    const imageReads =
      typeof vision === 'number' ||
      (typeof vision === 'string' && vision !== '' && vision !== 'off')
    if (!imageReads) return ['text']
    const facts = basaltFactsRow(basaltModelFileName(basaltModelKey(config)))
    if (config.video === true && facts?.inputs.includes('video') === true) {
      return ['text', 'image', 'video']
    }
    return ['text', 'image']
  }

  /**
   * signatureBinary: the local plan runs the basalt binary, the command-line
   * marker the reserve probe matches on.
   */
  protected override signatureBinary(): string {
    return 'basalt'
  }

  /**
   * signatureExtras: the serve CLI binds the port from the
   * basalt_config.json server block, so the argv never carries the number
   * and the matcher skips the port element; the port stays the model-tie
   * key for the launched-models map.
   */
  protected override signatureExtras(): Partial<EngineLaunchSignature> {
    return { portInArgv: false }
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    // The base renders the pair: the config file lands in the plugin config
    // cache home in the per-engine subdirectory (the base path rule over the
    // declared name), never the model directory, the hub cache, or the
    // engine's git checkout, and the content is the sealed v2 envelope whose
    // models entry carries the download-target placeholder the deploy step
    // restamps with the concrete artifact path. Basalt always declares its
    // config file name, so the base render always returns the pair; the cast
    // names that guarantee for the --config flag instead of re-deriving it.
    const configFile = this.renderConfigFile(config) as NonNullable<LaunchPlan['configFile']>
    // The launch binary is the host OS profile's name (engineBinary, the read
    // the symlink step shares; the .exe on Windows, where the Ninja/MSVC
    // route writes the Release binary). CMake writes it into the profile's
    // buildDir (the repo's bin/ folder), so the launch spells it as
    // a build-tree relative path. The deploy step joins it against the engine
    // directory, so the spawn resolves the real binary without relying on the
    // PATH (a bare name would ENOENT when the rebuild's symlink step has not
    // put it on the path).
    const binary = engineBinary(this.id, _hw.os)!
    const buildDir = engineBuildDir(this.id, _hw.os)
    const binaryPath = buildDir === '' ? binary : join(buildDir, binary)
    // The .basalt artifact the engine serves, resolved from config.model (a
    // registry key, a .basalt file name, or the engine default). It stamps
    // the plan's modelFile field (configFileContent resolves the same file
    // for the envelope entry), so the deploy step downloads exactly the file
    // the entry names without re-parsing the rendered config. Upstream
    // refuses a model entry without a `model`, so the entry placeholder is
    // never empty.
    const modelValue = basaltModelKey(config)
    const modelFile = basaltModelFileName(modelValue)
    // The card's Custom Arguments rows ride the serve command line after the
    // CLI-only --engine-bin pair: words argparse does not know go to the
    // engine as typed (serve/config.py:59-72) and the command line beats the
    // file (docs/configuration/index.md#how-settings-are-given:34), the
    // established merge of the infernix and ninfer adapters.
    const customArgs = customArgFlags(config)
    return {
      engineId: this.id,
      kind: 'process',
      // The serve CLI takes every setting and the model from the config
      // file, so the argv stays fixed. --engine-bin is CLI-only (refused in
      // the config file): it pins the build-tree binary the first token
      // already names, and the Custom Arguments rows follow it.
      argv: [
        binaryPath,
        'serve',
        '--config',
        configFile.path,
        '--engine-bin',
        binaryPath,
        ...customArgs,
      ],
      env: {},
      ...(modelDirectory === '' ? {} : { modelDirectory }),
      // The raw config.model value stamps the plan's modelId (a bare config
      // names the engine's single default model), so the service's
      // launched-models tie compares equal against the provider's stored
      // config.model, the infernix pattern.
      modelId: modelValue !== '' ? modelValue : BASALT_DEFAULT_MODEL_ID,
      modelFile,
      port,
      healthUrl: this.healthUrl(port),
      os: _hw.os,
      // Every setting and the served model ride the v2 config file the
      // deploy step writes; --engine-bin and the Custom Arguments rows are
      // the only argv additions.
      configFile,
    }
  }

  /**
   * configFileContent seals the block map the shared spec renderer produces
   * from the Basalt surface into the v2 envelope the 0.3.0 serve CLI accepts
   * (the version stamp plus the three blocks, in the key order upstream
   * documents). The surface's raw `model` value is a registry key or file
   * name, but the entry must carry an absolute artifact path, so the single
   * models entry is restamped with the download-target placeholder before
   * the envelope is sealed (the deploy step replaces it with the concrete
   * artifact path after the model download). The entry also carries the
   * deterministic API name as `alias`: without one the server reports the
   * artifact's stored `meta.name`, which the plugin cannot know for
   * arbitrary packs, so the entry stamps the same basaltServedName string
   * modelRef publishes and `/v1/models` always lists what DSH routes to.
   */
  protected override configFileContent(config: Config): string {
    // The entry's placeholder path rides the download-target base directory
    // (the hub-cache root for the default layout, the user model directory
    // for an override), and the alias resolves from the artifact file: both
    // read the config the way renderLaunch resolves the plan's modelFile.
    const modelFile = basaltModelFileName(basaltModelKey(config))
    const modelDirectory = typeof config.modelDirectory === 'string' ? config.modelDirectory : ''
    const { baseDir } = modelDownloadTarget(modelDirectory)
    return basaltConfigContent(config, join(baseDir, modelFile), modelFile)
  }

  /**
   * beforeSpawn runs the pre-spawn steps in the order the deleted deploy
   * body ran them: the model-artifact download through the shared core steps
   * (the presence gate, the gated and audited hf download, and the concrete
   * artifact path) and the stamp of that path into the config entry. The
   * base acquires the checkout before this hook and lands the stamped config
   * file right after it, so the artifact path rides the written bytes; the
   * base then resolves argv (the default rule: Basalt's argv is the
   * build-tree path `bin/basalt`, a relative path the shared rule joins,
   * never a bare PATH name) and spawns.
   */
  protected override async beforeSpawn(
    plan: LaunchPlan,
    options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    // The .basalt model artifact the engine serves, downloaded into the model
    // directory. The file name is the basename of the plan's modelFile
    // (renderLaunch stamps it from config.model), so the download fetches
    // exactly the file the config entry names. A bare config (no model
    // directory) downloads into the hub cache (the hub-cache layout, no
    // --local-dir); a user-overridden model directory keeps the flat
    // --local-dir target.
    const { baseDir, useHubCache } = modelDownloadTarget(plan.modelDirectory)
    const modelFile = basename(plan.modelFile ?? BASALT_MODEL_FILE)
    // The repo rides the default model list entry the plan resolves to (the
    // modelId key or the artifact file), so each artifact downloads from its
    // own repo.
    const entry = basaltDownloadEntry(plan.modelId ?? '', modelFile)
    // A model the shared Get-steps routine already downloaded is on disk, so
    // the deploy step skips the re-fetch and a launch after a Get does no
    // duplicate download. Presence is the deterministic snapshot check
    // (modelArtifactPresent), so a blob-only cache left by an interrupted
    // download re-runs the cheap hf download (the CLI reuses the blobs and
    // writes the snapshot links) instead of dead-ending on the later lookup.
    // The 'download' phase reports only when that download actually runs.
    if (!modelArtifactPresent(entry, baseDir, useHubCache)) {
      options?.onProgress?.('download')
      const download = await downloadModelArtifact(
        this.host,
        entry,
        baseDir,
        useHubCache,
        options?.onLog,
      )
      if (!download.ok) return download
    }
    // The concrete artifact path the config entry stamps: the content-
    // addressed hub-cache snapshot (only known after the download) for the
    // default layout, the flat join for a user override. A download the hf
    // CLI reported ok but that left no snapshot (a partial fetch) has no
    // artifact to serve, so the launch fails on the missing path.
    const modelPath = modelArtifactFilePath(entry, baseDir, useHubCache)
    if (modelPath === null) {
      return {
        ok: false,
        detail: `model artifact missing: ${modelFile} (no hub-cache snapshot after download)`,
      }
    }
    // Upstream rejects --model beside --config, so the concrete artifact
    // path lands in the config file's models entry (replacing the
    // renderLaunch placeholder) instead of the argv. Stamping the plan keeps
    // the base write step and the launch record reading the one content the
    // engine will see; content that is not a v2 envelope is written as-is.
    if (plan.configFile !== undefined) {
      plan.configFile.content = configContentWithModelPath(plan.configFile.content, modelPath)
    }
    return { ok: true }
  }

  override async healthCheck(plan: LaunchPlan, options?: HealthCheckOptions): Promise<HealthResult> {
    // The poll itself is the base loop; this override only adds the
    // start-phase reading. Basalt downloads its model in the deploy step, so
    // the engine's own start has no download phase: the shared
    // healthStateFromPoll rule maps the verdict (ready on a 200, the poll's
    // early failed exit passed through, starting while the tracked process
    // has output, failed when it has none or no handle rode the poll). The
    // tracked handle rides into the poll, so a child that exits (a crash)
    // ends the poll early with the failed state the poll stamps.
    const handle = this.tracked(plan)
    const result = await pollHealth(this.host, plan, options, handle)
    return { ...result, state: healthStateFromPoll(result, handle) }
  }
}
