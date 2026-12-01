/**
 * The Basalt Windows build profile. The Windows route is the engine's own
 * CMake build with the Ninja generator, run inside the MSVC developer shell:
 * the step calls vcvars64.bat (the Visual Studio 18 Community C++ toolchain)
 * to put cl, cmake, and ninja on the path, then configures a Release build
 * into the `build` directory and compiles it. CMake sets the target's
 * RUNTIME_OUTPUT_DIRECTORY to the repo's `bin` folder, so the `basalt.exe`
 * binary lands in `bin/`, not the CMake `build/` tree.
 *
 * Build requires compiler 19.50 or newer.
 *
 * The Windows toolchain is the winget route: CMake, Ninja (the -G Ninja
 * generator), the Visual Studio C++ workload (the MSVC C++20 compiler), the
 * CUDA 13 toolkit (Blackwell-only), the serve/ server's pip requirements in
 * the system Python, and the hf CLI to download the model.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltWindows
 */
import { SYSTEM_DEPS } from "../../systemDeps.js";
import { BASALT_PYTHON } from "./basaltPython.js";
export const BASALT_WINDOWS = {
    buildSteps: [
        'cmd /c "call "C:\\Program Files\\Microsoft Visual Studio\\18\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" && cmake -S {dir} -B {dir}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build {dir}/build -j"',
    ],
    // The CMake target sets RUNTIME_OUTPUT_DIRECTORY to the repo's bin/ folder,
    // so the basalt.exe lands in bin/, not the CMake build/ tree.
    buildDir: 'bin',
    binary: 'basalt.exe',
    // The Windows local build is the winget route: the CMake toolchain, Ninja
    // (the -G Ninja generator), the Visual Studio C++ workload (the MSVC C++20
    // compiler), the CUDA 13 toolkit (Blackwell-only), the serve/ server's pip
    // requirements in the system Python, the hf CLI to download the model, and
    // git for the local-mode clone.
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.ninja,
        SYSTEM_DEPS.visualStudio,
        SYSTEM_DEPS.cudaToolkit,
        // The serve/ server is Python; its pip requirements land in the system
        // Python the serve CLI falls back to, so the launch's health poll does not
        // time out on a missing module import.
        BASALT_PYTHON,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
    ],
};
/**
 * basaltWindowsBinary returns the Basalt launch binary on Windows: the plain
 * `basalt.exe` the Windows build leaves in the `build` directory. The name
 * comes from the Windows profile, so the .exe spelling has one home.
 */
export function basaltWindowsBinary() {
    return BASALT_WINDOWS.binary ?? 'basalt.exe';
}
//# sourceMappingURL=basaltWindows.js.map
