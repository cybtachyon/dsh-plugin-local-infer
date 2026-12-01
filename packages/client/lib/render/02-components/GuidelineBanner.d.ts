/**
 * GuidelineBanner is the fired-guideline summary banner: the count line
 * (one or many guidelines fired) over the fired rules' messages, painted
 * with the tone of the worst level the warning model carries. A hidden
 * banner renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/GuidelineBanner
 */
import type { CSSProperties, ReactNode } from 'react';
import type { WarningBannerModel, WarningTone } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
export declare function WARNING_BANNER_STYLE(tone: WarningTone): CSSProperties;
export interface GuidelineBannerProps {
    banner: WarningBannerModel | null | undefined;
    t: TextTable;
}
/** GuidelineBanner renders the fired-guideline count and messages. */
export declare function GuidelineBanner(props: GuidelineBannerProps): ReactNode;
//# sourceMappingURL=GuidelineBanner.d.ts.map
