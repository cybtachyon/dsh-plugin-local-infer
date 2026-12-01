/**
 * VerdictBanner is the VRAM verdict block: the over or tight estimate's
 * detail sentence under the meter. Any other verdict status (fits,
 * not-measured) renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/VerdictBanner
 */
import type { CSSProperties, ReactNode } from 'react';
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
export declare function BANNER_STYLE(status: string): CSSProperties;
export interface VerdictBannerProps {
    verdict: LocalInferSummary['verdict'] | null | undefined;
    t: TextTable;
}
/** VerdictBanner renders the over or tight verdict sentence. */
export declare function VerdictBanner(props: VerdictBannerProps): ReactNode;
//# sourceMappingURL=VerdictBanner.d.ts.map
