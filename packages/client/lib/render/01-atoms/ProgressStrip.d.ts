/**
 * The ProgressStrip atom: the guarded progress renderer the 'getting' control
 * draws, taking the seed Progress when the host provides one and the native
 * track-and-fill divs on the --dsw tokens otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time. The
 * current primitives package exports no Progress component, so that guard
 * stays a fallback for a future seed and the native strip is what renders
 * today.
 * @module dsh-plugin-local-infer/client/render/01-atoms/ProgressStrip
 */
import type { CSSProperties, ReactNode } from 'react';
import type { GetProgressState } from '../../store/progress.ts';
export declare const PROGRESS_STRIP_TRACK: CSSProperties;
export declare function clampPercent(percent: number): number;
export declare function progressStripFillStyle(percent: number): CSSProperties;
export declare function renderProgressStrip(progress: GetProgressState | null | undefined): ReactNode;
//# sourceMappingURL=ProgressStrip.d.ts.map
