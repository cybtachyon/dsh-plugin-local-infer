import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import LocalInfer from 'dsh-plugin-local-infer/service'
import localInferProviders, { apply, inject, name } from '../src/index.ts'
import { BASALT_MODEL_FACTS } from '../src/engines/basalt/basalt.ts'

describe('local-infer-providers scaffold', () => {
  it('exposes the object-plugin shape the loader and ctx.plugin both accept', () => {
    expect(name).toBe('local-infer-providers')
    expect(inject).toEqual(['localInfer'])
    expect(localInferProviders).toEqual({ name, inject, apply })
  })

  it('loads alongside the service and registers the built-in guidelines', async () => {
    const ctx = new Context()
    await ctx.plugin(LocalInfer)
    await ctx.plugin(localInferProviders)
    // The providers row registers all six engine adapters: the measured
    // NInfer and Hyper-Qwen, the specified llama.cpp, the local-only
    // Infernix, the Strata, and the Blackwell-only Basalt. A duplicate id
    // registration throws, so the full list asserts every registration ran.
    expect(ctx.localInfer.registeredEngines().map((engine) => engine.id)).toEqual([
      'ninfer',
      'hyperqwen',
      'llamacpp',
      'infernix',
      'strata',
      'basalt',
    ])
    // The plugin registers the built-in presets: the two NInfer measured
    // presets, the three Hyper-Qwen tiers (distinct by label, one isDefault),
    // and the Basalt Blackwell long-context preset per model (wildcard
    // class, one per facts-table artifact). The Basalt half rides the facts
    // table; the exact triples below pin which presets those are.
    expect(ctx.localInfer.registeredPresets()).toHaveLength(
      5 + Object.keys(BASALT_MODEL_FACTS).length,
    )
    expect(
      ctx.localInfer
        .registeredPresets()
        .map((preset) => `${preset.engineId}/${preset.modelId}/${preset.hardwareClass}`)
        .sort(),
    ).toEqual([
      'basalt/deepseek-v41-flash/*',
      'basalt/ernie-55-flash/*',
      'basalt/gemma-4-12b/*',
      'basalt/gemma-4-26b-a4b/*',
      'basalt/gemma-4-31b/*',
      'basalt/hy4-flash/*',
      'basalt/inkling-2-mini/*',
      'basalt/muse-glimmer-15-30b/*',
      'basalt/qwen36-35b-a3b/*',
      'basalt/qwen38-27b/*',
      'basalt/qwen38-flash-next/*',
      'basalt/qwen4-35b-a3b/*',
      'hyperqwen/qwen3-27b/24g-sm86',
      'hyperqwen/qwen3-27b/24g-sm86',
      'hyperqwen/qwen3-27b/24g-sm86',
      'ninfer/qwen3-27b/24g-sm86',
      'ninfer/qwen3-35b/24g-sm86',
    ])
    expect(ctx.localInfer.registeredGuidelines().map((guideline) => guideline.id)).toEqual([
      'docker-not-installed',
      'host-tiers-exceed-host-ram',
      'wsl2-dflash2-needs-pin-memory',
      'infernix-dflash2-needs-draft-model',
      'basalt-needs-blackwell',
      'basalt-open-host-needs-api-key',
    ])
    expect(ctx.localInfer.registeredVramModels().map((model) => model.id)).toEqual([
      'qwen3-27b',
      'qwen3-27b-swift15',
      'qwen3-35b',
      'qwen38-flash-next',
      'deepseek-v41-flash',
      'qwen38-27b',
      'qwen4-35b-a3b',
      'qwen36-35b-a3b',
      'hy4-flash',
      'inkling-2-mini',
      'ernie-55-flash',
      'gemma-4-26b-a4b',
      'gemma-4-31b',
      'gemma-4-12b',
      'muse-glimmer-15-30b',
    ])
  })
})
