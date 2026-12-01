/**
 * EngineOsProfile is the per-engine, per-OS build configuration: the build
 * steps run in the checkout (the `{dir}` placeholder is substituted before a
 * step runs), the directory, relative to the checkout, where the build leaves
 * the engine binary, the binary name on this OS (the .exe on Windows), and the
 * shell the build steps run in (absent runs the host's default shell).
 *
 * The profile is the single source the acquisition build step, the platform
 * defaults, and the binary symlink step read, so a build command and its
 * output directory have one home. The distro-specific Linux profiles (Arch,
 * Debian, Fedora) reuse the shared Linux profile, so they carry no build steps
 * of their own.
 *
 * The profile owns the per-OS, per-mode dependency selection: the optional
 * deps lists carry the host deps for each build mode (local build, docker
 * deploy, prebuilt binary). The per-engine dependency plans are derived from
 * these fields.
 * @module dsh-plugin-local-infer/providers/engines/engineOs
 */

import type { SystemDep } from '../../../core/lib/index.js'

export interface EngineOsProfile {
  // The shell build steps the checkout runs, in order. An engine with no local
  // build (the compose engines) carries an empty list.
  buildSteps: readonly string[]
  // The directory, relative to the checkout, where the build leaves the engine
  // binary. Absent when the build installs the binary to the path instead.
  buildDir?: string
  // The engine binary name on this OS (the .exe on Windows). Absent when the
  // engine has no local binary (the compose engines).
  binary?: string
  // The shell the build steps run in (the Windows vcpkg route names
  // pwsh.exe, because its steps set $env: variables). Absent runs the
  // host's default shell.
  shell?: string
  // The host build dependencies for this platform's local build (the
  // toolchain, the CUDA toolkit). Absent when the build needs nothing
  // outside the host.
  deps?: readonly SystemDep[]
  // The host deps the docker deploy mode needs on this OS: the container
  // runtime, the GPU toolkit, the model download CLI. Absent when the engine
  // ships no container image.
  dockerDeps?: readonly SystemDep[]
  // The host deps the prebuilt-binary install needs on this OS. Absent when
  // the engine ships no binary install path.
  binaryDeps?: readonly SystemDep[]
}
