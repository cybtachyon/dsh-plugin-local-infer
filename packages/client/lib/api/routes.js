/**
 * The card's API layer: typed fetch wrappers for the /local-infer/* routes
 * plus the stream readers the launch and get routes drive.
 *
 * Every wrapper is a thin typed round trip over the global fetch: the GET
 * routes (summary, deps) price the card's draft, the orchestrator GETs
 * (orchestrator, orchestrator/session-mode) read the prompt model and one
 * chat's mode view, and the POST routes (save, install, register,
 * unregister, launch, stop, get, download, chat-template, provider-delete,
 * orchestrator-save, orchestrator-session-mode-save) mutate the host. A
 * JSON answer that is not OK throws with the route's error field, so the
 * caller's catch reads the host's own message; the webServer's route-auth
 * refusal (401/403/503 without a JSON error field) throws a DSH web GUI
 * sign-in message instead. The launch route streams NDJSON (a step event as
 * each phase begins, a sudo event when a sudo command waits for the password
 * on the host's CLI, a progress event when the Get-steps hf download's tqdm
 * output folds into a structured state, then a final result event), the
 * get route streams NDJSON progress events only (its log text moved to the
 * logs route, so a Get line never reaches the card twice), and the logs
 * route streams NDJSON per run key (a catch-up snapshot, then log, runBegin,
 * or runEnd events), which
 * subscribeRunLogs holds open. readNdjsonLines buffers
 * chunks into whole lines: a line split across chunks completes on the
 * next chunk, a partial final line (a stream that ends without a trailing
 * newline) is still parsed, and a line that is not JSON is skipped, so one
 * broken line never breaks the stream.
 * @module dsh-plugin-local-infer/client/api/routes
 */
/**
 * OrchestratorSessionModeModel is the answer both orchestrator session-mode
 * routes share: one chat's own pick, the mode selected in the package
 * settings, the mode the chat actually runs, whether anything is injected
 * for it, and the artifact location that mode resolves to. The payload
 * interface is private in the node-side orchestrator package
 * (route.ts OrchestratorSessionModePayload) and the client bundle cannot
 * import it, so the shape is mirrored here; the two copies change together
 * by hand.
 */
/**
 * ORCHESTRATION_NO_PICK is the sessionMode a chat answers with when it has
 * never picked: the control then shows configuredMode. Mirrors the node-side
 * orchestrator session-mode.ts constant of the same name; the client bundle
 * cannot import it (the node module graph pulls node:fs and node:path into
 * the browser artifact), so the two copies change together by hand.
 */
export const ORCHESTRATION_NO_PICK = '';
/**
 * readNdjsonLines reads an NDJSON stream and hands each parsed line to
 * onEvent. It buffers chunks into whole lines: a line split across chunk
 * boundaries completes on the next chunk, a partial final line (a stream
 * that ends without a trailing newline) is still parsed, and a line that
 * does not parse as JSON is skipped, so one broken line never breaks the
 * stream.
 */
export async function readNdjsonLines(body, onEvent) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const handleLine = (line) => {
        if (line === '') {
            return;
        }
        try {
            onEvent(JSON.parse(line));
        }
        catch {
            // A line that is not JSON is not an event; skip it.
        }
    };
    for (;;) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
            handleLine(line);
        }
    }
    // The stream ended: a final line without a trailing newline is still an
    // event (the route's result event), so flush it.
    handleLine(buffer);
}
/**
 * The statuses the webServer's route-auth gate answers in plain text before
 * a handler runs (dsh-v0.2.3-alpha.3): 401 unauthenticated, 403 refused,
 * 503 gate unavailable. Every /local-infer route requires the GUI's browser
 * session cookie, so one of these on a card request means signed-out.
 */
const ROUTE_AUTH_REFUSAL_STATUSES = [401, 403, 503];
/**
 * routeFailureMessage builds the message a failed route answer throws with.
 * A JSON failure answer carries the route's own error field, so the caller's
 * catch reads the host's own message. A route-auth refusal (no JSON error
 * field) names the sign-in it wants. Anything else throws with the body
 * text or the status.
 */
function routeFailureMessage(status, text) {
    const routeError = routeErrorField(text);
    if (routeError !== undefined) {
        return routeError;
    }
    if (ROUTE_AUTH_REFUSAL_STATUSES.includes(status)) {
        return ('HTTP ' +
            String(status) +
            ': the host refused the request before the route ran; the ' +
            '/local-infer routes require the DSH web GUI sign-in');
    }
    const trimmed = text.trim();
    return trimmed === '' ? 'HTTP ' + String(status) : trimmed;
}
/**
 * assertRouteOk throws through routeFailureMessage when a route answer is
 * not OK, reading the refusal body for the message. It stays before the
 * body is otherwise taken: the stream readers call it before reading
 * response.body, the JSON readers before parsing.
 */
