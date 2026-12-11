import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { renderInstallString } from 'dsh-plugin-local-infer/core'
import type { EngineDepPlan, HardwareProfile, SystemDep } from 'dsh-plugin-local-infer/core'
import LocalInfer from 'dsh-plugin-local-infer/service'
import { ENGINE_DEP_PLANS, SYSTEM_DEPS, engineModeDeps } from '../src/deps.ts'
import { BASALT_FFMPEG } from '../src/engines/basalt/basaltFfmpeg.ts'
import { BASALT_PYTHON } from '../src/engines/basalt/basaltPython.ts'

// ENGINE_DEP_PLANS is keyed by loose string, so noUncheckedIndexedAccess makes
// every read optional. The map ships a plan for each engine named here, so a
// miss is a data break: the lookup throws instead of spreading an undefined
// chain through the assertions.
function depPlan(
  engineId: 'ninfer' | 'hyperqwen' | 'llamacpp' | 'infernix' | 'strata' | 'basalt',
): EngineDepPlan {
  const plan = ENGINE_DEP_PLANS[engineId]
  if (plan === undefined) throw new Error(`ENGINE_DEP_PLANS has no ${engineId} plan`)
  return plan
}

// Every dep the shipped plans compose (engine-owned deps included), deduped by
// object identity, plus every catalog member. The whole-catalog invariants
// below iterate this set so their reach keeps covering new deps as they spread
// from SYSTEM_DEPS into engine-owned files (BASALT_PYTHON is the first).
const ALL_DEPS: readonly SystemDep[] = [...new Set([
  ...Object.values(SYSTEM_DEPS),
  ...Object.values(ENGINE_DEP_PLANS).flatMap((plan) =>
    [plan.docker, plan.binary, plan.local].flatMap(
      (perOs) => perOs === undefined ? [] : Object.values(perOs).flatMap((deps) => deps ?? []),
    ),
  ),
])]

const APT: HardwareProfile = {
  os: 'linux',
  cpuThreads: 8,
  dockerAvailable: true,
  wsl2: false,
  packageManager: 'apt',
}
const PACMAN: HardwareProfile = {
  ...APT,
  packageManager: 'pacman',
}

