/**
 * The NInfer Windows build profile. The Windows route is the ninfer-all fork's
 * vcpkg build: the manifest pulls the dev libraries, then the engine's own
 * build-native.bat configures and builds. The step cds into the checkout first
 * (the {dir} placeholder), because vcpkg install and the relative script path
 * both resolve against the checkout root.
 *
 * The build leaves the engine binary in the Windows build tree, not the Linux
 * build directory: the vcpkg route writes ninfer-serve.exe into
 * build-windows\apps\Release, so the launch step reads the binary from that
 * directory, not from the shared Linux build directory. The launch binary is
 * the path relative to the checkout root (the engine directory the spawn runs
 * in), so the spawn resolves it against the default or override engine dir.
 * @module dsh-plugin-local-infer/providers/engines/ninfer/ninferWindows
 */
import { join } from 'node:path';
import { SYSTEM_DEPS } from "../../systemDeps.js";
export const NINFER_WINDOWS = {
    buildSteps: [
        '$env:PATH="C:\\Program Files\\Microsoft Visual Studio\\18\\Community\\VC\\vcpkg;$env:PATH"; $env:NINFER_VCPKG_ROOT="C:\\Program Files\\Microsoft Visual Studio\\18\\Community\\VC\\vcpkg"; cd {dir} && vcpkg install && .\\scripts\\build-native.bat configure && .\\scripts\\build-native.bat build && .\\scripts\\build-native.bat build',
    ],
    // The vcpkg build-native route writes the Release binary into the Windows
    // build tree, not the Linux build directory the shared route uses. The
    // separators are forward slashes (valid on every platform) so the directory
    // joins cross-platform; the host's path module normalizes them on use.
    buildDir: 'build-windows/apps/Release',
    binary: 'ninfer-serve.exe',
    // pwsh.exe (PowerShell 7+) is the modern shell the vcpkg build tooling
    // expects; the legacy powershell.exe (Windows PowerShell 5.1) lacks it.
    shell: 'pwsh.exe',
    // The Windows local build is the vcpkg route: the winget toolchain (CMake,
    // Ninja, the MSVC compiler, the CUDA toolkit) plus the hf CLI and git. The
    // vcpkg manifest pulls the ffmpeg and curl dev libraries, so the Linux
    // pkg-config/ffmpeg/curl deps do not ride the Windows list.
    deps: [
        SYSTEM_DEPS.cmake,
        SYSTEM_DEPS.ninja,
        SYSTEM_DEPS.visualStudio,
        SYSTEM_DEPS.cudaToolkit,
        SYSTEM_DEPS.hfCli,
        SYSTEM_DEPS.git,
    ],
    // The Windows container route exists on its own profile object: the same
    // docker, GPU toolkit, and hf CLI list as the Linux profile.
    dockerDeps: [SYSTEM_DEPS.docker, SYSTEM_DEPS.nvidiaContainerToolkit, SYSTEM_DEPS.hfCli],
};
/**
 * ninferWindowsBinary returns the NInfer launch binary on Windows: the path
 * relative to the checkout root (the engine directory the spawn runs in) where
 * the vcpkg build-native route writes the Release binary,
 * `build-windows/apps/Release/ninfer-serve.exe`. The directory and the .exe
 * name both come from the Windows profile, so the build tree and the spelling
 * have one home. `join` keeps the result cross-platform: the host's path module
 * normalizes the separators, so the spawn resolves it on Windows, Linux, and
 * macOS alike.
 */
export function ninferWindowsBinary() {
    const binary = NINFER_WINDOWS.binary ?? 'ninfer-serve.exe';
    const buildDir = NINFER_WINDOWS.buildDir;
    return buildDir !== undefined ? join(buildDir, binary) : binary;
}
//# sourceMappingURL=ninferWindows.js.map
