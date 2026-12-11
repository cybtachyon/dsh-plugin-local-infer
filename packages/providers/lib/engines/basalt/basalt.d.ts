/**
 * Basalt parameter surface. The declarative `ParameterSpec` data for the
 * Basalt engine (https://github.com/jesdga95/basalt), sourced from the
 * repository's `docs/configuration/index.md` settings tables at clone commit
 * `3548683` (branch `main`, 2026-12-11, latest release 0.7.3); the row-by-row
 * capture with every citation is `docs/basalt-api-gap.md`. Upstream 0.7.0
 * removed the fixed-slot lever this surface once carried: "`--batch`,
 * `--slots` and the config's `parallel` are gone (#1286)", every model with
 * more than one slot "makes its slots from its KV pool", and "`--max-running`
 * caps them (up to 64)" (docs/changelog/0.7.0.md#upgrading:50). A config that
 * still has `parallel` stops at start, so the surface declares no `parallel`
 * spec. Basalt is a C++/CUDA engine for the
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
 * the engine as typed (`serve/config.py:59-72`); the Basalt adapter appends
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
 * ten loadable models' context ceilings, accepted kv sets and defaults,
 * input types, drafter-window defaults, slot-family refusals, build ids,
 * pack repos, published artifact files, and served names, keyed by the
 * registry model id. The default model list (model-defaults.ts) and the
 * served-name stamp below read the table, so pack identity lives once; the
 * VRAM and preset rows (vram.ts, presets.ts) are keyed to its model ids.
 *
 * The data is the surface; the adapter composes it into a `LaunchPlan`.
 * Adding a setting here is a data edit, never an adapter rewire.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basalt
 */
import type { ComboOption, Config, EnumOption, ParameterSpec } from 'dsh-plugin-local-infer/core';
/**
 * The Hugging Face repo and file of the bundled Qwen `.basalt` artifact
 * (the weights, tokenizer, chat template, drafter, vision projector, and
 * default sampling all come from it), the one a bare config serves. The
 * constants live in this leaf module so both the adapter and the default
 * model list import them without a circular edge.
 */
export declare const BASALT_MODEL_REPO = "jesdga/Qwen3.8-Flash-Next-Basalt";
export declare const BASALT_MODEL_FILE = "Qwen3.8-FN-NVFP4-DQ6_K.basalt";
/**
 * The Hugging Face repo and file of the second `.basalt` artifact the
 * engine serves: the DeepSeek-V4.1-Flash UD-IQ1_M pack the v0.3.0 release
 * notes name. The registry key and the served API id ride beside them, so
 * the default model list, the VRAM and preset rows, the adapter's per-
 * artifact download resolution, and the entry's alias stamp all name the
 * same pack from one place.
 */
export declare const BASALT_DEEPSEEK_MODEL_REPO = "jesdga/DeepSeek-V4.1-Flash-1017-Basalt";
export declare const BASALT_DEEPSEEK_MODEL_FILE = "DeepSeek-V4.1-Flash-1017-UD-IQ1_M.basalt";
/**
 * The `basalt_config.json` format version the adapter's render envelope
 * stamps under the top-level `version` key. v0.3.0 refuses a file without
 * the stamp as a v1 config; the adapter's envelope reads this constant, so
 * the version lives beside the surface that re-blocked for it.
 */
export declare const BASALT_CONFIG_VERSION = 2;
/**
 * The loopback port the basalt serve CLI binds by default, so a config that
 * names no port launches on it. The port spec's defaultValue and the adapter's
 * port fallback share this one constant.
 */
export declare const BASALT_DEFAULT_PORT = 8080;
/**
 * The model id of the default registry entry a bare config names: the
 * Qwen3.8-Flash-Next `.basalt` artifact the engine serves. The default
 * model list, the built-in preset key, the Basalt VramModel id, and the
 * adapter's plan modelId stamp all share this one constant, so every
 * model-id keyed read of the engine names the same model the card's Model
 * dropdown offers first.
 */
export declare const BASALT_DEFAULT_MODEL_ID = "qwen38-flash-next";
/**
 * The registry key and served API id of the second default entry, the
 * DeepSeek-V4.1-Flash UD-IQ1_M pack: `BASALT_DEEPSEEK_MODEL_ID` keys the
 * default model list, the VRAM row, and the preset row, while
 * `BASALT_DEEPSEEK_SERVED_MODEL_ID` is the name the adapter stamps as the
 * config entry's `alias` and the registrar publishes (basaltServedName).
 * The alias pins the name on `/v1/models` because the pack's stored
 * `meta.name` is not known to the plugin.
 */
