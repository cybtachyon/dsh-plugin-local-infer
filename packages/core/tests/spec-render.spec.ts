import { describe, expect, it } from 'vitest'
import { parse as parseYaml } from 'yaml'
import type { Config, ParameterSpec } from '../src/index.ts'
import {
  configFileFromSpecs,
  customArgEnv,
  customArgFlags,
  envFromSpecs,
  flagsFromSpecs,
} from '../src/index.ts'
// deployTargets is module-internal to spec-render (core/index.ts deliberately
// does not re-export it), so its pin reaches it at the module.
import { deployTargets } from '../src/spec-render.ts'

// A synthetic CLI surface: a valued spec, a defaulted spec, and a boolean
// spec whose false default must contribute nothing. The engine-surface pins
// (real NInfer, Hyper-Qwen, llama.cpp, Infernix, and Strata data) live in
// packages/providers/tests/spec-render-pins.spec.ts; core pins the helper
// behavior on fixtures alone.
const flagSurface: readonly ParameterSpec[] = [
  {
    key: 'kvDtype',
    label: 'KV dtype',
    description: 'Quantizes the KV cache.',
    form: { kind: 'text' },
    defaultValue: 'q8_0',
    toArgv: (value) => (value ? ['--kv-dtype', String(value)] : []),
  },
  {
    key: 'maxContext',
    label: 'Max context',
    description: 'The context window the engine allocates.',
    form: { kind: 'number' },
    defaultValue: 8192,
    toArgv: (value) => (value ? ['--max-context', String(value)] : []),
  },
  {
    key: 'vision',
    label: 'Vision',
    description: 'Turns the vision encoder on.',
    form: { kind: 'boolean' },
    defaultValue: false,
    toArgv: (value) => (value ? ['--vision'] : []),
  },
]

// A synthetic env surface mirroring the same shape: config value, spec value,
// and a numeric default that must spell into the env map as a string.
const envSurface: readonly ParameterSpec[] = [
  {
    key: 'spec',
    label: 'Draft',
    description: 'Selects the speculative draft model.',
    form: { kind: 'text' },
    defaultValue: 'default',
    toEnv: (value) => ['SPEC', String(value)],
  },
  {
    key: 'draftTokens',
    label: 'Draft tokens',
    description: 'The tokens the draft proposes per step.',
    form: { kind: 'number' },
    toEnv: (value) => ['DRAFT_TOKENS', String(value)],
  },
  {
    key: 'gpuUtil',
    label: 'GPU utilization',
    description: 'The fraction of VRAM the engine may hold.',
    form: { kind: 'number' },
    defaultValue: 0.93,
    toEnv: (value) => ['GPU_UTIL', String(value)],
  },
]

