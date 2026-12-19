/**
 * Basalt parameter surface. The declarative `ParameterSpec` data for the
 * Basalt engine (https://github.com/jesdga95/basalt), sourced from the
 * repository's `docs/configuration/index.md` settings tables at clone commit
 * `3548683` (branch `main`, 2026-12-11, latest release 0.7.3); the row-by-row
 * capture with every citation, including the 0.7.0 removal of the fixed-slot
 * lever (`--batch`, `--slots`, the config's `parallel`) that this surface no
 * longer declares, is `docs/basalt-api-gap.md` (sections 1.7 and 12). Basalt
 * is a C++/CUDA engine for the
 * `.basalt` models, Blackwell-only (SM 120 on x86-64, SM 121 on Arm64). Every
 * setting lands in a v2 `basalt_config.json` file the deploy step writes, so
 * each spec carries a `config` deploy target naming where the value nests, one
 * of the three blocks the docs' Where column names: the shared `server`
 * options, the per-model settings of the single `models[]` entry (a docs
 * `entry` row), or the shared `engine` flags; the `BasaltAdapter` renders the
 * file with `configFileFromSpecs` and passes it to `basalt serve --config`.
 *
 * The surface is the curated Q2 set: 48 specs over eight form groups
 * (Engine, Vision, Concurrency, Memory, Sampling, Reasoning, Server,
 * Artifacts). Upstream's remaining settings stay reachable through the card's
 * Custom Arguments rows (the `customArgs` config key): that key is a
 * card-owned field with no spec, the `modelDirectory` precedent, and the
 * serve command line is their home, where words argparse does not know go to
 * the engine as typed (`serve/config.py:60-73`); the Basalt adapter appends
 * them to the serve argv after the `--engine-bin` pair, and a name the
 * binary does not list fails the launch.
 *
 * A spec declares no `defaultValue` when upstream's rule is "absent", "off
 * by leaving it out", or "the model's own": the renderer skips a spec whose
 * config value and default are both absent, so the engine's per-model or
 * automatic rule rules. Two specs carry no `config` target at all: the
 * plugin-side `video` switch, whose render gate lives in the adapter, and the
 * `customArgs` field above. Per-model value sets and bounds live in the
 * option `note` fields and the descriptions: a `hardwareConstraint` sees
 * neither the sibling config keys nor the chosen model, so a wrong pairing is
 * refused by the engine at start, naming the values or limits that fit.
 *
 * Beside the surface, BASALT_MODEL_FACTS is the per-model facts table: the
 * twelve loadable models' context ceilings, accepted kv sets and defaults,
 * input types, drafter-window defaults, build ids, pack repos, published
 * artifact files, and served names, keyed by the registry model id. The
 * default model list (model-defaults.ts) and the served-name stamp below
 * read the table, so pack identity lives once; the VRAM and preset rows
 * (vram.ts, presets.ts) are keyed to its model ids.
 *
 * The data is the surface; the adapter composes it into a `LaunchPlan`.
 * Adding a setting here is a data edit, never an adapter rewire.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basalt
 */

import { basename } from 'node:path'
import type {
  ComboOption,
  Config,
  EnumOption,
  HardwareProfile,
  ParameterSpec,
} from 'dsh-plugin-local-infer/core'

/**
 * The Hugging Face repo and file of the bundled Qwen `.basalt` artifact
 * (the weights, tokenizer, chat template, drafter, vision projector, and
 * default sampling all come from it), the one a bare config serves. The
 * constants live in this leaf module so both the adapter and the default
 * model list import them without a circular edge.
 */
export const BASALT_MODEL_REPO = 'jesdga/Qwen3.8-Flash-Next-Basalt'
export const BASALT_MODEL_FILE = 'Qwen3.8-FN-NVFP4-DQ6_K.basalt'

/**
 * The Hugging Face repo and file of the second `.basalt` artifact the
 * engine serves: the DeepSeek-V4.1-Flash UD-IQ1_M pack the v0.3.0 release
 * notes name. The registry key and the served API id ride beside them, so
 * the default model list, the VRAM and preset rows, the adapter's per-
 * artifact download resolution, and the entry's alias stamp all name the
 * same pack from one place.
 */
export const BASALT_DEEPSEEK_MODEL_REPO = 'jesdga/DeepSeek-V4.1-Flash-1017-Basalt'
export const BASALT_DEEPSEEK_MODEL_FILE = 'DeepSeek-V4.1-Flash-1017-UD-IQ1_M.basalt'

/**
 * The `basalt_config.json` format version the adapter's render envelope
 * stamps under the top-level `version` key. v0.3.0 refuses a file without
 * the stamp as a v1 config; the adapter's envelope reads this constant, so
 * the version lives beside the surface that re-blocked for it.
 */
export const BASALT_CONFIG_VERSION = 2

/**
 * The loopback port the basalt serve CLI binds by default, so a config that
 * names no port launches on it. The port spec's defaultValue and the adapter's
 * port fallback share this one constant.
 */
export const BASALT_DEFAULT_PORT = 8080

/**
 * The model id of the default registry entry a bare config names: the
 * Qwen3.8-Flash-Next `.basalt` artifact the engine serves. The default
 * model list, the built-in preset key, the Basalt VramModel id, and the
 * adapter's plan modelId stamp all share this one constant, so every
 * model-id keyed read of the engine names the same model the card's Model
 * dropdown offers first.
 */
export const BASALT_DEFAULT_MODEL_ID = 'qwen38-flash-next'

/**
 * The registry key and served API id of the second default entry, the
 * DeepSeek-V4.1-Flash UD-IQ1_M pack: `BASALT_DEEPSEEK_MODEL_ID` keys the
 * default model list, the VRAM row, and the preset row, while
 * `BASALT_DEEPSEEK_SERVED_MODEL_ID` is the name the adapter stamps as the
 * config entry's `alias` and the registrar publishes (basaltServedName).
 * The alias pins the name on `/v1/models` because the pack's stored
 * `meta.name` is not known to the plugin.
 */
export const BASALT_DEEPSEEK_MODEL_ID = 'deepseek-v41-flash'
export const BASALT_DEEPSEEK_SERVED_MODEL_ID = 'DeepSeek-V4.1-Flash'

/**
 * The model id the serve server reports the bundled Qwen artifact under:
 * the `meta.name` stored inside the `.basalt` artifact file. The adapter
 * stamps it as the config entry's `alias` and the registrar publishes it
 * (basaltServedName), so `/v1/models` always lists this name and the
 * registry key and the file path are never advertised.
 */
export const BASALT_SERVED_MODEL_ID = 'Qwen3.8-Flash-Next NVIDIA-NVFP4'

/**
 * The KV cache storage formats the card's `kvDtype` field offers: the value
 * set of BASALT_KV_OPTIONS, written as a union so the facts table below can
 * key the per-model accepted sets.
 */
export type BasaltKvFormat = 'fp16' | 'int8' | 'q4_0' | 'k8v4' | 'k8v5' | 'nvfp4' | 'fp8'

/** The input types a `.basalt` pack can read, from the models.json `input` lists. */
export type BasaltModelInput = 'text' | 'image' | 'video'

/**
 * The pack's own `spec` drafter-window default. 'drafts-plus-anchor' is the
 * Gemma 4 rule: the assistant drafter's own draft count plus the anchor
 * token, a number the plugin does not read from the pack (the form leaves
 * the field unset and the pack's rule rules).
 */
export type BasaltSpecDefault = number | 'drafts-plus-anchor'

/**
 * The registry model ids of the twelve loadable `.basalt` models, the keys of
 * BASALT_MODEL_FACTS, DEFAULT_MODELS' basalt rows, the Basalt VramModel ids,
 * and the Basalt preset keys.
 */
export type BasaltModelId =
  | typeof BASALT_DEFAULT_MODEL_ID
  | typeof BASALT_DEEPSEEK_MODEL_ID
  | 'qwen38-27b'
  | 'qwen4-35b-a3b'
  | 'qwen36-35b-a3b'
  | 'hy4-flash'
  | 'inkling-2-mini'
  | 'ernie-55-flash'
  | 'gemma-4-26b-a4b'
  | 'gemma-4-31b'
  | 'gemma-4-12b'
  | 'muse-glimmer-15-30b'

/**
 * One BASALT_MODEL_FACTS row: the per-model facts a card or a plan needs to
 * know about one `.basalt` pack, all cited to the upstream docs at clone
 * commit `3548683`.
 */
export interface BasaltModelFacts {
  /** The card Model dropdown label: the model name and the published pack's quantization. */
  readonly label: string
  /** The `maxContext` ceiling, the docs/models/index.md:12 `--max-context` cap. */
  readonly contextCeiling: number
  /** The `kv` values the model accepts, in docs/models/index.md:18 order. */
  readonly kvFormats: readonly BasaltKvFormat[]
  /** The `kv` the pack runs when the setting stays absent. */
  readonly kvDefault: BasaltKvFormat
  /** The input types the pack reads, docs/models/index.md:16-17. */
  readonly inputs: readonly BasaltModelInput[]
  /**
   * The window the pack's drafter uses when `spec` stays absent,
   * docs/models/index.md:13.
   */
  readonly specDefault: BasaltSpecDefault
  /**
   * The architecture build id the BASALT_MODELS build-target flag names,
   * docs/models/index.md:9.
   */
  readonly buildId: string
  /** The pack's Hugging Face repo, the models.json `pack` field. */
  readonly repo: string
  /** The published `.basalt` file the deploy step downloads from the repo. */
  readonly file: string
  /**
   * The name the API answers to and `/v1/models` lists (the config entry's
   * `alias` stamp). The two packs the engine shipped before this plugin
   * carried them keep their historical served ids; the later rows carry the
   * models.json `name` field.
   */
  readonly servedName: string
}

