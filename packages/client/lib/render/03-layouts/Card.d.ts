/**
 * The card composer: the browser card's single source of truth binding plus
 * the panel layout. It calls useCardStore (the only component that does),
 * renders every panel from the store snapshot, and wires every server
 * mutation through a performAction driver. The title-bar Launch/Stop control
 * renders from deriveLifecycleControl (the single lifecycle derivation), and
 * the debounced re-price (300 ms) is the only field-edit side effect.
 *
 * The card is a thin composer: the panels (the provider list, the deps panel,
 * the logs pane, the meter, the custom-args table, the chat-template field)
 * are their own components that take the store as a prop, and the form
 * building blocks (the field renderer Field, its section wrapper
 * FormSections, the selector row LabeledSelect, the free-text rows, the
 * status lines) plus the header, banners, control row, register row, and
 * footer are components that take values and callbacks, never the store.
 * Every panel and field renders as a JSX element, never as a function
 * call: a call would run the component's hooks in the card's own hook
 * context, and the card's hook count would vary with the form model (a
 * re-price that changes the field list then throws the hook-order invariants
 * 308/310). The card owns the store
 * binding, the field-edit callbacks (the draft edits and the debounced
 * re-price), and the action wiring (the save, discard, register, unregister,
 * launch, stop, download, and chat-template drivers). The card frame style
 * (CARD_STYLE) is declared here, in the layout tier; the Orchestrator card
 * reads it from this module.
 * @module dsh-plugin-local-infer/client/render/03-layouts/Card
 */
import type { CSSProperties, ReactNode } from 'react';
import { type PrimitivesModule } from '../primitives-seam.ts';
import { type LocaleRef } from '../locale.ts';
export declare const CARD_STYLE: CSSProperties;
/**
 * card builds the browser card component factory. It has the same
 * (react, localeRef, primitives) shape as the placeholder the bootstrap used,
 * so plugin.ts swaps it in 1:1. The returned component calls useCardStore
 * (the only component that does), renders every panel from the store
 * snapshot, and wires every server mutation through a performAction driver.
 */
export declare function card(_react: unknown, localeRef: LocaleRef, _primitives: PrimitivesModule | null): () => ReactNode;
//# sourceMappingURL=Card.d.ts.map
