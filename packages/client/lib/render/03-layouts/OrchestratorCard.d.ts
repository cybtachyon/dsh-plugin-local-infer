/**
 * The Orchestrator card: the prompt editor the orchestrator component's
 * configuration page renders.
 *
 * The card owns its own small state (no card store): it loads the model from
 * GET /local-infer/orchestrator on mount, binds the textarea, the
 * orchestration-dir drop-down, and the override field to their local edits
 * (each reads the model until its first keystroke), and posts the whole
 * state to POST /local-infer/orchestrator/save. The save route answers with
 * the fresh model, so the card re-reads every field from one response. An
 * empty saved prompt clears the override back to the shipped prompt.md
 * default (the route's rule), which is what the note under the field says.
 *
 * The bootstrap (plugin.ts) mounts this card only when the orchestrator
 * route exists, which is exactly when the component is enabled; the slot
 * host renders the component with its own props (view, form), which this
 * card ignores: the prompt persists through the orchestrator's own routes,
 * not the host form.
 * @module dsh-plugin-local-infer/client/render/03-layouts/OrchestratorCard
 */
import type { ReactNode } from 'react';
import { type LocaleRef } from '../locale.ts';
/**
 * orchestratorCard builds the Orchestrator card component. It has the same
 * (react, localeRef) factory shape as the main card(), so the bootstrap
 * resolves the runtime externals once per mount path and hands them in the
 * same way. The Save row is the shared Footer (no discard driver: this
 * card has no stored draft to roll back, the save route answers with the
 * fresh model) and the settled save note is the shared StatusNote.
 */
export declare function orchestratorCard(_react: unknown, localeRef: LocaleRef): () => ReactNode;
//# sourceMappingURL=OrchestratorCard.d.ts.map
