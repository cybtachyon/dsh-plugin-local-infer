/**
 * launch-signature.spec.ts pins the base launch-signature derivation
 * (TASK-016): the concrete `launchSignature` that merges `signatureBinary`,
 * `port`, and `signatureExtras`, the `signatureBinary` docker-image/marker
 * rule, and the `signatureExtras` merge live once on EngineAdapter and every
 * engine inherits them, per the binding coverage rule (finding 19): provider
 * specs reach core through the compiled lib and never register as core
 * coverage.
 */
import { describe, expect, it } from 'vitest'
import { EngineAdapter } from '../src/index.ts'
import type {
  Config,
  EngineLaunchSignature,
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

function fixturePlan(engineId: string): LaunchPlan {
  return {
    engineId,
    kind: 'process',
    argv: [`${engineId}-serve`],
    env: {},
    port: 8080,
    healthUrl: 'http://127.0.0.1:8080/health',
  }
}

/**
 * DockerCapableAdapter is the NInfer, llama.cpp, and Strata shape: it declares
 * a docker image and a local marker over the base arm, so the docker build
 * mode yields the image and every other mode yields the marker.
 */
class DockerCapableAdapter extends EngineAdapter {
  readonly id = 'dc'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }

  protected override dockerImage(): string {
    return 'registry.example/dc:latest'
  }

  protected override signatureBinary(config: Config): string {
    return super.signatureBinary(config) ?? 'dc-serve'
  }
}

/**
 * ImageOnlyAdapter declares a docker image but no local marker: only the
 * docker build mode yields a signature, and the local arm stays the base
 * "no matchable process" answer.
 */
class ImageOnlyAdapter extends EngineAdapter {
  readonly id = 'io'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }

  protected override dockerImage(): string {
    return 'registry.example/io:1'
  }
}

/**
 * LocalMarkerAdapter is the Infernix and Basalt shape: a local-only engine
 * declaring its marker directly, never consulting the docker arm.
 */
class LocalMarkerAdapter extends EngineAdapter {
  readonly id = 'lm'
  readonly supports = { docker: false, local: true }
  protected readonly defaultPort = 9090

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }

  protected override signatureBinary(): string {
    return 'lm-serve'
  }
}

/** NoMarkerAdapter declares neither marker nor image: its process leaves nothing for the reserve probe to match. */
class NoMarkerAdapter extends EngineAdapter {
  readonly id = 'nm'
  readonly supports = { docker: false, local: true }
  protected readonly defaultPort = 8080

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }
}

/**
 * ExtrasAdapter merges a full extras object (the Basalt and Hyper-Qwen fields
 * together) and is docker-capable without an image, so a docker config shows
 * the `?? marker` fallback and the merge at once.
 */
class ExtrasAdapter extends EngineAdapter {
  readonly id = 'ex'
  readonly supports = { docker: true, local: true }
  protected readonly defaultPort = 8080

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }

  protected override signatureBinary(config: Config): string {
    return super.signatureBinary(config) ?? 'ex-serve'
  }

  protected override signatureExtras(): Partial<EngineLaunchSignature> {
    return { portInArgv: false, envKeys: ['SPEC', 'CTX'] }
  }
}

/** ComposeShapeAdapter is the Hyper-Qwen shape: the compose command marker plus derived env keys. */
class ComposeShapeAdapter extends EngineAdapter {
  readonly id = 'cq'
  readonly supports = { docker: true, local: false }
  protected readonly defaultPort = 18020

  constructor() {
    super(HOST)
  }

  parameters(): readonly ParameterSpec[] {
    return []
  }

  renderLaunch(_config: Config, _hw: HardwareProfile): LaunchPlan {
    return fixturePlan(this.id)
  }

  protected override signatureBinary(): string {
    return 'docker compose'
  }

  protected override signatureExtras(): Partial<EngineLaunchSignature> {
    return { envKeys: ['SPEC', 'CTX'] }
  }
}

describe('EngineAdapter.launchSignature derives the reserve-probe signature', () => {
  it('yields the declared image and the resolved port for the docker build mode', () => {
    expect(new DockerCapableAdapter().launchSignature({ buildMode: 'docker', port: 19000 })).toEqual(
      { binary: 'registry.example/dc:latest', port: 19000 },
    )
  })

  it('yields the declared marker for the local build mode', () => {
    expect(new DockerCapableAdapter().launchSignature({ buildMode: 'local' })).toEqual({
      binary: 'dc-serve',
      port: 8080,
    })
  })

  it('reads the default port for a bare config and the callable shape stays no-arg', () => {
    expect(new DockerCapableAdapter().launchSignature()).toEqual({
      binary: 'dc-serve',
      port: 8080,
    })
    expect(new LocalMarkerAdapter().launchSignature({})).toEqual({
      binary: 'lm-serve',
      port: 9090,
    })
  })

  it('resolves a build mode the engine lacks to the default-mode marker', () => {
    // The base buildMode gate: 'binary' is not in DockerCapableAdapter's
    // supports, so the config falls to the declared default 'local' arm.
    expect(new DockerCapableAdapter().launchSignature({ buildMode: 'binary' })).toEqual({
      binary: 'dc-serve',
      port: 8080,
    })
  })

  it('returns undefined for an engine that declares no marker', () => {
    // The declarative form of "this engine leaves no host process": the
    // documented optionality survives the concrete base member.
    expect(new NoMarkerAdapter().launchSignature({})).toBeUndefined()
    expect(new NoMarkerAdapter().launchSignature({ buildMode: 'docker' })).toBeUndefined()
  })

  it('yields the image arm even when the engine declares no local marker', () => {
    expect(new ImageOnlyAdapter().launchSignature({ buildMode: 'docker', port: 7000 })).toEqual({
      binary: 'registry.example/io:1',
      port: 7000,
    })
    // The local arm still declares nothing, so the non-docker mode is no signature.
    expect(new ImageOnlyAdapter().launchSignature({ buildMode: 'local' })).toBeUndefined()
  })

  it('merges signatureExtras without clobbering binary or port', () => {
    expect(new ExtrasAdapter().launchSignature({ port: 7000 })).toEqual({
      binary: 'ex-serve',
      port: 7000,
      portInArgv: false,
      envKeys: ['SPEC', 'CTX'],
    })
    // A docker config on an engine with no declared image falls through the
    // base arm to the `?? marker` fallback the two serve engines rely on.
    expect(new ExtrasAdapter().launchSignature({ buildMode: 'docker' })).toEqual({
      binary: 'ex-serve',
      port: 8080,
      portInArgv: false,
      envKeys: ['SPEC', 'CTX'],
    })
  })

  it('produces the Basalt-style portInArgv false shape', () => {
    class BasaltShapeAdapter extends LocalMarkerAdapter {
      protected override signatureBinary(): string {
        return 'basalt-shape'
      }

      protected override signatureExtras(): Partial<EngineLaunchSignature> {
        return { portInArgv: false }
      }
    }
    expect(new BasaltShapeAdapter().launchSignature({ port: 8090 })).toEqual({
      binary: 'basalt-shape',
      port: 8090,
      portInArgv: false,
    })
  })

  it('produces the Hyper-Qwen-style envKeys shape', () => {
    expect(new ComposeShapeAdapter().launchSignature({ port: 18020 })).toEqual({
      binary: 'docker compose',
      port: 18020,
      envKeys: ['SPEC', 'CTX'],
    })
  })
})
