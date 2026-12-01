/**
 * ModelStatusRow is the absent-model status block under the model rows:
 * with the hf CLI detected it names the download command beside the
 * Download button (the store's download cell drives the busy read); without
 * the CLI it shows the install link. A present model, or a model the status
 * read model never named, renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ModelStatusRow
 */
import type { ReactNode } from 'react';
import type { LocalInferSummary } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
import type { ActionState } from '../../store/types.ts';
export interface ModelStatusRowProps {
    status: LocalInferSummary['modelStatus'];
    cell: ActionState;
    onDownload: () => void;
    t: TextTable;
}
/** ModelStatusRow renders the absent-model command-plus-download row. */
export declare function ModelStatusRow(props: ModelStatusRowProps): ReactNode;
//# sourceMappingURL=ModelStatusRow.d.ts.map
