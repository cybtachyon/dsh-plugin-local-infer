/**
 * The Infernix shared Linux build profile. Every Linux distro (Arch, Debian,
 * Fedora) builds Infernix through the engine's own cmake preset: configure the
 * release preset, then build into the `build` directory, which is where the
 * `infernix-serve` binary lands. The distro profiles reuse this profile, so a
 * distro carries no build steps of its own.
 * @module dsh-plugin-local-infer/providers/engines/infernix/infernixLinux
 */
import type { EngineOsProfile } from '../engineOs.ts';
export declare const INFERNIX_LINUX: EngineOsProfile;
//# sourceMappingURL=infernixLinux.d.ts.map
