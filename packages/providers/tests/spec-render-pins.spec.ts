import { describe, expect, it } from 'vitest'
import type { Config, ParameterSpec } from '../../core/lib/index.js'
import { envFromSpecs, flagsFromSpecs } from '../../core/lib/index.js'
import { HYPERQWEN_PARAMETERS } from '../src/engines/hyperqwen/hyperqwen.ts'
import { INFERNIX_PARAMETERS } from '../src/engines/infernix/infernix.ts'
import { LLAMACPP_PARAMETERS } from '../src/engines/llamacpp/llamacpp.ts'
import { NINFER_PARAMETERS } from '../src/engines/ninfer/ninfer.ts'
import { STRATA_PARAMETERS } from '../src/engines/strata/strata.ts'

/**
 * Engine-surface render pins: each engine's real ParameterSpec data pushed
 * through the core spec-to-target renderers (packages/core/src/spec-render.ts).
 * The core spec (packages/core/tests/spec-render.spec.ts) pins the helper
 * behavior on synthetic fixtures only; these pins catch an engine data edit
 * (a renamed flag, a dropped toEnv, a moved deploy target) at the data, which
 * is why they live in providers next to the surfaces they read.
 */

describe('engine surface render (flags)', () => {
  it('flagsFromSpecs runs each toArgv over the config value or the spec default', () => {
    const flags = flagsFromSpecs(NINFER_PARAMETERS, { kvDtype: 'int8', maxContext: 4096 })
    expect(flags).toContain('--kv-dtype')
    expect(flags).toContain('int8')
    expect(flags).toContain('--max-context')
    expect(flags).toContain('4096')
    // A boolean default of false contributes no flag.
    expect(flags).not.toContain('--vision')
  })

  it('spells the llama.cpp spec surface into flags through the shared helper', () => {
    const flags = flagsFromSpecs(LLAMACPP_PARAMETERS, { ctxSize: 8192, kvCacheType: 'q4_0' })
    expect(flags).toContain('--ctx-size')
    expect(flags).toContain('8192')
    expect(flags).toContain('--cache-type-k')
    expect(flags).toContain('q4_0')
    // A boolean default of false contributes no flag.
    expect(flags).not.toContain('--flash-attn')
  })
})

describe('engine surface render (env)', () => {
  it('envFromSpecs runs each toEnv over the config value or the spec default', () => {
    const env = envFromSpecs(HYPERQWEN_PARAMETERS, { spec: 'dflash2', draftTokens: 7 })
    expect(env.SPEC).toBe('dflash2')
    expect(env.DFLASH_TOKENS).toBe('7')
    // A numeric default (gpuUtil 0.93) is spelled into the env.
    expect(env.GPU_UTIL).toBe('0.93')
  })
})

describe('deploy target migration (TASK 005)', () => {
  // The pre-migration helpers keyed off the toArgv / toEnv presence. These
  // references capture that legacy behavior so the migration is proven
  // output-preserving without hardcoding every spelling.
  function legacyFlags(specs: readonly ParameterSpec[], config: Config): string[] {
    const flags: string[] = []
    for (const spec of specs) {
      if (spec.toArgv === undefined) continue
      const value = config[spec.key] ?? spec.defaultValue
      if (value === undefined) continue
      flags.push(...spec.toArgv(value))
    }
    return flags
  }
  function legacyEnv(specs: readonly ParameterSpec[], config: Config): Record<string, string> {
    const env: Record<string, string> = {}
    for (const spec of specs) {
      if (spec.toEnv === undefined) continue
      const value = config[spec.key] ?? spec.defaultValue
      if (value === undefined) continue
      const [key, valueString] = spec.toEnv(value)
      env[key] = valueString
    }
    return env
  }

  it('flagsFromSpecs matches the legacy toArgv-presence output for a representative config of each CLI engine', () => {
    const cases: Array<[string, readonly ParameterSpec[], Config]> = [
      ['ninfer', NINFER_PARAMETERS, { kvDtype: 'int8', maxContext: 4096 }],
      ['llamacpp', LLAMACPP_PARAMETERS, { ctxSize: 8192, kvCacheType: 'q4_0' }],
      ['infernix', INFERNIX_PARAMETERS, { kvDtype: 'int8', maxContext: 4096 }],
      // Strata's binary (cli) path is the preserved one: the dual specs deploy
      // as cli, so the binary argv keeps every flag the legacy helper spelled.
      ['strata', STRATA_PARAMETERS, { port: 8090, vision: 'gpu', parallel: 4 }],
    ]
    for (const [id, specs, config] of cases) {
      expect(flagsFromSpecs(specs, config), id).toEqual(legacyFlags(specs, config))
    }
  })

  it('envFromSpecs matches the legacy toEnv-presence output for the env engine', () => {
    // Hyper-Qwen is the pure env engine: every spec deploys to the env, so the
    // env map is unchanged by the migration.
    const config: Config = { spec: 'dflash2', draftTokens: 7 }
    expect(envFromSpecs(HYPERQWEN_PARAMETERS, config)).toEqual(
      legacyEnv(HYPERQWEN_PARAMETERS, config),
    )
  })
})