describe('SystemDep install data', () => {
  it('carries a probe, a purpose, and at least one manager block for every dep', () => {
    for (const dep of ALL_DEPS) {
      expect(dep.id.trim().length).toBeGreaterThan(0)
      expect(dep.purpose.trim().length).toBeGreaterThan(0)
      expect(typeof dep.requiresSudo).toBe('boolean')
      expect(typeof dep.detect).toBe('function')
      const managers = Object.keys(dep.install)
      expect(managers.length).toBeGreaterThan(0)
      for (const manager of managers) {
        expect(dep.install[manager]?.commands.length ?? -1).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('keys the hf CLI on every manager with its own install script', () => {
    const script = 'curl -LsSf https://hf.co/cli/install.sh | bash'
    // as const keeps the loop variable on the manager keys of the install
    // map, where a widened string could not index it.
    for (const manager of ['apt', 'dnf', 'pacman', 'brew'] as const) {
      expect(SYSTEM_DEPS.hfCli.install[manager]?.commands).toEqual([script])
    }
    // The Windows installer is the PowerShell script, not the bash one.
    expect(SYSTEM_DEPS.hfCli.install.winget?.commands).toEqual([
      'powershell -ExecutionPolicy ByPass -c "irm https://hf.co/cli/install.ps1 | iex"',
    ])
    expect(SYSTEM_DEPS.hfCli.requiresSudo).toBe(false)
  })

  it('probes and installs the basalt serve pip requirements in the system python', async () => {
    // The basalt serve CLI resolves its python as <src_dir>/.venv/bin/python if
    // present, else the system python3 (python_interpreter in basalt's
    // src/platform/system.cpp), so the probe and the install target the system
    // python the CLI falls back to, not a uv environment.
    const dep = BASALT_PYTHON
    expect(dep.id).toBe('basalt-pip')
    expect(dep.requiresSudo).toBe(true)
    // The probe shells out to the host python3, so the answer is
    // environment-specific; the assertion is that it degrades to a boolean
    // (the checkDeps contract) instead of throwing.
    expect(typeof (await dep.detect!(APT))).toBe('boolean')
    // pypdf (requirements.txt:9 at 3548683) rides the list for PDF document
    // input; the server imports it lazily, so the probe omits it.
    const install = 'python3 -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'
    // PEP 668: on Arch / CachyOS, Debian 12+, and Ubuntu 23.04+ the system
    // python3 is externally managed, so the Linux pip install passes
    // --break-system-packages.
    const installBreak = 'python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'
    // The Linux managers bootstrap pip through their python-pip package first,
    // because the system python3 may lack the pip module (Arch without
    // python-pip).
    expect(dep.install.apt?.commands).toEqual([
      `sudo apt-get install -y python3-pip && sudo ${installBreak}`,
    ])
    expect(dep.install.dnf?.commands).toEqual([
      `sudo dnf install -y python3-pip && sudo ${installBreak}`,
    ])
    expect(dep.install.pacman?.commands).toEqual([
      `sudo pacman -S --noconfirm python-pip && sudo ${installBreak}`,
    ])
    // The brew host runs the pip install without sudo, on python3.
    expect(dep.install.brew?.commands).toEqual([install])
    // The winget host uses the python alias, not python3, because the Windows
    // interpreter is named python.
    expect(dep.install.winget?.commands).toEqual([
      'python -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil',
    ])
  })

  it('gates the Basalt serve interpreter on the Python 3.12 floor', () => {
    // 0.7.0 raised the server's floor to 3.12 (docs/changelog/0.7.0.md:52), the
    // platform table names CUDA 13 with 3.12+ (docs/platforms.md#platforms:15),
    // and the server checks the floor and exits 2 before its imports
    // (serve/server.py:25-27), all at the `3548683` baseline. The dep's probe
    // carries that floor as its own assert, and the probe is a private const
    // behind a shell-out whose answer is host-specific (and, with the shared
    // probe helper's unawaited child, always green), so the pin reads the
    // shipped module text: the one interpreter floor the module states.
    const source = readFileSync(
      fileURLToPath(new URL('../src/engines/basalt/basaltPython.ts', import.meta.url)),
      'utf8',
    )
    const floors = [...source.matchAll(/sys\.version_info >= \((\d+), (\d+)\)/g)].map((match) => [
      Number(match[1]),
      Number(match[2]),
    ])
    expect(floors).toEqual([[3, 12]])
    // The card copy names the same floor, so the gate reads the same to the
    // user as it runs.
    expect(BASALT_PYTHON.purpose).toContain('Python 3.12+')
  })

  it('probes the FFmpeg runtime libraries Basalt loads for video, not the CLI', async () => {
    // Video input loads libavformat, libavcodec, libavutil and libswscale at
    // run time (docs/platforms.md#ffmpeg-for-video:76-77 at 3548683), so the
    // probe asks the host interpreter to load the four through ctypes:
    // find_library plus dlopen on python3, CDLL over the release-suffixed DLL
    // names on python. The install blocks name the distribution's runtime
    // packages, never the ffmpeg CLI or the -dev headers Basalt does not
    // link; the ffmpeg -version probe of SYSTEM_DEPS.ffmpeg stays wrong for
    // this contract (gap file section 13 issue 6).
    const dep = BASALT_FFMPEG
    expect(dep.id).toBe('basalt-ffmpeg')
    expect(dep.requiresSudo).toBe(true)
    // The probes shell out to the host interpreter, so the answers are
    // environment-specific; both routes must degrade to a boolean.
    expect(typeof (await dep.detect!(APT))).toBe('boolean')
    const WINDOWS: HardwareProfile = {
      os: 'windows',
      cpuThreads: 8,
      dockerAvailable: true,
      wsl2: false,
      packageManager: 'winget',
    }
    expect(typeof (await dep.detect!(WINDOWS))).toBe('boolean')
    // The apt set is the Ubuntu 26.04 (FFmpeg 8) generation; the versioned
    // names drift with the distro release and apt takes no alternatives
    // syntax, so the command names one release's set (the doc names
    // libavformat62 and the libavformat60 set on 24.04, :77-78).
    expect(dep.install.apt?.commands).toEqual([
      'sudo apt-get install -y libavformat62 libavcodec62 libavutil60 libswscale9',
    ])
    expect(dep.install.dnf?.commands).toEqual(['sudo dnf install -y ffmpeg-libs'])
    expect(dep.install.pacman?.commands).toEqual(['sudo pacman -S --noconfirm ffmpeg'])
    expect(dep.install.brew?.commands).toEqual(['brew install ffmpeg'])
    // Probe-only on winget: upstream wants shared DLLs beside basalt.exe or
    // in a PATH directory (gyan.dev or BtbN, :78-79) and no winget package
    // provably places them there, so no command is invented. The empty list
    // renders the by-hand note, and the purpose names the manual step.
    expect(dep.install.winget?.commands).toEqual([])
    expect(dep.purpose).toContain('beside basalt.exe or on PATH')
    const block = renderInstallString([dep], WINDOWS)
    expect(block).toContain('# no winget install commands for basalt-ffmpeg; install it by hand')
    expect(block).toContain('provides the FFmpeg shared libraries')
  })

  it('renders the Basalt Linux FFmpeg apt block from the engine plan', () => {
    const block = renderInstallString(depPlan('basalt').local?.linux ?? [], APT)
    expect(block).toContain('sudo apt-get install -y libavformat62 libavcodec62 libavutil60 libswscale9')
  })

  it('renders the Basalt Windows FFmpeg winget block as the by-hand note', () => {
    const WINDOWS: HardwareProfile = {
      os: 'windows',
      cpuThreads: 8,
      dockerAvailable: true,
      wsl2: false,
      packageManager: 'winget',
    }
    const block = renderInstallString(depPlan('basalt').local?.windows ?? [], WINDOWS)
    expect(block).toContain('winget install Kitware.CMake')
    expect(block).toContain('# no winget install commands for basalt-ffmpeg; install it by hand')
  })

  it('carries the winget toolchain blocks the Windows NInfer build needs', () => {
    expect(SYSTEM_DEPS.cmake.install.winget?.commands).toEqual(['winget install Kitware.CMake'])
    expect(SYSTEM_DEPS.ninja.install.winget?.commands).toEqual(['winget install -e --id Ninja-build.Ninja'])
    expect(SYSTEM_DEPS.cudaToolkit.install.winget?.commands).toEqual(['winget install --id=Nvidia.CUDA -e'])
    expect(SYSTEM_DEPS.visualStudio.install.winget?.commands).toEqual([
      'winget install --id Microsoft.VisualStudio.Community --override "--passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"',
    ])
  })

  it('mirrors the qwen-ninfer CUDA keyring header on apt', () => {
    const commands = SYSTEM_DEPS.cudaToolkit.install.apt?.commands ?? []
    expect(commands).toContain(
      'wget https://developer.download.nvidia.com/compute/cuda/repos/ubuntu2604/x86_64/cuda-keyring_1.1-1_all.deb',
    )
    expect(commands).toContain('sudo dpkg -i cuda-keyring_1.1-1_all.deb')
    expect(commands).toContain('sudo apt-get -y install cuda-toolkit-13-4')
    expect(SYSTEM_DEPS.cudaToolkit.install.apt?.envAfter).toEqual({ CUDACXX: '/usr/local/cuda/bin/nvcc' })
  })

  it('mirrors the qwen-ninfer Arch header on pacman', () => {
    const commands = SYSTEM_DEPS.cudaToolkit.install.pacman?.commands ?? []
    expect(commands).toEqual(['sudo pacman -S --noconfirm cuda'])
    expect(SYSTEM_DEPS.cudaToolkit.install.pacman?.envAfter).toEqual({
      CUDAToolkit_ROOT: '/opt/cuda',
      CUDACXX: '/opt/cuda/bin/nvcc',
      TORCH_CUDA_ARCH_LIST: '12.0',
    })
  })
})

describe('dep probes', () => {
  it('runs every detect probe and reads a boolean answer', async () => {
    // The probes shell out to the real host, so the answers are environment-
    // specific; the assertion is that every probe degrades to a boolean
    // instead of throwing, which is the checkDeps contract.
    const hw: HardwareProfile = {
      os: 'linux',
      cpuThreads: 4,
      dockerAvailable: true,
      wsl2: false,
    }
    for (const dep of ALL_DEPS) {
      expect(dep.detect).toBeTypeOf('function')
      const present = await dep.detect!(hw)
      expect(typeof present).toBe('boolean')
    }
  })
})

describe('engine dep plans', () => {
  it('plans the NInfer local toolchain in the qwen-ninfer order, with the clone at the end', () => {
    const ids = depPlan('ninfer').local?.linux?.map((dep) => dep.id)
    expect(ids).toEqual([
      'cmake',
      'compiler',
      'ninja',
      'pkg-config',
      'ffmpeg',
      'curl',
      'cuda-toolkit',
      'hf-cli',
      'git',
    ])
  })

  it('plans the NInfer Windows local toolchain as the winget vcpkg route', () => {
    const ids = depPlan('ninfer').local?.windows?.map((dep) => dep.id)
    expect(ids).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'cuda-toolkit',
      'hf-cli',
      'git',
    ])
  })

  it('plans the docker runtime plus the GPU toolkit plus the hf CLI for the docker engines', () => {
    expect(depPlan('ninfer').docker.linux?.map((dep) => dep.id)).toEqual([
      'docker',
      'nvidia-container-toolkit',
      'hf-cli',
    ])
    // The Windows profile declares the same container route on its own object.
    expect(depPlan('ninfer').docker.windows?.map((dep) => dep.id)).toEqual([
      'docker',
      'nvidia-container-toolkit',
      'hf-cli',
    ])
    expect(depPlan('hyperqwen').docker.linux?.map((dep) => dep.id)).toEqual([
      'docker',
      'nvidia-container-toolkit',
      'hf-cli',
    ])
    // Hyper-Qwen is docker-only, so its local list is empty.
    expect(depPlan('hyperqwen').local?.linux).toEqual([])
  })

  it('leaves the specified-not-verified engines their thin lists', () => {
    // llama.cpp builds through a thin cmake route: the compiler and Ninja its
    // build step names, the hf CLI, and git for the clone.
    expect(depPlan('llamacpp').local?.linux?.map((dep) => dep.id)).toEqual([
      'cmake',
      'compiler',
      'ninja',
      'hf-cli',
      'git',
    ])
    // Windows hosts build the same cmake route against MSVC, plus git for
    // the clone.
    expect(depPlan('llamacpp').local?.windows?.map((dep) => dep.id)).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'hf-cli',
      'git',
    ])
    // Strata carries one list per build mode: the source build needs git and
    // curl, the binary install needs curl, and the docker mode needs the
    // container runtime plus the GPU toolkit.
    expect(depPlan('strata').local?.linux?.map((dep) => dep.id)).toEqual(['git', 'curl'])
    // The Windows START-HERE.bat compile needs the MSVC C++ workload.
    expect(depPlan('strata').local?.windows?.map((dep) => dep.id)).toEqual([
      'visual-studio',
      'git',
      'curl',
    ])
    expect(depPlan('strata').binary?.linux?.map((dep) => dep.id)).toEqual(['curl'])
    expect(depPlan('strata').binary?.windows?.map((dep) => dep.id)).toEqual(['curl'])
    expect(depPlan('strata').docker.linux?.map((dep) => dep.id)).toEqual([
      'docker',
      'nvidia-container-toolkit',
    ])
    expect(depPlan('strata').docker.windows?.map((dep) => dep.id)).toEqual([
      'docker',
      'nvidia-container-toolkit',
    ])
  })

  it('derives every plan entry from the engine OS profiles', () => {
    // An engine that ships no container image carries empty docker entries on
    // both OS profiles instead of a missing key.
    expect(depPlan('infernix').docker).toEqual({ linux: [], windows: [] })
    expect(depPlan('basalt').docker).toEqual({ linux: [], windows: [] })
    // engineDepPlan('basalt') reads the profile deps, so the engine-owned
    // basalt-ffmpeg dep lands on both derived lists without an edit in
    // deps.ts (Q3 ruling: it always rides; it is needed only for video).
    expect(depPlan('basalt').local?.linux?.map((dep) => dep.id)).toEqual([
      'cmake',
      'compiler',
      'cuda-toolkit',
      'basalt-pip',
      'hf-cli',
      'git',
      'basalt-ffmpeg',
    ])
    expect(depPlan('basalt').local?.windows?.map((dep) => dep.id)).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'cuda-toolkit',
      'basalt-pip',
      'hf-cli',
      'git',
      'basalt-ffmpeg',
    ])
    // The binary key rides only the engine whose profiles declare it.
    expect(depPlan('ninfer').binary).toBeUndefined()
    expect(depPlan('infernix').binary).toBeUndefined()
    expect(depPlan('basalt').binary).toBeUndefined()
    // The seam reads the same profile field the derivation composes.
    expect(engineModeDeps('llamacpp', 'local', 'windows').map((dep) => dep.id)).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'hf-cli',
      'git',
    ])
    expect(engineModeDeps('strata', 'binary', 'linux').map((dep) => dep.id)).toEqual(['curl'])
    // A mode no profile declares reads as the empty list, never undefined.
    expect(engineModeDeps('infernix', 'docker', 'macos')).toEqual([])
  })

  it('renders the NInfer local apt block over the qwen-ninfer package set', () => {
    const block = renderInstallString(depPlan('ninfer').local?.linux ?? [], APT)
    expect(block).toContain('sudo apt install cmake')
    expect(block).toContain('sudo apt install g++')
    expect(block).toContain('sudo apt install ninja-build')
    expect(block).toContain('sudo apt install pkg-config')
    expect(block).toContain('sudo apt install libavformat-dev libavcodec-dev libavutil-dev libswscale-dev')
    expect(block).toContain('sudo apt install libcurl4-openssl-dev')
    expect(block).toContain('sudo apt-get -y install cuda-toolkit-13-4')
    expect(block).toContain('export CUDACXX=/usr/local/cuda/bin/nvcc')
    expect(block).toContain('curl -LsSf https://hf.co/cli/install.sh | bash')
    expect(block).toContain('sudo apt install git')
  })

  it('renders the NInfer local pacman block over the Arch package set', () => {
    const block = renderInstallString(depPlan('ninfer').local?.linux ?? [], PACMAN)
    expect(block).toContain('sudo pacman -S --noconfirm cmake')
    expect(block).toContain('sudo pacman -S --noconfirm gcc')
    expect(block).toContain('sudo pacman -S --noconfirm ninja')
    expect(block).toContain('sudo pacman -S --noconfirm pkgconf')
    expect(block).toContain('sudo pacman -S --noconfirm ffmpeg')
    expect(block).toContain('sudo pacman -S --noconfirm curl')
    expect(block).toContain('sudo pacman -S --noconfirm cuda')
    expect(block).toContain('export CUDAToolkit_ROOT=/opt/cuda')
    expect(block).toContain('export TORCH_CUDA_ARCH_LIST=12.0')
    expect(block).toContain('sudo pacman -S --noconfirm git')
  })

  it('names the by-hand note for the GPU toolkit on brew, where no command set exists', () => {
    const block = renderInstallString(depPlan('ninfer').docker.linux ?? [], {
      ...APT,
      packageManager: 'brew',
    })
    expect(block).toContain('# no brew install commands for nvidia-container-toolkit; install it by hand')
    expect(block).toContain('brew install --cask docker')
  })

  it('renders the NInfer Windows local winget block over the vcpkg toolchain', () => {
    const WINDOWS: HardwareProfile = {
      os: 'windows',
      cpuThreads: 8,
      dockerAvailable: true,
      wsl2: false,
      packageManager: 'winget',
    }
    const block = renderInstallString(depPlan('ninfer').local?.windows ?? [], WINDOWS)
    expect(block).toContain('# System dependencies on Windows')
    expect(block).toContain('# Package manager: winget')
    expect(block).toContain('winget install Kitware.CMake')
    expect(block).toContain('winget install -e --id Ninja-build.Ninja')
    expect(block).toContain('winget install --id=Nvidia.CUDA -e')
    expect(block).toContain('powershell -ExecutionPolicy ByPass -c "irm https://hf.co/cli/install.ps1 | iex"')
  })
})

