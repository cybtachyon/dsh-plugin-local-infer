/**
 * The RangeInput atom: the native range strip a slider field draws beside
 * its number entry. The accent colour, the light-dark scheme, and the min
 * and step defaults live here; the range cap (the hardware-priced sliderMax
 * or the static max) is resolved by the field and handed in as `max`.
 * @module dsh-plugin-local-infer/client/render/01-atoms/RangeInput
 */
import type { ReactNode } from 'react';
export interface RangeInputProps {
    value?: number | undefined;
    min?: number | undefined;
    max: number;
    step?: number | undefined;
    disabled?: boolean;
    onChange: (value: number) => void;
}
/** RangeInput renders one slider strip and commits the dragged number. */
export declare function RangeInput(props: RangeInputProps): ReactNode;
//# sourceMappingURL=RangeInput.d.ts.map
