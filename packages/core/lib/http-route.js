/**
 * The HTTP plumbing every local-infer route builds on: the RouteError the
 * domain operations throw with their own status, the RouteResponder the
 * handlers answer through, and defineRoute, the template method that guards
 * the method (405), reads the bounded body (413), and maps the handler's
 * answer to a status.
 *
 * This module is the single home for the template. The ui package and the
 * orchestrator package both build their route records through it, so the
 * method guard, the body cap, and the error mapping change once. The module
 * is dependency-free: it imports nothing from cordis, the service, or the
 * providers, so the disabled, headless-loadable orchestrator row can use it
 * without pulling ui's route graph into its load.
 * @module dsh-plugin-local-infer/core/http-route
 */
/**
 * RouteError is a route failure that carries its own HTTP status, so the
 * handlers map the domain answer (a gate that is off, an unsupported build
 * mode) to a status the card can read instead of a blanket 500.
 */
export class RouteError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.name = 'RouteError';
        this.status = status;
    }
}
/**
 * The request body size cap the POST routes enforce: a config payload is a
 * few kilobytes at most, so a body past 64 KiB is a client bug, not a config.
 */
export const MAX_BODY_BYTES = 64 * 1024;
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
/**
 * RouteResponder is the answer side of a route: the JSON writer every route
 * answers through, the NDJSON stream opener the Get and launch routes use
 * for live output, and the chunk writer a fake response may omit (the route
 * then degrades to collecting only).
 */
export class RouteResponder {
    res;
    constructor(res) {
        this.res = res;
    }
    /** Write a JSON answer: the status and content-type head, then the body. */
    json(status, body) {
        this.res.writeHead(status, { 'content-type': 'application/json' });
        this.res.end(JSON.stringify(body));
    }
    /** Open an NDJSON stream (the launch route's progress events). */
    ndjsonStream() {
        this.res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8' });
    }
    /** Stream one chunk; a fake response without write() collects nothing. */
    write(chunk) {
        if (typeof this.res.write === 'function') {
            this.res.write(chunk);
        }
    }
    /**
     * Watch the response's client disconnect (the node 'close' before the
     * route ends): the listener fires once when the card's Cancel closes the
     * stream, so the route aborts the in-flight run. A fake response without
     * on() never fires it, and the run degrades to running to completion.
     */
    onClose(listener) {
        this.res.on?.('close', listener);
    }
    /** End the response, optionally with a final body chunk. */
    end(body) {
        this.res.end(body);
    }
}
/**
 * defineRoute is the template every route file builds on: it copies the
 * spec's auth posture onto the route record (the webServer gates on it
 * before the handler runs), guards the method (405), reads the bounded body
 * (413, POST only), and maps the handler's answer to a status: a RouteError
 * carries its own status, any other failure answers with the spec's
 * failStatus. The route files carry only the handler body.
 */
export function defineRoute(spec) {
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
            const responder = new RouteResponder(res);
            try {
                const body = spec.method === 'POST' ? await readJsonBody(req, spec.tooLargeMessage) : {};
                await spec.run({ url: new URL(req.url, 'http://localhost'), body }, responder);
            }
            catch (error) {
                // A stream handler that throws after opening its head has no
                // second writeHead: the head is already sent, so the failure
                // answer degrades to ending the response and never rejects.
                try {
                    if (error instanceof RouteError) {
                        responder.json(error.status, { error: error.message });
                    }
                    else {
                        responder.json(spec.failStatus, { error: String(error?.message ?? error) });
                    }
                }
                catch {
                    try {
                        res.end();
                    }
                    catch {
                        // The response is already closed; nothing remains to answer.
                    }
                }
            }
        },
    };
}
//# sourceMappingURL=http-route.js.map