export declare const BASALT_DEEPSEEK_MODEL_ID = "deepseek-v41-flash";
export declare const BASALT_DEEPSEEK_SERVED_MODEL_ID = "DeepSeek-V4.1-Flash";
/**
 * The model id the serve server reports the bundled Qwen artifact under:
 * the `meta.name` stored inside the `.basalt` artifact file. The adapter
 * stamps it as the config entry's `alias` and the registrar publishes it
 * (basaltServedName), so `/v1/models` always lists this name and the
 * registry key and the file path are never advertised.
 */
export declare const BASALT_SERVED_MODEL_ID = "Qwen3.8-Flash-Next NVIDIA-NVFP4";
/**
 * The KV cache storage formats the card's `kv` field offers: the value set
 * of BASALT_KV_OPTIONS, written as a union so the facts table below can key
 * the per-model accepted sets.
 */
export type BasaltKvFormat = 'fp16' | 'int8' | 'q4_0' | 'k8v4' | 'k8v5' | 'nvfp4' | 'fp8';
/** The input types a `.basalt` pack can read, from the models.json `input` lists. */
export type BasaltModelInput = 'text' | 'image' | 'video';
/**
 * The pack's own `spec` drafter-window default. 'drafts-plus-anchor' is the
 * Gemma 4 rule: the assistant drafter's own draft count plus the anchor
 * token, a number the plugin does not read from the pack (the form leaves
 * the field unset and the pack's rule rules).
 */
export type BasaltSpecDefault = number | 'drafts-plus-anchor';
/**
 * The registry model ids of the ten loadable `.basalt` models, the keys of
 * BASALT_MODEL_FACTS, DEFAULT_MODELS' basalt rows, the Basalt VramModel ids,
 * and the Basalt preset keys.
 */
export type BasaltModelId = typeof BASALT_DEFAULT_MODEL_ID | typeof BASALT_DEEPSEEK_MODEL_ID | 'qwen38-27b' | 'qwen36-35b-a3b' | 'hy4-flash' | 'inkling-2-mini' | 'ernie-55-flash' | 'gemma-4-26b-a4b' | 'gemma-4-31b' | 'gemma-4-12b';
/**
 * One BASALT_MODEL_FACTS row: the per-model facts a card or a plan needs to
 * know about one `.basalt` pack, all cited to the upstream docs at clone
 * commit `3548683`.
 */
export interface BasaltModelFacts {
    /** The card Model dropdown label: the model name and the published pack's quantization. */
    readonly label: string;
    /** The `maxContext` ceiling, the docs/models/index.md:12 `--max-context` cap. */
    readonly contextCeiling: number;
    /** The `kv` values the model accepts, in docs/models/index.md:18 order. */
    readonly kvFormats: readonly BasaltKvFormat[];
    /** The `kv` the pack runs when the setting stays absent. */
    readonly kvDefault: BasaltKvFormat;
    /** The input types the pack reads, docs/models/index.md:16-17. */
    readonly inputs: readonly BasaltModelInput[];
    /**
     * The window the pack's drafter uses when `spec` stays absent,
     * docs/models/index.md:13.
     */
    readonly specDefault: BasaltSpecDefault;
    /**
     * True when the engine refuses the `parallel` flag for this model: the
     * KV-pool family (slots come from the pool, `max-running` caps them) and
     * the one-sequence models take no slot flag
     * (docs/configuration/index.md#slots:155-156).
     */
    readonly parallelRefused: boolean;
    /**
     * The architecture build id the BASALT_MODELS build-target flag names,
     * docs/models/index.md:9.
     */
    readonly buildId: string;
    /** The pack's Hugging Face repo, the models.json `pack` field. */
    readonly repo: string;
    /** The published `.basalt` file the deploy step downloads from the repo. */
    readonly file: string;
    /**
     * The name the API answers to and `/v1/models` lists (the config entry's
     * `alias` stamp). The two packs the engine shipped before this plugin
     * carried them keep their historical served ids; the later rows carry the
     * models.json `name` field.
     */
    readonly servedName: string;
}
/**
 * BASALT_MODEL_FACTS is the Basalt per-model facts table, keyed by registry
 * model id in the order the card's Model dropdown lists the ten loadable
 * models. Every row gathers what the engine and the card need per model, so
 * the pack facts live once: the default model list projects its basalt rows
 * from here (model-defaults.ts), the adapter's served-name stamp reads the
 * `servedName` column, and the VRAM and preset rows key to these ids. The
 * DSpark, MTP, DFlash, DFly2, and Gemma assistant drafters are all sections
 * inside the single `.basalt` file, so each model has one download artifact.
 * GLM-5.3-Flash has no published pack (models.json:13 `pack: null`), so Q5
 * leaves it out: its manual conversion outputs arrive through a Custom model
 * path and the `basaltServedName` basename fallback. The row-by-row capture
 * with the pack sizes is `docs/basalt-api-gap.md` section 11.
 */
