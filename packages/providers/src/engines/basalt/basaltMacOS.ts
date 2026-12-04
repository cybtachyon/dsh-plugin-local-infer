/**
 * The Basalt macOS build profile. Basalt is Blackwell-only (sm_120), and macOS
 * ships no NVIDIA Blackwell GPU, so the engine cannot run there; the hardware
 * constraint on the `gpu` spec fires for every macOS host. Upstream documents
 * Linux x64, Windows x64, and Linux Arm64 with an integrated Blackwell GPU as
 * its platforms, with no Apple route (`docs/platforms.md:3-4`), so the engine
 * stays unsupported here. The profile exists for registry completeness and
 * reuses the shared Linux CMake route, so a macOS host reads the same build
 * steps, the same required `-DBASALT_MODELS=all` configure, and the same
 * toolchain list.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltMacOS
 */

import type { EngineOsProfile } from '../engineOs.ts'
import { BASALT_LINUX } from './basaltLinux.ts'

export const BASALT_MACOS: EngineOsProfile = BASALT_LINUX
