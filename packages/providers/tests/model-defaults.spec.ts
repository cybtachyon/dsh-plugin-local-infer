import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MODELS,
  defaultModelFor,
  defaultModelsForEngine,
} from '../src/model-defaults.ts'
import {
  BASALT_DEEPSEEK_MODEL_FILE,
  BASALT_DEEPSEEK_MODEL_REPO,
  BASALT_MODEL_FILE,
  BASALT_MODEL_REPO,
  BASALT_MODEL_FACTS,
} from '../src/engines/basalt/basalt.ts'

describe('DEFAULT_MODELS', () => {
  it('carries three NInfer, two per other dense-Qwen engine, three Infernix, two Strata, and one default per Basalt facts row', () => {
    // The five non-Basalt engines contribute their twelve literal rows; the
    // Basalt half is the facts table projected, so its size rides the table
    // rather than a second number to update with every pack. The table's own
    // row set is pinned in basalt.spec.ts, where the data lives.
    const basaltRows = Object.keys(BASALT_MODEL_FACTS).length
    expect(DEFAULT_MODELS).toHaveLength(12 + basaltRows)
    expect(defaultModelsForEngine('ninfer')).toHaveLength(3)
    expect(defaultModelsForEngine('hyperqwen')).toHaveLength(2)
    expect(defaultModelsForEngine('llamacpp')).toHaveLength(2)
    expect(defaultModelsForEngine('infernix')).toHaveLength(3)
    expect(defaultModelsForEngine('strata')).toHaveLength(2)
    expect(defaultModelsForEngine('basalt')).toHaveLength(basaltRows)
  })

  it('carries the two Strata models the README links: Gyro and DeepSeek V4.1-Flash', () => {
    const strata = defaultModelsForEngine('strata')
    expect(strata.map((entry) => entry.modelId)).toEqual(['gyro-s', 'ist-das-2.00bpw'])
    // The engine downloads the model itself, so the entries name the repo only.
    expect(strata.every((entry) => entry.file === undefined)).toBe(true)
  })

  it('names the exact default repos the plugin ships', () => {
    const urls = DEFAULT_MODELS.map((entry) => entry.url)
    expect(urls).toEqual([
      'https://huggingface.co/neroued/Qwen3.8-27B-nvfp4-NInfer',
      'https://huggingface.co/kaushikvira/Qwen3.8-27B-swift15-uncensored-ajgazin-nvfp4full-dflash2-NInfer-v3',
      'https://huggingface.co/neroued/Qwen3.6-35B-A3B-NInfer',
      'https://huggingface.co/born2bewild/Qwen3.8-27B-W4A16-AutoRound-fast',
      'https://huggingface.co/QuantTrio/Qwen3.6-35B-A3B-AWQ',
      'https://huggingface.co/ggml-org/Qwen3.8-27B-GGUF',
      'https://huggingface.co/bartowski/Qwen_Qwen3.6-35B-A3B-GGUF',
      'https://huggingface.co/Wallawalla47/Qwen3.8-27B-NVIDIA-NVFP4-NInferV3',
      'https://huggingface.co/Wallawalla47/Qwen3.8-Flash-Next-NVIDIA-NVFP4-Dense8-Infernix',
      'https://huggingface.co/neroued/Qwen3.6-35B-A3B-NInfer',
      'https://huggingface.co/agentionai/Qwen3.8-Flash-Next-Gyro-GGUF',
      'https://huggingface.co/ISTA-DASLab/DeepSeek-V4.1-Flash-1017-GSQ-RCO-GGUF',
      'https://huggingface.co/jesdga/Qwen3.8-Flash-Next-Basalt',
      'https://huggingface.co/jesdga/DeepSeek-V4.1-Flash-1017-Basalt',
      'https://huggingface.co/jesdga/Qwen3.8-27B-Basalt',
      'https://huggingface.co/jesdga/Qwen4-35B-A3B-Basalt',
      'https://huggingface.co/jesdga/Qwen3.6-35B-A3B-Basalt',
      'https://huggingface.co/jesdga/Hy4-flash-Basalt',
      'https://huggingface.co/jesdga/Inkling-2-Mini-Basalt',
      'https://huggingface.co/florian862-art/ERNIE-5.5-Flash-Preview-Basalt',
      'https://huggingface.co/jesdga/Gemma-4-Basalt',
      'https://huggingface.co/jesdga/Gemma-4-Basalt',
      'https://huggingface.co/jesdga/Gemma-4-Basalt',
      'https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt',
    ])
  })

  it('carries the Basalt artifacts the engine serves, projected from the facts table', () => {
    const basalt = defaultModelsForEngine('basalt')
    // The list is the table's key order, so it rides the table: the row set
    // itself is pinned against upstream's model registry in basalt.spec.ts.
    expect(basalt.map((entry) => entry.modelId)).toEqual(Object.keys(BASALT_MODEL_FACTS))
    // The entries are the facts table projected: label, url, and file ride
    // the table rows, so the download route and the deploy step share one
    // source. Object.entries order is the table order, dropdown first entry
    // Qwen3.8-Flash-Next.
    const rows = Object.entries(BASALT_MODEL_FACTS)
    expect(basalt).toHaveLength(rows.length)
    for (const [index, [modelId, facts]] of rows.entries()) {
      expect(basalt[index]?.modelId).toBe(modelId)
      expect(basalt[index]?.label).toBe(facts.label)
      expect(basalt[index]?.url).toBe(`https://huggingface.co/${facts.repo}`)
      expect(basalt[index]?.file).toBe(facts.file)
    }
    // The two original entries still ride the adapter constants.
    expect(basalt[0]?.url).toBe(`https://huggingface.co/${BASALT_MODEL_REPO}`)
    expect(basalt[0]?.file).toBe(BASALT_MODEL_FILE)
    expect(basalt[1]?.url).toBe(`https://huggingface.co/${BASALT_DEEPSEEK_MODEL_REPO}`)
    expect(basalt[1]?.file).toBe(BASALT_DEEPSEEK_MODEL_FILE)
  })

  it('reuses the 27B registry key and adds a distinct 35B-A3B key per engine', () => {
    expect(defaultModelFor('ninfer', 'qwen3-27b')?.label).toBe('Ninfer Qwen3.8-27B')
    expect(defaultModelFor('ninfer', 'qwen3-27b-swift15')?.label).toBe('Ninfer Qwen3.8-27B (Swift 1.5)')
    expect(defaultModelFor('ninfer', 'qwen36-35b')?.label).toBe('Ninfer Qwen3.6-35B')
    expect(defaultModelFor('llamacpp', 'qwen36-35b')?.label).toBe('llama.cpp Qwen3.6-35B')
    expect(defaultModelFor('infernix', 'qwen3-27b')?.label).toBe('Infernix Qwen3.8-27B')
    expect(defaultModelFor('infernix', 'qwen38-flash-next')?.label).toBe(
      'Infernix Qwen3.8-Flash-Next (Dense8)',
    )
    // The Flash-Next entry names no single file: the download pulls the whole
    // repo, which carries the shards and the n-gram volume.
    expect(defaultModelFor('infernix', 'qwen38-flash-next')?.file).toBeUndefined()
  })
})

describe('defaultModelFor', () => {
  it('resolves the entry for a named (engine, model) pair', () => {
    const entry = defaultModelFor('hyperqwen', 'qwen36-35b')
    expect(entry?.url).toBe('https://huggingface.co/QuantTrio/Qwen3.6-35B-A3B-AWQ')
  })

  it('reads a pair no entry names as undefined', () => {
    expect(defaultModelFor('strata', 'qwen3-27b')).toBeUndefined()
    expect(defaultModelFor('ninfer', 'qwen3-35b')).toBeUndefined()
  })
})
