/**
 * The composer's per-chat Orchestrator-mode control: the compact drop-down
 * a chat composer seats beside the permission control, showing and picking
 * where this chat's orchestration artifacts go (or None, which injects no
 * Orchestrator prompt at all).
 *
 * One chat's view travels through GET /local-infer/orchestrator/session-mode
 * and its pick back through POST /local-infer/orchestrator/session-mode/save,
 * both keyed by the slot's own `sessionId` prop, so every value shown is this
 * chat's: a chat that has never picked shows the mode selected in the plug-in
 * settings, and one chat's pick never reaches another. The host payload
 * already answers whether anything is injected, so the trigger's quiet state
 * reads that answer instead of deriving one. The seat rides the orchestrator
 * route probe (the mount is TASK-010), which answers exactly when the
 * component is enabled.
 * @module dsh-plugin-local-infer/client/render/03-layouts/OrchestrationModeControl
 */
import type { ReactNode } from 'react';
import { type LocaleRef } from '../locale.ts';
/** The props the composer slot hands this control. */
export interface OrchestrationModeControlProps {
    sessionId?: string | undefined;
}
/**
 * orchestrationModeControl builds the composer control component. It has the
 * same (react, localeRef) factory shape as card() and orchestratorCard(), so
 * the bootstrap resolves the runtime externals once per mount path and hands
 * them in the same way; the primitives come from the seam and the locale from
 * localeStores, exactly as the other two layouts do.
 */
export declare function orchestrationModeControl(_react: unknown, localeRef: LocaleRef): (props: OrchestrationModeControlProps) => ReactNode;
//# sourceMappingURL=OrchestrationModeControl.d.ts.map
