/**
 * Built-in preset data for the local-inference defaults layer. The presets are
 * the offline floor the DefaultsResolver resolves against: the NInfer
 * measured configs (the `config-calculator.html` figures and the
 * `qwen-ninfer` launcher, on a 24 GiB sm86 card), the Hyper-Qwen `.env`
 * profiles (the single-user speed, long-context, and huge-context tiers from
 * `.env.example`), and the Basalt Blackwell long-context starting config
 * (keyed to the wildcard class, since Basalt runs on any Blackwell card).
 * Each preset is keyed by its exact (engine, model, hardware class) triple, so
 * it is only trusted for the hardware it was sourced for.
 *
 * The `PRESET_SOURCES` list names the mod-search fetch path: the URL the
 * bridge pulls and the pure extractor that turns the fetched page into a
 * preset. The service runs the fetch and tags the result with the URL and the
 * fetch date.
 * @module dsh-plugin-local-infer/providers/presets
 */
import { WILDCARD_HARDWARE_CLASS } from '../../core/lib/index.js';
import { BASALT_MODEL_FACTS, } from "./engines/basalt/basalt.js";
/**
 * The hardware class every built-in preset is sourced for: a 24 GiB Ampere
 * (sm86) card, the card the NInfer constants were measured on and the card the
 * Hyper-Qwen `.env` profiles target.
 */
const RTX_3090 = '24g-sm86';
/**
 * The NInfer measured presets, one per model artifact, on the 24 GiB sm86 card.
 * The values are the launcher's working config with the KV format set to the
 * sm86-safe tier (int8, the calculator's quality default; nvfp4 needs SM 89).
 */
const NINFER_PRESETS = [
    {
        engineId: 'ninfer',
        modelId: 'qwen3-27b',
        hardwareClass: RTX_3090,
        values: {
            kvDtype: 'int8',
            maxContext: 262144,
            spec: 'mtp',
            draftTokens: 7,
            lmHeadDraft: true,
            temperature: 0.9,
            minP: 0.05,
            prefillChunk: 4096,
            maxConcurrency: 1,
            gdnStateFp16: true,
            hostKvMib: 49152,
            hostStateSlots: 16,
            vision: true,
            chatTemplate: 'qwen3_8',
        },
        source: 'NInfer measured (config-calculator.html, RTX 3090 24 GiB sm86)',
    },
    {
        engineId: 'ninfer',
        modelId: 'qwen3-35b',
        hardwareClass: RTX_3090,
        values: {
            kvDtype: 'int8',
            maxContext: 32768,
            spec: 'dflash',
            draftTokens: 7,
            temperature: 0.9,
            minP: 0.05,
            prefillChunk: 4096,
            maxConcurrency: 1,
        },
        source: 'NInfer measured (config-calculator.html, RTX 3090 24 GiB sm86)',
    },
];
/**
 * The Hyper-Qwen `.env` profile presets, on the 24 GiB sm86 card. The values
 * are the `.env` keys the `HyperQwenAdapter` maps onto the compose
 * environment; the three tiers are the single-user speed-first default, the
 * long-context tier, and the huge-context (KVarN 4/2-bit) tier.
 */
const HYPERQWEN_PRESETS = [
    {
        engineId: 'hyperqwen',
        modelId: 'qwen3-27b',
        hardwareClass: RTX_3090,
        values: {
            spec: 'dflash2',
            draftTokens: 7,
            prefixCache: true,
            pinMemory: true,
            ctx: 'fast',
            kv: 'fp8',
            gpuUtil: 0.93,
        },
        source: 'Hyper-Qwen .env.example (single-user speed-first)',
        // The `.env.example` names this the recommended default for a card the
        // user owns alone, so the resolver auto-picks it for the triple.
        label: 'single-user speed-first',
        isDefault: true,
    },
    {
        engineId: 'hyperqwen',
        modelId: 'qwen3-27b',
        hardwareClass: RTX_3090,
        values: {
            spec: 'mtp',
            ctx: 'long',
            kv: 'fp8',
            prefixCache: true,
        },
        source: 'Hyper-Qwen .env.example (long-context)',
        label: 'long-context',
    },
    {
        engineId: 'hyperqwen',
        modelId: 'qwen3-27b',
        hardwareClass: RTX_3090,
        values: {
            spec: 'dflash2',
            draftTokens: 7,
            ctx: 'huge',
            kv: 'kvarn',
            prefixCache: true,
        },
        source: 'Hyper-Qwen .env.example (huge-context)',
        label: 'huge-context',
    },
];
/** The source tag every Basalt preset row carries. */
const BASALT_PRESET_SOURCE = 'Basalt built-in (Blackwell long-context starting config)';
/**
 * The starting context every Basalt preset row sets: 32k tokens, inside the
 * contextCeiling of every facts-table model (the per-model ceilings and
 * their citations live in BASALT_MODEL_FACTS).
 */
