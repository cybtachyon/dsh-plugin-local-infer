/**
 * The Pill atom: the guarded DSH Pill renderer, drawing the seed Pill (a
 * compact rounded label) when the host provides the primitives and the card's
 * native pill button otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native button renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Pill
 */
import type { ReactNode } from 'react';
export declare function renderPill(label: string, pillProps: Record<string, unknown>): ReactNode;
//# sourceMappingURL=Pill.d.ts.map
