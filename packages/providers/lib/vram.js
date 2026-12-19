/**
 * VramModel data for the engines the card prices. The NInfer models are the
 * measured memory constants for the two Qwen artifacts NInfer serves, ported
 * from `docs/config-calculator.html` in the NInfer fork: every byte figure is
 * measured on an RTX 3090 (24 GiB, sm_86, CUDA 12.8) against the engine's own
 * capacity report, not estimated from parameter counts. The provenance note on
 * each model names the exact weight artifact the figures apply to, because the
 * runtime also recognizes other weight profiles with different resident sizes.
 * The Basalt models are the estimated sets for the loadable `.basalt`
 * artifacts the BASALT_MODEL_FACTS table names, keyed to its model ids: the
 * measured figures are not yet available, so their terms are estimated from
 * the model size (for the packs without a measured capacity report, the
 * weights floor at the published file size) and flagged
 * `source: 'estimated'`.
 * @module dsh-plugin-local-infer/providers/vram
 */
import { BASALT_DEEPSEEK_MODEL_ID, BASALT_DEFAULT_MODEL_ID, BASALT_MODEL_FACTS, } from "./engines/basalt/basalt.js";
/**
 * DFlash2's CUDA-graph allowance is a step in context, measured at 8,192 /
 * 16,384 / 32,768: 288 MiB up to 8,192 tokens and 384 MiB beyond. Only three
 * contexts were measured, so a value between the steps takes the higher one.
 */
const dflash2GraphBytes = (ctx) => (ctx <= 8192 ? 301989888 : 402653184);
/**
 * Maps the engine's spec config values onto the 27B's measured speculation
 * entries. DFlash is a 35B companion-weight backend, so the 27B never
 * measured it and the mapping returns undefined, which the estimator reports
 * as not-measured rather than pricing it from another model.
 */
function specKeyFor27b(config) {
    const head = config.lmHeadDraft === true ? '+head' : '';
    if (config.spec === 'mtp')
        return 'mtp3' + head;
    if (config.spec === 'dflash2')
        return 'dflash2-7' + head;
    if (config.spec === 'dflash')
        return undefined;
    return 'none';
}
/**
 * Maps the engine's spec config values onto the 35B's measured speculation
 * entries. DFlash2 is the 27B companion-weight backend, so the 35B never
 * measured it and the mapping returns undefined.
 */
function specKeyFor35b(config) {
    const head = config.lmHeadDraft === true ? '+head' : '';
    if (config.spec === 'mtp')
        return 'mtp3' + head;
    if (config.spec === 'dflash')
        return 'dflash-3' + head;
    if (config.spec === 'dflash2')
        return undefined;
    return 'none';
}
/**
 * The NInfer measured VramModels, one per model artifact. The top-level
 * `seqFixedBytes`/`seqPerToken` are the no-speculation baseline; the
 * `speculation` table carries the per-mode terms the estimator prices, each
 * measured against the engine's own reported terms rather than borrowed from
 * the no-speculation figure.
 */
