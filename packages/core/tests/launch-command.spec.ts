import { describe, expect, it } from 'vitest'
import {
  DOCKER_SERVE_PORT,
  dockerRunArgv,
  formatComposeDownCommand,
  formatLaunchCommand,
  stampComposeArgs,
} from '../src/index.ts'
import type { LaunchPlan } from '../src/index.ts'

function plan(overrides: Partial<LaunchPlan>): LaunchPlan {
  return {
    engineId: 'infernix',
    kind: 'process',
    port: 18080,
    healthUrl: 'http://127.0.0.1:18080/health',
    ...overrides,
  }
}

describe('formatLaunchCommand', () => {
  it('joins a process plan argv into the shell command line', () => {
    const command = formatLaunchCommand(
      plan({
        argv: [
          'infernix-serve',
          '/opt/hf-models/Qwen3.8-Flash-Next-NVFP4.infernix',
          '--host',
          '127.0.0.1',
          '--port',
          '18080',
          '--kv-dtype',
          'nvfp4',
          '--vision',
          '--temperature',
          '0.9',
        ],
      }),
    )
    expect(command).toBe(
      'infernix-serve /opt/hf-models/Qwen3.8-Flash-Next-NVFP4.infernix ' +
        '--host 127.0.0.1 --port 18080 --kv-dtype nvfp4 --vision --temperature 0.9',
    )
  })

  it('joins a docker plan argv so the printed line is the docker run', () => {
    const command = formatLaunchCommand(
      plan({
        engineId: 'ninfer',
        kind: 'docker',
        argv: ['docker', 'run', '--rm', '-p', '18020:18020', 'ghcr.io/example/ninfer:latest'],
      }),
    )
    expect(command).toBe('docker run --rm -p 18020:18020 ghcr.io/example/ninfer:latest')
  })

  it('quotes tokens a bare shell word cannot carry', () => {
    const command = formatLaunchCommand(
      plan({ argv: ['llama-server', '--model', '/home/me/my models/m.gguf', '--alias', "it's"] }),
    )
    expect(command).toBe(
      `llama-server --model '/home/me/my models/m.gguf' --alias 'it'\\''s'`,
    )
  })

  it('spells the compose up line for a compose plan', () => {
    const command = formatLaunchCommand(
      plan({ engineId: 'hyperqwen', kind: 'compose', composeFile: 'compose.yml', profile: 'two' }),
    )
    expect(command).toBe('docker compose -f compose.yml --profile two up --pull always -d')
  })

  it('falls back to the compose defaults for a bare compose plan', () => {
    const command = formatLaunchCommand(plan({ engineId: 'hyperqwen', kind: 'compose' }))
    expect(command).toBe('docker compose -f docker-compose.yml --profile single up --pull always -d')
  })

  it('appends the user compose arguments before the required up -d', () => {
    const command = formatLaunchCommand(
      plan({
        engineId: 'hyperqwen',
        kind: 'compose',
        composeFile: 'compose.yml',
        composeArgs: '--profile batch --some-flag',
      }),
    )
    expect(command).toBe('docker compose -f compose.yml --profile batch --some-flag up -d')
  })

  it('keeps the default profile when the compose arguments are blank', () => {
    const command = formatLaunchCommand(
      plan({
        engineId: 'hyperqwen',
        kind: 'compose',
        composeFile: 'compose.yml',
        profile: 'two',
        composeArgs: '   ',
      }),
    )
    expect(command).toBe('docker compose -f compose.yml --profile two up --pull always -d')
  })

  it('renders the missing pull policy when autoRebuild is off', () => {
    const command = formatLaunchCommand(
      plan({ engineId: 'hyperqwen', kind: 'compose', composeFile: 'compose.yml', profile: 'two' }),
      false,
    )
    // Auto Rebuild off: the up step starts the already-present image.
    expect(command).toBe('docker compose -f compose.yml --profile two up --pull missing -d')
  })

  it('keeps the always pull policy when the autoRebuild flag is absent or true', () => {
    const compose = plan({ engineId: 'hyperqwen', kind: 'compose', composeFile: 'compose.yml' })
    expect(formatLaunchCommand(compose, true)).toBe(
      'docker compose -f compose.yml --profile single up --pull always -d',
    )
    expect(formatLaunchCommand(compose)).toBe(
      'docker compose -f compose.yml --profile single up --pull always -d',
    )
  })

  it('leaves the user compose arguments branch untouched when autoRebuild is off', () => {
    const command = formatLaunchCommand(
      plan({
        engineId: 'hyperqwen',
        kind: 'compose',
        composeFile: 'compose.yml',
        composeArgs: '--profile batch --some-flag',
      }),
      false,
    )
    expect(command).toBe('docker compose -f compose.yml --profile batch --some-flag up -d')
  })

  it('reads a plan with no argv as no command', () => {
    expect(formatLaunchCommand(plan({}))).toBeUndefined()
    expect(formatLaunchCommand(plan({ argv: [] }))).toBeUndefined()
  })
})

