/**
 * UnsureBanner is the card-top warning the summary shows when no provider is
 * confirmed running but one reads as unsure: the message plus the read-only
 * kill commands for the engine processes the detector saw holding VRAM. No
 * banner data, no render.
 * @module dsh-plugin-local-infer/client/render/02-components/UnsureBanner
 */
import type { ReactNode } from 'react';
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui';
export interface UnsureBannerProps {
    banner: LocalInferSummary['unsureBanner'];
}
/** UnsureBanner renders the message-plus-kill-commands banner. */
export declare function UnsureBanner(props: UnsureBannerProps): ReactNode;
//# sourceMappingURL=UnsureBanner.d.ts.map
