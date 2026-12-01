/**
 * The Infernix Windows build profile. Infernix builds through the engine's own
 * cmake preset on every platform, so the Windows host reads the same preset
 * route as Linux; the published release zip ships the server and its DLLs, so
 * the binary is the .exe.
 * @module dsh-plugin-local-infer/providers/engines/infernix/infernixWindows
 */
import type { EngineOsProfile } from '../engineOs.ts';
export declare const INFERNIX_WINDOWS: EngineOsProfile;
//# sourceMappingURL=infernixWindows.d.ts.map
