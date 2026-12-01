import { trackChild } from "./deploy-steps.js";
/**
 * LaunchStep is the phase of a launch the card's Launch control prices: the
 * system-dependency install (prereqs), the model and git checkout download
 * (download), the source build or image pull (build), and the health poll that
 * waits for the engine to come ready (launch). The service and the adapters
 * report the step as each phase begins, so the card's button reads the phase
 * that is actually running instead of a single "Launching..." for the whole
 * rebuild. The card times out only the launch step; the rebuild steps (prereqs,
 * download, build) run as long as they need to.
 */
/**
 * LAUNCH_STEPS is the step-name tuple the LaunchStep union derives from: the
 * one runtime home of the four phase names. The client machine mirrors the
 * tuple as its LAUNCH_PHASE_STATES (the card bundle carries no core code); the
 * ui suite pins the two sides equal so a name added on one side without the
 * other fails a test, not the button.
 */
export const LAUNCH_STEPS = ['prereqs', 'download', 'build', 'launch'];
/**
 * COMMAND_LOG_PREFIX leads the exec audit rule's command line in every run
 * log: `$ ` then the command, newline-terminated. Every exec site (the service
 * runners, the adapters' auditRun, the acquire step's echo, the Get steps'
 * extra-command emit) formats through commandLogLine, so the marker has one
 * home. The marker is also exported for the test stubs that replay a real
 * service or runner's writes.
 */
export const COMMAND_LOG_PREFIX = '$ ';
/**
 * commandLogLine formats one exec audit rule line: the COMMAND_LOG_PREFIX, the
 * command, and the newline. The `$ <command>` line reaches the run's log sink
 * before the child spawns.
 */
export function commandLogLine(command) {
    return `${COMMAND_LOG_PREFIX}${command}\n`;
}
/**
 * URL_LOG_PREFIX leads the URL audit rule's request line in every run log:
 * `> GET ` then the URL. The health polls format through urlLogLine, so the
 * marker has one home (the exec rule's URL twin).
 */
export const URL_LOG_PREFIX = '> GET ';
/**
 * urlLogLine formats one URL audit rule line: the URL_LOG_PREFIX, the URL, an
 * optional settled verdict word the poll appends after a space (`ready`,
 * `still downloading: ...`), and the newline. The bare line reaches the run's
 * log sink before the first request; the verdict line lands after the poll
 * returns.
 */
export function urlLogLine(url, verdict) {
    return `${URL_LOG_PREFIX}${url}${verdict === undefined ? '' : ` ${verdict}`}\n`;
}
/**
 * autoRebuildEnabled reports whether a launch's engine acquisition steps
 * (the git sync with its conditional rebuild, the docker image pull, the
 * Strata binary installer, the compose `--pull` mode, the Get steps'
 * sync/build skip) run: the card's Auto Rebuild flag, with only an explicit
 * false disabling them so the already-present checkout, image, or binary
 * launches as-is. An absent flag (a CLI launch, a legacy caller) reads as
 * enabled. Every guard prices the flag through this one predicate, so the
 * absent-means-enabled rule cannot drift between adapters.
 */
export function autoRebuildEnabled(autoRebuild) {
    return autoRebuild !== false;
}
/**
 * EngineAdapter is the abstract base one subclass implements per engine. It
 * owns the engine's parameter surface and turns a config into a launch plan,
 * deploys it, health-checks it, and stops it. NInfer is the canonical adapter
 * that supports both docker and local; the others follow the same shape.
 * `deploy` takes the platform config so it clones the fork into the engine
 * directory; `healthCheck` takes poll options so the service prices the poll
 * from the config.
 */
export class EngineAdapter {
    /**
     * The build mode the engine renders when the config names no mode the
     * engine supports: 'local' (the source build), except for an engine whose
     * documented one-line install is the prebuilt binary (Strata declares
     * 'binary').
     */
    defaultBuildMode = 'local';
    /** The LifecycleHost the adapter drives its run, spawn, and fetch steps through. */
    host;
    /**
     * The engine processes this adapter spawned, keyed by planKey: track
     * fills it, tracked reads it, and untrack or the child's own exit empties
     * it.
     */
    children = new Map();
    /**
     * EngineAdapter binds the LifecycleHost the adapter drives its deploy,
     * health-check, and stop steps through, and starts the children map empty.
     * Every subclass supplies its own host: each concrete adapter's
     * constructor defaults its host parameter to the node host and forwards
     * it here, and the test fixtures forward a stub.
     */
    constructor(host) {
        this.host = host;
    }
    /**
     * planKey is the children-map key an adapter tracks a spawned engine
     * process under: the plan's engine id and port, the pair that identifies
     * one running engine. The base class owns the rule, so every adapter
     * tracks and stops the exact process it started.
     */
    planKey(plan) {
        return `${plan.engineId}:${plan.port}`;
    }
    /**
     * track records a spawned handle for a plan through the shared trackChild
     * rule: the map entry dies with the child, so a later stop never signals
     * a pid a recycled process has taken over.
     */
    track(plan, handle) {
        trackChild(this.children, this.planKey(plan), handle);
    }
    /**
     * tracked returns the handle recorded for a plan, or undefined when the
     * adapter tracks no live child for it (never spawned, or the child ended).
     */
    tracked(plan) {
        return this.children.get(this.planKey(plan));
    }
    /** untrack drops the entry recorded for a plan once its stop killed the handle. */
    untrack(plan) {
        this.children.delete(this.planKey(plan));
    }
    /**
     * port is the port a plan binds: the config's numeric port, or this
     * engine's declared defaultPort when the config carries no number. The
     * base owns the rule, so every adapter renders the same config-or-default
     * read.
     */
    port(config) {
        return typeof config.port === 'number' ? config.port : this.defaultPort;
    }
    /**
     * buildMode is the deploy mode a plan renders for: the config's buildMode
     * when it names a mode this engine's supports allows, or this engine's
     * declared defaultBuildMode. The gate reads supports, so a two-mode
     * engine renders the declared default for a mode it lacks (and for any
     * unrecognized value), the rule the deleted per-engine copies spelled.
     */
    buildMode(config) {
        const mode = config.buildMode;
        if ((mode === 'docker' || mode === 'local' || mode === 'binary') && this.supports[mode]) {
            return mode;
        }
        return this.defaultBuildMode;
    }
}
//# sourceMappingURL=adapter.js.map
