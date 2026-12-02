/**
 * The chat-template control: the preset dropdown (the shipped presets plus
 * a "Custom" entry) and the "Custom Chat template" text field that shows
 * while the preset is Custom. The single config value (the effective
 * --chat-template) is derived: a known preset value selects that preset, a
 * non-preset value selects Custom, and an empty value selects the blank
 * row. The local custom-mode flag keeps the text field open after a Custom
 * selection even while the value is still empty, so a fresh selection is
 * ready to type.
 *
 * The related pieces sit in sibling files: the absent-template hint is
 * ./ChatTemplateStatusRow.tsx and the auto-download effect is
 * ./useChatTemplateAutoDownload.ts. Everything is defined at module level,
 * not inside a render function, so React keeps one hook state per field
 * instead of remounting on every render.
 * @module dsh-plugin-local-infer/client/render/02-components/ChatTemplateField
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export interface ChatTemplateFieldField {
    key: string;
    value: string | null | undefined;
    disabled?: boolean;
}
export interface ChatTemplateOption {
    value: string;
    label: string;
    note?: string;
}
export interface ChatTemplateFieldControl {
    options?: readonly ChatTemplateOption[];
}
export interface ChatTemplateFieldProps {
    field: ChatTemplateFieldField;
    control: ChatTemplateFieldControl;
    onValue: (key: string, value: string | undefined) => void;
    t: TextTable;
}
/**
 * ChatTemplateField renders the preset select and the custom text row. The
 * preset select draws through the Select atom (the DSH Menu pill, or the
 * native select a host without the seed keeps); the custom row draws
 * through the TextInput atom, the user typing a local path or an HF repo
 * reference into it.
 */
export declare function ChatTemplateField(props: ChatTemplateFieldProps): ReactNode;
//# sourceMappingURL=ChatTemplateField.d.ts.map