describe('spec flag and env helpers', () => {
  it('flagsFromSpecs runs each toArgv over the config value or the spec default', () => {
    const flags = flagsFromSpecs(flagSurface, { kvDtype: 'int8', maxContext: 4096 })
    expect(flags).toContain('--kv-dtype')
    expect(flags).toContain('int8')
    expect(flags).toContain('--max-context')
    expect(flags).toContain('4096')
    // A boolean default of false contributes no flag.
    expect(flags).not.toContain('--vision')
    // A bare config falls back to each spec default.
    expect(flagsFromSpecs(flagSurface, {})).toEqual([
      '--kv-dtype',
      'q8_0',
      '--max-context',
      '8192',
    ])
  })

  it('envFromSpecs runs each toEnv over the config value or the spec default', () => {
    const env = envFromSpecs(envSurface, { spec: 'dflash2', draftTokens: 7 })
    expect(env.SPEC).toBe('dflash2')
    expect(env.DRAFT_TOKENS).toBe('7')
    // A numeric default (gpuUtil 0.93) is spelled into the env.
    expect(env.GPU_UTIL).toBe('0.93')
  })

  it('flagsFromSpecs passes over a spec with no toArgv beside a flag-spelling spec', () => {
    // The absent-toArgv arm of the flag gate: an env-spelling spec carries no
    // flag spelling, so the loop steps over it and the flag spec still spells.
    const specs: readonly ParameterSpec[] = [
      {
        key: 'envOnly',
        label: 'Env only',
        description: 'A spec that spells no CLI flag.',
        form: { kind: 'text' },
        defaultValue: 'v',
        toEnv: (value) => ['ENV_ONLY', String(value)],
      },
      {
        key: 'flagged',
        label: 'Flagged',
        description: 'A spec that spells a CLI flag.',
        form: { kind: 'text' },
        defaultValue: 'on',
        toArgv: (value) => ['--flagged', String(value)],
      },
    ]
    expect(flagsFromSpecs(specs, {})).toEqual(['--flagged', 'on'])
  })

  it('envFromSpecs skips an env spec whose value and default are both undefined', () => {
    // The absent-value arm inside envFromSpecs (the no-toEnv spec hits the
    // presence guard above it instead): an unset env spec with no default
    // contributes no var, and the defaulted spec beside it still spells.
    const specs: readonly ParameterSpec[] = [
      {
        key: 'unset',
        label: 'Unset',
        description: 'An env var with no default.',
        form: { kind: 'text' },
        toEnv: (value) => ['UNSET', String(value)],
      },
      {
        key: 'kept',
        label: 'Kept',
        description: 'An env var with a default.',
        form: { kind: 'text' },
        defaultValue: 'yes',
        toEnv: (value) => ['KEPT', String(value)],
      },
    ]
    expect(envFromSpecs(specs, {})).toEqual({ KEPT: 'yes' })
  })

  it('customArgFlags spells a valued row as a flag pair and a bare row as a lone flag', () => {
    const flags = customArgFlags({
      customArgs: [
        { key: '--flash-attn', value: '1' },
        { key: '--verbose' },
      ],
    })
    expect(flags).toEqual(['--flash-attn', '1', '--verbose'])
  })

  it('customArgFlags drops blank keys, non-objects, and empty values', () => {
    const flags = customArgFlags({
      customArgs: [
        { key: '   ' },
        { key: '--ok', value: '' },
        null,
        42,
        { key: '--bare' },
      ],
    })
    // The blank key and the non-objects drop; a valueless --ok stays a lone flag.
    expect(flags).toEqual(['--ok', '--bare'])
  })

  it('customArgFlags reads a missing or non-array customArgs as no flags', () => {
    expect(customArgFlags({})).toEqual([])
    expect(customArgFlags({ customArgs: 'not-an-array' })).toEqual([])
  })

  it('customArgEnv maps valued rows to env vars and skips the bare rows', () => {
    const env = customArgEnv({
      customArgs: [
        { key: 'EXTRA', value: 'on' },
        { key: 'BARE' },
      ],
    })
    expect(env).toEqual({ EXTRA: 'on' })
  })

  it('customArgEnv reads a missing or non-array customArgs as an empty map', () => {
    expect(customArgEnv({})).toEqual({})
    expect(customArgEnv({ customArgs: 5 })).toEqual({})
  })

  it('customArgEnv drops null rows, non-object rows, and blank keys', () => {
    // The row-shape and key guards mirror customArgFlags: a null, number, or
    // string row and a blank or non-string key contribute nothing, and the
    // one well-formed row survives.
    const env = customArgEnv({
      customArgs: [
        null,
        42,
        'not-a-row',
        { key: '   ', value: 'x' },
        { key: 7, value: 'x' },
        { key: 'EXTRA', value: 'on' },
      ],
    })
    expect(env).toEqual({ EXTRA: 'on' })
  })

  it('spells a path-form spec into flags through the shared helper', () => {
    const flags = flagsFromSpecs(
      [
        {
          key: 'ngramVolume',
          label: 'N-gram volume',
          description: 'Points the engine at the PLE n-gram table file.',
          form: { kind: 'path' },
          toArgv: (value) => (value ? ['--ngram-volume', String(value)] : []),
        },
      ],
      { ngramVolume: '/models/table.ngram' },
    )
    expect(flags).toEqual(['--ngram-volume', '/models/table.ngram'])
  })

  it('skips a spec whose value and default are both undefined', () => {
    // A spec with a toArgv but no defaultValue contributes nothing when the
    // config leaves the key unset, so a bare config renders a bare plan.
    const specs: readonly ParameterSpec[] = [
      {
        key: 'custom',
        label: 'Custom',
        description: 'A flag with no default.',
        form: { kind: 'text' },
        toArgv: (value: unknown) => (value ? ['--custom', String(value)] : []),
      },
    ]
    expect(flagsFromSpecs(specs, {})).toEqual([])
    expect(envFromSpecs(specs, {})).toEqual({})
  })
})