export const NINFER_VRAM_MODELS = [
    {
        id: 'qwen3-27b',
        source: 'measured',
        weightsBytes: 17093490688,
        workspaceBytes: 159981568,
        nativeMaxContext: 262144,
        seqFixedBytes: 166438656,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            bf16: 65536,
            int8: 33792,
            fp8: 33024,
            rk8v4: 26112,
            rk4v4: 17920,
            k8v4: 25728,
            nvfp4: 18432,
        },
        speculation: {
            none: {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: () => 12582912,
                seqFixedBytes: 166438656,
                seqPerToken: 0.0625,
                weightsGiB: 15.92,
            },
            mtp3: {
                kvRatio: 1.062988281,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 175693056,
                seqPerToken: 0.125,
                weightsGiB: 16.34,
            },
            'mtp3+head': {
                kvRatio: 1.062988281,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 175693056,
                seqPerToken: 0.125,
                weightsGiB: 16.67,
            },
            'dflash2-7': {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: dflash2GraphBytes,
                seqFixedBytes: 279090432,
                seqPerToken: 0.0625,
                weightsGiB: 17.99,
            },
            'dflash2-7+head': {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: dflash2GraphBytes,
                seqFixedBytes: 279090432,
                seqPerToken: 0.0625,
                weightsGiB: 18.33,
            },
        },
        specKey: specKeyFor27b,
    },
    // The Swift 1.5 ablated 27B the local launcher bootstraps. It is the same
    // 27B base model as `qwen3-27b`, so the meter prices it from the 27B measured
    // profile; the Swift 1.5 ablation changes the weights, not the per-token KV
    // terms, so the 27B profile is a sound floor for the meter.
    {
        id: 'qwen3-27b-swift15',
        source: 'measured',
        weightsBytes: 17093490688,
        workspaceBytes: 159981568,
        nativeMaxContext: 262144,
        seqFixedBytes: 166438656,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            bf16: 65536,
            int8: 33792,
            fp8: 33024,
            rk8v4: 26112,
            rk4v4: 17920,
            k8v4: 25728,
            nvfp4: 18432,
        },
        speculation: {
            none: {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: () => 12582912,
                seqFixedBytes: 166438656,
                seqPerToken: 0.0625,
                weightsGiB: 15.92,
            },
            mtp3: {
                kvRatio: 1.062988281,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 175693056,
                seqPerToken: 0.125,
                weightsGiB: 16.34,
            },
            'mtp3+head': {
                kvRatio: 1.062988281,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 175693056,
                seqPerToken: 0.125,
                weightsGiB: 16.67,
            },
            'dflash2-7': {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: dflash2GraphBytes,
                seqFixedBytes: 279090432,
                seqPerToken: 0.0625,
                weightsGiB: 17.99,
            },
            'dflash2-7+head': {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: dflash2GraphBytes,
                seqFixedBytes: 279090432,
                seqPerToken: 0.0625,
                weightsGiB: 18.33,
            },
        },
        specKey: specKeyFor27b,
    },
    {
        id: 'qwen3-35b',
        source: 'measured',
        weightsBytes: 21038469632,
        workspaceBytes: 109453312,
        nativeMaxContext: 262144,
        seqFixedBytes: 70579968,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            bf16: 20480,
            int8: 10560,
            fp8: 10320,
            rk8v4: 8160,
            rk4v4: 5600,
            k8v4: 8040,
            nvfp4: 5760,
        },
        speculation: {
            none: {
                kvRatio: 1,
                kvExtraPerToken: 0,
                graphBytes: () => 12582912,
                seqFixedBytes: 70579968,
                seqPerToken: 0.0625,
                weightsGiB: 19.59,
            },
            mtp3: {
                kvRatio: 1.10078125,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 76086528,
                seqPerToken: 0.125,
                weightsGiB: 20.43,
            },
            'mtp3+head': {
                kvRatio: 1.10078125,
                kvExtraPerToken: 0,
                graphBytes: () => 90177536,
                seqFixedBytes: 76086528,
                seqPerToken: 0.125,
                weightsGiB: 20.56,
            },
            'dflash-3': {
                kvRatio: 1,
                kvExtraPerToken: 4096,
                graphBytes: () => 167772160,
                seqFixedBytes: 193136896,
                seqPerToken: 0.125,
                weightsGiB: 19.98,
            },
            'dflash-3+head': {
                kvRatio: 1,
                kvExtraPerToken: 4096,
                graphBytes: () => 167772160,
                seqFixedBytes: 193136896,
                seqPerToken: 0.125,
                weightsGiB: 20.11,
            },
        },
        specKey: specKeyFor35b,
    },
];
/**
 * Resolves one NInfer VramModel by its registry id, e.g. `qwen3-27b`.
 */
export function ninferVramModel(modelId) {
    return NINFER_VRAM_MODELS.find(model => model.id === modelId);
}
/**
 * The Basalt estimated VramModels, one per `.basalt` artifact the engine
 * serves.
 *
 * The first is the Qwen3.8-Flash-Next NVFP4 artifact
 * (`Qwen3.8-FN-NVFP4-DQ6_K.basalt`). The measured figures are not yet
 * available, so every term is estimated from the model size, not measured
 * against the engine: the weights price a ~48B-total-parameter MoE in NVFP4
 * (0.5 bytes per parameter, ~24 GiB), and the KV per-token terms price a
 * 48-layer, 8-KV-head, 128-head-dim GQA layout at the code width of each KV
 * format the facts table declares for the model. The `source: 'estimated'`
 * flag is what keeps the meter from reading these as authoritative.
 *
 * Basalt's `spec` setting is a token-window count (a number), not a named
 * speculation backend, so no Basalt model carries a `speculation` table or a
 * `specKey`: the estimator prices them from the base terms.
 * Each row's `nativeMaxContext` is the facts table's documented
 * `contextCeiling` for the model; only the byte figures are the row's own
 * estimates.
 */
