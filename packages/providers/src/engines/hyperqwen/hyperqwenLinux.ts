/**
 * The Hyper-Qwen shared Linux build profile. Hyper-Qwen is the compose-driven
 * vLLM engine: the compose up pulls the image, so it carries no local build
 * steps, no build directory, and no local binary. The distro profiles (Arch,
 * Debian, Fedora) reuse this profile.
 * @module dsh-plugin-local-infer/providers/engines/hyperqwen/hyperqwenLinux
 */

import type { EngineOsProfile } from '../engineOs.ts'
import { SYSTEM_DEPS } from '../../systemDeps.ts'

export const HYPERQWEN_LINUX: EngineOsProfile = {
  buildSteps: [],
  // Hyper-Qwen is docker-only: the compose up pulls the vLLM image, so the
  // local build needs nothing outside the host.
  deps: [],
  // The docker deploy mode needs the container runtime plus the GPU toolkit
  // plus the hf CLI to download the model; Windows and macOS inherit through
  // their aliases.
  dockerDeps: [SYSTEM_DEPS.docker, SYSTEM_DEPS.nvidiaContainerToolkit, SYSTEM_DEPS.hfCli],
}
