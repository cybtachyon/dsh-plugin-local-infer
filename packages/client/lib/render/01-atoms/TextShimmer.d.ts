/**
 * The TextShimmer atom: the guarded DSH TextShimmer renderer, drawing the seed
 * TextShimmer (a label with a sweeping highlight) when the host provides the
 * primitives and the card's CSS shimmer span otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native span renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextShimmer
 */
import type { ReactNode } from 'react';
export declare function renderTextShimmer(children: ReactNode): ReactNode;
//# sourceMappingURL=TextShimmer.d.ts.map
