/**
 * The Basalt shared Linux build profile. Every Linux distro (Arch, Debian,
 * Fedora) builds Basalt through the engine's own CMake route: configure a
 * Release build into the `build` directory, then compile it. CMake sets the
 * target's RUNTIME_OUTPUT_DIRECTORY to the repo's `bin` folder, so the
 * `basalt` binary lands in `bin/`, not the CMake `build/` tree. The distro
 * profiles reuse this profile, so a distro carries no build steps of its own.
 *
 * `-DBASALT_MODELS` is a required configure option at the captured upstream
 * commit (`docs/building.md#building-only-some-models:33`: a configure that
 * leaves it out stops). The profile passes `all`, which builds every model
 * including any added later, because the card's model choice is not a build
 * input here and a build that leaves a model out refuses its pack at load
 * (`building.md:58-61`). A hand-edited command can name the architecture ids
 * instead, as a quoted semicolon list: `qwen4exp` Qwen3.8-Flash-Next,
 * `deepseek41` DeepSeek-V4.1-Flash, `qwen35` Qwen3.8-27B, `qwen35moe`
 * Qwen3.6-35B-A3B, `hy4flash` Hy4-flash, `inkling2` Inkling 2 Mini, `ernie55`
 * ERNIE-5.5-Flash, `gemma4` Gemma 4, `glm5next` GLM-5.3-Flash
 * (`cmake/models.cmake:6`, the accepted set; `building.md:36-46` lists the
 * same nine ids), which is the documented way to cut build time (DeepSeek is
 * most of it). The line citations in this file were checked against the
 * upstream docs at clone commit `3548683`.
 *
 * Basalt is Blackwell-only (sm_120): the engine is compiled for the NVIDIA
 * Blackwell GPU, so the CUDA 13 toolkit and a C++20 compiler are hard
 * requirements, and one build carries one CPU architecture and one compute
 * capability (`docs/arm64.md:4-5`). An Arm64 host (the DGX Spark's integrated
 * sm_121 GPU) is documented with `-DCMAKE_CUDA_ARCHITECTURES=121` added
 * (`docs/arm64.md:16`), yet CMake picks Arm64 from the machine and defaults
 * the capability to 121 there, so the flag only says it
 * (`docs/arm64.md:24-25`) and this command builds either way. The plugin has
 * no CPU-architecture concept, so the profile adds no architecture flag; a
 * host that needs one edits the card's build command. The serve/ server's pip
 * requirements install into the system Python, and the hf CLI downloads the
 * .basalt model artifact. FFmpeg's shared libraries ride the profile for
 * video input (basaltFfmpeg.ts).
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltLinux
 */
import { SYSTEM_DEPS } from "../../systemDeps.js";
import { BASALT_FFMPEG } from "./basaltFfmpeg.js";
import { BASALT_PYTHON } from "./basaltPython.js";
export const BASALT_LINUX = {
    buildSteps: [
        // -DBASALT_MODELS=all: upstream's required configure option, documented in
        // this file's header. No -DCMAKE_CUDA_ARCHITECTURES: see the header note.
        'cmake -S {dir} -B {dir}/build -DCMAKE_BUILD_TYPE=Release -DBASALT_MODELS=all && cmake --build {dir}/build -j',
    ],
    // The CMake target sets RUNTIME_OUTPUT_DIRECTORY to the repo's bin/ folder,
    // so the basalt executable lands in bin/, not the CMake build/ tree.
    buildDir: 'bin',
    binary: 'basalt',
    // The local build is the engine's own CMake route: the CMake toolchain, the
    // C++20 compiler, the CUDA 13 toolkit (Blackwell-only), the serve/
    // server's pip requirements in the system Python, the hf CLI to download the
    // model, and git (the local build mode clones the engine repo before running
    // these steps).
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.compiler,
        SYSTEM_DEPS.cudaToolkit,
        // The serve/ server is Python; its pip requirements land in the system
        // Python the serve CLI falls back to, so the launch's health poll does not
        // time out on a missing module import.
        BASALT_PYTHON,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
        // The FFmpeg runtime libraries video input loads at run time. Required
        // only for video input; the card's `video` toggle gates only the config
        // rendering, and dep plans take no config input, so the dep always rides
        // the profile (Q3 ruling).
        BASALT_FFMPEG,
    ],
};
//# sourceMappingURL=basaltLinux.js.map