export const BASALT_VRAM_MODELS = [
    {
        id: BASALT_DEFAULT_MODEL_ID,
        source: 'estimated',
        weightsBytes: 24000000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS[BASALT_DEFAULT_MODEL_ID].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 196608,
            int8: 98304,
            q4_0: 49152,
            k8v4: 73728,
            // k8v5: K as Q8_0 (1 byte an element) plus V as Q5_1 (5/8 of a byte),
            // on the row's own geometry. The published per-cell figure is 928 B
            // against k8v4's 816 (docs/configuration/index.md:97); the row keeps
            // its single geometry convention instead of reconciling cell figures.
            k8v5: 79872,
            // nvfp4: 4-bit E2M1 codes with an E4M3 scale per 16 values, 4.5 bits
            // an element, so 9/16 of the int8 term on this row's geometry
            // (docs/configuration/index.md:120). Upstream measures nvfp4 on
            // Qwen4-35B-A3B, its other qwen4exp model, at 0.593 of int8
            // (docs/models/qwen4-35b-a3b.md:86); this row keeps its own width.
            nvfp4: 55296,
        },
    },
    // The DeepSeek-V4.1-Flash UD-IQ1_M pack
    // (`DeepSeek-V4.1-Flash-1017-UD-IQ1_M.basalt`). Every term is estimated
    // from the public pack facts, like the Qwen row. The weights: the native
    // checkpoint is ~510 GB of BF16 dense plus MXFP4 expert weights, a
    // ~6.8 bits-per-weight average, which prices ~600B weights; the pack
    // requantizes them to UD-IQ1_M's ~1.7 bits per weight, ~1.3e11 bytes
    // (~121 GiB) resident. The checkpoint's other ~393 GB of engram lookup
    // tables stream from RAM and file, so they add no resident weights and no
    // term prices them. The KV: the pack defaults to fp8 and takes fp16 as
    // the alternative (docs/models/index.md:18), and the row prices both
    // formats; a DeepSeek latent-KV (MLA-family) layout carries ~576
    // fp16 elements per layer (~1152 bytes), and ~46080 bytes per token is
    // that order at ~40 attention layers, the compact pool that makes the
    // pack's 1,048,576-token cap a ~48 GB KV pool at all. Upstream's own pair
    // is 3,200 B per position at fp16 against 920 at fp8
    // (docs/configuration/index.md:97, FP8 window rows and FP4 compressed
    // rows), so fp8 is priced at that published 0.2875 share of the row's
    // fp16 estimate rather than a flat 8-bit halving. The workspace,
    // fixed-session, and per-token activation terms ride at the Blackwell
    // order for a model this size, a few times the Qwen estimates.
    {
        id: BASALT_DEEPSEEK_MODEL_ID,
        source: 'estimated',
        weightsBytes: 130000000000,
        workspaceBytes: 1073741824,
        nativeMaxContext: BASALT_MODEL_FACTS[BASALT_DEEPSEEK_MODEL_ID].contextCeiling,
        seqFixedBytes: 33554432,
        seqPerToken: 0.125,
        kvBytesPerToken: {
            fp16: 46080,
            fp8: 13248,
        },
    },
    // Qwen3.8-27B (QUASAR NVFP4 pack): the weights floor at the published
    // 21.1 GB file (docs/basalt-api-gap.md section 11; a `.basalt` file also
    // carries non-weight sections, so the floor is low by that much). The KV
    // terms are the guide's published per-position figures over the 16 gated
    // attention layers (docs/models/qwen38-27b.md:34-38). The workspace and
    // activation terms ride the Qwen row's order for a model this size.
    {
        id: 'qwen38-27b',
        source: 'estimated',
        weightsBytes: 21100000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['qwen38-27b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 65536,
            int8: 33792,
            nvfp4: 18432,
            k8v5: 29696,
        },
    },
    // Qwen4-35B-A3B (NVFP4 pack): weights floor at the published
    // 34,384,266,513 bytes of the default Qwen4-35B-A3B-NVFP4.basalt. Most of
    // that file is the IQ4_NL n-gram table, which `--ple-io direct` (the
    // default) reads from the SSD (docs/models/qwen4-35b-a3b.md:18), so the
    // floor overstates resident weights; it is the one-card bound, as on the
    // Gemma 4 26B A4B row. maxGpus is 1, so the row carries no split or peer
    // variant. The int8 and nvfp4 KV terms are the guide's measured pair, 7.0
    // KB a token against int8's 11.8 (docs/models/qwen4-35b-a3b.md:86), read
    // as decimal kB, the convention of the same doc's 1.2 kB a cell against
    // 1.16 GiB at 1,048,576 cells (:132); fp16 is the `kv` row's halving
    // (docs/configuration/index.md:120). Both sit above the bare K+V geometry,
    // 10 QSA attention layers by 2 KV heads by 256 head-dim at a byte an
    // element (docs/models/qwen4-35b-a3b.md:51), because the sparse
    // attention's indexer keys ride in the cache too. q4_0, k8v4 and k8v5 are
    // accepted as on Flash-Next and are not measured on this model
    // (docs/models/qwen4-35b-a3b.md:86), so they take 1/2, 3/4 and 13/16 of
    // this row's own int8 term, their code widths against it. The workspace and
    // activation terms ride the Flash-Next row's order, the same qwen4exp build;
    // upstream's 4.5 GiB fixed non-expert overhead
    // (docs/models/qwen4-35b-a3b.md:39) is dense and drafter weights the file
    // floor already carries.
    {
        id: 'qwen4-35b-a3b',
        source: 'estimated',
        weightsBytes: 34384266513,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['qwen4-35b-a3b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 23600,
            int8: 11800,
            nvfp4: 7000,
            q4_0: 5900,
            k8v4: 8850,
            k8v5: 9588,
        },
    },
    // Qwen3.6-35B-A3B (NVFP4 pack): weights floor at the published 22.6 GB
    // file. The int8 and k8v5 KV terms are the guide's published per-position
    // figures over the 10 gated attention layers
    // (docs/models/qwen36-35b-a3b.md:19); fp16 is estimated at twice the int8
    // code width and nvfp4 at the 27B sibling's nvfp4-to-int8 share.
    {
        id: 'qwen36-35b-a3b',
        source: 'estimated',
        weightsBytes: 22600000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['qwen36-35b-a3b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 21094,
            int8: 10547,
            nvfp4: 5748,
            k8v5: 9318,
        },
    },
    // Hy4-flash (NVFP4 pack): weights floor at the published 158.7 GB file.
    // The KV terms are the guide's published per-position figures over the
    // 12 sparse-MLA layers (docs/models/hy4-flash.md:67-70). The workspace,
    // fixed-session, and per-token activation terms ride the DeepSeek row's
    // order for a big sparse MoE.
    {
        id: 'hy4-flash',
        source: 'estimated',
        weightsBytes: 158700000000,
        workspaceBytes: 1073741824,
        nativeMaxContext: BASALT_MODEL_FACTS['hy4-flash'].contextCeiling,
        seqFixedBytes: 33554432,
        seqPerToken: 0.125,
        kvBytesPerToken: {
            fp16: 14600,
            fp8: 8600,
        },
    },
    // Inkling-2-Mini (NVFP4 MX8 pack): weights floor at the published 19.6 GB
    // file. The KV terms are the guide's published per-position figures for
    // the 8 full-attention visits (docs/models/inkling2.md:47-48). The figure
    // is flat and the model's layout is mixed: the 20 sliding-window layers'
    // rings stay FP8 at a fixed 84.5 MiB total that does not grow per
    // position, and the drafter's full layer adds 4 KiB per position when
    // drafting runs; neither is priced (gap section 7).
    {
        id: 'inkling-2-mini',
        source: 'estimated',
        weightsBytes: 19600000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['inkling-2-mini'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 32768,
            fp8: 16384,
            int8: 18432,
            nvfp4: 10240,
        },
    },
    // ERNIE-5.5-Flash (MXFP4 preview pack): weights floor at the published
    // 166.7 GB file. The KV terms are the guide's approximate per-token
    // figures for the compressed HCA and FP8 MLA-DSA pair
    // (docs/models/ernie55.md:61-63). The activation terms ride the DeepSeek
    // row's order for a big sparse MoE.
    {
        id: 'ernie-55-flash',
        source: 'estimated',
        weightsBytes: 166700000000,
        workspaceBytes: 1073741824,
        nativeMaxContext: BASALT_MODEL_FACTS['ernie-55-flash'].contextCeiling,
        seqFixedBytes: 33554432,
        seqPerToken: 0.125,
        kvBytesPerToken: {
            fp8: 4500,
            fp16: 8700,
        },
    },
    // The three Gemma 4 packs (shared repo, `gemma4` build id). Weights floor
    // at the published files. No per-position figure is published; each fp16
    // term is estimated from the guide's 32 GB fit table
    // (docs/models/gemma4.md:91-97): the cache the start plans for one
    // whole-context conversation is the card's room between the on-card
    // weights and the reported free space, divided by the positions that fit;
    // fp8 is estimated at the half width. The sliding layers' rings are fixed
    // size, so only the full layers' cells grow per position. The 26B A4B's
    // experts can spill to RAM, so its resident weights floor is lower than
    // the file on a small card; the file is the one-card bound.
    {
        id: 'gemma-4-26b-a4b',
        source: 'estimated',
        weightsBytes: 18400000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['gemma-4-26b-a4b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 22528,
            fp8: 11264,
        },
    },
    // The 31B fit row gives about 123,600 fp16 and about 238,200 fp8
    // positions beside its 20.6 GiB of weights (docs/models/gemma4.md:95):
    // the 11.4 GiB between gives ~99,000 and ~51,400 bytes per position, the
    // pair priced below. Its weights do not fit a 16 GB card.
    {
        id: 'gemma-4-31b',
        source: 'estimated',
        weightsBytes: 26100000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['gemma-4-31b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 98304,
            fp8: 49152,
        },
    },
    // The 12B rows fit 262,144 fp16 positions with 15.2 GiB free on a 32 GB
    // card (docs/models/gemma4.md:96): the ~5.3 GiB of cache gives ~21,000
    // bytes per position, the figure priced below.
    {
        id: 'gemma-4-12b',
        source: 'estimated',
        weightsBytes: 14400000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['gemma-4-12b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 21504,
            fp8: 10752,
        },
    },
    // Muse Glimmer 1.5 30B (NVFP4 pack): the weights term is the guide's
    // published 14.6 GiB main-card figure (docs/models/museglimmer.md#memory);
    // the 1.74 GiB DFlash 2 drafter rides inside the pack's 17.98 GiB file and
    // the 50-layer vision tower stays page-locked with no VRAM held between
    // requests, so neither adds resident weights. The KV terms are the guide's
    // published per-position figures over the 13 global layers: fp16 13 KiB,
    // int8 6.9 KiB, fp8 6.5 KiB, nvfp4 3.7 KiB, each the per-cell figure (512,
    // 272, 256, 144 bytes) doubled and times 13. The 39 windowed layers' fixed
    // 4,096-position rings (156 MiB at fp16) do not grow per position and are
    // not priced, the Gemma 4 convention; nvfp4 leaves them fp16 (Meta's
    // recipe). The workspace, fixed-session, and activation terms ride the
    // dense siblings' order for a model this size.
    {
        id: 'muse-glimmer-15-30b',
        source: 'estimated',
        weightsBytes: 14600000000,
        workspaceBytes: 536870912,
        nativeMaxContext: BASALT_MODEL_FACTS['muse-glimmer-15-30b'].contextCeiling,
        seqFixedBytes: 10485760,
        seqPerToken: 0.0625,
        kvBytesPerToken: {
            fp16: 13312,
            int8: 7072,
            fp8: 6656,
            nvfp4: 3744,
        },
    },
];
/**
 * Resolves a Basalt VramModel by its registry id, one of the
 * BASALT_MODEL_FACTS model ids the default list carries.
 */
export function basaltVramModel(modelId) {
    return BASALT_VRAM_MODELS.find(model => model.id === modelId);
}
//# sourceMappingURL=vram.js.map
