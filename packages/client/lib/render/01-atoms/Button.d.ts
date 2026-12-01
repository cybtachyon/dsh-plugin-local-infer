/**
 * The Button atom: the guarded DSH Button renderer, drawing the seed Button
 * when the host provides the primitives and the card's inline button it
 * replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so
 * a missing seed is a fallback, not an error: the ref stays null and the
 * native button renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Button
 */
import type { ReactNode } from 'react';
export type ButtonVariant = 'primary' | 'ghost';
export declare function renderButton(variant: ButtonVariant | undefined, buttonProps: Record<string, unknown>, children: unknown): ReactNode;
//# sourceMappingURL=Button.d.ts.map
