/**
 * The NInfer macOS build profile. macOS builds NInfer through the same cmake
 * route as Linux, so this profile reuses the shared Linux build steps and
 * build directory; the binary keeps its plain name (no .exe on macOS).
 * @module dsh-plugin-local-infer/providers/engines/ninfer/ninferMacOS
 */

import type { EngineOsProfile } from '../engineOs.ts'
import { NINFER_LINUX } from './ninferLinux.ts'

export const NINFER_MACOS: EngineOsProfile = NINFER_LINUX
