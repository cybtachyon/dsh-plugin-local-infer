/**
 * ModelDirectoryRow is the Model directory form row: the label, the
 * TextInput bound to the draft's modelDirectory override, and the help row.
 * An empty field means the derived default: the placeholder shows the
 * resolved directory the summary derives per read, so the effective path
 * stays visible without being stored as an override. The card keeps the
 * directory driver (the first-default model auto-fill).
 * @module dsh-plugin-local-infer/client/render/02-components/ModelDirectoryRow
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export interface ModelDirectoryRowProps {
    value: string;
    modelDirectory: unknown;
    onDirectory: (value: string) => void;
    help: boolean;
    t: TextTable;
}
/** ModelDirectoryRow renders the model-directory input row. */
export declare function ModelDirectoryRow(props: ModelDirectoryRowProps): ReactNode;
//# sourceMappingURL=ModelDirectoryRow.d.ts.map
