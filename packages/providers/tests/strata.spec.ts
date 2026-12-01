import { describe, expect, it } from 'vitest'
import {
  STRATA_ACCESS_OPTIONS,
  STRATA_FAMILY_OPTIONS,
  STRATA_PARAMETERS,
  STRATA_TUNE_OPTIONS,
  STRATA_VISION_OPTIONS,
  strataDefaults,
  strataModelKey,
  strataSourceLaunchArgs,
} from '../src/engines/strata/strata.ts'
import { StrataAdapter } from '../src/engines/strata/strataAdapter.ts'
import { strataLinuxSourceLaunch } from '../src/engines/strata/strataLinux.ts'
import { strataMacOSSourceLaunch } from '../src/engines/strata/strataMacOS.ts'
import { strataWindowsSourceLaunch } from '../src/engines/strata/strataWindows.ts'
import type { CommandOutcome, LaunchPlan, LifecycleHost } from '../../core/lib/index.js'

describe('Strata parameter surface', () => {
  it('ships the strata launch flag surface, one spec per flag', () => {
    const keys = STRATA_PARAMETERS.map((spec) => spec.key)
    expect(keys).toEqual([
      'port',
      'family',
      'context',
      'vision',
      'parallel',
      'gpu',
      'tune',
      'access',
      'apiKey',
      'modelPath',
      'dataDir',
    ])
  })

  it('spells both a toArgv flag and a toEnv variable for the shared specs', () => {
    const byKey = Object.fromEntries(STRATA_PARAMETERS.map((spec) => [spec.key, spec]))
    // The specs with a docker counterpart carry both spellings.
    for (const key of ['family', 'context', 'vision', 'parallel', 'gpu', 'tune', 'apiKey', 'modelPath']) {
      expect(byKey[key]?.toArgv).toBeTypeOf('function')
      expect(byKey[key]?.toEnv).toBeTypeOf('function')
    }
    // The port is spelled by the adapter, and access and dataDir have no docker
    // counterpart, so they carry no toEnv.
    expect(byKey['port']?.toEnv).toBeUndefined()
    expect(byKey['access']?.toEnv).toBeUndefined()
    expect(byKey['dataDir']?.toEnv).toBeUndefined()
  })

  it('offers the model family, vision, tune, and access options', () => {
    expect(STRATA_FAMILY_OPTIONS.map((option) => option.value)).toEqual([
      'qwen',
      'swift',
      'coder',
      'unsloth',
    ])
    expect(STRATA_VISION_OPTIONS.map((option) => option.value)).toEqual(['off', 'on', 'gpu', 'cpu'])
    expect(STRATA_TUNE_OPTIONS.map((option) => option.value)).toEqual(['skip', 'quick', 'thorough'])
    expect(STRATA_ACCESS_OPTIONS.map((option) => option.value)).toEqual([
      'local',
      'lan',
      'cloudflare',
      'tailscale',
    ])
  })

  it('reads the model key from the config, falling back to an empty string', () => {
    expect(strataModelKey({ model: 'iq3_s' })).toBe('iq3_s')
    expect(strataModelKey({})).toBe('')
  })

  it('spells the toArgv flags and toEnv variables for a representative value', () => {
    const byKey = Object.fromEntries(STRATA_PARAMETERS.map((spec) => [spec.key, spec]))
    expect(byKey['family']?.toArgv?.('coder')).toEqual(['--family', 'coder'])
    expect(byKey['family']?.toEnv?.('coder')).toEqual(['FAMILY', 'coder'])
    expect(byKey['context']?.toArgv?.('128k')).toEqual(['--context', '128k'])
    expect(byKey['context']?.toEnv?.('128k')).toEqual(['CONTEXT', '128k'])
    expect(byKey['vision']?.toArgv?.('gpu')).toEqual(['--vision', 'gpu'])
    expect(byKey['vision']?.toEnv?.('gpu')).toEqual(['VISION', 'gpu'])
    expect(byKey['parallel']?.toArgv?.(4)).toEqual(['--parallel', '4'])
    expect(byKey['parallel']?.toEnv?.(4)).toEqual(['PARALLEL', '4'])
    expect(byKey['gpu']?.toArgv?.('0,1')).toEqual(['--gpu', '0,1'])
    expect(byKey['gpu']?.toEnv?.('0,1')).toEqual(['GPU', '0,1'])
    expect(byKey['tune']?.toArgv?.('quick')).toEqual(['--tune', 'quick'])
    expect(byKey['tune']?.toEnv?.('quick')).toEqual(['TUNE', 'quick'])
    expect(byKey['access']?.toArgv?.('lan')).toEqual(['--access', 'lan'])
    // local is the default, so it spells no flag.
    expect(byKey['access']?.toArgv?.('local')).toEqual([])
    expect(byKey['apiKey']?.toArgv?.('abc')).toEqual(['--api-key', 'abc'])
    expect(byKey['apiKey']?.toEnv?.('abc')).toEqual(['API_KEY', 'abc'])
    expect(byKey['modelPath']?.toArgv?.('/models')).toEqual(['--model-path', '/models'])
    expect(byKey['modelPath']?.toEnv?.('/models')).toEqual(['MODEL_PATH', '/models'])
    expect(byKey['dataDir']?.toArgv?.('/data')).toEqual(['--data-dir', '/data'])
    // A falsy value spells no flag for the optional specs.
    expect(byKey['context']?.toArgv?.('')).toEqual([])
    expect(byKey['gpu']?.toArgv?.('')).toEqual([])
  })

  it('resolves the source-build defaults from the surface defaultValue', () => {
    const byKey = Object.fromEntries(STRATA_PARAMETERS.map((spec) => [spec.key, spec]))
    // A bare config falls back to the surface defaultValue for family and
    // vision; context has no surface default, so it stays undefined.
    const defaults = strataDefaults({})
    expect(defaults.family).toBe(byKey['family']?.defaultValue)
    expect(defaults.vision).toBe(byKey['vision']?.defaultValue)
    expect(defaults.context).toBeUndefined()
  })

  it('lets a config value override the surface default', () => {
    expect(strataDefaults({ family: 'coder', vision: 'gpu', context: '128k' })).toEqual({
      family: 'coder',
      vision: 'gpu',
      context: '128k',
    })
  })
})

