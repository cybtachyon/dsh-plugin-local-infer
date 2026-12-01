/**
 * The TextInput atom: the free-text input a text or picker field draws. The
 * field-token INPUT_STYLE plus the disabled opacity live here. The browser
 * has no native directory picker, so the picker path is typed too.
 * @module dsh-plugin-local-infer/client/render/01-atoms/TextInput
 */
import type { ReactNode } from 'react';
export interface TextInputProps {
    value: string;
    id?: string | undefined;
    placeholder?: string | undefined;
    disabled?: boolean | undefined;
    onChange: (value: string) => void;
}
/** TextInput renders one free-text input and commits every keystroke. */
export declare function TextInput(props: TextInputProps): ReactNode;
//# sourceMappingURL=TextInput.d.ts.map
