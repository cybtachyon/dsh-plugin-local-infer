/**
 * Field is one form-model field: the control its control kind names
 * (checkbox, dropdown, slider plus number, the chat-template combo, or a
 * free-text input), the field label, the disabled reason, the help row, and
 * the inline warnings anchored to the field. The combo field (the chat
 * template) renders its own labeled rows, so it skips the outer label.
 *
 * It was the card's renderField function; it renders as a JSX element,
 * never a function call: a call would run NumberField's and
 * ChatTemplateField's hooks in the caller's hook context, and the caller's
 * hook count would vary with the field list (a re-price that changes the
 * form model then throws the hook-order invariants 308/310).
 * @module dsh-plugin-local-infer/client/render/02-components/Field
 */
import type { ReactNode } from 'react';
import type { FormFieldModel, WarningModel } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
/** The field-edit callback the form fields run: one config key to a value. */
export type OnValue = (key: string, value: unknown) => void;
export interface FieldProps {
    field: FormFieldModel;
    onValue: OnValue;
    inlineWarnings: WarningModel[];
    help: boolean;
    t: TextTable;
}
/**
 * Field draws one form-model field row plus its help row and anchored
 * warnings.
 */
export declare function Field(props: FieldProps): ReactNode;
//# sourceMappingURL=Field.d.ts.map
