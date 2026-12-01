/**
 * The ProcessButton atom: the reusable stateful process button, the
 * Disable/Throbber/Reset lifecycle every process control (Get, Launch,
 * Stop, Run, Download) shares, composed from the Button and Throbber
 * atoms.
 *
 * While the process is in flight (busy) it reads as a disabled control with
 * the spinner and the in-progress label; when it settles the caller flips
 * busy back to false and the control resets to the idle action button. A
 * host without the seed keeps the native fallback through renderButton.
 * @module dsh-plugin-local-infer/client/render/01-atoms/ProcessButton
 */
import type { ReactNode } from 'react';
import { type ButtonVariant } from './Button.tsx';
export interface ProcessButtonProps {
    busy?: boolean | undefined;
    label: string;
    busyLabel: string;
    variant?: ButtonVariant | undefined;
    onClick?: (() => void) | undefined;
    disabled?: boolean | undefined;
}
/**
 * ProcessButton renders one process control: while busy, the disabled
 * throbber carrying the in-progress label; otherwise the idle action
 * button in the variant the caller names.
 */
export declare function ProcessButton(props: ProcessButtonProps): ReactNode;
//# sourceMappingURL=ProcessButton.d.ts.map
