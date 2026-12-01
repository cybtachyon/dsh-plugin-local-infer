/**
 * LifecycleControl is the title-bar Launch/Stop control: it renders the
 * lifecycle spec deriveLifecycleControl derived, as a JSX element so the
 * card's hook order never varies with the phase (the invariant that keeps a
 * re-price from throwing React's hook checks).
 * @module dsh-plugin-local-infer/client/render/02-components/LifecycleControl
 */
import type { ReactNode } from 'react';
import { type LifecycleControl } from '../../store/derive.ts';
export interface LifecycleControlProps {
    control: LifecycleControl;
    onControlClick: () => void;
    onCancel: () => void;
    cancelLabel: string;
}
/** LifecycleControl renders one title-bar control for its lifecycle spec. */
export declare function LifecycleControl(props: LifecycleControlProps): ReactNode;
//# sourceMappingURL=LifecycleControl.d.ts.map