export declare const BASALT_MODEL_FACTS: Readonly<Record<BasaltModelId, BasaltModelFacts>>;
/**
 * The KV cache storage formats Basalt serves, in the order the form
 * dropdown lists them. The union is the choice list because the surface is
 * one list for every model; each `note` names the models that take the
 * value and the bytes it costs, from the per-model sets and per-cell
 * figures of `docs/configuration/index.md#context-and-kv-cache:97` and
 * `docs/models/index.md:18`. A model refuses another model's value and stops
 * the start naming the values it runs, which is the enforcement the surface
 * cannot do: the form shows one list for every model, and the per-model
 * accepted sets and defaults live in BASALT_MODEL_FACTS above.
 */
export declare const BASALT_KV_OPTIONS: readonly EnumOption[];
/**
 * The image-input modes, from `docs/configuration/index.md#vision:185` and
 * the per-model restriction of `docs/models/index.md:16`, which the notes
 * carry: only Qwen3.8-Flash-Next takes `cpu` or a GPU number, the other
 * vision models read `dynamic` only, ERNIE-5.5-Flash has no vision, and
 * GLM-5.3-Flash is not ported. A combo control offers the named modes and
 * accepts a free-text GPU number; the key refuses a boolean, so the value is
 * always one of these words or a card number.
 */
export declare const BASALT_VISION_OPTIONS: readonly ComboOption[];
/**
 * The expert-cache sizes. `auto` takes as many expert blobs as fit in the
 * VRAM left after the weights, the session and the reserve; a free-text
 * count pins the number of blobs. The combo control offers `auto` and
 * accepts a free-text count.
 */
export declare const BASALT_EXPERT_CACHE_OPTIONS: readonly ComboOption[];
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
export declare const BASALT_PARAMETERS: readonly ParameterSpec[];
/**
 * The Basalt model key a config carries: the string `.basalt` model path,
 * falling back to an empty string so a bare config renders a plan the
 * adapter fills in with the downloaded model file. A value that names a
 * local artifact path passes through unchanged.
 */
export declare function basaltModelKey(config: Config): string;
/**
 * basaltFactsRow returns the BASALT_MODEL_FACTS row of the resolved artifact
 * file, or undefined when no table row names it. Registry-key selections are
 * already mapped to their artifact file by `basaltModelFileName`, so the
 * lookup by resolved file (a name or a path; it reads the basename) covers
 * every selection form; a custom `.basalt` path with no row gates nothing
 * (pass-through, the GLM-5.3-Flash manual conversion route). The adapter's
 * per-model envelope gates and the served-name stamp below are its readers.
 */
export declare function basaltFactsRow(modelFile: string): BasaltModelFacts | undefined;
/**
 * basaltServedName returns the model name a `.basalt` artifact answers to
 * at the API: the name the serve server reports and `/v1/models` lists
 * (the config entry's `alias`, stamped from here), and a request may
 * equally name the artifact's own file name. The ten artifacts the default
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
export declare function basaltServedName(modelValue: string): string;
/**
 * basaltSmSupported answers whether a reported SM number is one the engine
 * runs: SM 120 on x86-64 Blackwell cards, SM 121 on the Arm64 integrated GPU
 * (docs/arm64.md#building:15, the deliberate accepted pair). The `gpu` spec's
 * hardwareConstraint and the basalt-needs-blackwell guideline both gate on
 * it; a future capability widens the pair here, in one place.
 */
export declare function basaltSmSupported(sm: number | undefined): boolean;
//# sourceMappingURL=basalt.d.ts.map
