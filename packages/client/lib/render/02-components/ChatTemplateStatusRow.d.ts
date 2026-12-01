/**
 * The chat-template status row: the absent-template hint that shows while
 * the selected template is missing from the model directory. With the hf
 * CLI detected it names the download command and offers the Download
 * button (the useChatTemplateAutoDownload effect fires that download
 * first); without the CLI it shows the command as copyable text, the same
 * command the System dependencies box carries. A present template renders
 * nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateStatusRow
 */
import type { ReactNode } from 'react';
import type { ChatTemplateStatusModel } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
import type { ActionState } from '../../store/types.ts';
export interface ChatTemplateStatusRowProps {
    status: ChatTemplateStatusModel;
    cell: ActionState;
    onDownload: () => void;
    t: TextTable;
}
/**
 * ChatTemplateStatusRow renders the absent-template hint. It shows while
 * the selected template is missing from the model directory: with the hf
 * CLI detected it names the download command and offers the Download
 * button (the auto-download effect fires it first); without the CLI it
 * shows the command as copyable text, the same command the System
 * dependencies box carries. A present template renders nothing.
 */
export declare function ChatTemplateStatusRow(props: ChatTemplateStatusRowProps): ReactNode;
//# sourceMappingURL=ChatTemplateStatusRow.d.ts.map
