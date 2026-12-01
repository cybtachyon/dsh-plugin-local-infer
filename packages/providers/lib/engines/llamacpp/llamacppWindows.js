/**
 * The llama.cpp Windows build profile. llama.cpp carries no dedicated Windows
 * build route, so a Windows host reads the shared Linux cmake steps and build
 * directory; the binary is the .exe.
 * @module dsh-plugin-local-infer/providers/engines/llamacpp/llamacppWindows
 */
import { LLAMACPP_LINUX } from "./llamacppLinux.js";
import { SYSTEM_DEPS } from "../../systemDeps.js";
export const LLAMACPP_WINDOWS = {
    buildSteps: LLAMACPP_LINUX.buildSteps,
    buildDir: 'build',
    binary: 'llama-server.exe',
    // llama.cpp carries no dedicated Windows build route, so a Windows host
    // reads the shared Linux cmake steps. The same toolchain is declared with
    // the MSVC workload in place of the g++ compiler: cmake, Ninja (the -G Ninja
    // generator), Visual Studio (the C++20 compiler on a Windows host), the hf
    // CLI, and git for the local-mode clone.
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.ninja,
        SYSTEM_DEPS.visualStudio,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
    ],
    // The Windows container route needs the same container-runtime-plus-hf CLI
    // list as the Linux profile.
    dockerDeps: [SYSTEM_DEPS.docker, SYSTEM_DEPS.hfCli],
};
/**
 * llamacppWindowsBinary returns the llama.cpp engine binary name on Windows:
 * the `llama-server.exe` the Windows build leaves in the build tree. The name
 * comes from the Windows profile, so the .exe spelling has one home.
 */
export function llamacppWindowsBinary() {
    return LLAMACPP_WINDOWS.binary ?? 'llama-server.exe';
}
//# sourceMappingURL=llamacppWindows.js.map