describe('dep plan registration', () => {
  it('registers a plan for every engine the card offers', async () => {
    const ctx = new Context()
    await ctx.plugin(LocalInfer)
    const { apply } = await import('../src/index.ts')
    apply(ctx)
    expect([...ctx.localInfer.registeredDepPlans().keys()].sort()).toEqual([
      'basalt',
      'hyperqwen',
      'infernix',
      'llamacpp',
      'ninfer',
      'strata',
    ])
  })

  it('resolves the per-platform local list for the host OS', async () => {
    const ctx = new Context()
    await ctx.plugin(LocalInfer)
    const { apply } = await import('../src/index.ts')
    apply(ctx)
    const LINUX: HardwareProfile = { ...APT }
    const WINDOWS: HardwareProfile = {
      os: 'windows',
      cpuThreads: 8,
      dockerAvailable: true,
      wsl2: false,
      packageManager: 'winget',
    }
    const MACOS: HardwareProfile = { ...APT, os: 'macos', packageManager: 'brew' }
    // A Windows host reads the Windows profile's local deps (the winget route).
    expect((await ctx.localInfer.deps('ninfer', 'local', WINDOWS)).map((dep) => dep.id)).toEqual([
      'cmake',
      'ninja',
      'visual-studio',
      'cuda-toolkit',
      'hf-cli',
      'git',
    ])
    // A Linux host reads the Linux profile's local deps (the apt/dnf/pacman/brew route).
    expect((await ctx.localInfer.deps('ninfer', 'local', LINUX)).map((dep) => dep.id)).toEqual([
      'cmake',
      'compiler',
      'ninja',
      'pkg-config',
      'ffmpeg',
      'curl',
      'cuda-toolkit',
      'hf-cli',
      'git',
    ])
    // A macOS host reads the Linux profile's list (the fallback).
    expect((await ctx.localInfer.deps('ninfer', 'local', MACOS)).map((dep) => dep.id)).toEqual([
      'cmake',
      'compiler',
      'ninja',
      'pkg-config',
      'ffmpeg',
      'curl',
      'cuda-toolkit',
      'hf-cli',
      'git',
    ])
    // The docker mode resolves per-OS off the profiles the same way; macOS
    // falls back to the Linux profile's dockerDeps.
    for (const hw of [LINUX, WINDOWS, MACOS]) {
      expect((await ctx.localInfer.deps('ninfer', 'docker', hw)).map((dep) => dep.id)).toEqual([
        'docker',
        'nvidia-container-toolkit',
        'hf-cli',
      ])
    }
    // The binary mode reads the engine's binaryDeps (Strata's curl script).
    expect((await ctx.localInfer.deps('strata', 'binary', LINUX)).map((dep) => dep.id)).toEqual(['curl'])
    expect((await ctx.localInfer.deps('strata', 'binary', WINDOWS)).map((dep) => dep.id)).toEqual(['curl'])
  })
})