// The down line the base stop runs for a compose plan (moved off the
// EngineAdapter base onto this module by TASK-017, so it shares the plan's
// file and selection tokens with the up line above). deploy-compose.spec.ts
// pins the stop call site; the fallback rules price here.
describe('formatComposeDownCommand', () => {
  const compose = (over: Partial<LaunchPlan>): LaunchPlan =>
    plan({ engineId: 'hyperqwen', kind: 'compose', profile: 'single', ...over })

  it('falls back to the plan profile when the plan carries no compose arguments', () => {
    // An absent composeArgs (the empty card field, so the bare compose({}))
    // reads as the engine's default profile; an empty or whitespace-only
    // field drops to nothing and takes the same fallback.
    expect(formatComposeDownCommand(compose({}))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
    expect(formatComposeDownCommand(compose({ composeArgs: '' }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
    expect(formatComposeDownCommand(compose({ composeArgs: '   ' }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
  })

  it('joins the plan compose arguments verbatim when it carries them', () => {
    // The down step runs the same flags the up step selected.
    expect(formatComposeDownCommand(compose({ composeArgs: ' --profile  batch ' }))).toBe(
      'docker compose -f docker-compose.yml --profile batch down',
    )
  })

  it('falls back to the default compose file and profile when the plan names neither', () => {
    // Built off the plan() helper, not compose(): a compose plan with no
    // composeFile, profile, or composeArgs key, so both ?? fallbacks price
    // the shared engine defaults.
    expect(formatComposeDownCommand(plan({ engineId: 'hyperqwen', kind: 'compose' }))).toBe(
      'docker compose -f docker-compose.yml --profile single down',
    )
  })

  it('reads a declared compose file and an explicit profile', () => {
    expect(
      formatComposeDownCommand(compose({ composeFile: '/src/hq/compose.yml', profile: 'batch' })),
    ).toBe('docker compose -f /src/hq/compose.yml --profile batch down')
  })

  it('names the same file and profile the up line runs', () => {
    // One split and fallback feed both lines, so the down step always names
    // the file and selection the up step used.
    const named = compose({ composeFile: 'compose.yml', composeArgs: '--profile batch' })
    expect(formatComposeDownCommand(named)).toBe(
      'docker compose -f compose.yml --profile batch down',
    )
    expect(formatLaunchCommand(named, false)).toBe(
      'docker compose -f compose.yml --profile batch up -d',
    )
  })
})

// The docker run argv skeleton the three docker-capable engines'
// renderLaunch bodies share (TASK-018): the run prefix, the loopback-only
// port publish, and the image position. Engine-specific flags ride the
// ordered head/tail/command lists, so the pins below hold the exact token
// order of every shipped engine's variant.
describe('dockerRunArgv', () => {
  it('renders the bare skeleton: run prefix, loopback publish, image', () => {
    expect(dockerRunArgv({ image: 'ghcr.io/example/x:latest', port: 8080 })).toEqual([
      'docker',
      'run',
      '-p',
      `127.0.0.1:8080:${DOCKER_SERVE_PORT}`,
      'ghcr.io/example/x:latest',
    ])
  })

  it('keeps the NInfer token order: rm head, ulimit and mount tail, serve command', () => {
    expect(
      dockerRunArgv({
        image: 'ghcr.io/example/ninfer-all',
        port: 18020,
        head: ['--rm', '--gpus', 'all', '--name', 'ninfer-18020'],
        tail: ['--ulimit', 'memlock=-1', '-v', 'ninfer-cache:/cache', '-v', 'file:/models/x.ninfer'],
        command: ['serve', '/models/x.ninfer', '--model-id', 'Qwen3.8-27B'],
      }),
    ).toEqual([
      'docker',
      'run',
      '--rm',
      '--gpus',
      'all',
      '--name',
      'ninfer-18020',
      '-p',
      `127.0.0.1:18020:${DOCKER_SERVE_PORT}`,
      '--ulimit',
      'memlock=-1',
      '-v',
      'ninfer-cache:/cache',
      '-v',
      'file:/models/x.ninfer',
      'ghcr.io/example/ninfer-all',
      'serve',
      '/models/x.ninfer',
      '--model-id',
      'Qwen3.8-27B',
    ])
  })

  it('keeps the Strata token order: detached head before gpus, env-flag tail', () => {
    // Strata names the container before --gpus all, publishes after both, and
    // ends its tail with -e env flags; the order is engine data, so the
    // skeleton must not shuffle it.
    expect(
      dockerRunArgv({
        image: 'ghcr.io/example/strata:latest-cuda13',
        port: 8080,
        head: ['-d', '--name', 'strata-8080', '--gpus', 'all'],
        tail: [
          '--ulimit',
          'memlock=-1:-1',
          '--shm-size',
          '2g',
          '--stop-timeout',
          '120',
          '-v',
          'strata-data:/data',
          '-e',
          'MODEL=qwen3.8',
        ],
        command: ['--extra'],
      }),
    ).toEqual([
      'docker',
      'run',
      '-d',
      '--name',
      'strata-8080',
      '--gpus',
      'all',
      '-p',
      `127.0.0.1:8080:${DOCKER_SERVE_PORT}`,
      '--ulimit',
      'memlock=-1:-1',
      '--shm-size',
      '2g',
      '--stop-timeout',
      '120',
      '-v',
      'strata-data:/data',
      '-e',
      'MODEL=qwen3.8',
      'ghcr.io/example/strata:latest-cuda13',
      '--extra',
    ])
  })
})

// The single stamp rule behind the compose selection: the base compose
// deploy (deploy-compose.spec.ts) and the ui's pre-launch note both call it,
// so the rule's arms are pinned here.
describe('stampComposeArgs', () => {
  it('stamps the platform docker tag onto a compose plan as its compose arguments', () => {
    const compose = plan({ kind: 'compose', composeFile: 'docker-compose.yml', profile: 'single' })
    stampComposeArgs(compose, { engineId: 'infernix', dockerTag: '--profile batch' })
    expect(compose.composeArgs).toBe('--profile batch')
  })

  it('leaves a compose plan untouched when the platform declares no docker tag', () => {
    // renderLaunch's own stamp (here: the engine default) survives: a
    // platform that names no docker tag adds nothing.
    const compose = plan({ kind: 'compose', composeArgs: '--profile keep' })
    stampComposeArgs(compose, { engineId: 'infernix' })
    stampComposeArgs(compose, undefined)
    expect(compose.composeArgs).toBe('--profile keep')
  })

  it('never stamps a non-compose plan', () => {
    const processPlan = plan({ argv: ['infernix-serve'] })
    stampComposeArgs(processPlan, { engineId: 'infernix', dockerTag: '--profile batch' })
    expect(processPlan.composeArgs).toBeUndefined()
  })
})
