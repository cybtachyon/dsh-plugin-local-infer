/**
 * config-file.spec.ts pins the base config-file support (TASK-015): the
 * `configFileName`/`configFormat` declarations, the `configFilePath` path
 * rule, the spec-surface `configFileContent` render, the `renderConfigFile`
 * pair, and the `deployProcessPlan` write step (after beforeSpawn, before the
 * argv resolution and spawn; the host-without-writeFile failure; a plan with
 * no config file writes nothing) live once on EngineAdapter and every engine
 * inherits them, per the binding coverage rule (finding 19): provider specs
 * reach core through the compiled lib and never register as core coverage.
 * The last block pins the process-only placement of the write that finding 33
 * ratified in TASK-017: a docker or compose plan carrying a configFile lands
 * no write.
 */
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { describe, expect, it } from 'vitest'
import { EngineAdapter, dshConfigCacheDirectory, engineConfigFilePath } from '../src/index.ts'
import type {
  BeforeSpawnOptions,
  Config,
  ConfigFileFormat,
  DeployResult,
  EngineAcquirer,
  HardwareProfile,
  LaunchPlan,
  LifecycleHost,
  ParameterSpec,
} from '../src/index.ts'

// The surface a config-capable fixture declares: two specs with config
// targets (a plain block and a renamed key) and one cli spec the config file
// must skip.
const CONFIG_SURFACE: readonly ParameterSpec[] = [
  {
    key: 'port',
    label: 'Port',
    description: 'Port the engine binds its server to.',
    form: { kind: 'number', min: 1 },
    defaultValue: 8080,
    deploy: { target: 'config', block: 'server' },
  },
  {
    key: 'threads',
    label: 'Threads',
    description: 'Worker threads the engine runs.',
    form: { kind: 'number', min: 1 },
    defaultValue: 2,
    deploy: { target: 'config', block: 'engine', key: 'thread-count' },
  },
  {
    key: 'verbose',
    label: 'Verbose',
    description: 'Turns verbose logging on through the CLI flag.',
    form: { kind: 'boolean' },
    deploy: { target: 'cli' },
  },
]

// The object CONFIG_SURFACE renders for the config { port: 9090 }: the
// config value over the spec default, the engine block under its renamed
// key, and nothing from the cli-target spec.
const RENDERED = { server: { port: 9090 }, engine: { 'thread-count': 2 } }

/** The recording state shared by the fixture hosts, acquirer, and hook. */
interface Fixture {
  calls: string[]
  writes: { path: string; content: string }[]
}

function freshFixture(): Fixture {
  return { calls: [], writes: [] }
}

const fx = freshFixture()

function resetFixture(): void {
  Object.assign(fx, freshFixture())
}

function makeHost(withWriteFile: boolean): LifecycleHost {
  return {
    run: async (command: string) => {
      fx.calls.push(`run ${command}`)
      return { ok: true }
    },
    spawn: (argv: readonly string[], env: Record<string, string>, cwd?: string) => {
      fx.calls.push(
        `spawn ${argv.join(' ')} ${JSON.stringify(env)}${cwd === undefined ? '' : ` in ${cwd}`}`,
      )
      return { pid: 4242, kill: () => undefined }
    },
    fetch: async () => ({ status: 200, ok: true }),
    ...(withWriteFile
      ? {
          writeFile: async (path: string, content: string): Promise<void> => {
            fx.calls.push(`writeFile ${path}`)
            fx.writes.push({ path, content })
          },
        }
      : {}),
  }
}

const WRITE_HOST = makeHost(true)
const NO_WRITE_HOST = makeHost(false)

const ACQUIRE: EngineAcquirer = async () => {
  fx.calls.push('acquire')
  return { ok: true, buildLogs: 'LOG' }
}

/**
 * PlainAdapter is the no-config-file fixture: it declares no config file
 * name, so the base renders no file for it.
 */
class PlainAdapter extends EngineAdapter {
  // Widened to string: the id-overriding subclasses below each name
  // themselves, and a literal-typed member would bar the override.
  readonly id: string = 'plain'
  readonly supports = { docker: false, local: true }
  protected readonly defaultPort = 8080

