/**
 * The card's legacy style shim: CARD_STYLE is all that remains, and it stays
 * here until the layout-tier task moves it to its owner. The shared design-
 * token vocabulary and the styles two or more renderers read live in
 * render/00-global/tokens.ts, which this module draws from. The banner and
 * footer constants left for the components that read them
 * (render/02-components/VerdictBanner, GuidelineBanner, and Footer).
 *
 * Every value reads a --dsw-* design token with a legacy fallback, so the
 * card sits in the page with the host's own controls and the bundle keeps
 * rendering on a host without the token family. The constants are plain
 * data (the react and ui imports are type-only and erased at bundle time),
 * so the artifact stays free of a third platform require.
 * @module dsh-plugin-local-infer/client/styles
 */
import type { CSSProperties } from 'react';
export declare const CARD_STYLE: CSSProperties;
//# sourceMappingURL=styles.d.ts.map