async function assertRouteOk(response) {
    if (response.ok) {
        return;
    }
    throw new Error(routeFailureMessage(response.status, await response.text()));
}
// routeErrorField reads the { error } field a failed /local-infer route
// answers with, or undefined for a body that is not that JSON (the route-auth
// gate's plain-text refusal, a 405 with an empty body).
function routeErrorField(text) {
    try {
        const body = JSON.parse(text);
        return body !== null && typeof body === 'object' ? body.error : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * readLaunchStream reads the launch route's NDJSON answer and returns the
 * final result event, handing each step event to onStep, each progress
 * event to onProgress, and calling the optional onSudo once per sudo event
 * (absent callbacks ignore their events, so a caller that only reads the
 * steps and the result is untouched). A sudo line never clears a collected
 * result: each line carries exactly one event kind. A non-OK response throws
 * through assertRouteOk. A response with no streamable body (a host
 * that cannot stream) reads the whole body as the result JSON. A stream that
 * ends without a result event returns null, so the caller settles its
 * control to failed.
 */
export async function readLaunchStream(response, onStep, onProgress, onSudo) {
    await assertRouteOk(response);
    if (response.body === null || typeof response.body.getReader !== 'function') {
        return (await response.json());
    }
    let result = null;
    await readNdjsonLines(response.body, (event) => {
        if (event.step !== undefined) {
            onStep?.(event.step);
        }
        else if (event.sudo === true) {
            onSudo?.();
        }
        else if (event.progress !== undefined) {
            onProgress?.(event.progress);
        }
        else if (event.result !== undefined) {
            result = event.result;
        }
    });
    return result;
}
/**
 * readGetStream reads the get route's NDJSON answer and hands each progress
 * event to onProgress. The route carries no log lines anymore (the logs
 * route's stream is the run's one display path), so a line without a
 * progress state reads as nothing. A non-OK response throws through
 * assertRouteOk. A response with no streamable body (a host that
 * cannot stream) has no progress to hand and resolves quietly.
 */
export async function readGetStream(response, onProgress) {
    await assertRouteOk(response);
    if (response.body === null || typeof response.body.getReader !== 'function') {
        // Drain the body so the connection closes; there is no log path to feed.
        await response.text();
        return;
    }
    await readNdjsonLines(response.body, (event) => {
        if (event.progress !== undefined) {
            onProgress?.(event.progress);
        }
    });
}
/**
 * subscribeRunLogs holds the per-provider run-log NDJSON stream open (the
 * GET /local-infer/logs?provider=<key> route) and hands each event to
 * onEvent until the stream ends or the caller's signal aborts (its detach).
 * The key is the run-log key every run path shares; clientRunLogKey mirrors
 * the host's runLogKey rule so the card always names the buffer its own
 * requests write. A non-OK answer throws through assertRouteOk, and a
 * body that broke mid-stream rejects through readNdjsonLines' read; the
 * store module decides whether that break deserves its one reconnect (the
 * stream may be held across runs, so a clean end just resolves). The optional
 * signal is the pane's detach: the abort ends the in-flight body read.
 */
export async function subscribeRunLogs(key, onEvent, signal) {
    const params = new URLSearchParams();
    params.set('provider', key);
    const response = await fetch('/local-infer/logs?' + params.toString(), {
        ...(signal !== undefined ? { signal } : {}),
    });
    await assertRouteOk(response);
    if (response.body === null || typeof response.body.getReader !== 'function') {
        // A host that cannot stream has nothing to hand the live pane; the
        // store's quiet end (and the summary's lastLogs) covers it.
        return;
    }
    await readNdjsonLines(response.body, onEvent);
}
// withQuery builds the query string a GET route takes: the engine and the
// JSON-encoded config, each absent when undefined.
function withQuery(path, query) {
    const params = new URLSearchParams();
    if (query?.engine) {
        params.set('engine', query.engine);
    }
    if (query?.config) {
        params.set('config', JSON.stringify(query.config));
    }
    const suffix = params.toString();
    return suffix ? path + '?' + suffix : path;
}
// getJson reads a GET route's typed JSON answer. A non-OK response throws
// through assertRouteOk.
async function getJson(path, query) {
    const response = await fetch(withQuery(path, query));
    await assertRouteOk(response);
    return JSON.parse(await response.text());
}
// post sends a JSON POST body to a /local-infer route and returns the raw
// response, so the stream readers can take it from there. The optional signal
// is the card's cancel: an abort closes the in-flight stream, and the route
// interrupts the in-flight hf child on the host.
async function post(path, body, signal) {
    return fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        ...(signal !== undefined ? { signal } : {}),
    });
}
// postJson sends a JSON POST body and parses the typed JSON answer. A
// non-OK response throws through assertRouteOk.
async function postJson(path, body) {
    const response = await post(path, body);
    await assertRouteOk(response);
    return JSON.parse(await response.text());
}
// probeRoute answers the bootstrap's presence check for one route: any
// response other than a 404 proves the route exists. The rule stays exact on
// authenticated hosts by design: the webServer answers the pathname lookup
// before the auth gate (dsh-v0.2.3-alpha.3), so only an unmounted route
// reads as a 404. A mounted route probed without a live session reads as
// present (401/403/503), the card mounts, and its first data call throws
// assertRouteOk's sign-in message. A network failure (the host is
// unreachable) reads as absent.
async function probeRoute(path) {
    try {
        const response = await fetch(path);
        return response.status !== 404;
    }
    catch {
        return false;
    }
}
/**
 * routeExists probes whether the host route is mounted (see probeRoute).
 * The bootstrap uses it to decide whether to mount the card, so a headless
 * profile (no web route) keeps the card off the Plugins page.
 */