describe('deploy target migration (TASK 005)', () => {
  it('a deploy target gates the spelling: a non-matching target contributes nothing', () => {
    // A spec that spells a flag but deploys to the env contributes no flag, and
    // a spec that spells an env var but deploys to the cli contributes no var.
    // This is the gating the migration adds on top of the spelling presence.
    const specs: readonly ParameterSpec[] = [
      {
        key: 'cliOnly',
        label: 'cli',
        description: 'deploys to the cli',
        form: { kind: 'text' },
        toArgv: (value) => ['--cli-only', String(value)],
        toEnv: (value) => ['CLI_ONLY', String(value)],
        deploy: { target: 'cli' },
      },
      {
        key: 'envOnly',
        label: 'env',
        description: 'deploys to the env',
        form: { kind: 'text' },
        toArgv: (value) => ['--env-only', String(value)],
        toEnv: (value) => ['ENV_ONLY', String(value)],
        deploy: { target: 'env' },
      },
    ]
    const config: Config = { cliOnly: 'a', envOnly: 'b' }
    // The cli spec spells its flag; the env spec spells no flag.
    expect(flagsFromSpecs(specs, config)).toEqual(['--cli-only', 'a'])
    // The env spec spells its var; the cli spec spells no var.
    expect(envFromSpecs(specs, config)).toEqual({ ENV_ONLY: 'b' })
  })
})

describe('deploy multi-target (TASK 018)', () => {
  it('a multi-target deploy (cli + env) contributes to both flags and env', () => {
    const specs: readonly ParameterSpec[] = [
      {
        key: 'dual',
        label: 'dual',
        description: 'deploys to the cli and the env',
        form: { kind: 'text' },
        toArgv: (value) => ['--dual', String(value)],
        toEnv: (value) => ['DUAL', String(value)],
        deploy: [{ target: 'cli' }, { target: 'env' }],
      },
    ]
    const config: Config = { dual: 'x' }
    expect(flagsFromSpecs(specs, config)).toEqual(['--dual', 'x'])
    expect(envFromSpecs(specs, config)).toEqual({ DUAL: 'x' })
  })

  it('a single-target deploy keeps its single-spelling behavior', () => {
    const specs: readonly ParameterSpec[] = [
      {
        key: 'cliOnly',
        label: 'cli',
        description: 'deploys to the cli only',
        form: { kind: 'text' },
        toArgv: (value) => ['--cli-only', String(value)],
        toEnv: (value) => ['CLI_ONLY', String(value)],
        deploy: { target: 'cli' },
      },
    ]
    const config: Config = { cliOnly: 'a' }
    expect(flagsFromSpecs(specs, config)).toEqual(['--cli-only', 'a'])
    expect(envFromSpecs(specs, config)).toEqual({})
  })

  it('deployTargets wraps a single target, passes a list through, and reads an absent deploy as empty', () => {
    const single: ParameterSpec = {
      key: 'a',
      label: 'a',
      description: 'a',
      form: { kind: 'text' },
      deploy: { target: 'cli' },
    }
    const multi: ParameterSpec = {
      key: 'b',
      label: 'b',
      description: 'b',
      form: { kind: 'text' },
      deploy: [{ target: 'cli' }, { target: 'env' }],
    }
    const none: ParameterSpec = { key: 'c', label: 'c', description: 'c', form: { kind: 'text' } }
    expect(deployTargets(single)).toEqual([{ target: 'cli' }])
    expect(deployTargets(multi)).toEqual([{ target: 'cli' }, { target: 'env' }])
    expect(deployTargets(none)).toEqual([])
  })

  it('a spec with both cli and config targets spells the flag and skips the config file', () => {
    const specs: readonly ParameterSpec[] = [
      {
        key: 'port',
        label: 'port',
        description: 'deploys to the cli and a json config file',
        form: { kind: 'number' },
        toArgv: (value) => ['--port', String(value)],
        deploy: [
          { target: 'cli' },
          { target: 'config', block: 'server', key: 'port' },
        ],
      },
    ]
    const config: Config = { port: 9000 }
    // The CLI arg wins: the flag is spelled, and the config write is skipped
    // so the on-disk file (and any hand edits in it) stays untouched.
    expect(flagsFromSpecs(specs, config)).toEqual(['--port', '9000'])
    expect(configFileFromSpecs(specs, config, 'json')).toBe('{}')
  })
})

