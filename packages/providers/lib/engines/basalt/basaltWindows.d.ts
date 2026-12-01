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
import type { EngineOsProfile } from '../engineOs.ts';
export declare const BASALT_WINDOWS: EngineOsProfile;
//# sourceMappingURL=basaltWindows.d.ts.map