describe('Strata source-build launch argv', () => {
  const args = {
    model: 'iq3_s',
    family: 'coder',
    vision: 'on',
    context: '128k',
    port: 8090,
    customArgs: ['--device', 'cuda:1'],
  }

  it('spells the shared wrapper argv with the vision mapping and the command name', () => {
    expect(strataSourceLaunchArgs('setup.sh', args)).toEqual([
      'setup.sh',
      '--yes',
      '--model',
      'iq3_s',
      '--family',
      'coder',
      '--vision',
      'yes',
      '--context',
      '128k',
      '--port',
      '8090',
      '--device',
      'cuda:1',
    ])
  })

  it('omits the model and family flags when they are empty or the default', () => {
    expect(
      strataSourceLaunchArgs('setup.sh', { ...args, model: '', family: 'qwen', context: undefined }),
    ).toEqual(['setup.sh', '--yes', '--vision', 'yes', '--port', '8090', '--device', 'cuda:1'])
  })

  it('maps the surface vision onto the wrapper yes|no and passes gpu/cpu through', () => {
    // The read is indexed, so the value is optional; the assertions name the
    // flag's partner, and a missing one reads as undefined against them.
    const visionOf = (vision: string): string | undefined => {
      const argv = strataSourceLaunchArgs('setup.sh', { ...args, vision })
      return argv[argv.indexOf('--vision') + 1]
    }
    expect(visionOf('on')).toBe('yes')
    expect(visionOf('off')).toBe('no')
    expect(visionOf('gpu')).toBe('gpu')
    expect(visionOf('cpu')).toBe('cpu')
  })

  it('renders the Linux and Mac routes through setup.sh', () => {
    expect(strataLinuxSourceLaunch(args)[0]).toBe('setup.sh')
    expect(strataMacOSSourceLaunch(args)).toEqual(strataLinuxSourceLaunch(args))
  })

  it('renders the Windows route through START-HERE.bat with the shared flags', () => {
    const argv = strataWindowsSourceLaunch(args)
    expect(argv[0]).toBe('START-HERE.bat')
    // The flags after the command are the shared wrapper argv.
    expect(argv.slice(1)).toEqual(strataSourceLaunchArgs('setup.sh', args).slice(1))
  })
})

describe('Strata stop commands', () => {
  // The TASK-009 finding 1 pin: the base stop runs the `stopCommands` lines,
  // and Strata names `strata launch --stop` for the binary plan only. A
  // source-build plan carries no strata command, so the base stop signals
  // the tracked process or the record pid instead (neither here: the plan
  // names no pid and the adapter tracks no child).
  function recordingHost() {
    const runs: string[] = []
    const host: LifecycleHost = {
      async run(command: string): Promise<CommandOutcome> {
        runs.push(command)
        return { ok: true }
      },
      spawn: () => {
        throw new Error('the fixture host is never spawned through')
      },
      fetch: async () => ({ status: 0, ok: false }),
    }
    return { host, runs }
  }
  const plan = (argv: string[]): LaunchPlan => ({
    engineId: 'strata',
    kind: 'process',
    argv,
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
  })

  it('a binary plan runs strata launch --stop through the base stop', async () => {
    const { host, runs } = recordingHost()
    await new StrataAdapter(host).stop(plan(['strata', 'serve', '--port', '8080']))
    expect(runs).toEqual(['strata launch --stop'])
  })

  it('a source-build plan runs no strata command', async () => {
    const { host, runs } = recordingHost()
    await new StrataAdapter(host).stop(plan(['setup.sh', '--yes']))
    expect(runs).toEqual([])
  })
})
