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
 * The HTTP plumbing is a minimal local mirror of the ui package's defineRoute
 * template (method guard 405, bounded body 413, JSON answer). The ui package
 * does export its template, but this package deliberately keeps no dependency
 * on ui: importing ui's route module would load its whole route graph (the
 * service, providers, and core packages) into a component that ships disabled
 * and must stay loadable headless, so the shared shape is copied rather than
 * imported, and the two copies change together by hand. The stream helpers
 * the ui template carries are dropped; these routes only ever answer with
 * one JSON body.
 * @module dsh-plugin-local-infer/orchestrator/route
 */
import { defaultOrchestratorPrompt, describeModeDomain, getOrchestratorConfig, ORCHESTRATION_DIR_MODES, resolveOrchestrationDir, setOrchestratorSettings, } from './config.js';
import { getOrchestratorSessionMode, isOrchestrationInjected, ORCHESTRATION_NO_PICK, ORCHESTRATION_SESSION_MODE_MESSAGE, ORCHESTRATION_SESSION_MODES, resolveOrchestratorSessionMode, setOrchestratorSessionMode, withOrchestratorSessionMode, } from './session-mode.js';
/**
 * RouteError is a route failure that carries its own HTTP status, so a
 * handler can answer a validation rejection with its own code instead of the
 * spec's failStatus.
 */
class RouteError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.name = 'RouteError';
        this.status = status;
    }
}
/**
 * The request body size cap the save route enforces: a prompt is a few
 * kilobytes at most, so a body past 64 KiB is a client bug, not a prompt.
 * Deliberately mirrors the cap in packages/ui/src/route.ts (ui is not a
 * dependency here): one malformed client misbehaves the same on every
 * /local-infer route, so edit the two together.
 */
const MAX_BODY_BYTES = 64 * 1024;
/**
 * readJsonBody collects a bounded JSON request body: chunks up to the cap,
 * then parses. A body past the cap destroys the request and throws a 413
 * RouteError carrying the route's own message, so the answer names the route
 * that rejected the body.
 */
async function readJsonBody(req, tooLargeMessage) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
            req.destroy();
            throw new RouteError(413, tooLargeMessage);
        }
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
/** Writes one JSON answer (status head plus body) on the response. */
function writeJson(res, status, body) {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
}
/**
 * defineRoute is the local template both route specs build on: it copies the
 * spec's auth posture onto the route record (the webServer gates on it
 * before the handler runs), guards the method (405), reads the bounded body
 * (413, POST only), and maps the handler's answer to a status: a RouteError
 * carries its own status, any other failure answers with the spec's
 * failStatus.
 */
function defineRoute(spec) {
    return {
        name: spec.name,
        kind: 'exact',
        path: spec.path,
        auth: spec.auth,
        handler: async (req, res) => {
            if (req.method !== spec.method) {
                res.writeHead(405).end();
                return;
            }
            try {
                const body = spec.method === 'POST' ? await readJsonBody(req, spec.tooLargeMessage) : {};
                await spec.run({ url: new URL(req.url, 'http://localhost'), body }, (status, answer) => writeJson(res, status, answer));
            }
            catch (error) {
                if (error instanceof RouteError) {
                    writeJson(res, error.status, { error: error.message });
                    return;
                }
                writeJson(res, spec.failStatus, { error: String(error?.message ?? error) });
            }
        },
    };
}
function orchestratorPayload() {
    const config = getOrchestratorConfig();
    return {
        prompt: config.prompt,
        defaultPrompt: defaultOrchestratorPrompt(),
        saved: config.saved,
        orchestrationDirMode: config.orchestrationDirMode,
        orchestrationDirOverride: config.orchestrationDirOverride,
        orchestrationDir: resolveOrchestrationDir(config),
    };
}
function orchestratorSessionModePayload(sessionId) {
    const config = getOrchestratorConfig();
    const effectiveMode = resolveOrchestratorSessionMode(sessionId);
    const injected = isOrchestrationInjected(effectiveMode);
    return {
        sessionId,
        sessionMode: getOrchestratorSessionMode(sessionId) ?? ORCHESTRATION_NO_PICK,
        configuredMode: config.orchestrationDirMode,
        effectiveMode,
        injected,
        // withOrchestratorSessionMode folds the chat's mode into the config
        // view, so resolveOrchestrationDir stays the one directory resolver.
        orchestrationDir: injected
            ? resolveOrchestrationDir(withOrchestratorSessionMode(config, effectiveMode))
            : '',
        orchestrationDirOverride: config.orchestrationDirOverride,
    };
}
/**
 * readDirMode validates a save body's orchestrationDirMode against
 * ORCHESTRATION_DIR_MODES. An absent field answers undefined and the setter
 * keeps the stored mode: a client that has not learned the field yet must
 * not reset the user's choice.
 */
function readDirMode(value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string' ||
        !ORCHESTRATION_DIR_MODES.includes(value)) {
        throw new RouteError(400, `orchestrationDirMode must be ${describeModeDomain(ORCHESTRATION_DIR_MODES)}`);
    }
    return value;
}
/**
 * readDirOverride validates a save body's orchestrationDirOverride. An
 * absent field answers undefined and the setter keeps the stored override.
 * The empty string is a legitimate value (it clears the override;
 * resolveOrchestrationDir then falls back to the temp dir), so only a
 * non-string is a rejection.
 */