const BASALT_PRESET_MAX_CONTEXT = 32768;
/**
 * basaltPresetKvDtype picks the preset's KV format for one facts row: int8
 * where the model accepts it, else the other narrow format fp8 (per-model
 * accepted sets, docs/models/index.md:18). Pinning the narrow format matters
 * for DeepSeek-V4.1-Flash and ERNIE-5.5-Flash: their packs default to fp8,
 * and the spec declares no default, so this row is the only thing naming a
 * format for an untouched card. It is keyed to the spec key `kvDtype`, the
 * name the VRAM estimator prices the format under.
 */
function basaltPresetKvDtype(facts) {
    return facts.kvFormats.includes('int8') ? 'int8' : 'fp8';
}
/**
 * The Basalt built-in presets, keyed to the wildcard hardware class. Basalt
 * is Blackwell-only, so each row is the sane long-context starting config
 * the resolver offers for one artifact on any detected Blackwell card, and
 * each model's own row is its default (the resolver keys presets by the
 * exact engine/model/class triple). The rows cover every artifact the
 * BASALT_MODEL_FACTS table carries, projected in table order, so a new
 * facts row carries its preset without a second edit here. Each row sets
 * the shared starting context (inside every model's ceiling) and one KV
 * format narrower than the widest one the form offers, picked from the
 * model's accepted set by basaltPresetKvDtype. The rotated and experimental
 * formats (q4_0, k8v4, k8v5, nvfp4) stay user choices, not starting configs.
 * The engine's own spec defaults (the drafter window, the expert cache, the
 * resident experts) stay at their surface defaults.
 */
const BASALT_PRESETS = Object.entries(BASALT_MODEL_FACTS).map(([modelId, facts]) => ({
    engineId: 'basalt',
    modelId,
    hardwareClass: WILDCARD_HARDWARE_CLASS,
    values: {
        kvDtype: basaltPresetKvDtype(facts),
        maxContext: BASALT_PRESET_MAX_CONTEXT,
    },
    source: BASALT_PRESET_SOURCE,
    label: 'long-context',
    isDefault: true,
}));
/**
 * BUILTIN_PRESETS is the combined preset list the providers register with the
 * seam. Adding a preset is a data edit here, never a resolver change.
 */
export const BUILTIN_PRESETS = [
    ...NINFER_PRESETS,
    ...HYPERQWEN_PRESETS,
    ...BASALT_PRESETS,
];
/**
 * extractJsonBlock reads the first fenced ```json block out of a fetched page
 * and parses it as the preset values. A page with no json block (or a broken
 * one) extracts an empty config, which the resolver reads as "the preset
 * contributed nothing" rather than a guess.
 */
export function extractJsonBlock(content) {
    const match = content.match(/```json\s*([\s\S]*?)```/);
    if (match === null || match[1] === undefined)
        return {};
    try {
        const parsed = JSON.parse(match[1]);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
            return {};
        return parsed;
    }
    catch {
        return {};
    }
}
/**
 * PRESET_SOURCES names the mod-search fetch path: the NInfer docs source the
 * bridge pulls to refresh the 24 GiB sm86 preset. The extractor reads the json
 * block the docs embed, so a page without one degrades to an empty config.
 */
export const PRESET_SOURCES = [
    {
        engineId: 'ninfer',
        modelId: 'qwen3-27b',
        hardwareClass: RTX_3090,
        url: 'https://raw.githubusercontent.com/iamwavecut/ninfer-all/master/docs/device-profiles.md',
        source: 'NInfer docs (device-profiles.md)',
        extract: extractJsonBlock,
    },
];
//# sourceMappingURL=presets.js.map
