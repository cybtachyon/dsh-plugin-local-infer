/**
 * FormSections draws the server form model: each section's group header and
 * its fields, every field bound to the local draft (a typed keystroke shows
 * in the input immediately; the server value only surfaces after the
 * debounced re-price settles), with the engine's no-parameter fallback
 * line. Field is rendered as a JSX element, never a function call, so a
 * re-price that changes the field list cannot vary the enclosing tree's
 * hook count (the hook-order invariants 308/310).
 * @module dsh-plugin-local-infer/client/render/02-components/FormSections
 */
import type { ReactNode } from 'react';
import type { FormModel, WarningModel } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
import type { CardDraft } from '../../store/types.ts';
import { type OnValue } from './Field.tsx';
export interface FormSectionsProps {
    formModel: FormModel;
    currentDraft: CardDraft;
    onValue: OnValue;
    inlineWarnings: Record<string, WarningModel[]>;
    help: boolean;
    t: TextTable;
}
/**
 * FormSections renders the form model's sections, or the no-parameters
 * line when the engine declares none.
 */
export declare function FormSections(props: FormSectionsProps): ReactNode;
//# sourceMappingURL=FormSections.d.ts.map
