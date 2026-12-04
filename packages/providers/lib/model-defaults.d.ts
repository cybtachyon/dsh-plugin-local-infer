/**
 * The plugin's default model list. One entry per (engine, model) the card's
 * Model dropdown offers: the NInfer nvfp4 27B and 35B-A3B artifacts, the
 * Hyper-Qwen W4A16 27B and AWQ 35B-A3B artifacts, the llama.cpp GGUF 27B and
 * 35B-A3B artifacts, and the Infernix 27B NVIDIA NVFP4 and the Qwen3.8-
 * Flash-Next Dense8 conversion (whose whole-repo download carries the FP8
 * n-gram volume the `--ngram-volume` flag reads). Strata carries the two
 * models the README's Models section links (Gyro and DeepSeek V4.1-Flash),
 * each named by the model the engine accepts and the repo it downloads.
 * Basalt carries the ten `.basalt` artifacts upstream publishes (Qwen3.8-
 * Flash-Next, DeepSeek-V4.1-Flash, Qwen3.8-27B, Qwen3.6-35B-A3B, Hy4-flash,
 * Inkling-2-Mini, ERNIE-5.5-Flash, and the three Gemma 4 sizes), projected
 * straight from the BASALT_MODEL_FACTS table, so each row's label, repo, and
 * file live once. GLM-5.3-Flash has no published pack, so it carries no
 * default row: a manually converted `.basalt` file reaches the engine
 * through the card's Custom model path.
 *
 * The list is the single source the card's Model dropdown, the model
 * presence check, and the hf CLI download route read. Adding a model is a
 * data edit here, never a route or card rewire.
 * @module dsh-plugin-local-infer/providers/model-defaults
 */
import type { DefaultModel } from 'dsh-plugin-local-infer/core';
/**
 * DEFAULT_MODELS is the default model list, in the order the card lists them.
 * The 27B keys reuse the VramModel registry ids; the 35B-A3B entries use the
 * `qwen36-35b` key, distinct from the measured `qwen3-35b` (the Qwen3.8 35B
 * artifact) so both 35B models can coexist in the config.
 */
export declare const DEFAULT_MODELS: readonly DefaultModel[];
/**
 * defaultModelsForEngine reads the default list for one engine id, in list
 * order. An engine with no entry reads as an empty list, which the card
 * renders as no Model row.
 */
export declare function defaultModelsForEngine(engineId: string): readonly DefaultModel[];
/**
 * defaultModelFor resolves the default entry for one (engine, model) pair, or
 * undefined when no entry names the pair. The download route rejects an
 * undefined entry with a 404, so a model no default names never downloads.
 */
export declare function defaultModelFor(engineId: string, modelId: string): DefaultModel | undefined;
//# sourceMappingURL=model-defaults.d.ts.map
