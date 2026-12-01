/**
 * The NInfer shared Linux build profile. Every Linux distro (Arch, Debian,
 * Fedora) builds NInfer through this one route: cmake with the Ninja generator
 * into the `build` directory, which is where the `ninfer-serve` binary lands.
 * The distro profiles reuse this profile, so a distro carries no build steps of
 * its own.
 * @module dsh-plugin-local-infer/providers/engines/ninfer/ninferLinux
 */
import type { EngineOsProfile } from '../engineOs.ts';
export declare const NINFER_LINUX: EngineOsProfile;
//# sourceMappingURL=ninferLinux.d.ts.map
