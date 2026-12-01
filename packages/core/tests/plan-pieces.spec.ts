/**
 * plan-pieces.spec.ts pins the plan-piece rules TASK-018 lifted onto the
 * base: the `containerName` `<engineId>-<port>` docker-container rule the
 * base stop signals through the plan stamp, the `healthUrl` loopback
 * `/health` spelling every renderLaunch branch carries, and the `modelRefFor`
 * advertised-id pair. EngineAdapter members are pinned through a synthetic
 * subclass per the binding coverage rule (finding 19): provider specs reach
 * core through the compiled lib and never register as core coverage.
 */
import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  Config,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ParameterSpec,
} from '../src/index.ts'

const HOST: LifecycleHost = {
  run: async () => ({ ok: true }),
  spawn: () => ({ pid: 4242, kill: () => undefined }),
  fetch: async () => ({ status: 200, ok: true }),
}

/**
 * PieceAdapter composes its plan pieces through the base rules: renderLaunch
 * and modelRef read containerName, healthUrl, port, and modelRefFor the way
 * a concrete engine adapter composes them.
 */
class PieceAdapter extends EngineAdapter {
  readonly id = 'piece'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 18020

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  override modelRef(config: Config): { id: string; name: string } {
    return this.modelRefFor(typeof config.model === 'string' ? config.model : 'fallback-id')
  }

  renderLaunch(config: Config, _hw: HardwareProfile): LaunchPlan {
    const port = this.port(config)
    return {
      engineId: this.id,
      kind: 'docker',
      containerName: this.containerName(port),
      port,
      healthUrl: this.healthUrl(port),
    }
  }
}

describe('EngineAdapter containerName', () => {
  it('names the container the engine id and the default port', () => {
    expect(new PieceAdapter().renderLaunch({}, { os: 'linux' } as HardwareProfile)).toMatchObject(
      { containerName: 'piece-18020' },
    )
  })

  it('names the container the engine id and the config port', () => {
    expect(
      new PieceAdapter().renderLaunch({ port: 19999 }, { os: 'linux' } as HardwareProfile),
    ).toMatchObject({ containerName: 'piece-19999' })
  })
})

describe('EngineAdapter healthUrl', () => {
  it('spells the loopback health URL for the default port', () => {
    expect(new PieceAdapter().renderLaunch({}, { os: 'linux' } as HardwareProfile)).toMatchObject({
      healthUrl: 'http://127.0.0.1:18020/health',
    })
  })

  it('spells the loopback health URL for the config port', () => {
    expect(
      new PieceAdapter().renderLaunch({ port: 19999 }, { os: 'linux' } as HardwareProfile),
    ).toMatchObject({ healthUrl: 'http://127.0.0.1:19999/health' })
  })
})

describe('EngineAdapter modelRefFor', () => {
  it('publishes the advertised id as both id and name', () => {
    expect(new PieceAdapter().modelRef?.({ model: 'Qwen3.8-27B' })).toEqual({
      id: 'Qwen3.8-27B',
      name: 'Qwen3.8-27B',
    })
  })

  it('pairs the fallback id unchanged', () => {
    expect(new PieceAdapter().modelRef?.({})).toEqual({
      id: 'fallback-id',
      name: 'fallback-id',
    })
  })
})
