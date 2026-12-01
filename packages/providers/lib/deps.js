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
import { engineOsProfile } from "./acquire.js";
export { SYSTEM_DEPS } from "./systemDeps.js";
/**
 * MODE_DEP_FIELDS selects the OS profile field that carries each mode's dep
 * list, so the mode-to-field mapping has one home shared by the seam and the
 * plan derivation. An OS profile that does not declare the mode reads as
 * undefined.
 */
const MODE_DEP_FIELDS = {
    local: (profile) => profile.deps,
    docker: (profile) => profile.dockerDeps,
    binary: (profile) => profile.binaryDeps,
};
/**
 * engineModeDeps reads the host deps one build mode needs on an OS, from the
 * engine OS profile's field for that mode. A Windows host reads the engine's
 * Windows profile (the winget route); every other host reads the shared Linux
 * profile, so a macOS host gets the Linux list. A profile that declares no
 * list for the mode reads as the empty list: registration accepts an engine
 * that names its deps nowhere.
 */
export function engineModeDeps(engineId, mode, os) {
    const profile = engineOsProfile(engineId, os);
    return profile === undefined ? [] : MODE_DEP_FIELDS[mode](profile) ?? [];
}
/**
 * engineLocalDeps reads the host build deps an engine's local build needs on
 * an OS, from the engine OS profile's deps (the single home for the
 * per-platform toolchain). A Windows host reads the Windows profile (the
 * winget/MSVC route); every other host reads the shared Linux profile, so a
 * macOS host gets the Linux toolchain list.
 */
export function engineLocalDeps(engineId, os) {
    return engineModeDeps(engineId, 'local', os);
}
/**
 * engineModePlan derives one mode's per-OS plan entry from the engine's linux
 * and windows profiles. No macos entry is written: a macOS host reads the
 * linux entry through the service's fallback.
 */
function engineModePlan(engineId, mode) {
    return {
        linux: engineModeDeps(engineId, mode, 'linux'),
        windows: engineModeDeps(engineId, mode, 'windows'),
    };
}
/**
 * modeDeclared reports whether either of an engine's OS profiles declares the
 * mode's dep list at all, which decides whether the optional binary key rides
 * the plan (an engine with no binary install path carries no binary entry).
 */
function modeDeclared(engineId, mode) {
    const readField = MODE_DEP_FIELDS[mode];
    return ['linux', 'windows'].some((os) => {
        const profile = engineOsProfile(engineId, os);
        return profile !== undefined && readField(profile) !== undefined;
    });
}
/**
 * engineDepPlan derives one engine's dep plan entirely from its OS profiles:
 * the docker and local entries always ride (each empty where nothing is
 * declared), and the binary entry rides only when a profile declares it.
 */
function engineDepPlan(engineId) {
    const plan = {
        docker: engineModePlan(engineId, 'docker'),
        local: engineModePlan(engineId, 'local'),
    };
    if (modeDeclared(engineId, 'binary'))
        plan.binary = engineModePlan(engineId, 'binary');
    return plan;
}
/**
 * The per-engine dep plans, keyed by engine id. The map names engines, not
 * deps: every list is derived from the engine's OS profiles by engineDepPlan,
 * so the apt/dnf/pacman/brew route, the winget/MSVC route, the container
 * runtime list, and the binary install list each have their single home in the
 * engine's profile files.
 */
export const ENGINE_DEP_PLANS = {
    ninfer: engineDepPlan('ninfer'),
    hyperqwen: engineDepPlan('hyperqwen'),
    llamacpp: engineDepPlan('llamacpp'),
    infernix: engineDepPlan('infernix'),
    strata: engineDepPlan('strata'),
    basalt: engineDepPlan('basalt'),
};
//# sourceMappingURL=deps.js.map
