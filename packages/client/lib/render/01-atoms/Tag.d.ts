/**
 * The Tag atom: the guarded DSH Tag renderer, drawing the seed Tag (a rounded
 * semantic pill) when the host provides the primitives and the card's tone-
 * tinted native pill otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Tag
 */
import type { ReactNode } from 'react';
import type { StepTone } from '../../store/progress.ts';
export declare function renderTag(tone: StepTone, children: ReactNode): ReactNode;
//# sourceMappingURL=Tag.d.ts.map
