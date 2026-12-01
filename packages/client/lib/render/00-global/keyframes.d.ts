/**
 * The global CSS keyframes: the @keyframes text the card injects once,
 * through the Keyframes element a layout renders at its root. Both
 * animations are read by more than one atom (the Throbber's border spin,
 * the TextShimmer's background sweep), so they are broadly-applied CSS
 * owned by the global tier, not by any single atom.
 *
 * The keyframe names are the contract with the atoms: an atom's
 * `animation:` string resolves them by name, so a rename here must rename
 * there in the same change.
 *
 * The import of the react seam (settled in the TASK-004 review) is not an
 * upward tier import: the seams sit outside the numbered tiers so any tier,
 * this one included, renders through them (Questionnaire Q6). Keeping the
 * element beside the CSS it carries is what lets a layout render
 * <Keyframes /> without ever writing a <style>.
 * @module dsh-plugin-local-infer/client/render/00-global/keyframes
 */
import type { ReactNode } from 'react';
export declare const KEYFRAMES_CSS: string;
export declare function Keyframes(): ReactNode;
//# sourceMappingURL=keyframes.d.ts.map
