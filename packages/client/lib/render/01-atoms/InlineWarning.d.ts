/**
 * The InlineWarning atom: the per-field warning line drawn under the form
 * field its guideline anchored to, painted in the same tone contract as the
 * banner. One element per warning; the owner carries the list key.
 * @module dsh-plugin-local-infer/client/render/01-atoms/InlineWarning
 */
import type { CSSProperties, ReactNode } from 'react';
import type { WarningModel, WarningTone } from 'dsh-plugin-local-infer/ui';
export declare function INLINE_WARNING_STYLE(tone: WarningTone): CSSProperties;
export interface InlineWarningProps {
    warning: WarningModel;
}
/** InlineWarning renders one anchored guideline warning line. */
export declare function InlineWarning(props: InlineWarningProps): ReactNode;
//# sourceMappingURL=InlineWarning.d.ts.map
