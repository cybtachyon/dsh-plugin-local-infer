/**
 * The Basalt Windows build profile. The Windows route is the engine's own
 * CMake build with the Ninja generator, run inside the MSVC developer shell:
 * the step calls vcvars64.bat (the Visual Studio 18 Community C++ toolchain)
 * to put cl, cmake, and ninja on the path, then configures a Release build
 * into the `build` directory and compiles it. CMake sets the target's
 * RUNTIME_OUTPUT_DIRECTORY to the repo's `bin` folder, so the `basalt.exe`
 * binary lands in `bin/`, not the CMake `build/` tree.
 *
 * The configure names the models to compile. `-DBASALT_MODELS` is required at
 * the captured upstream commit
 * (`docs/building.md#building-only-some-models:33`), and the profile passes
 * `all`, which builds every model including any added later: the card's model
 * choice is not a build input, and a build that leaves a model out refuses
 * that pack at load (`building.md:58-61`). A hand-edited command can pass a
 * quoted semicolon list of architecture ids instead: `qwen4exp`, `deepseek41`,
 * `qwen35`, `qwen35moe`, `hy4flash`, `inkling2`, `ernie55`, `gemma4`,
 * `glm5next` (`cmake/models.cmake:6`, the accepted set; `building.md:36-46`
 * lists the same nine ids), the documented way to cut build time. The line
 * citations in this file were checked against the upstream docs at clone
 * commit `3548683`.
 *
 * Upstream documents the Windows toolchain floor as MSVC 19.44 (Visual Studio
 * 2022), CMake 3.24+, and Ninja (`docs/platforms.md#platforms:14`, and the
 * Developer-prompt route at `#building-on-windows:131-138`). The
 * vcvars64.bat path below is this machine's Visual Studio 18 Community
 * install, a newer generation than the documented floor.
 *
 * One build carries one CPU architecture and one compute capability
 * (`docs/arm64.md:4-5`). Windows on Arm (the RTX Spark laptops' N1X, sm_121)
 * is documented with `-DCMAKE_CUDA_ARCHITECTURES=121` added
 * (`docs/arm64.md:37`, `docs/arm64.md:24-25` for why CMake already defaults
 * the capability to 121 on an Arm64 host); the plugin has no CPU-architecture
 * concept, so no step adds an architecture flag, and the vcvars64.bat path
 * below stays the x86-64 Visual Studio install path. Both need a manual edit
 * of the card's build command on such a host.
 *
 * The Windows toolchain is the winget route: CMake, Ninja (the -G Ninja
 * generator), the Visual Studio C++ workload (the MSVC C++20 compiler), the
 * CUDA 13 toolkit (Blackwell-only), the serve/ server's pip requirements in
 * the system Python, the hf CLI to download the model, and the FFmpeg shared
 * libraries for video input (basaltFfmpeg.ts; on Windows a shared build goes
 * beside basalt.exe or on PATH, the dep's winget row is probe-only).
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltWindows
 */
import type { EngineOsProfile } from '../engineOs.ts';
export declare const BASALT_WINDOWS: EngineOsProfile;
//# sourceMappingURL=basaltWindows.d.ts.map
