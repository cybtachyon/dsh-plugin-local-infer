/**
 * MeasureHint is the not-measured hint line under the meter: it reads while
 * the meter is unpriced, the model scan found models to price against, and
 * the draft names no selected model (the three-part gate the card drew
 * inline). With a model picked, or a priced meter, the estimate needs no
 * advice and the line renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/MeasureHint
 */
import type { ReactNode } from 'react';
import type { MeterModel } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
export interface MeasureHintProps {
    source: MeterModel['source'];
    hasModels: boolean;
    hasModel: boolean;
    t: TextTable;
}
/** MeasureHint renders the pick-a-model hint under an unpriced meter. */
export declare function MeasureHint(props: MeasureHintProps): ReactNode;
//# sourceMappingURL=MeasureHint.d.ts.map
