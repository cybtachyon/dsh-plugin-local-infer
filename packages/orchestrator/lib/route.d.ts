/**
 * The Orchestrator settings routes the Web card talks to: GET
 * /local-infer/orchestrator answers { prompt, defaultPrompt, saved,
 * orchestrationDirMode, orchestrationDirOverride, orchestrationDir } (the
 * effective prompt, the shipped prompt.md default, whether the store holds
 * a saved prompt override, and the artifact-location setting with the
 * directory it currently resolves to), and POST
 * /local-infer/orchestrator/save persists all three settings through one
 * config setter (an empty prompt clears the saved override back to the
 * default; an absent mode or override keeps what is stored) and answers with
 * the same payload. The prompt text the routes carry keeps its
 * {{orchestration-dir}} and {{orchestration-commit-rule}} tokens unexpanded:
 * the expansion happens only where the system-prompt section is assembled.
 * The per-chat session-mode routes add GET
 * /local-infer/orchestrator/session-mode (answers one chat's mode view for
 * the chat named by the required `session` query parameter) and POST
 * /local-infer/orchestrator/session-mode/save (persists one chat's pick and
 * answers the same payload). The save rides its own /save path rather than
 * the GET path: the webServer route table holds one handler per exact path,
 * so the two methods cannot share one seat. The routes are held by an
 * effect, so they go when the component does.
 *
 * The HTTP plumbing is the shared dependency-free template from
 * packages/core/src/http-route.ts (method guard 405, bounded body 413,
 * JSON answer). This package deliberately keeps no dependency on ui:
 * importing ui's route module would load its whole route graph (the
 * service, providers, and core packages) into a component that ships
 * disabled and must stay loadable headless. Core declares no dependencies,
 * so the template alone keeps this row headless-loadable.
 * @module dsh-plugin-local-infer/orchestrator/route
 */
import type { Context } from '@deepseek-ai/cordis';
import type { HttpRoute } from '../../core/lib/http-route.js';
export type { WebAuthPolicy } from '../../core/lib/http-route.js';
/**
 * OrchestratorRoute is one webServer route definition the register step holds
 * by an effect. It is the core HttpRoute record the route builders build
 * through defineRoute; the name is kept for the register step.
 */
export type OrchestratorRoute = HttpRoute;
/**
 * The webServer service is dsh-specific and absent from the cordis Context
 * type, so the route narrows the scoped context to the one member it needs
 * (same shape as the ui's WebServerService narrowing).
 */
export interface WebServerService {
    register(route: OrchestratorRoute): () => void;
}
export type { RouteInput, RouteSpec } from '../../core/lib/http-route.js';
/**
 * registerOrchestratorRoutes registers the settings GET and save routes
 * plus the session-mode GET and save routes on the web server and holds
 * them by an effect, so a component switch off removes them before the next
 * switch on re-registers. The scoped context carries the webServer.
 */
export declare function registerOrchestratorRoutes(scope: Context & {
    webServer: WebServerService;
}): void;
//# sourceMappingURL=route.d.ts.map
