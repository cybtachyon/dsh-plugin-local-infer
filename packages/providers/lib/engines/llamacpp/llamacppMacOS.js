/**
 * The llama.cpp macOS build profile. macOS builds llama.cpp through the same
 * cmake route as Linux, so this profile reuses the shared Linux build steps
 * and build directory; the binary keeps its plain name (no .exe on macOS).
 * @module dsh-plugin-local-infer/providers/engines/llamacpp/llamacppMacOS
 */
import { LLAMACPP_LINUX } from "./llamacppLinux.js";
export const LLAMACPP_MACOS = LLAMACPP_LINUX;
//# sourceMappingURL=llamacppMacOS.js.map