  constructor(host: LifecycleHost, acquire?: EngineAcquirer) {
    super(host, acquire)
  }

  parameters(): readonly ParameterSpec[] {
    return CONFIG_SURFACE
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return configPlan()
  }

  renderedConfigFile(config: Config): LaunchPlan['configFile'] {
    return this.renderConfigFile(config)
  }

  declaredConfigPath(): string | undefined {
    return this.configFilePath()
  }
}

/** JsonAdapter is the opted-in fixture: it declares its config file name. */
class JsonAdapter extends PlainAdapter {
  override readonly id: string = 'cfg'

  protected override configFileName(): string {
    return 'cfg.json'
  }

  renderedConfigContent(config: Config): string {
    return this.configFileContent(config)
  }
}

/** The yaml-format shape of the same declared surface. */
class YamlAdapter extends JsonAdapter {
  override readonly id = 'yml'

  protected override configFileName(): string {
    return 'cfg.yaml'
  }

  protected override configFormat(): ConfigFileFormat {
    return 'yaml'
  }
}

/** The Basalt shape: the hook stamps content the base write must carry. */
class StampedAdapter extends JsonAdapter {
  protected override async beforeSpawn(
    plan: LaunchPlan,
    _options?: BeforeSpawnOptions,
  ): Promise<DeployResult> {
    fx.calls.push('hook')
    if (plan.configFile !== undefined) {
      plan.configFile.content = `${plan.configFile.content}+stamped`
    }
    return { ok: true }
  }
}

/** The docker-capable shape: the same declaration on a docker engine. */
class DockerConfigAdapter extends JsonAdapter {
  override readonly id = 'dock'
  override readonly supports = { docker: true, local: true }

  protected override dockerImage(): string {
    return 'img'
  }
}

function configPlan(over: Partial<LaunchPlan> = {}): LaunchPlan {
  return {
    engineId: 'cfg',
    kind: 'process',
    argv: ['cfg-serve'],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
    ...over,
  }
}

const PLATFORM = { engineId: 'cfg', engineDirectory: '/engine' }

describe('renderConfigFile renders the engine declaration', () => {
  it('returns undefined for an engine that declares no config file name', () => {
    const adapter = new PlainAdapter(WRITE_HOST)
    expect(adapter.renderedConfigFile({})).toBeUndefined()
    expect(adapter.declaredConfigPath()).toBeUndefined()
  })

  it('composes the landing path from the engine id and the declared name', () => {
    const adapter = new JsonAdapter(WRITE_HOST)
    // The one home of the path rule: the shared cache-path builder under the
    // engine's id subdirectory.
    expect(adapter.declaredConfigPath()).toBe(engineConfigFilePath('cfg', 'cfg.json'))
    expect(adapter.declaredConfigPath()).toBe(join(dshConfigCacheDirectory(), 'cfg', 'cfg.json'))
  })

  it('renders content from the parameter specs as json by default', () => {
    const adapter = new JsonAdapter(WRITE_HOST)
    // The spec surface is the whole render declaration: config values over
    // spec defaults, nested under each target's block/key, and the cli-target
    // spec contributes nothing.
    expect(adapter.renderedConfigContent({ port: 9090 })).toBe(JSON.stringify(RENDERED, null, 2))
  })

  it('honors the declared yaml format for the content', () => {
    const adapter = new YamlAdapter(WRITE_HOST)
    const content = adapter.renderedConfigContent({ port: 9090 })
    expect(parseYaml(content)).toEqual(RENDERED)
    // The yaml declaration, not the json default, picked the bytes.
    expect(content.trimStart().startsWith('{')).toBe(false)
  })

  it('composes the path and the content into the plan pair', () => {
    const adapter = new JsonAdapter(WRITE_HOST)
    expect(adapter.renderedConfigFile({ port: 9090 })).toEqual({
      path: join(dshConfigCacheDirectory(), 'cfg', 'cfg.json'),
      content: JSON.stringify(RENDERED, null, 2),
    })
  })
})