function readDirOverride(value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string') {
        throw new RouteError(400, 'orchestrationDirOverride must be a string');
    }
    return value;
}
/**
 * readSessionMode validates a session-mode save body's mode against
 * ORCHESTRATION_SESSION_MODES, the four-entry per-chat domain. Two sibling
 * validators cover two different domains and must stay separate:
 * readDirMode guards the package settings save, which picks where artifacts
 * live and has no None entry (the component-wide setting always injects
 * something), while a chat's pick adds None to stop injection for that chat
 * alone. Unlike readDirMode, an absent field is a rejection, not a keep:
 * every session-mode save names one chat's mode.
 */
function readSessionMode(value) {
    if (typeof value !== 'string' ||
        !ORCHESTRATION_SESSION_MODES.includes(value)) {
        throw new RouteError(400, ORCHESTRATION_SESSION_MODE_MESSAGE);
    }
    return value;
}
/**
 * orchestratorGetRoute builds the GET /local-infer/orchestrator route. The
 * client treats any non-404 answer as proof the route is mounted, so the
 * payload answers 200 even before anything is saved.
 */
function orchestratorGetRoute() {
    return defineRoute({
        name: 'local-infer-orchestrator',
        path: '/local-infer/orchestrator',
        method: 'GET',
        auth: 'required',
        failStatus: 500,
        run: async (_input, json) => {
            json(200, orchestratorPayload());
        },
    });
}
/**
 * orchestratorSaveRoute builds the POST /local-infer/orchestrator/save route:
 * the prompt, the mode, and the override persist through one
 * setOrchestratorSettings call, a single read-merge-write (an empty prompt
 * clears the saved override back to the default; an absent mode or override
 * keeps what is stored, so one save never drops the field it does not
 * carry). Validation lands before the write, so a rejected body stores
 * nothing. The answer carries the GET payload shape so the card re-renders
 * from one response.
 */
function orchestratorSaveRoute() {
    return defineRoute({
        name: 'local-infer-orchestrator-save',
        path: '/local-infer/orchestrator/save',
        method: 'POST',
        auth: 'required',
        failStatus: 400,
        tooLargeMessage: 'orchestrator payload too large',
        run: async ({ body }, json) => {
            if (typeof body.prompt !== 'string') {
                throw new RouteError(400, 'prompt must be a string');
            }
            setOrchestratorSettings({
                prompt: body.prompt,
                orchestrationDirMode: readDirMode(body.orchestrationDirMode),
                orchestrationDirOverride: readDirOverride(body.orchestrationDirOverride),
            });
            json(200, orchestratorPayload());
        },
    });
}
/**
 * orchestratorSessionModeGetRoute builds the GET
 * /local-infer/orchestrator/session-mode route: the required `session`
 * query parameter names the chat, and a chat that has never been picked is
 * not an error, it answers the payload at 200 with sessionMode ''.
 */
function orchestratorSessionModeGetRoute() {
    return defineRoute({
        name: 'local-infer-orchestrator-session-mode',
        path: '/local-infer/orchestrator/session-mode',
        method: 'GET',
        auth: 'required',
        failStatus: 500,
        run: async ({ url }, json) => {
            const sessionId = url.searchParams.get('session');
            if (sessionId === null || sessionId === '') {
                throw new RouteError(400, 'session query parameter must be a non-empty string');
            }
            json(200, orchestratorSessionModePayload(sessionId));
        },
    });
}
/**
 * orchestratorSessionModeSaveRoute builds the POST
 * /local-infer/orchestrator/session-mode/save route: `session` names the
 * chat and `mode` is the pick, validated before the write so a rejected
 * body stores nothing. The answer carries the GET payload shape so the
 * composer control re-renders from one response.
 */
function orchestratorSessionModeSaveRoute() {
    return defineRoute({
        name: 'local-infer-orchestrator-session-mode-save',
        path: '/local-infer/orchestrator/session-mode/save',
        method: 'POST',
        auth: 'required',
        failStatus: 400,
        tooLargeMessage: 'session-mode payload too large',
        run: async ({ body }, json) => {
            if (typeof body.session !== 'string' || body.session === '') {
                throw new RouteError(400, 'session must be a non-empty string');
            }
            const mode = readSessionMode(body.mode);
            setOrchestratorSessionMode(body.session, mode);
            json(200, orchestratorSessionModePayload(body.session));
        },
    });
}
/**
 * registerOrchestratorRoutes registers the settings GET and save routes
 * plus the session-mode GET and save routes on the web server and holds
 * them by an effect, so a component switch off removes them before the next
 * switch on re-registers. The scoped context carries the webServer.
 */
export function registerOrchestratorRoutes(scope) {
    const routes = [
        orchestratorGetRoute(),
        orchestratorSaveRoute(),
        orchestratorSessionModeGetRoute(),
        orchestratorSessionModeSaveRoute(),
    ];
    scope.effect(() => {
        const disposers = routes.map((route) => scope.webServer.register(route));
        return () => {
            for (const dispose of disposers) {
                dispose();
            }
        };
    }, 'local-infer-orchestrator: settings routes');
}
//# sourceMappingURL=route.js.map
