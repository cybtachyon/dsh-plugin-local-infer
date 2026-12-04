import { describe, expect, it } from 'vitest'
import type { EngineOsProfile } from '../src/engines/engineOs.ts'
import type { SystemDep } from '../../core/lib/index.js'
import { NINFER_LINUX } from '../src/engines/ninfer/ninferLinux.ts'
import { NINFER_MACOS } from '../src/engines/ninfer/ninferMacOS.ts'
import { NINFER_WINDOWS } from '../src/engines/ninfer/ninferWindows.ts'
import { HYPERQWEN_LINUX } from '../src/engines/hyperqwen/hyperqwenLinux.ts'
import { HYPERQWEN_MACOS } from '../src/engines/hyperqwen/hyperqwenMacOS.ts'
import { HYPERQWEN_WINDOWS } from '../src/engines/hyperqwen/hyperqwenWindows.ts'
import { LLAMACPP_LINUX } from '../src/engines/llamacpp/llamacppLinux.ts'
import { LLAMACPP_MACOS } from '../src/engines/llamacpp/llamacppMacOS.ts'
import { LLAMACPP_WINDOWS } from '../src/engines/llamacpp/llamacppWindows.ts'
import { INFERNIX_LINUX } from '../src/engines/infernix/infernixLinux.ts'
import { INFERNIX_WINDOWS } from '../src/engines/infernix/infernixWindows.ts'
import { STRATA_LINUX } from '../src/engines/strata/strataLinux.ts'
import { STRATA_MACOS } from '../src/engines/strata/strataMacOS.ts'
import { STRATA_WINDOWS } from '../src/engines/strata/strataWindows.ts'
import { BASALT_LINUX } from '../src/engines/basalt/basaltLinux.ts'
import { BASALT_WINDOWS } from '../src/engines/basalt/basaltWindows.ts'

// The dep id list a mode field declares; an absent field reads as empty.
const depIds = (deps?: readonly SystemDep[]): string[] => deps?.map((dep) => dep.id) ?? []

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

describe('engine OS mode dep declarations', () => {
  // The per-engine dep plans derive these lists from these profile fields
  // through deps.ts, so these pins hold the ids and order the profiles
  // declare.
  it('declares the docker runtime plus the GPU toolkit plus the hf CLI for ninfer and hyperqwen', () => {
    const expected = ['docker', 'nvidia-container-toolkit', 'hf-cli']
    expect(depIds(NINFER_LINUX.dockerDeps)).toEqual(expected)
    expect(depIds(NINFER_WINDOWS.dockerDeps)).toEqual(expected)
    expect(depIds(HYPERQWEN_LINUX.dockerDeps)).toEqual(expected)
  })

  it('declares the docker runtime plus the hf CLI for the llama.cpp route', () => {
    expect(depIds(LLAMACPP_LINUX.dockerDeps)).toEqual(['docker', 'hf-cli'])
    expect(depIds(LLAMACPP_WINDOWS.dockerDeps)).toEqual(['docker', 'hf-cli'])
  })

  it('declares the Strata docker and binary mode lists', () => {
    const expected = ['docker', 'nvidia-container-toolkit']
    expect(depIds(STRATA_LINUX.dockerDeps)).toEqual(expected)
    expect(depIds(STRATA_WINDOWS.dockerDeps)).toEqual(expected)
    expect(depIds(STRATA_LINUX.binaryDeps)).toEqual(['curl'])
    expect(depIds(STRATA_WINDOWS.binaryDeps)).toEqual(['curl'])
  })

  it('rides the mode declarations into the macOS aliases through object identity', () => {
    // The alias profiles read the shared Linux object, so a field added there
    // lands on the macOS profile without a second copy.
    expect(NINFER_MACOS).toBe(NINFER_LINUX)
    expect(HYPERQWEN_MACOS).toBe(HYPERQWEN_LINUX)
    expect(HYPERQWEN_WINDOWS).toBe(HYPERQWEN_LINUX)
    expect(LLAMACPP_MACOS).toBe(LLAMACPP_LINUX)
    expect(STRATA_MACOS).toBe(STRATA_LINUX)
  })

  it('carries no docker or binary lists on the engines without those routes', () => {
    // Infernix and Basalt ship no container image and no binary install path.
    for (const profile of [INFERNIX_LINUX, INFERNIX_WINDOWS, BASALT_LINUX, BASALT_WINDOWS]) {
      expect(profile.dockerDeps).toBeUndefined()
      expect(profile.binaryDeps).toBeUndefined()
    }
  })
})

describe('engine OS local toolchain declarations', () => {
  // The compiler-declaration audit's outcome, pinned at the profile that
  // declares it: a profile whose local build compiles C/C++ names its compiler
  // (the Linux route) or the MSVC workload (the Windows route), names the
  // generator its build step runs, and names git for the local clone.
  it('declares the compile toolchain plus the clone on the Linux cmake routes', () => {
    const toolchain = ['cmake', 'compiler', 'ninja']
    expect(depIds(NINFER_LINUX.deps).slice(0, toolchain.length)).toEqual(toolchain)
    expect(depIds(INFERNIX_LINUX.deps).slice(0, toolchain.length)).toEqual(toolchain)
    expect(depIds(LLAMACPP_LINUX.deps).slice(0, toolchain.length)).toEqual(toolchain)
    for (const profile of [NINFER_LINUX, INFERNIX_LINUX, LLAMACPP_LINUX]) {
      expect(depIds(profile.deps).at(-1)).toBe('git')
    }
    // Basalt names git for the clone too, but its list ends with the
    // engine-owned basalt-ffmpeg video runtime, which always rides the
    // profile (Q3 ruling: dep plans take no config input).
    expect(depIds(BASALT_LINUX.deps)).toContain('git')
    expect(depIds(BASALT_LINUX.deps).at(-1)).toBe('basalt-ffmpeg')
  })

  it('declares the MSVC compiler on the Windows cmake routes', () => {
    expect(depIds(INFERNIX_WINDOWS.deps)).toContain('visual-studio')
    expect(depIds(LLAMACPP_WINDOWS.deps)).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'hf-cli',
      'git',
    ])
    expect(depIds(STRATA_WINDOWS.deps)).toEqual(['visual-studio', 'git', 'curl'])
  })

  it('keeps the Strata Linux route compiler-free, where setup.sh acquires the toolchain', () => {
    expect(depIds(STRATA_LINUX.deps)).toEqual(['git', 'curl'])
  })
})