/**
 * BASALT_MODEL_FACTS is the Basalt per-model facts table, keyed by registry
 * model id in the order the card's Model dropdown lists the twelve loadable
 * models. Every row gathers what the engine and the card need per model, so
 * the pack facts live once: the default model list projects its basalt rows
 * from here (model-defaults.ts), the adapter's served-name stamp reads the
 * `servedName` column, and the VRAM and preset rows key to these ids. The
 * DSpark, MTP, DFlash, DFly2, and Gemma assistant drafters are all sections
 * inside the single `.basalt` file, so each model has one download artifact.
 * GLM-5.3-Flash has no published pack (docs/models/models.json:14 `pack: null`), so Q5
 * leaves it out: its manual conversion outputs arrive through a Custom model
 * path and the `basaltServedName` basename fallback. Muse Glimmer 1.5 joins
 * from the `docs/models/museglimmer.md` guide fetched 2026-12-19; its
 * `docs/models/models.json` row still lags (text-only input, `pack: null`),
 * and the guide is the cited source. Mistral 5 Nano has a published pack on
 * current upstream `main` but no row here: the surface baseline (clone
 * commit `3548683`) predates it. The row-by-row capture with the pack sizes
 * is `docs/basalt-api-gap.md` section 11.
 */
export const BASALT_MODEL_FACTS: Readonly<Record<BasaltModelId, BasaltModelFacts>> = {
  // Qwen3.8-Flash-Next: the default pack a bare config names
  // (docs/models/index.md:10). Video rides the image input
  // (docs/models/index.md:17).
  [BASALT_DEFAULT_MODEL_ID]: {
    label: 'Basalt Qwen3.8-Flash-Next (NVFP4 DQ6_K)',
    contextCeiling: 262144,
    // The `--kv` cell of docs/models/index.md:18; nvfp4 joined with 0.6.1.
    kvFormats: ['fp16', 'int8', 'nvfp4', 'q4_0', 'k8v4', 'k8v5'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 8, // MTP drafter in the pack
    buildId: 'qwen4exp',
    repo: BASALT_MODEL_REPO,
    file: BASALT_MODEL_FILE,
    servedName: BASALT_SERVED_MODEL_ID,
  },
  // DeepSeek-V4.1-Flash: the pack the v0.3.0 release notes name, fp8 KV by
  // default (920 bytes per position,
  // docs/configuration/index.md#context-and-kv-cache:120, the `kv` row, and
  // docs/models/deepseek41.md:78).
  [BASALT_DEEPSEEK_MODEL_ID]: {
    label: 'Basalt DeepSeek-V4.1-Flash (UD-IQ1_M)',
    contextCeiling: 1048576,
    kvFormats: ['fp8', 'fp16'],
    kvDefault: 'fp8',
    inputs: ['text', 'image'],
    specDefault: 6, // DSpark drafter inside the pack (docs/model-file/deepseek.md:9-15)
    buildId: 'deepseek41',
    repo: BASALT_DEEPSEEK_MODEL_REPO,
    file: BASALT_DEEPSEEK_MODEL_FILE,
    servedName: BASALT_DEEPSEEK_SERVED_MODEL_ID,
  },
  // Qwen3.8-27B: the dense pack built from QUASAR's checkpoint
  // (docs/models/index.md:10); the context passes 262,144 only with
  // `--rope-scaling yarn` (docs/models/index.md:12). One request runs at a time unless
  // `--max-running` asks for up to 64 slots from the model's KV pool
  // (docs/models/qwen38-27b.md:64); DFlash 2 block drafter, else the MTP
  // layer (docs/models/index.md:13).
  'qwen38-27b': {
    label: 'Basalt Qwen3.8-27B (NVFP4)',
    contextCeiling: 262144,
    kvFormats: ['fp16', 'int8', 'nvfp4', 'k8v5'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 16,
    buildId: 'qwen35',
    repo: 'jesdga/Qwen3.8-27B-Basalt',
    file: 'Qwen3.8-27B-QUASAR-NVFP4.basalt',
    servedName: 'Qwen3.8 27B',
  },
  // Qwen4-35B-A3B: the MoE pack built from Qwen's BF16 checkpoint
  // (docs/models/index.md:10), on the same engine as Qwen3.8-Flash-Next
  // (buildId `qwen4exp`). int8 is the recommended kv; q4_0, k8v4 and k8v5
  // are accepted and not measured (docs/models/index.md:18). KV-pool slots
  // run up to 64 with `--max-running` (default 1)
  // (docs/models/index.md:22). The repo also publishes
  // `Qwen4-35B-A3B-MXFP8.basalt` (61.9 GB, the 0.7.2 8-bit pack: MXFP8
  // experts and Q8_0 projections, one card only); the NVFP4 file is the
  // default (docs/models/qwen4-35b-a3b.md:12-13, docs/changelog/0.7.2.md:7).
  'qwen4-35b-a3b': {
    label: 'Basalt Qwen4-35B-A3B (NVFP4)',
    contextCeiling: 1048576,
    kvFormats: ['fp16', 'int8', 'nvfp4', 'q4_0', 'k8v4', 'k8v5'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 8, // DFlash 2 block drafter in the pack
    buildId: 'qwen4exp',
    repo: 'jesdga/Qwen4-35B-A3B-Basalt',
    file: 'Qwen4-35B-A3B-NVFP4.basalt',
    servedName: 'Qwen4 35B A3B',
  },
  // Qwen3.6-35B-A3B: the MoE pack built from Qwen's BF16 checkpoint
  // (docs/models/index.md:10). Single card only, multi-GPU refused
  // (docs/models/qwen36-35b-a3b.md:18); one request runs at a time unless
  // `--max-running` asks for up to 64 slots from the KV pool (:20).
  'qwen36-35b-a3b': {
    label: 'Basalt Qwen3.6-35B-A3B (NVFP4)',
    contextCeiling: 262144,
    kvFormats: ['fp16', 'int8', 'nvfp4', 'k8v5'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 8, // MTP drafter in the pack
    buildId: 'qwen35moe',
    repo: 'jesdga/Qwen3.6-35B-A3B-Basalt',
    file: 'Qwen3.6-35B-A3B-NVFP4.basalt',
    servedName: 'Qwen3.6 35B A3B',
  },
  // Hy4-flash: the NVFP4 pack built from Tencent's BF16 checkpoint
  // (docs/models/index.md:10).
  'hy4-flash': {
    label: 'Basalt Hy4-flash (NVFP4)',
    contextCeiling: 1048576,
    kvFormats: ['fp16', 'fp8'],
    kvDefault: 'fp16',
    inputs: ['text', 'image'],
    specDefault: 6, // DFly2 block drafter in the pack
    buildId: 'hy4flash',
    repo: 'jesdga/Hy4-flash-Basalt',
    file: 'Hy4-flash-NVFP4.basalt',
    servedName: 'Hy4-flash',
  },
  // Inkling-2-Mini: NVFP4-MX8 is the repo's only published pack;
  // `Inkling-2-Mini-NVFP4-DQ8.basalt` is named loadable
  // (docs/models/inkling2.md:19) but not published. One request runs at a
  // time unless `--max-running` asks for up to 64 slots, on one card or two
  // (docs/models/inkling2.md:222), while the models index leaves this model's
  // slot figure not measured (docs/models/index.md:22). Its unset
  // `vram-reserve-mib` is the 1 GiB it shares with Gemma 4, and the model
  // sizes its spill and sessions against the reserve it is given
  // (docs/configuration/index.md#expert-cache-and-memory:131).
  'inkling-2-mini': {
    label: 'Basalt Inkling-2-Mini (NVFP4 MX8)',
    contextCeiling: 1048576,
    kvFormats: ['fp16', 'fp8', 'int8', 'nvfp4'],
    kvDefault: 'fp16',
    inputs: ['text', 'image'],
    specDefault: 8, // DSpark drafter in the pack (BF16, 0.6 GB)
    buildId: 'inkling2',
    repo: 'jesdga/Inkling-2-Mini-Basalt',
    file: 'Inkling-2-Mini-NVFP4-MX8.basalt',
    servedName: 'Inkling 2 Mini',
  },
  // ERNIE-5.5-Flash: the text-only preview (docs/models/ernie55.md:7), the
  // one pack published with its DSpark drafter attached
  // (docs/models/ernie55.md:11-16).
  'ernie-55-flash': {
    label: 'Basalt ERNIE-5.5-Flash (MXFP4)',
    contextCeiling: 1048576,
    kvFormats: ['fp8', 'fp16'],
    kvDefault: 'fp8',
    inputs: ['text'],
    specDefault: 8, // DSpark, 3-stage, up to 7 tokens a window (docs/models/ernie55.md:50)
    buildId: 'ernie55',
    repo: 'florian862-art/ERNIE-5.5-Flash-Preview-Basalt',
    file: 'ERNIE-5.5-Flash-Preview-MXFP4.basalt',
    servedName: 'ERNIE 5.5 Flash',
  },
  // The three Gemma 4 packs share one repo, the `gemma4` build id, and the
  // assistant drafter, whose `--spec` default is its own draft count plus
  // the anchor (docs/models/gemma4.md:49). Built from Google's BF16
  // checkpoints (docs/models/index.md:10). One request runs at a time unless
  // `--max-running` asks for up to 64 slots from the KV pool
  // (docs/models/gemma4.md:87), while the models index leaves this model's
  // slot figure not measured (docs/models/index.md:22).
  'gemma-4-26b-a4b': {
    label: 'Basalt Gemma-4-26B-A4B (NVFP4 F8)',
    contextCeiling: 262144,
    kvFormats: ['fp16', 'fp8'],
    kvDefault: 'fp16',
    inputs: ['text', 'image'],
    specDefault: 'drafts-plus-anchor',
    buildId: 'gemma4',
    repo: 'jesdga/Gemma-4-Basalt',
    file: 'Gemma-4-26B-A4B-it-NVFP4-F8.basalt',
    servedName: 'Gemma 4 26B A4B',
  },
  'gemma-4-31b': {
    label: 'Basalt Gemma-4-31B (NVFP4 F8)',
    contextCeiling: 262144,
    kvFormats: ['fp16', 'fp8'],
    kvDefault: 'fp16',
    inputs: ['text', 'image'],
    specDefault: 'drafts-plus-anchor',
    buildId: 'gemma4',
    repo: 'jesdga/Gemma-4-Basalt',
    file: 'Gemma-4-31B-it-NVFP4-F8.basalt',
    servedName: 'Gemma 4 31B',
  },
  // The 12B pack reads text only (docs/models/index.md:16).
  'gemma-4-12b': {
    label: 'Basalt Gemma-4-12B (F8)',
    contextCeiling: 262144,
    kvFormats: ['fp16', 'fp8'],
    kvDefault: 'fp16',
    inputs: ['text'],
    specDefault: 'drafts-plus-anchor',
    buildId: 'gemma4',
    repo: 'jesdga/Gemma-4-Basalt',
    file: 'Gemma-4-12B-it-F8.basalt',
    servedName: 'Gemma 4 12B',
  },
  // Muse Glimmer 1.5 30B: Meta's dense pack, built from Meta's NVFP4
  // release bit for bit (docs/models/museglimmer.md#pack, fetched
  // 2026-12-19). The 39 windowed layers keep fixed 4,096-position rings;
  // the 13 global layers grow with `--max-context` up to 1,048,576
  // (docs/models/museglimmer.md#memory). One request runs at a time
  // unless `--max-running` asks for up to 64 (#slots). `--gpu-mode peer`
  // is refused: a dense model has no experts to lend; split runs up to
  // 8 cards with the main card filled first (#several-cards).
  'muse-glimmer-15-30b': {
    label: 'Basalt Muse Glimmer 1.5 30B (NVFP4)',
    contextCeiling: 1048576,
    // The `--kv` set of docs/models/museglimmer.md#memory: fp16 default,
    // int8, fp8, nvfp4 (nvfp4 quantizes only the 13 global layers; Meta's
    // recipe).
    kvFormats: ['fp16', 'int8', 'fp8', 'nvfp4'],
    kvDefault: 'fp16',
    inputs: ['text', 'image', 'video'],
    specDefault: 16, // DFlash 2 drafter in the pack (docs/models/museglimmer.md#drafter)
    buildId: 'museglimmer',
    repo: 'jesdga/Muse-Glimmer-1.5-Basalt',
    file: 'Muse-Glimmer-1.5-30B-NVFP4.basalt',
    servedName: 'Muse Glimmer 1.5', // the models.json `name` field
  },
}

/**
 * The KV cache storage formats Basalt serves, in the order the form
 * dropdown lists them. The union is the choice list because the surface is
 * one list for every model; each `note` names the models that take the
 * value and the bytes it costs, from the per-model sets and per-cell
 * figures of `docs/configuration/index.md#context-and-kv-cache:120` and
 * `docs/models/index.md:18`. A model refuses another model's value and stops
 * the start naming the values it runs, which is the enforcement the surface
 * cannot do: the form shows one list for every model, and the per-model
 * accepted sets and defaults live in BASALT_MODEL_FACTS above.
 */
export const BASALT_KV_OPTIONS: readonly EnumOption[] = [
  {
    value: 'fp16',
    label: 'fp16',
    note: 'the widest KV pool, and the default on every model but DeepSeek-V4.1-Flash and ERNIE-5.5-Flash, which default to fp8; DeepSeek pays 3,200 B per position against fp8 at 920, ERNIE-5.5-Flash about 8.7 KB against about 4.5 KB',
  },
  {
    value: 'int8',
    label: 'int8',
    note: 'about half of fp16 per position: Qwen3.8-Flash-Next, Qwen4-35B-A3B (the recommended value there), Qwen3.8-27B at 33 KiB, Qwen3.6-35B-A3B and Inkling-2-Mini at 18 KiB per position, Muse Glimmer 1.5 at 6.9 KiB over its 13 global layers',
  },
  {
    value: 'q4_0',
    label: 'q4_0',
    note: '4-bit after a Hadamard rotation, about half of int8 again: Qwen3.8-Flash-Next, and accepted and not measured on Qwen4-35B-A3B; no other model takes it',
  },
  {
    value: 'k8v4',
    label: 'k8v4',
    note: 'K in int8, V in rotated 4-bit, 816 B per cell against int8 at 1,056: Qwen3.8-Flash-Next, and accepted and not measured on Qwen4-35B-A3B; it is the one format that does not run with resident KV cells',
  },
  {
    value: 'k8v5',
    label: 'k8v5',
    note: 'K as Q8_0 and V as Q5_1 over a rotation of both sides, experimental, and every cell stays on one card: Flash-Next 928 B per cell (45.3% of fp16), Qwen3.8-27B 29 KiB against int8 at 33 KiB and Qwen3.6-35B-A3B 9.1 KiB against 10.3 KiB per position; accepted and not measured on Qwen4-35B-A3B; on Qwen3.8-27B it refuses resident KV cells',
  },
  {
    value: 'nvfp4',
    label: 'nvfp4',
    note: 'E2M1 codes with an E4M3 scale per 16 values after a rotation, about half of int8: Qwen3.8-Flash-Next, Qwen4-35B-A3B (a measured value there) and Qwen3.6-35B-A3B; Qwen3.8-27B pays about a quarter of fp16 for it, on one card and without resident KV cells; Inkling-2-Mini 10 KiB per position with its fixed sliding-window rings left fp8, Muse Glimmer 1.5 3.7 KiB per position over its 13 global layers, Meta\'s recipe, with its fixed window rings left fp16',
  },
  {
    value: 'fp8',
    label: 'fp8',
    note: 'the default on DeepSeek-V4.1-Flash (920 B per position) and ERNIE-5.5-Flash (about 4.5 KB against about 8.7 KB in fp16); also Hy4-flash, Inkling-2-Mini, which halves its full-attention caches, and the Gemma 4 packs; Muse Glimmer 1.5 takes it at 6.5 KiB per position against fp16 at 13 KiB, and its window rings quantize with it',
  },
] as const

/**
 * The image-input modes, from `docs/configuration/index.md#vision:218` and
 * the per-model restriction of `docs/models/index.md:16`, which the notes
 * carry: only Qwen3.8-Flash-Next takes `cpu` or a GPU number, the other
 * vision models read `dynamic` only, ERNIE-5.5-Flash and the Gemma 4 12B pack
 * read text only, and GLM-5.3-Flash is not ported. A combo control offers the
 * named modes and accepts a free-text GPU number; the key refuses a boolean,
 * so the value is always one of these words or a card number.
 */
export const BASALT_VISION_OPTIONS: readonly ComboOption[] = [
  { value: 'off', label: 'off', note: 'no image input; the default', source: 'engine' },
  {
    value: 'dynamic',
    label: 'dynamic',
    note: 'inside the engine, borrowing expert-cache slots while it reads; the only mode DeepSeek-V4.1-Flash, Qwen3.8-27B, Qwen4-35B-A3B, Qwen3.6-35B-A3B, Hy4-flash, Inkling-2-Mini, the Gemma 4 26B A4B and 31B packs, and Muse Glimmer 1.5 take',
    source: 'engine',
  },
  {
    value: 'cpu',
    label: 'cpu',
    note: 'the encoder runs on the CPU, no VRAM, slow; Qwen3.8-Flash-Next only',
    source: 'engine',
  },
] as const

/**
 * The expert-cache sizes. `auto` takes as many expert blobs as fit in the
 * VRAM left after the weights, the session and the reserve; a free-text
 * count pins the number of blobs. The combo control offers `auto` and
 * accepts a free-text count.
 */
export const BASALT_EXPERT_CACHE_OPTIONS: readonly ComboOption[] = [
  {
    value: 'auto',
    label: 'auto',
    note: 'as many expert blobs as fit after the weights and the reserve; the default',
    source: 'engine',
  },
] as const

/**
 * The multi-GPU modes of the `gpu-mode` row `docs/configuration/index.md:111`
 * and the modes table `docs/configuration/gpus.md:41-49`, with each model's
 * card counts in the notes. `pool` is the server's mode
 * (`docs/configuration/gpus.md:54-59`) and the plugin always launches
 * `basalt serve`, so the list carries it. `tensor` is a reserved name no
 * model runs yet, listed because the engine accepts the word and names the
 * modes a model runs when it refuses one. `docs/models/index.md:19-20`
 * disagrees with the modes table and the model guides about `split` for
 * DeepSeek-V4.1-Flash, Hy4-flash and ERNIE-5.5-Flash; the notes follow the
 * table and the guides (`docs/models/deepseek41.md:85`,
 * `docs/models/hy4-flash.md:95`, `docs/models/ernie55.md:81`). GLM-5.3-Flash
 * runs peer on two cards (`docs/configuration/gpus.md:49`) and is named in
 * no note here because it has no pack row.
 */
const GPU_MODE_OPTIONS: readonly EnumOption[] = [
  {
    value: 'peer',
    label: 'peer',
    note: 'the main card runs every layer and the rest help: Flash-Next and Qwen4-35B-A3B up to 4 (not measured on Qwen4-35B-A3B), DeepSeek-V4.1-Flash 5, Hy4-flash and ERNIE-5.5-Flash 4, Qwen3.8-27B and Inkling-2-Mini 2; refused for Qwen3.6-35B-A3B, Gemma 4 and Muse Glimmer 1.5',
  },
  {
    value: 'split',
    label: 'split',
    note: 'the layers divide between the cards in order: Flash-Next, Qwen3.8-27B and Qwen4-35B-A3B (not measured there) up to 8, DeepSeek-V4.1-Flash, Hy4-flash, Inkling-2-Mini and ERNIE-5.5-Flash 2, Muse Glimmer 1.5 up to 8 with the main card filled first; refused for Qwen3.6-35B-A3B and Gemma 4',
  },
  {
    value: 'pool',
    label: 'pool',
    note: 'the server runs one single-GPU engine per named card, each with its own model and KV cache; the max running cap applies per replica, and pool has no GPU shares',
  },
  { value: 'tensor', label: 'tensor', note: 'the name is reserved; no model runs it' },
] as const

/**
 * The RoPE scaling rules of `docs/configuration/index.md#context-and-kv-cache:122`,
 * a Qwen3.8-Flash-Next and Qwen3.8-27B knob.
 */
const ROPE_SCALING_OPTIONS: readonly EnumOption[] = [
  { value: 'none', label: 'none', note: 'no extension; the trained length only' },
  { value: 'linear', label: 'linear', note: 'positions scaled by the RoPE scale, in a line' },
  {
    value: 'yarn',
    label: 'yarn',
    note: 'the stronger extension; how Qwen3.8-27B reaches past its 262,144 native context',
  },
] as const

/**
 * The thinking levels of `docs/configuration/index.md:86`. The union
 * is the choice list; `docs/models/index.md:15` gives the per-model sets in
 * the notes, and a model refuses a level it does not read. Inkling 2 Mini's
 * chat template has one more level, `minimal` (0.1 on its own scale,
 * `docs/models/inkling2.md:250`), and Inkling also reads a 1-to-100 number:
 * both reach the template through a request's own reasoning field, never
 * through this setting, whose argument list names the six words here
 * (`serve/config.py:746`). So `minimal` stays out of the list.
 */
const REASONING_EFFORT_OPTIONS: readonly EnumOption[] = [
  { value: 'none', label: 'none', note: 'no thinking; Gemma 4 reads only this level or thinking on' },
  { value: 'low', label: 'low', note: 'DeepSeek gives it 50 of 100; Hy4-flash renders it as high' },
  { value: 'medium', label: 'medium', note: 'DeepSeek 75; Hy4-flash renders it as high' },
  { value: 'high', label: 'high', note: 'the level every model reads; Qwen3.8-Flash-Next, Qwen3.8-27B, Qwen3.6-35B-A3B and ERNIE-5.5-Flash take it for max, DeepSeek-V4.1-Flash for 75 of 100' },
  { value: 'xhigh', label: 'xhigh', note: 'Inkling 2 Mini and Muse Glimmer 1.5 (512 in its template); every other model refuses it' },
  { value: 'max', label: 'max', note: 'DeepSeek 100; Qwen4-35B-A3B and Muse Glimmer 1.5 read max as their xhigh template level; Muse Glimmer 1.5 reads none as low; Inkling 2 Mini also reads a 1-to-100 number and a minimal level, both from a request\'s own reasoning field and not from this setting' },
] as const

/**
 * The `answer-room` choices: `auto` lets the engine size the room, and the
 * combo control takes a free-text whole number for a fixed one
 * (`serve/config.py:586-596` accepts either).
 */
const ANSWER_ROOM_OPTIONS: readonly ComboOption[] = [
  {
    value: 'auto',
    label: 'auto',
    note: 'the engine keeps the room the thinking and the answer need; the default',
    source: 'engine',
  },
] as const

/**
 * The repeatable-key spelling: `docs/configuration/index.md#how-settings-are-given:33-34`
 * gives a repeatable option a list in the config file, and the server reads a
 * list or one value (`serve/config.py:146-148`). One comma-separated form row
 * therefore renders as the list the key wants, with blanks dropped.
 */
function repeatableList(value: unknown): unknown {
  if (typeof value !== 'string') return value
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

/**
 * The Basalt `ParameterSpec` surface, in form order. Every spec carries a
 * `config` deploy target naming its v2 `basalt_config.json` placement:
 * shared server options under `server`, per-model settings merged into the
 * single `models[]` entry, and shared engine flags under `engine`. The
 * multi-word keys name their flag spelling in `deploy.key`; the config
 * parser lowercases the key and turns `_` into `-`, so the dash form is the
 * one it matches. One spec declares an empty target list instead: `video`,
 * the plugin-side switch the adapter's envelope gate reads. The Custom
 * Arguments rows the card writes to `config.customArgs` are no spec at all,
 * the `modelDirectory` precedent: a card-owned config field whose words the
 * adapter appends to the command line.
 */
export const BASALT_PARAMETERS: readonly ParameterSpec[] = [
  // --- Engine: the serve address, the cards, and the engine-side knobs.
  {
    key: 'port',
    label: 'Port',
    description:
      'The loopback port the engine serves its OpenAI endpoint and health check on. The registrar publishes it as the model base URL.',
    // The port is a typed number, not a range strip: a 1..65535 drag slider is
    // noise, so `slider: false` renders the plain number entry only.
    form: { kind: 'number', min: 1, max: 65535, step: 1, slider: false },
    // The port the basalt serve CLI binds by default, so the form seeds the
    // value the adapter's own fallback uses when a config names no port.
    defaultValue: BASALT_DEFAULT_PORT,
    group: 'Engine',
    deploy: { target: 'config', block: 'server' },
  },
  {
    key: 'host',
    label: 'Host',
    description:
      'The address to listen on. 127.0.0.1 serves this machine only; 0.0.0.0 also serves the network, which needs an API key.',
    form: { kind: 'text', placeholder: '127.0.0.1' },
    defaultValue: '127.0.0.1',
    group: 'Engine',
    deploy: { target: 'config', block: 'server' },
  },
  {
    key: 'gpu',
    label: 'GPU',
    description:
      'The cards the model runs on, numbered as nvidia-smi numbers them: 0 for one card, 0,1 for several, or all for every visible card in order. The first card named is the main card. Two or more cards need a GPU mode; one card takes none. Left unset the engine takes GPU 0 and warns once about the cards it leaves idle.',
    form: { kind: 'text', placeholder: '0' },
    group: 'Engine',
    // docs/configuration/index.md#model-and-gpus:110 and gpus.md#gpus:11: the
    // values are "0", "0,1" or "all". `auto` has been a refused value since
    // 0.5.7 (gpus.md#gpus:23), so the field no longer suggests it.
    // Basalt is Blackwell-only: the engine is compiled for SM 120 (the x86-64
    // cards) or SM 121 (the Arm64 integrated GPU, docs/arm64.md:3-5),
    // and its NVFP4 expert kernels need one. The accepted capability pair is
    // gated in basaltSmSupported (the same read the basalt-needs-blackwell
    // guideline makes); a card of another capability, or no card at all,
    // cannot run it, so the error names the fix before the engine starts.
    hardwareConstraint: (_value, hw: HardwareProfile) => {
      const sm = hw.gpu?.sm ?? 0
      if (!basaltSmSupported(sm)) {
        return {
          ok: false,
          severity: 'error',
          message: `Basalt needs an NVIDIA Blackwell GPU (SM 120, or SM 121 on an Arm64 build); this machine reports SM ${sm}.`,
        }
      }
      return { ok: true }
    },
    deploy: { target: 'config', block: 'models[]' },
  },
  {
    key: 'gpuMode',
    label: 'GPU mode',
    description:
      'What the cards do together, needed when GPU names two or more cards and an error with one. peer keeps every layer on the main card while the others help; split divides the layers between the cards in order; pool runs one single-GPU engine per named card, the server\'s mode; tensor is a reserved name no model runs yet. A mode the model cannot run is refused with the modes it does run.',
    form: { kind: 'enum', options: [...GPU_MODE_OPTIONS] },
    group: 'Engine',
    // docs/configuration/index.md#model-and-gpus:111 and
    // gpus.md#request-pooling:56: the server takes pool, and this engine
    // always starts `basalt serve`. No default, so an untouched field stays
    // out of the entry and a one-card run never sends a mode the engine would
    // refuse.
    deploy: { target: 'config', block: 'models[]', key: 'gpu-mode' },
  },
  {
    key: 'gpuShare',
    label: 'GPU shares',
    description:
      'The relative share of each card named by GPU, one positive number per card in GPU order, for example 3,1. What the share divides follows the mode: the bytes each card holds under split, the experts and prompt layers under peer. Left unset the mode picks the split from the free VRAM at start.',
    form: { kind: 'text', placeholder: '3,1' },
    group: 'Engine',
    // docs/configuration/index.md#model-and-gpus:112. The file takes the comma
    // string or a list of numbers (serve/config.py:138-141), and an error
    // with one card, so the field stays unset for a single-card run.
    deploy: { target: 'config', block: 'models[]', key: 'gpu-share' },
  },
  {
    key: 'peerReserveMib',
    label: 'Peer reserve',
    description:
      'How much VRAM (in MiB) the second card keeps free after its experts and prompt buffers. Raise it when the start says the peer buffers do not fit.',
    // The figure is typed, not dragged: it is a per-machine tuning number
    // with no documented ceiling.
    form: { kind: 'number', min: 0, step: 1, unit: 'MiB', slider: false },
    defaultValue: 600,
    group: 'Engine',
    // docs/configuration/index.md#model-and-gpus:113: an engine flag, MiB,
    // default 600. In the engine block a flag a model lacks is left out for
    // that model, so the declared default is safe for every model.
    deploy: { target: 'config', block: 'engine', key: 'peer-reserve-mib' },
  },
  {
    key: 'vision',
    label: 'Vision input',
    description:
      'Whether the model reads pictures, and where the encoder runs. off reads none; dynamic borrows expert-cache slots inside the engine only while it reads an image; cpu runs the encoder on the CPU; a GPU number runs a sidecar encoder on that card. Video input rides this setting plus FFmpeg on the machine.',
    form: { kind: 'combo', options: [...BASALT_VISION_OPTIONS] },
    defaultValue: 'off',
    group: 'Engine',
    // docs/configuration/index.md#vision:218. Only Qwen3.8-Flash-Next takes
    // cpu or a GPU number; the notes carry that, because the key is refused
    // as a boolean (serve/config.py:122-126) and a mode a model lacks stops
    // the start (docs/models/index.md:16).
    deploy: { target: 'config', block: 'models[]' },
  },
  {
    key: 'prefill',
    label: 'Prefill chunk',
    description:
      'The prompt is read in batched chunks of this many tokens, on Qwen3.8-Flash-Next only. auto takes the largest chunk the expert cache can lend up to the pack\'s own ceiling; auto:8192, auto:16384 or auto:32768 caps what auto may pick; a plain number pins the chunk size.',
    form: { kind: 'text', placeholder: 'auto or auto:N' },
    defaultValue: 'auto',
    group: 'Engine',
    // docs/configuration/index.md#prompt-processing:156: `auto`, `auto:N`
    // (N of 8192, 16384 or 32768, the ceiling auto may pick; the CLI help at
    // src/program/cli/help.cpp:180-184), or a token count. Flash-Next only.
    deploy: { target: 'config', block: 'engine' },
  },
  {
    key: 'spec',
    label: 'Speculation',
    description:
      'The drafter proposes tokens and the model verifies windows of at most this many. 0 or 1 turns speculation off. Each pack has its own default window: 8 for Qwen3.8-Flash-Next, Qwen4-35B-A3B, Qwen3.6-35B-A3B, Inkling 2 Mini and ERNIE-5.5-Flash, 6 for DeepSeek-V4.1-Flash and Hy4-flash, 16 for Qwen3.8-27B and Muse Glimmer 1.5, the Gemma 4 packs use their assistant drafter\'s own draft count plus the anchor, and GLM-5.3-Flash is off until asked. Qwen4-35B-A3B\'s pack holds both a DFlash 2 block drafter and an MTP drafter: the drafter key picks which one drafts, dflash2 on one card or beside a peer and mtp with a layer split, and it reaches the engine through Custom Arguments.',
    form: { kind: 'number', min: 0, max: 16, step: 1, unit: 'tokens' },
    group: 'Engine',
    // No defaultValue on purpose (docs/configuration/index.md#drafting:167,
    // the drafter key at :168, per-model defaults docs/models/index.md:13).
    // The 16 form cap is the :167 row's own ceiling: Qwen3.8-27B speculates
    // with windows up to 16. A spec with no default and no config value is
    // omitted by the renderer
    // (core spec-render.ts specConfigValue), so leaving the field alone lets
    // the engine's own per-model default rule. The pinned 8 this replaces
    // already overrode DeepSeek's documented 6 and would pin 8 over 16, 6,
    // and 0.
    deploy: { target: 'config', block: 'engine' },
  },

  // --- Vision and video: the image sources, and the video budget the Q3
  // decision pairs with the plugin-side video switch.
  {
    key: 'video',
    label: 'Video input',
    description:
      'Lets a message name a video, read as frames scaled to fit the Video token budget. Needs vision on, FFmpeg 6 to 9 on the machine, and a model that reads video (Qwen3.8-Flash-Next, Qwen3.8-27B, Qwen4-35B-A3B, Qwen3.6-35B-A3B and Muse Glimmer 1.5; the others refuse a video part). Off keeps the budget out of the model entry.',
    form: { kind: 'boolean' },
    defaultValue: false,
    group: 'Vision',
    // An empty deploy target list: upstream has no video key, and an
    // unexpected key in a model entry stops the start
    // (serve/config.py:203-250). Upstream gates video on vision plus FFmpeg
    // presence; the Q3 decision gives the card an explicit switch, and the
    // adapter's envelope seal applies it: the sealed entry keeps
    // `video-max-tokens` only when this switch is on and the resolved
    // model's facts row lists video (a row-less custom artifact passes
    // through), because the spec renderer cannot express "absent while a
    // sibling switch is off".
    deploy: [],
  },
  {
    key: 'videoMaxTokens',
    label: 'Video token budget',
    description:
      'The most image tokens one video may take over all of its frames, 64 to 262144. Every frame is scaled to one size so the whole video fits this budget; a larger figure keeps more detail for more KV. A video part may also ask for its own frame rate and frame count (4 to 768 frames, 2 a second by default). Left alone, the model runs its own video budget, else 8192.',
    form: { kind: 'number', min: 64, max: 262144, step: 1, unit: 'tokens' },
    group: 'Vision',
    // docs/configuration/index.md#vision:223 (the 64 to 262144 range, whose
    // top the old 65536 form cap blocked, and the default "the model's own
    // video budget, else 8192") and its `video_tokens` argparse type
    // (serve/config.py:610-618). No defaultValue: the row's default is the
    // pack's own budget, so the pinned 8192 decided over every pack that
    // carries one, the same shape as the removed `parallel` defect. The
    // adapter's envelope seal renders this key into the entry only when the
    // `video` switch is on and the resolved facts row lists video; off or
    // unsupported runs omit the key and the pack's own budget stays in force.
    deploy: { target: 'config', block: 'models[]', key: 'video-max-tokens' },
  },
  {
    key: 'imageUrlHost',
    label: 'Image URL host',
    description:
      'A host whose http(s) image URLs other machines may load, spelled HOST or HOST:PORT. Separate several hosts with commas. This machine may always load its own files; turn on Treat local as remote to close that too.',
    form: { kind: 'text', placeholder: 'img.example.com' },
    group: 'Vision',
    // docs/configuration/index.md#vision:220 and
    // docs/configuration/image-sources.md#image-sources:18.
    toConfig: repeatableList,
    deploy: { target: 'config', block: 'server', key: 'image-url-host' },
  },
  {
    key: 'imageDir',
    label: 'Image directory',
    description:
      'A directory whose image files other machines may load; separate several with commas. A path is read relative to the config file. Nothing outside the listed directories is readable by a remote request.',
    form: { kind: 'text', placeholder: 'images' },
    group: 'Vision',
    // docs/configuration/index.md#vision:221; a repeatable directory key.
    toConfig: repeatableList,
    deploy: { target: 'config', block: 'server', key: 'image-dir' },
  },
  {
    key: 'imageRemoteOnly',
    label: 'Treat local as remote',
    description:
      'Applies the image host and directory rules to this machine\'s requests too, so a forwarder or a shared machine cannot read a local file no rule allows.',
    form: { kind: 'boolean' },
    defaultValue: false,
    group: 'Vision',
    // docs/configuration/index.md#vision:222, image-sources.md#image-sources:16.
    deploy: { target: 'config', block: 'server', key: 'image-remote-only' },
  },

  // --- Concurrency: one lever per slot question. `max-running` decides how
  // many pool slots run at once; `kv-pool` decides how their KV cells are
  // backed (docs/configuration/index.md#slots:182-183). Upstream 0.7.0 left
  // these two and removed every other slot control: a model makes its slots
  // from its KV pool and `--max-running` caps them, and a config naming a
  // removed control stops at start (docs/changelog/0.7.0.md#upgrading:50).
  {
    key: 'maxRunning',
    label: 'Max running requests',
    description:
      'The most requests that run at once, 1 to 64, vLLM\'s max_num_seqs. Giving 1 is the same as leaving it out, on every model. The batch windows and the slots\' shared buffers are sized for it at start, so more slots reserve more memory. Slots come from the model\'s KV pool, made beside one conversation of the whole max context, on one card or several: a card that cannot hold them all beside it gets fewer, the start log says how many, and the context never shrinks. ERNIE-5.5-Flash and GLM-5.3-Flash run one slot and refuse a value above 1.',
    form: { kind: 'number', min: 1, max: 64, step: 1, unit: 'requests' },
    group: 'Concurrency',
    // docs/configuration/index.md#slots:182: an entry row, 1..64, default 1
    // (serve/config.py:629 types it with running_count; RUNNING_MAX is :22). No
    // defaultValue: giving 1 equals leaving the key out on every model, so an
    // untouched field stays out of the entry. The one-slot refusals are
    // docs/changelog/0.7.0.md:54 (docs/models/ernie55.md:120,
    // docs/models/glm-5-3-flash.md:40); GLM-5.3-Flash has no pack row here, so
    // only a manual conversion reaches the key.
    deploy: { target: 'config', block: 'models[]', key: 'max-running' },
  },
  {
    key: 'kvPool',
    label: 'Shared KV pool',
    description:
      'Backs every slot\'s KV cells from one pool as its conversation grows, the upstream default. Off reserves each running slot\'s own KV for the whole max context at the start instead, and takes a max running of 2 or more, because one slot\'s pool already grows with its conversation. DeepSeek-V4.1-Flash refuses off.',
    form: { kind: 'boolean' },
    group: 'Concurrency',
    // docs/configuration/index.md#slots:183: an entry switch, on by default; the
    // off rule and its 2-or-more bound ride in the --kv-pool help
    // (serve/config.py:638). No defaultValue: upstream's rule is on-by-absence,
    // DeepSeek refuses the off value, and the surface cannot read which model
    // the entry names, so an untouched field stays out and the engine's own rule
    // applies.
    deploy: { target: 'config', block: 'models[]', key: 'kv-pool' },
  },
  {
    key: 'stallSeconds',
    label: 'Stall timeout',
    description:
      'Ends the engine when a served request\'s heartbeat (a token, a prompt chunk, a verify window) stops for this many seconds, so the server starts it again instead of a stuck kernel holding the GPU. 0 never ends it. Raise it on a pack whose prompt layers read experts from the SSD.',
    form: { kind: 'number', min: 0, step: 1, unit: 'seconds' },
    defaultValue: 60,
    group: 'Concurrency',
    // docs/configuration/index.md#stalled-requests:189: an engine flag,
    // 60 seconds, 0 = never.
    deploy: { target: 'config', block: 'engine', key: 'stall-seconds' },
  },

  // --- Memory: the reserves, the KV format, and the context levers.
  {
    key: 'vram-reserve-mib',
    label: 'VRAM Reserved',
    description:
      'How much VRAM (in MiB) to keep free on the main card for graphs, scratch and the head. Left alone, the model keeps its own spare: 700 on Qwen3.8-Flash-Next, which lowers it to 300 on a card with too few slots; 1 GiB on Gemma 4 and Inkling-2-Mini; 1536 on Hy4-flash with one card, 512 a card on a split. A value given means the same on every model and is kept, 0 included. The one exception is a floor the model needs, 128 MiB on Linux and 256 on Windows and WSL2: a smaller value is raised to it, and the start log says so. Inkling-2-Mini sizes its spill and sessions against the figure it is given.',
    form: { kind: 'number', min: 128, max: 8000, step: 1, unit: 'MiB' },
    group: 'Memory',
    // docs/configuration/index.md#expert-cache-and-memory:131 (the row's unset
    // per-model spare and its one floor exception) and the floor bullet of
    // docs/running.md#memory-floors:276 (below the floor a driver pages GPU
    // memory). No defaultValue: the row's spare is per model now, and the 700
    // was the flat engine default at the old baseline, so pinning it overrode
    // the 1 GiB Gemma 4 and Inkling-2-Mini keep and Hy4-flash's 1536 or 512 a
    // card. The form floor is Linux's 128 (the old 256 made a legal Linux
    // value unsettable), and the 8000 form ceiling is the card's own cap:
    // upstream floors the reserve and never ceilings it. The per-model spares
    // stay text, as the other per-model bounds in this surface do.
    deploy: { target: 'config', block: 'engine' },
  },
  {
    key: 'kvDtype',
    label: 'KV cache format',
    description:
      'Quantizes the KV cache. Smaller formats fit a longer context in the same VRAM at a small quality cost. Each model takes its own set of values and refuses the others with the list it runs. Left alone, the model runs the format it carries: DeepSeek-V4.1-Flash and ERNIE-5.5-Flash carry fp8, the rest fp16.',
    form: { kind: 'enum', options: [...BASALT_KV_OPTIONS] },
    group: 'Memory',
    // The plugin-side key is the estimator's name: estimateVram reads
    // config.kvDtype (packages/core/src/estimator.ts:287), and deploy.key
    // below keeps the file's upstream spelling, so the written config and the
    // cited row still read `kv`. The format stays in the top-level engine
    // block, unlike the upstream v1-to-v2 migration's default. No defaultValue:
    // each pack names its own format
    // (docs/configuration/index.md#context-and-kv-cache:120, the `--kv` row
    // of docs/models/index.md:18), and a pinned fp16 charged the two packs
    // that carry fp8 extra memory on every launch (DeepSeek-V4.1-Flash pays
    // 3,200 bytes a position against fp8's 920). The replaced comment argued
    // from a flag a model lacks, which the engine does leave out of the
    // engine block; a value a model refuses stops the start from either
    // block (docs/configuration/models.md#checks-at-start:33-40), so an
    // untouched field staying key-less is the one spelling that follows each
    // pack's rule. An explicit choice the facts row refuses is dropped before
    // the file is written (basaltAdapter.ts basaltConfigContent).
    deploy: { target: 'config', block: 'engine', key: 'kv' },
  },
  {
    key: 'kvResident',
    label: 'Resident KV cells',
    description:
      'Keeps this many cells of the KV cache in VRAM and the rest in page-locked RAM; 0 keeps none. Qwen3.8-Flash-Next, Qwen4-35B-A3B and Qwen3.8-27B only, and Qwen3.8-Flash-Next and Qwen4-35B-A3B take at least 20,480 cells. The two stream each slot\'s own cache this way, their int8, k8v5, q4_0 and nvfp4 slots share batch windows, and the output is bitwise the resident cache\'s. On Qwen3.8-27B each attention layer keeps its first cells on the card and every decoded token reads the rest over the bus, so decode slows as the figure grows, and the output is unchanged. k8v4 never runs with resident cells, and on Qwen3.8-27B the nvfp4 and k8v5 formats refuse them.',
    form: { kind: 'number', min: 0, step: 1, unit: 'cells' },
    defaultValue: 0,
    group: 'Memory',
    // docs/configuration/index.md#context-and-kv-cache:121: an engine flag,
    // cells (min 20,480 on Flash-Next and Qwen4-35B-A3B) or 0, default 0. An
    // engine flag, so a model that lacks it simply leaves it out, and 0 is the
    // upstream default for the three that read it.
    deploy: { target: 'config', block: 'engine', key: 'kv-resident' },
  },
  {
    key: 'maxContext',
    label: 'Max context',
    description:
      'The longest conversation the engine accepts. Raising it reserves more VRAM for the KV cache. Every slot reaches the full length. The KV pool always holds one conversation at it and the other slots come from that pool beside it, so a card that cannot hold them all runs fewer slots, never a shorter context. Per-model ceilings: 1,048,576 for DeepSeek-V4.1-Flash, Qwen4-35B-A3B, Hy4-flash, Inkling-2-Mini, ERNIE-5.5-Flash and Muse Glimmer 1.5; 262,144 for Qwen3.8-Flash-Next, Qwen3.8-27B, Qwen3.6-35B-A3B and Gemma 4, which Qwen3.8-27B passes with YARN RoPE scaling.',
    form: { kind: 'number', min: 256, max: 1048576, step: 256, unit: 'tokens' },
    defaultValue: 8192,
    group: 'Memory',
    // docs/configuration/index.md#context-and-kv-cache:119: the engine default
    // is 8192 (include/basalt/program/options.hpp:19), not the 4096 this spec
    // used to seed, and the row's "Every slot reaches it" is the pool reading of
    // #slots:182, not a context split between fixed lanes. The form cap is the
    // widest per-model ceiling (docs/models/index.md:12); the old 262,144 cap
    // blocked four models. The 256 form floor is the card's own: the row names
    // 1,024 floors for DeepSeek-V4.1-Flash and ERNIE-5.5-Flash, and the engine
    // keeps those.
    // The per-model ceilings are keyed in BASALT_MODEL_FACTS; the form keeps
    // one wide range because its field sees neither the sibling keys nor the
    // chosen model (this file's header). The key lands in the models entry, a
    // placement the server accepts beside the docs' engine row (gap section
    // 2).
    deploy: { target: 'config', block: 'models[]', key: 'max-context' },
  },
  {
    key: 'ropeScaling',
    label: 'RoPE scaling',
    description:
      'Extends the context past the length the model was trained on. Qwen3.8-Flash-Next and Qwen3.8-27B only. It is fixed for the run and changes every position\'s rotation, short prompts included, so a run that needs the trained precision leaves it unset. Qwen3.8-27B reaches a max context of 262,144 times the RoPE scale with yarn.',
    form: { kind: 'enum', options: [...ROPE_SCALING_OPTIONS] },
    group: 'Memory',
    // docs/configuration/index.md#context-and-kv-cache:122: the default is the
    // model's own value, else none, so an untouched field stays out and the
    // pack's rule applies. The yarn-* detail keys stay on Custom Arguments per
    // the Q2 answer.
    deploy: { target: 'config', block: 'engine', key: 'rope-scaling' },
  },
  {
    key: 'ropeScale',
    label: 'RoPE scale',
    description:
      'The factor the linear and yarn RoPE scaling rules use, 1 or more. Leave it unset to keep the factor the pack carries, else 1.',
    // A typed factor: a 1-to-N drag strip is not a useful way to enter 2.0.
    form: { kind: 'number', min: 1, step: 0.1, slider: false },
    group: 'Memory',
    // docs/configuration/index.md#context-and-kv-cache:123: the model's own
    // factor, else 1, so no default here.
    deploy: { target: 'config', block: 'engine', key: 'rope-scale' },
  },
  {
    key: 'expertCache',
    label: 'Expert cache',
    description:
      'How many expert blobs stay in VRAM. auto takes as many as fit after the weights and the reserve; a count pins the number.',
    form: { kind: 'combo', options: [...BASALT_EXPERT_CACHE_OPTIONS] },
    defaultValue: 'auto',
    group: 'Memory',
    deploy: { target: 'config', block: 'engine', key: 'expert-cache' },
  },
  {
    key: 'residentExperts',
    label: 'Resident experts',
    description:
      'Keeps the experts the GPU does not hold in page-locked RAM, so none is read from the file again. Off falls back to a plain file mapping. Left alone, the engine sizes it from the machine, and it is on for a pack that carries a profile.',
    form: { kind: 'boolean' },
    group: 'Memory',
    // No defaultValue: the row's default is "on with a profile"
    // (docs/configuration/index.md#expert-cache-and-memory:132), and left out,
    // upstream sizes `resident` from the free RAM above its safety floor,
    // capped at the experts the GPUs do not hold
    // (docs/configuration/index.md#automatic-settings:49). The pinned true
    // replaced that sizing with the whole complement of experts the card does
    // not hold, on every pack. The row is a Flash-Next knob, and the engine
    // block leaves a flag a model lacks out of it
    // (docs/configuration/models.md#checks-at-start:35).
    deploy: { target: 'config', block: 'engine', key: 'resident-experts' },
  },

  // --- Sampling: the nine keys of docs/configuration/index.md#server:84. A
  // request's own field wins, then these, then the model file's `sampling`
  // block, then the engine's (docs/configuration/sampling.md:1-4), so no spec
  // here carries a defaultValue: an untouched field stays out of the entry and
  // the pack's own sampling defaults rule. Bounds are
  // docs/configuration/sampling.md:9-16, and a request that sends an
  // out-of-range value gets a 400 naming the field.
  {
    key: 'temperature',
    label: 'Temperature',
    description:
      'The sampling temperature for a request that names none. 0 is greedy, and a greedy request stays exact under every other setting.',
    form: { kind: 'number', min: 0, step: 0.05, slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]' },
  },
  {
    key: 'topP',
    label: 'Top-p',
    description:
      'Keeps the smallest set of tokens whose probabilities reach this share, for a request that names none. 1 is off.',
    form: { kind: 'number', min: 0, max: 1, step: 0.01 },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'top-p' },
  },
  {
    key: 'topK',
    label: 'Top-k',
    description:
      'Keeps the K likeliest tokens, for a request that names none. 0 is off. Some of the extra samplers (tail-free, typical, top-a, XTC, dynamic temperature) need a top-k of 1 to 64, and reach the card through Custom Arguments.',
    form: { kind: 'number', min: 0, step: 1, unit: 'tokens', slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'top-k' },
  },
  {
    key: 'minP',
    label: 'Min-p',
    description:
      'Drops tokens below this share of the top token\'s probability, for a request that names none. 0 is off.',
    form: { kind: 'number', min: 0, max: 1, step: 0.01 },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'min-p' },
  },
  {
    key: 'presencePenalty',
    label: 'Presence penalty',
    description:
      'A flat penalty on any token already inside the penalty window, for a request that names none. 0 is off.',
    form: { kind: 'number', step: 0.05, slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'presence-penalty' },
  },
  {
    key: 'frequencyPenalty',
    label: 'Frequency penalty',
    description:
      'A penalty that counts how often each token appears inside the penalty window, for a request that names none. 0 is off.',
    form: { kind: 'number', step: 0.05, slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'frequency-penalty' },
  },
  {
    key: 'repetitionPenalty',
    label: 'Repetition penalty',
    description:
      'A multiplicative penalty on tokens inside the penalty window, for a request that names none. 1 is off, and the value must stay above 0.',
    form: { kind: 'number', min: 0, step: 0.05, slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'repetition-penalty' },
  },
  {
    key: 'penaltyLastN',
    label: 'Penalty window',
    description:
      'How many of the most recent tokens the penalties read, 0 to 4096. Upstream uses 64 when the key is absent, and 0 leaves the window empty.',
    // No defaultValue: the row's default is the model file's sampling block,
    // and the engine's 64 already applies when the key stays out.
    form: { kind: 'number', min: 0, max: 4096, step: 1, unit: 'tokens' },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]', key: 'penalty-last-n' },
  },
  {
    key: 'seed',
    label: 'Seed',
    description:
      'Fixes the random draw so a sampled reply reproduces: on Qwen3.8-27B the same seeded request draws the same reply, on Qwen3.8-Flash-Next it repeats run to run for the same session history sent in the same order one at a time. Leave it unset to draw fresh each request.',
    form: { kind: 'number', min: 0, step: 1, slider: false },
    group: 'Sampling',
    deploy: { target: 'config', block: 'models[]' },
  },

  // --- Reasoning: the thinking knobs of docs/configuration/index.md#server:86-90.
  {
    key: 'reasoningEffort',
    label: 'Reasoning effort',
    description:
      'The thinking level for requests that name no effort, thinking switch, or budget. Leave it unset to follow the default the chat template carries. The levels a model reads differ: Inkling 2 Mini adds xhigh and reads a 1-to-100 number and its own minimal level, Qwen4-35B-A3B reads medium and high as high and max as xhigh, DeepSeek folds medium and high into 75 of 100, Hy4-flash renders every middle level as high, Gemma 4 reads only on or off, Muse Glimmer 1.5 folds max into xhigh and none into low, and GLM-5.3-Flash is unmeasured. The list is the six levels the setting itself accepts: Inkling 2 Mini\'s minimal and every model\'s number reach the chat template through a request\'s own reasoning field, so no value here can send them.',
    form: { kind: 'enum', options: [...REASONING_EFFORT_OPTIONS] },
    group: 'Reasoning',
    // docs/configuration/index.md#server:86 and serve/config.py:746, per-model
    // sets docs/models/index.md:15, Inkling's own scale docs/models/inkling2.md:250.
    // No default: unset is the template's default.
    deploy: { target: 'config', block: 'models[]', key: 'reasoning-effort' },
  },
  {
    key: 'reasoningBudgetTokens',
    label: 'Reasoning budget',
    description:
      'The thinking budget in tokens for requests that name none; a budget the request names wins. 0 sets no budget, and the cap also follows the effort level a request names.',
    form: { kind: 'number', min: 0, step: 1, unit: 'tokens' },
    defaultValue: 0,
    group: 'Reasoning',
    // docs/configuration/index.md#server:87: an integer, default 0.
    deploy: { target: 'config', block: 'models[]', key: 'reasoning-budget-tokens' },
  },
  {
    key: 'thinkingLoopTokens',
    label: 'Thinking loop stop',
    description:
      'Ends thinking once one token has repeated this many times in a row, so a model caught in a loop stops spending the budget. 0 turns the stop off.',
    form: { kind: 'number', min: 0, step: 1, unit: 'tokens' },
    defaultValue: 256,
    group: 'Reasoning',
    // docs/configuration/index.md#server:88: an integer, default 256.
    deploy: { target: 'config', block: 'models[]', key: 'thinking-loop-tokens' },
  },
  {
    key: 'answerRoom',
    label: 'Answer room',
    description:
      'The output tokens kept for closing the thinking and writing the answer. auto lets the engine size it; a number fixes it, and 0 keeps none.',
    form: { kind: 'combo', options: [...ANSWER_ROOM_OPTIONS] },
    defaultValue: 'auto',
    group: 'Reasoning',
    // docs/configuration/index.md#server:90: `auto` or a whole number, and
    // serve/config.py:586-596 reads either; the combo takes the number.
    deploy: { target: 'config', block: 'models[]', key: 'answer-room' },
  },

  // --- Server: the serve-side switches and ceilings of
  // docs/configuration/index.md#server:67-76 (the entry-side ones of that
  // table ride the models[] block, where upstream puts them).
  {
    key: 'lazy',
    label: 'Lazy start',
    description:
      'Starts the engine unloaded and loads the model on the first request, and drops a sidecar encoder. The first request waits through the load; a card-set health poll sees the engine ready before the model is.',
    form: { kind: 'boolean' },
    defaultValue: false,
    group: 'Server',
    // docs/configuration/index.md#server:69: a server switch, off.
    deploy: { target: 'config', block: 'server' },
  },
  {
    key: 'maxPayloadMib',
    label: 'Max payload',
    description:
      'The largest request body (in MiB) the server reads; a bigger one gets a 413. Raise it for long prompts and inline attachments.',
    form: { kind: 'number', min: 1, step: 1, unit: 'MiB', slider: false },
    defaultValue: 256,
    group: 'Server',
    // docs/configuration/index.md#server:76: a server MiB ceiling, default 256.
    deploy: { target: 'config', block: 'server', key: 'max-payload-mib' },
  },
  {
    key: 'modelCacheMib',
    label: 'Parked model cache',
    description:
      'Parks a model the router switches away from in RAM, up to this many MiB over all parked models, so switching back is a RAM copy instead of an SSD load. It needs several models in one config file and Linux; the plugin renders one model entry per config, so the figure changes nothing until that changes.',
    form: { kind: 'number', min: 1, step: 1, unit: 'MiB', slider: false },
    group: 'Server',
    // docs/configuration/index.md#server:72: MiB, off by absence. Low value
    // while the renderer emits one models entry (gap section 2).
    deploy: { target: 'config', block: 'server', key: 'model-cache-mib' },
  },
  {
    key: 'fitMaxTokens',
    label: 'Fit max tokens',
    description:
      'Clamps a request\'s max_tokens to the context left instead of answering 400, so a client that asks for the moon still gets an answer that fits.',
    form: { kind: 'boolean' },
    defaultValue: false,
    group: 'Server',
    // docs/configuration/index.md#server:67: an entry switch, off.
    deploy: { target: 'config', block: 'models[]', key: 'fit-max-tokens' },
  },
  {
    key: 'idleUnload',
    label: 'Idle unload',
    description:
      'Unloads the model after this many seconds idle, freeing VRAM for other programs; the next request loads it again. Leave it unset to stay loaded.',
    form: { kind: 'number', min: 1, step: 1, unit: 'seconds', slider: false },
    group: 'Server',
    // docs/configuration/index.md#server:70: entry seconds, off by absence.
    deploy: { target: 'config', block: 'models[]', key: 'idle-unload' },
  },
  {
    key: 'idleSleep',
    label: 'Idle sleep',
    description:
      'Puts the model to sleep after this many seconds idle: VRAM freed, RAM kept, wake in seconds instead of a full reload. Linux only, and the card has no per-OS gate on form fields, so leave it unset on another system.',
    form: { kind: 'number', min: 1, step: 1, unit: 'seconds', slider: false },
    group: 'Server',
    // docs/configuration/index.md#server:71: entry seconds, off by absence,
    // Linux only (docs/running.md#sleep---idle-sleep); the platform caveat is
    // the field's own text because the surface has no OS gate (gap 1.1).
    deploy: { target: 'config', block: 'models[]', key: 'idle-sleep' },
  },
  {
    key: 'minFreeVramMib',
    label: 'Min free VRAM',
    description:
      'Loads an unloaded model only when at least this much VRAM (in MiB) is free, and answers 503 until then. Leave it unset to load whenever a request asks.',
    form: { kind: 'number', min: 1, step: 1, unit: 'MiB', slider: false },
    group: 'Server',
    // docs/configuration/index.md#server:73: an entry integer, off by absence.
    deploy: { target: 'config', block: 'models[]', key: 'min-free-vram-mib' },
  },
  {
    key: 'grammar',
    label: 'Grammar guard',
    description:
      'Holds tool calls and the json_object and json_schema reply formats to their schema inside the engine. Off lifts the guard, and the server then refuses those JSON formats with 400.',
    form: { kind: 'boolean' },
    defaultValue: true,
    group: 'Server',
    // docs/configuration/index.md#server:74: an entry switch with the
    // --no-grammar pair, on by default, so the declared true is the engine's
    // own value.
    deploy: { target: 'config', block: 'models[]' },
  },

  // --- Artifacts: the model file and the name the API answers to.
  {
    key: 'model',
    label: 'Model path',
    description:
      'The .basalt model file: the weights, tokenizer, chat template, drafter, vision projector and default sampling all come from it.',
    form: { kind: 'path' },
    group: 'Artifacts',
    deploy: { target: 'config', block: 'models[]' },
  },
  {
    key: 'alias',
    label: 'Served name',
    description:
      'The model name the API reports on /v1/models and that a request may name. Leave it unset and the engine uses the name stored in the pack; the plugin stamps the name it publishes for the artifact instead, and that stamp wins.',
    form: { kind: 'text', placeholder: 'the name in the pack' },
    group: 'Artifacts',
    // docs/configuration/index.md#server:60: a model-entry string defaulting
    // to the name in the file. Declared here for the user's control, but the
    // adapter owns the value: BasaltAdapter.configFileContent restamps the
    // entry's `alias` from basaltServedName after the surface renders, so a
    // value typed here is overridden today (the plugin cannot know an
    // arbitrary pack's stored meta.name). The stamp is keyed to the
    // BASALT_MODEL_FACTS servedName column.
    deploy: { target: 'config', block: 'models[]', key: 'alias' },
  },
]

/**
 * The Basalt model key a config carries: the string `.basalt` model path,
 * falling back to an empty string so a bare config renders a plan the
 * adapter fills in with the downloaded model file. A value that names a
 * local artifact path passes through unchanged.
 */
export function basaltModelKey(config: Config): string {
  return typeof config.model === 'string' ? config.model : ''
}

/**
 * basaltFactsRow returns the BASALT_MODEL_FACTS row of the resolved artifact
 * file, or undefined when no table row names it. Registry-key selections are
 * already mapped to their artifact file by `basaltModelFileName`, so the
 * lookup by resolved file (a name or a path; it reads the basename) covers
 * every selection form; a custom `.basalt` path with no row gates nothing
 * (pass-through, the GLM-5.3-Flash manual conversion route). The adapter's
 * per-model envelope gates and the served-name stamp below are its readers.
 */
export function basaltFactsRow(modelFile: string): BasaltModelFacts | undefined {
  const file = basename(modelFile)
  return Object.values(BASALT_MODEL_FACTS).find((facts) => facts.file === file)
}

/**
 * basaltServedName returns the model name a `.basalt` artifact answers to
 * at the API: the name the serve server reports and `/v1/models` lists
 * (the config entry's `alias`, stamped from here), and a request may
 * equally name the artifact's own file name. The twelve artifacts the default
 * list carries map to the served names of the facts table
 * (basaltFactsRow), because each pack's stored `meta.name` is not knowable
 * to the plugin for arbitrary files; any other artifact file
 * answers to its basename, the engine's own file-name rule, which is how a
 * manually converted pack (a GLM-5.3-Flash conversion, say) is served. Takes
 * the resolved artifact file (the name or path
 * `basaltModelFileName` produces); the adapter's `modelRef` and
 * `renderLaunch` alias stamp both call it, so the published id and the
 * served alias cannot drift apart.
 */
export function basaltServedName(modelValue: string): string {
  return basaltFactsRow(modelValue)?.servedName ?? basename(modelValue)
}

/**
 * basaltSmSupported answers whether a reported SM number is one the engine
 * runs: SM 120 on x86-64 Blackwell cards, SM 121 on the Arm64 integrated GPU
 * (docs/arm64.md:3-5, the deliberate accepted pair). The `gpu` spec's
 * hardwareConstraint and the basalt-needs-blackwell guideline both gate on
 * it; a future capability widens the pair here, in one place.
 */
export function basaltSmSupported(sm: number | undefined): boolean {
  return sm === 120 || sm === 121
}
