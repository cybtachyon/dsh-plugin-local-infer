/**
 * The per-engine dep plans, keyed by engine id. Every per-mode dep selection
 * has one home in the engine's own OS profile files under engines/: the local
 * source build in `deps`, the docker deploy in `dockerDeps`, the prebuilt
 * binary install in `binaryDeps`. This module only derives the plan shape the
 * service resolves from those profiles, so adding an engine is a data edit in
 * its profile files and never an edit here.
 *
 * The shared SystemDep install command catalog (the named host deps every
 * profile composes) lives in systemDeps.ts; it is re-exported here so the
 * catalog keeps its public home in this module.
 * @module dsh-plugin-local-infer/providers/deps
 */
import type { EngineDepPlan, SystemDep } from 'dsh-plugin-local-infer/core';
export { SYSTEM_DEPS } from './systemDeps.ts';
/**
 * DepMode is one build mode whose host deps an engine OS profile can declare:
 * the local source build, the docker deploy, or the prebuilt-binary install.
 */
export type DepMode = 'local' | 'docker' | 'binary';
/**
 * engineModeDeps reads the host deps one build mode needs on an OS, from the
 * engine OS profile's field for that mode. A Windows host reads the engine's
 * Windows profile (the winget route); every other host reads the shared Linux
 * profile, so a macOS host gets the Linux list. A profile that declares no
 * list for the mode reads as the empty list: registration accepts an engine
 * that names its deps nowhere.
 */
export declare function engineModeDeps(engineId: string, mode: DepMode, os: 'linux' | 'windows' | 'macos'): readonly SystemDep[];
/**
 * engineLocalDeps reads the host build deps an engine's local build needs on
 * an OS, from the engine OS profile's deps (the single home for the
 * per-platform toolchain). A Windows host reads the Windows profile (the
 * winget/MSVC route); every other host reads the shared Linux profile, so a
 * macOS host gets the Linux toolchain list.
 */
export declare function engineLocalDeps(engineId: string, os: 'linux' | 'windows' | 'macos'): readonly SystemDep[];
/**
 * The per-engine dep plans, keyed by engine id. The map names engines, not
 * deps: every list is derived from the engine's OS profiles by engineDepPlan,
 * so the apt/dnf/pacman/brew route, the winget/MSVC route, the container
 * runtime list, and the binary install list each have their single home in the
 * engine's profile files.
 */
export declare const ENGINE_DEP_PLANS: Record<string, EngineDepPlan>;
//# sourceMappingURL=deps.d.ts.map
