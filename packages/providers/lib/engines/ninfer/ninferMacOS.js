/**
 * The NInfer macOS build profile. macOS builds NInfer through the same cmake
 * route as Linux, so this profile reuses the shared Linux build steps and
 * build directory; the binary keeps its plain name (no .exe on macOS).
 * @module dsh-plugin-local-infer/providers/engines/ninfer/ninferMacOS
 */
import { NINFER_LINUX } from "./ninferLinux.js";
export const NINFER_MACOS = NINFER_LINUX;
//# sourceMappingURL=ninferMacOS.js.map
