/**
 * RegisterRow is the register block under the form: the Register button (the
 * dirty gate keeps it disabled until Save, the help row explains the gate),
 * the agent-default checkbox, and the Unregister button while the model is
 * registered; the register cell's detail line closes the block.
 * @module dsh-plugin-local-infer/client/render/02-components/RegisterRow
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
import type { ActionState } from '../../store/types.ts';
export interface RegisterRowProps {
    registerCell: ActionState;
    unregisterCell: ActionState;
    dirty: boolean;
    help: boolean;
    agentDefault: boolean;
    registered: boolean;
    onRegister: () => void;
    onUnregister: () => void;
    onAgentDefaultChange: (next: boolean) => void;
    t: TextTable;
}
/** RegisterRow renders the register, agent-default, and unregister row. */
export declare function RegisterRow(props: RegisterRowProps): ReactNode;
//# sourceMappingURL=RegisterRow.d.ts.map
