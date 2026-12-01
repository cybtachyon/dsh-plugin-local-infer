/**
 * The StateDot atom: the guarded DSH StateDot renderer, drawing the seed
 * StateDot when the host provides the primitives and the card's colored glyph
 * it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the glyph span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/StateDot
 */
import type { ReactNode } from 'react';
export type StateDotState = 'done' | 'warning' | 'error' | 'ongoing' | 'idle';
export declare function renderStateDot(state: StateDotState): ReactNode;
//# sourceMappingURL=StateDot.d.ts.map
