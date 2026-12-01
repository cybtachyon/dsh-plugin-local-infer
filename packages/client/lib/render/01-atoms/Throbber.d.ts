/**
 * The Throbber atom: the guarded loading-indicator renderer, drawing the seed
 * StateDot ongoing spinner when the host provides the primitives and a CSS
 * border-spin otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error. The fallback's `animation:` string
 * resolves the dsh-local-infer-spin keyframe that the global Keyframes element
 * (../00-global/keyframes.ts) injects.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Throbber
 */
import type { ReactNode } from 'react';
export declare function renderThrobber(): ReactNode;
//# sourceMappingURL=Throbber.d.ts.map
