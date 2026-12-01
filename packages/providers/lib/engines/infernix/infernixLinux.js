/**
 * The Infernix shared Linux build profile. Every Linux distro (Arch, Debian,
 * Fedora) builds Infernix through the engine's own cmake preset: configure the
 * release preset, then build into the `build` directory, which is where the
 * `infernix-serve` binary lands. The distro profiles reuse this profile, so a
 * distro carries no build steps of its own.
 * @module dsh-plugin-local-infer/providers/engines/infernix/infernixLinux
 */
import { SYSTEM_DEPS } from "../../systemDeps.js";
export const INFERNIX_LINUX = {
    buildSteps: ['cd {dir} && cmake --preset release && cmake --build build -j'],
    buildDir: 'build',
    binary: 'infernix-serve',
    // Infernix builds through the engine's own cmake preset, so its local list
    // is the same toolchain as NInfer's: the compile toolchain, the ffmpeg and
    // curl dev libraries, the CUDA toolkit, the hf CLI, and git (the local build
    // mode clones the engine repo before running these steps).
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.compiler,
        SYSTEM_DEPS.ninja,
        SYSTEM_DEPS.pkgConfig,
        SYSTEM_DEPS.ffmpeg,
        SYSTEM_DEPS.curl,
        SYSTEM_DEPS.cudaToolkit,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
    ],
};
/**
 * infernixLinuxBinary returns the Infernix engine binary name on Linux: the
 * plain `infernix-serve` (no .exe). The name comes from the shared Linux
 * profile, so the spelling has one home.
 */
export function infernixLinuxBinary() {
    return INFERNIX_LINUX.binary ?? 'infernix-serve';
}
//# sourceMappingURL=infernixLinux.js.map
