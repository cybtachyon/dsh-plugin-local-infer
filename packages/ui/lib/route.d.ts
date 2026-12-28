/**
 * The webServer routes the Web card talks to. GET /local-infer/summary
 * returns the engine list, the detected hardware, the form model for the
 * selected engine, the VRAM meter model for the current config, the default
 * model list and the model status (presence, hf CLI, download command) the
 * banner and inline red warnings render from; POST /local-infer/save persists
 * the config; POST /local-infer/download runs the hf CLI download for a
 * default model; POST /local-infer/launch and /local-infer/stop drive the
 * engine lifecycle; and POST /local-infer/register and /local-infer/
 * unregister publish the engine as a DSH model through the settings seam.
 * The values live in
 * ~/.dsh/local-infer/config.json, shared with the CLI, so the browser never
 * sees a secret it did not store. The routes are held by an effect, so they
 * go when the plugin does.
 *
 * The HTTP plumbing every route builds on (RouteError, RouteResponder, and
 * defineRoute, the template that guards the method (405), reads the bounded
 * body (413), and maps the handler's answer to a status) lives in the
 * dependency-free core module `../../core/lib/http-route.js`, shared with the
 * orchestrator package. This module re-exports it for the route files under
 * ./routes/ and the ops modules, and holds registerLocalInferRoute, the
 * wiring of those routes onto the web server. The request parsing lives in
 * ./request.ts, the stored-config persistence in ./config.ts, the view
 * models in ./viewmodels/, the operations in ./ops/, and each route
 * definition in its own file under ./routes/.
 * @module dsh-plugin-local-infer/ui/route
 */
import type { Context } from '@deepseek-ai/cordis';
import type { LifecycleHost } from 'dsh-plugin-local-infer/core';
import type { LocalInferService } from 'dsh-plugin-local-infer/service';
import type { HttpRoute } from '../../core/lib/http-route.js';
export { MAX_BODY_BYTES, RouteError, RouteResponder, defineRoute, } from '../../core/lib/http-route.js';
export type { IncomingLike, OutgoingLike, RouteInput, RouteSpec, WebAuthPolicy, } from '../../core/lib/http-route.js';
/**
 * LocalInferRoute is one webServer route definition the register step holds
 * by an effect. It is the core HttpRoute record the route files build
 * through defineRoute; the name is kept for the register step and the route
 * files.
 */
export type LocalInferRoute = HttpRoute;
/**
 * The webServer service is dsh-specific and absent from the cordis Context
 * type, so the route narrows the scoped context to the two members it needs.
 */
export interface WebServerService {
    register(route: LocalInferRoute): () => void;
}
/**
 * registerLocalInferRoute registers the summary, save, provider-delete, deps,
 * install, download, chat-template, get, launch, stop, logs, register, and
 * unregister routes on the web server and holds them by an effect, so a
 * bundle switch off removes them before the next switch on re-registers. The
 * scoped context carries the webServer; the localInfer service is passed in
 * because the scope only injects what it names. The optional getHost is the
 * lifecycle host the Get route's git and build steps run through, and the
 * optional launchHost the launch route's Get steps run through; both default
 * to the node host, and a test injects a stub so the routes never clone a
 * real repo in CI.
 */
export declare function registerLocalInferRoute(scope: Context & {
    webServer: WebServerService;
}, localInfer: LocalInferService, getHost?: LifecycleHost, launchHost?: LifecycleHost): void;
//# sourceMappingURL=route.d.ts.map
