/**
 * The Infernix macOS build profile. macOS builds Infernix through the engine's
 * own cmake preset, the same route as Linux, so this profile reuses the shared
 * Linux build steps and build directory; the binary keeps its plain name (no
 * .exe on macOS).
 * @module dsh-plugin-local-infer/providers/engines/infernix/infernixMacOS
 */

import type { EngineOsProfile } from '../engineOs.ts'
import { INFERNIX_LINUX } from './infernixLinux.ts'

export const INFERNIX_MACOS: EngineOsProfile = INFERNIX_LINUX
