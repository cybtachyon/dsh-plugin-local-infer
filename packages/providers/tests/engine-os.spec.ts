import { describe, expect, it } from 'vitest'
import type { EngineOsProfile } from '../src/engines/engineOs.ts'
import type { SystemDep } from '../../core/lib/index.js'

// A SystemDep literal the profile's deps array can carry. The install map
// keys one command list per package manager (apt here); detect is optional.
const cudaDep: SystemDep = {
  id: 'cuda-toolkit',
  purpose: 'the CUDA 13 toolkit',
  requiresSudo: true,
  install: {
    apt: { commands: ['sudo apt-get install -y cuda-toolkit-13-0'] },
  },
}

/**
 * Compile-time assertion: an EngineOsProfile literal with a deps array
 * type-checks against the interface, and the field reads back as a
 * readonly SystemDep list at runtime.
 */
const profile: EngineOsProfile = {
  buildSteps: ['cmake -S . -B build -DCMAKE_BUILD_TYPE=Release'],
  buildDir: 'build',
  binary: 'basalt',
  deps: [cudaDep],
}

// The docker deploy mode's host deps: the container runtime.
const dockerDep: SystemDep = {
  id: 'docker-ce',
  purpose: 'the container runtime',
  requiresSudo: true,
  install: {
    apt: { commands: ['sudo apt-get install -y docker-ce'] },
  },
}

// The prebuilt-binary install's host deps: the download CLI.
const binaryDep: SystemDep = {
  id: 'curl',
  purpose: 'the binary download CLI',
  requiresSudo: false,
  install: {
    apt: { commands: ['sudo apt-get install -y curl'] },
  },
}

/**
 * Compile-time assertion: an EngineOsProfile literal with the per-mode
 * dockerDeps and binaryDeps lists type-checks against the interface, and
 * the fields read back as readonly SystemDep lists at runtime.
 */
const modeProfile: EngineOsProfile = {
  buildSteps: [],
  dockerDeps: [dockerDep],
  binaryDeps: [binaryDep],
}

describe('EngineOsProfile', () => {
  it('accepts a deps array on a profile literal', () => {
    expect(profile.deps).toHaveLength(1)
    expect(profile.deps?.[0]?.id).toBe('cuda-toolkit')
  })

  it('accepts dockerDeps and binaryDeps arrays on a profile literal', () => {
    expect(modeProfile.dockerDeps).toHaveLength(1)
    expect(modeProfile.dockerDeps?.[0]?.id).toBe('docker-ce')
    expect(modeProfile.binaryDeps).toHaveLength(1)
    expect(modeProfile.binaryDeps?.[0]?.id).toBe('curl')
  })

  it('leaves deps absent on a profile without one', () => {
    const noDeps: EngineOsProfile = { buildSteps: [] }
    expect(noDeps.deps).toBeUndefined()
    expect(noDeps.dockerDeps).toBeUndefined()
    expect(noDeps.binaryDeps).toBeUndefined()
  })
})