describe('configFileFromSpecs', () => {
  // A surface mixing config-deployed specs (server and engine blocks), a cli
  // spec, and a no-deploy spec: only the config specs may contribute.
  const specs: ParameterSpec[] = [
    {
      key: 'port',
      label: 'Port',
      description: 'The port the server listens on.',
      form: { kind: 'number' },
      defaultValue: 8080,
      deploy: { target: 'config', block: 'server', key: 'port' },
    },
    {
      key: 'host',
      label: 'Host',
      description: 'The host the server binds to.',
      form: { kind: 'text' },
      defaultValue: '127.0.0.1',
      deploy: { target: 'config', block: 'server', key: 'host' },
    },
    {
      key: 'threads',
      label: 'Threads',
      description: 'The worker thread count.',
      form: { kind: 'number' },
      defaultValue: 4,
      deploy: { target: 'config', block: 'engine', key: 'threads' },
    },
    {
      key: 'cliOnly',
      label: 'CLI only',
      description: 'A cli-deployed parameter.',
      form: { kind: 'text' },
      defaultValue: 'x',
      deploy: { target: 'cli' },
    },
    {
      key: 'noDeploy',
      label: 'No deploy',
      description: 'A parameter with no deploy target.',
      form: { kind: 'text' },
      defaultValue: 'y',
    },
  ]

  // Two specs sharing the `models[]` block: the convention collects their
  // keys into the single object of a one-element `models` array. The gpu
  // spec omits the deploy key, so it also covers key defaulting inside an
  // entry.
  const arrayBlockSpecs: ParameterSpec[] = [
    {
      key: 'model',
      label: 'Model',
      description: 'The model artifact the entry loads.',
      form: { kind: 'text' },
      defaultValue: '/models/a.basalt',
      deploy: { target: 'config', block: 'models[]', key: 'model' },
    },
    {
      key: 'gpu',
      label: 'GPU',
      description: 'Places the model entry on one GPU.',
      form: { kind: 'number' },
      defaultValue: 0,
      deploy: { target: 'config', block: 'models[]' },
    },
  ]

  it('renders the nested JSON config from the server and engine blocks', () => {
    const content = configFileFromSpecs(specs, {}, 'json')
    expect(JSON.parse(content)).toEqual({
      server: { port: 8080, host: '127.0.0.1' },
      engine: { threads: 4 },
    })
  })

  it('lets a config value override the spec default', () => {
    const content = configFileFromSpecs(specs, { port: 9090 }, 'json')
    expect(JSON.parse(content)).toEqual({
      server: { port: 9090, host: '127.0.0.1' },
      engine: { threads: 4 },
    })
  })

  it('emits flat KEY=VALUE lines for the env format and skips non-config specs', () => {
    const content = configFileFromSpecs(specs, {}, 'env')
    const lines = content.split('\n')
    expect(lines).toContain('port=8080')
    expect(lines).toContain('host=127.0.0.1')
    expect(lines).toContain('threads=4')
    // The cli and no-deploy specs contribute nothing to the config file.
    expect(lines).not.toContain('cliOnly')
    expect(lines).not.toContain('noDeploy')
  })

  it('round-trips the same object through the yaml format', () => {
    const content = configFileFromSpecs(specs, {}, 'yaml')
    expect(parseYaml(content)).toEqual({
      server: { port: 8080, host: '127.0.0.1' },
      engine: { threads: 4 },
    })
  })

  it('skips a cli + config spec for the config file and keeps the config-only specs', () => {
    const cliAndConfig: ParameterSpec = {
      key: 'port',
      label: 'Port',
      description: 'Deployed to the CLI and the config file.',
      form: { kind: 'number' },
      defaultValue: 9000,
      toArgv: (value) => ['--port', String(value)],
      deploy: [
        { target: 'cli' },
        { target: 'config', block: 'server', key: 'port' },
      ],
    }
    // The CLI arg wins: the spec spells the flag.
    expect(flagsFromSpecs([cliAndConfig], {})).toEqual(['--port', '9000'])
    // ... and contributes nothing to the config file, so the on-disk file
    // (and any hand edits in it) stays untouched.
    expect(configFileFromSpecs([cliAndConfig], {}, 'json')).toBe('{}')
    // A config-only spec still writes the file.
    const configOnly: ParameterSpec = {
      key: 'threads',
      label: 'Threads',
      description: 'Deployed to the config file only.',
      form: { kind: 'number' },
      defaultValue: 4,
      deploy: { target: 'config', block: 'engine', key: 'threads' },
    }
    expect(JSON.parse(configFileFromSpecs([configOnly], {}, 'json'))).toEqual({
      engine: { threads: 4 },
    })
  })

  it('merges specs sharing a name[] block into the one array entry', () => {
    expect(JSON.parse(configFileFromSpecs(arrayBlockSpecs, {}, 'json'))).toEqual({
      models: [{ model: '/models/a.basalt', gpu: 0 }],
    })
  })

  it('keeps an array-entry block and a plain block side by side', () => {
    const mixed: ParameterSpec[] = [
      ...arrayBlockSpecs,
      {
        key: 'host',
        label: 'Host',
        description: 'The host the server binds to.',
        form: { kind: 'text' },
        defaultValue: '127.0.0.1',
        deploy: { target: 'config', block: 'server', key: 'host' },
      },
    ]
    // A config value overrides the entry default like it does in a plain block.
    expect(JSON.parse(configFileFromSpecs(mixed, { gpu: 1 }, 'json'))).toEqual({
      models: [{ model: '/models/a.basalt', gpu: 1 }],
      server: { host: '127.0.0.1' },
    })
  })

  it('applies the toConfig spelling and the default fallback inside an entry', () => {
    const parallelSpec: ParameterSpec = {
      key: 'parallel',
      label: 'Parallel',
      description: 'Runs that many parallel model slots.',
      form: { kind: 'number' },
      defaultValue: 2,
      toConfig: (value) => `auto:${String(value)}`,
      deploy: { target: 'config', block: 'models[]', key: 'parallel' },
    }
    // The spec default flows through toConfig like any other value.
    expect(JSON.parse(configFileFromSpecs([parallelSpec], {}, 'json'))).toEqual({
      models: [{ parallel: 'auto:2' }],
    })
    // A config value goes through the same spelling.
    expect(JSON.parse(configFileFromSpecs([parallelSpec], { parallel: 4 }, 'json'))).toEqual({
      models: [{ parallel: 'auto:4' }],
    })
  })

  it('falls back to the raw value when toConfig answers undefined', () => {
    // The `?? value` arm of the config spelling: a toConfig that declines for
    // a value it cannot spell still lets that value land under the deploy
    // key. No shipped spec declares a toConfig, so the declining spelling is
    // synthetic by necessity (the fallback exists for exactly this spec).
    const declining: ParameterSpec = {
      key: 'parallel',
      label: 'Parallel',
      description: 'Spells only the even slot counts.',
      form: { kind: 'number' },
      defaultValue: 2,
      toConfig: (value) =>
        typeof value === 'number' && value % 2 === 0 ? `auto:${value}` : undefined,
      deploy: { target: 'config', block: 'engine', key: 'parallel' },
    }
    // The spelled arm: toConfig answers, and its spelling lands.
    expect(JSON.parse(configFileFromSpecs([declining], {}, 'json'))).toEqual({
      engine: { parallel: 'auto:2' },
    })
    // The fallback arm: toConfig declines the odd value, which lands raw.
    expect(JSON.parse(configFileFromSpecs([declining], { parallel: 3 }, 'json'))).toEqual({
      engine: { parallel: 3 },
    })
  })

  it('lands a blockless config target at the object top level, in both formats', () => {
    // The block-undefined arm (finding 14): a config target that names no
    // block writes its key at the top level instead of nesting it.
    const noBlock: ParameterSpec = {
      key: 'apiKey',
      label: 'API key',
      description: 'A token the server reads from the file top level.',
      form: { kind: 'text' },
      defaultValue: 'secret',
      deploy: { target: 'config', key: 'apiKey' },
    }
    expect(JSON.parse(configFileFromSpecs([noBlock], {}, 'json'))).toEqual({ apiKey: 'secret' })
    // The top-level scalar is renderEnv's own line arm, not a block leaf.
    expect(configFileFromSpecs([noBlock], {}, 'env')).toBe('apiKey=secret')
  })

  it('renders an object-valued config leaf as JSON in the env format', () => {
    // envValue's JSON arm (finding 14): a block leaf that is neither string
    // nor number nor boolean (here a toConfig-spelled list) lands as its
    // JSON text.
    const layersSpec: ParameterSpec = {
      key: 'layers',
      label: 'Offload layers',
      description: 'A layer list an engine reads as a JSON array.',
      form: { kind: 'number' },
      defaultValue: 2,
      toConfig: (value) => [value, value],
      deploy: { target: 'config', block: 'engine', key: 'layers' },
    }
    expect(configFileFromSpecs([layersSpec], {}, 'env')).toBe('layers=[2,2]')
  })
})