export function routeExists() {
    return probeRoute('/local-infer/summary');
}
/** fetchSummary reads the card's read model (the GET /local-infer/summary route). */
export function fetchSummary(query) {
    return getJson('/local-infer/summary', query);
}
/** fetchDeps reads the deps panel model (the GET /local-infer/deps route). */
export function fetchDeps(query) {
    return getJson('/local-infer/deps', query);
}
/** postSave upserts a provider entry and persists the global fields. */
export function postSave(request) {
    return postJson('/local-infer/save', request);
}
/** postInstall runs the Play/Run path and answers with the re-checked deps. */
export function postInstall(request) {
    return postJson('/local-infer/install', request);
}
/** postRegister publishes the engine as a DSH model. */
export function postRegister(request) {
    return postJson('/local-infer/register', request);
}
/** postUnregister removes the DSH model row the register step wrote. */
export function postUnregister(request) {
    return postJson('/local-infer/unregister', request);
}
/**
 * postLaunch runs the deploy and the health poll through the launch route's
 * NDJSON stream, handing each step event to onStep and each sudo event to
 * the optional onSudo, and returning the final result event (null when the
 * stream ended without one). The optional signal is the card's cancel: an
 * abort closes the in-flight stream, and the route interrupts the in-flight
 * Get-step hf child on the host.
 */
export async function postLaunch(request, onStep, signal, onSudo) {
    const response = await post('/local-infer/launch', request, signal);
    return readLaunchStream(response, onStep, undefined, onSudo);
}
/** postStop signals the tracked process or container. */
export function postStop(request) {
    return postJson('/local-infer/stop', request);
}
/**
 * postGet runs the git sync, the dependency plan, and the build through the
 * get route's NDJSON stream, handing each progress event to the optional
 * onProgress (the route's log text moved to the logs route's stream). The
 * optional signal is the card's cancel: an abort closes the in-flight
 * stream, and the route interrupts the in-flight hf child on the host.
 */
export async function postGet(request, signal, onProgress) {
    const response = await post('/local-infer/get', request, signal);
    await readGetStream(response, onProgress);
}
/** postDownload pulls the selected model into the model directory. */
export function postDownload(request) {
    return postJson('/local-infer/download', request);
}
/** postChatTemplate pulls the selected chat template into the model directory. */
export function postChatTemplate(request) {
    return postJson('/local-infer/chat-template', request);
}
/** postProviderDelete removes a saved provider entry and answers with the fresh summary. */
export function postProviderDelete(request) {
    return postJson('/local-infer/provider-delete', request);
}
/**
 * orchestratorRouteExists probes whether the orchestrator's GET route is
 * mounted (see probeRoute). The orchestrator component ships disabled, and
 * its routes live and die with the component, so the probe is the card's
 * enablement read.
 */
export function orchestratorRouteExists() {
    return probeRoute('/local-infer/orchestrator');
}
/** fetchOrchestrator reads the orchestrator prompt model (the GET /local-infer/orchestrator route). */
export function fetchOrchestrator() {
    return getJson('/local-infer/orchestrator');
}
/** postOrchestratorSave persists the prompt and answers with the fresh model. */
export function postOrchestratorSave(request) {
    return postJson('/local-infer/orchestrator/save', request);
}
/**
 * fetchOrchestratorSessionMode reads one chat's mode view (the GET
 * /local-infer/orchestrator/session-mode route): the chat id travels under
 * the `session` query parameter the route requires. A chat that has never
 * been picked answers 200 with sessionMode ''.
 */
export function fetchOrchestratorSessionMode(sessionId) {
    const params = new URLSearchParams();
    params.set('session', sessionId);
    return getJson('/local-infer/orchestrator/session-mode?' + params.toString());
}
/**
 * postOrchestratorSessionMode persists one chat's pick (the POST
 * /local-infer/orchestrator/session-mode/save route) and answers with the
 * fresh view. The save sits at its own path rather than the GET path: the
 * host web server keys its exact-route table by pathname alone and holds
 * one handler per path, the orchestrator/save convention.
 */
export function postOrchestratorSessionMode(request) {
    return postJson('/local-infer/orchestrator/session-mode/save', request);
}
//# sourceMappingURL=routes.js.map
