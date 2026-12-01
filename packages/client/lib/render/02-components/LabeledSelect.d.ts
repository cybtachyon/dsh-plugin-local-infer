/**
 * LabeledSelect is the label-plus-select-plus-help form row the Engine,
 * Model, and Build mode rows repeat: the LABEL_STYLE label, the Select
 * atom's pill, and the HelpRow that shows while the help toggle is on. The
 * row shape has one home here; the caller prices the items, the selected
 * pill label (each row has its own fallback copy), and the onSelect driver,
 * so the card keeps owning the store binding.
 * @module dsh-plugin-local-infer/client/render/02-components/LabeledSelect
 */
import type { ReactNode } from 'react';
import type { SelectItem } from '../01-atoms/SelectPill.tsx';
export interface LabeledSelectProps {
    label: string;
    selectedLabel: string;
    items: SelectItem[];
    value: string;
    onSelect: (id: string) => void;
    help: boolean;
    helpText: string;
}
/** LabeledSelect renders one label-plus-select-plus-help form row. */
export declare function LabeledSelect(props: LabeledSelectProps): ReactNode;
//# sourceMappingURL=LabeledSelect.d.ts.map
