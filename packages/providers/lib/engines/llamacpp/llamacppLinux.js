/**
 * The llama.cpp shared Linux build profile. Every Linux distro (Arch, Debian,
 * Fedora) builds llama.cpp through this one route: cmake with the Ninja
 * generator into the `build` directory, which is where the `llama-server`
 * binary lands. The distro profiles reuse this profile, so a distro carries no
 * build steps of its own.
 * @module dsh-plugin-local-infer/providers/engines/llamacpp/llamacppLinux
 */
import { SYSTEM_DEPS } from "../../systemDeps.js";
export const LLAMACPP_LINUX = {
    buildSteps: [
        'cmake -S {dir} -B {dir}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build {dir}/build -j',
    ],
    buildDir: 'build',
    binary: 'llama-server',
    // The llama.cpp local build is a thin cmake route: the cmake toolchain with
    // the C++20 compiler and the Ninja generator the build step names, the hf
    // CLI to download the model, and git (the local build mode clones the engine
    // repo before running these steps).
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.compiler,
        SYSTEM_DEPS.ninja,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
    ],
    // The docker deploy mode needs the container runtime plus the hf CLI to
    // download the model. macOS inherits through the alias.
    dockerDeps: [SYSTEM_DEPS.docker, SYSTEM_DEPS.hfCli],
};
/**
 * llamacppLinuxBinary returns the llama.cpp engine binary name on Linux: the
 * plain `llama-server` (no .exe). The name comes from the shared Linux
 * profile, so the spelling has one home.
 */
export function llamacppLinuxBinary() {
    return LLAMACPP_LINUX.binary ?? 'llama-server';
}
//# sourceMappingURL=llamacppLinux.js.map