describe('deployProcessPlan lands the plan config file', () => {
  it('writes after beforeSpawn and before the spawn, carrying the hook stamp', async () => {
    resetFixture()
    const plan = configPlan({ configFile: { path: '/cfg/cfg.json', content: '{"a":1}' } })
    const result = await new StampedAdapter(WRITE_HOST).deploy(plan, PLATFORM)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual([
      'hook',
      'writeFile /cfg/cfg.json',
      'spawn cfg-serve {} in /engine',
    ])
    // The bytes the hook stamped are the bytes the host wrote, so an engine
    // restamping its plan content (Basalt's model path) lands it untouched.
    expect(fx.writes).toEqual([{ path: '/cfg/cfg.json', content: '{"a":1}+stamped' }])
  })

  it('fails with the host-cannot-write detail before the spawn', async () => {
    resetFixture()
    const plan = configPlan({ configFile: { path: '/cfg/cfg.json', content: '{}' } })
    const result = await new StampedAdapter(NO_WRITE_HOST).deploy(plan, PLATFORM)
    expect(result).toEqual({ ok: false, detail: 'the host cannot write the config file' })
    expect(fx.calls).toEqual(['hook'])
    expect(fx.writes).toEqual([])
  })

  it('rides the acquisition build logs onto the host-cannot-write failure', async () => {
    resetFixture()
    const plan = configPlan({ configFile: { path: '/cfg/cfg.json', content: '{}' } })
    const result = await new StampedAdapter(NO_WRITE_HOST, ACQUIRE).deploy(plan, PLATFORM)
    expect(result).toEqual({
      ok: false,
      detail: 'the host cannot write the config file',
      logs: 'LOG',
    })
    expect(fx.calls).toEqual(['acquire', 'hook'])
  })

  it('writes nothing for a plan that carries no config file', async () => {
    resetFixture()
    const result = await new StampedAdapter(WRITE_HOST).deploy(configPlan(), PLATFORM)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['hook', 'spawn cfg-serve {} in /engine'])
    expect(fx.writes).toEqual([])
    // The write follows the plan, not the declaration: an engine that
    // declares no config file still lands a hand-built plan's pair.
    resetFixture()
    const handBuilt = configPlan({ configFile: { path: '/plain/plain.json', content: '{}' } })
    const plain = await new PlainAdapter(WRITE_HOST).deploy(handBuilt, PLATFORM)
    expect(plain.ok).toBe(true)
    expect(fx.writes).toEqual([{ path: '/plain/plain.json', content: '{}' }])
  })
})

// Finding 33's ratified contract (TASK-017): the config-file write belongs to
// the process deploy only. The file exists to be read through the launched
// process's own flag; a docker plan carries its settings in argv and env and
// mounts nothing from the plugin config cache, and a compose plan carries them
// in the compose file and its .env. These pins keep the write out of the
// dispatcher: the two branches run their own rules (the positive call lines
// below) and never touch the host's writeFile.
describe('the config-file write belongs to the process deploy alone', () => {
  it('runs no write for a docker plan that carries a config file', async () => {
    resetFixture()
    const plan = configPlan({
      kind: 'docker',
      containerName: 'dock-8080',
      argv: ['docker', 'run', 'img'],
      configFile: { path: '/cfg/cfg.json', content: '{}' },
    })
    const result = await new DockerConfigAdapter(WRITE_HOST).deploy(plan)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual(['run docker pull img', 'spawn docker run img {}'])
    expect(fx.writes).toEqual([])
  })

  it('runs no write for a compose plan that carries a config file', async () => {
    resetFixture()
    const plan = configPlan({
      kind: 'compose',
      composeFile: 'compose.yml',
      configFile: { path: '/cfg/cfg.json', content: '{}' },
    })
    const result = await new JsonAdapter(WRITE_HOST).deploy(plan)
    expect(result.ok).toBe(true)
    expect(fx.calls).toEqual([
      'run docker compose -f compose.yml --profile single up --pull always -d',
    ])
    expect(fx.writes).toEqual([])
  })
})
