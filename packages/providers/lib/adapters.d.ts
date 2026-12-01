/**
 * The shared engine-adapter helpers: the `LifecycleHost` the deploy,
 * health-check, and stop steps drive, the health poll, the command audit, and
 * the child tracking the concrete adapters (the `engines/<engine>/<engine>Adapter.ts`
 * files) share. The node implementation (`nodeLifecycleHost`) is what the
 * service wires in on a live host.
 * @module dsh-plugin-local-infer/providers/adapters
 */
import type { CommandLogger, CommandOutcome, DebugLogger, HealthCheckOptions, HealthResult, LaunchPlan, LifecycleHost, ProcessHandle, RunOptions } from '../../core/lib/index.js';
/**
 * SudoHook is the optional sudo wiring createNodeLifecycleHost takes: `notify`
 * announces a guarded command the probe found waiting for a password on the
 * launching CLI (the service's sudo observer turns it into the Logs note), and
 * `timeoutMs` overrides the 60 s password deadline. A host built without the
 * hook never probes, announces, or caps a run.
 */
export interface SudoHook {
    notify: (command: string) => void;
    timeoutMs?: number;
}
/**
 * createNodeLifecycleHost builds the node `LifecycleHost`: `run` through the
 * system shell (a 10-minute cap, so a hung CUDA build cannot hang the panel),
 * `spawn` a detached child the stop step can signal, `writeFile` the config
 * file the deploy step renders (creating the parent directory), and `fetch`
 * the health URL. A fetch that throws (no route, connection refused) reads as status 0,
 * which the poll treats as not-ready. When `debug` is provided, the host logs
 * every command it issues (each `run` line and each `spawn` argv) through it,
 * so a DSH debug-mode host captures the full build-to-launch sequence. A
 * `RunOptions.shell` (the engine OS profile's shell, e.g. pwsh.exe for
 * the Windows vcpkg route) runs the command line in that shell instead of the
 * system default. A `RunOptions.graceMs` overrides the 5 s SIGTERM escalation
 * window of the abort path for that run. The optional `sudo` hook wires the
 * sudo-prompt rule: a run whose `RunOptions.needsSudo` declares sudo probes
 * cached credentials first, announces a waiting prompt through the hook once,
 * and dies at the password deadline with the `sudoFailureDetail` outcome. A
 * host built without the hook never probes, announces, or caps a run.
 */
export declare function createNodeLifecycleHost(debug?: DebugLogger, sudo?: SudoHook): LifecycleHost;
/**
 * nodeLifecycleHost is the default live host the service wires in: the node
 * implementation with no debug logger, so a normal (non-debug) run logs no
 * commands. The providers' apply step swaps in a debug-aware host when DSH is
 * in debug mode.
 */
export declare const nodeLifecycleHost: LifecycleHost;
/**
 * trackChild stores a spawned handle in the adapter's children map and ties
 * the entry's lifetime to the child's: when the child ends (a crash, a pkill,
 * or the adapter's own stop kill) the entry is dropped, so a later stop never
 * signals a pid a recycled process has taken over. A handle whose host cannot
 * watch (onExit absent) stays tracked until stop removes it.
 */
export declare function trackChild(children: Map<string, ProcessHandle>, key: string, handle: ProcessHandle): void;
/**
 * resolveLaunchArgv resolves a plan's launch argv against the engine
 * directory the spawn runs in: a relative path that carries a separator (a
 * build-tree binary, the NInfer Windows tree) is joined into an absolute
 * path, and a bare name (a binary on the path after the rebuild's symlink
 * step) is left as-is, so the spawn resolves the right command on every
 * platform.
 */
export declare function resolveLaunchArgv(engineDir: string | undefined, argv: readonly string[] | undefined): string[];
/**
 * auditRun runs one mutating host command through the run's log sink: the
 * `$ <command>` line reaches the sink before the child spawns, and the
 * outcome's success output tail reaches it after the child settles, so the
 * launch or stop run reads the command ahead of its result (the URL-query
 * rule applied to execs: line first, settled outcome after). No sink (a
 * headless call) and the command runs as before. A failed outcome lands no
 * output here: the caller's own failure line carries the detail's output
 * tail. The deploy and stop steps share this one audit rule for their direct
 * `host.run` calls; the git and build steps run through the acquire step's
 * own command-first echo.
 */
export declare function auditRun(host: LifecycleHost, command: string, log?: CommandLogger, options?: RunOptions): Promise<CommandOutcome>;
/**
 * stopProcessPlan signals the engine process a stop targets when the adapter
 * tracks no child handle for it: an engine a DSH restart re-adopted from a
 * stored launch record carries no in-memory handle, so the stop signals the
 * pid the record stamped on the plan (kill on Linux and macOS, taskkill on a
 * Windows plan). The optional `log` is the stop run's log sink: the signal
 * command's `$ <command>` line reaches it before the child runs. A plan that
 * names no pid is a no-op (nothing to signal), and a kill the host reports as
 * failed throws with the host's detail, so the stop route names the broken
 * step in the card's Logs section.
 */
export declare function stopProcessPlan(host: LifecycleHost, plan: LaunchPlan, log?: CommandLogger): Promise<void>;
/**
 * The health poll's defaults: the interval between attempts in ms and the
 * attempt cap. The service passes the config's healthPollMs and
 * healthMaxAttempts through, and an adapter that polls without options (or
 * with a partial one) reads these, so the defaults have one home.
 */
export declare const HEALTH_POLL_DEFAULT_MS = 1000;
export declare const HEALTH_POLL_MAX_ATTEMPTS = 120;
/**
 * logHealthPoll brackets a health poll with the URL-query logging rule (the
 * exec rule's URL twin): the one `> GET <url>` line reaches the run's log
 * sink before the first request, the retries stay silent, and the settled
 * verdict line (`> GET <url> ready`, Strata's still-downloading line, or the
 * `!!` failure with the last detail) lands after the poll returns. The
 * shared poll and the Strata poll both wrap their loop in this, so the rule
 * has one home. `log` absent (a headless poll) runs the poll unlogged.
 */
export declare function logHealthPoll(log: CommandLogger | undefined, url: string, poll: () => Promise<HealthResult>): Promise<HealthResult>;
/**
 * pollHealth polls a plan's health URL until a 200 or the attempt cap, the
 * same loop the qwen-ninfer launcher runs. A poll interval of 0 skips the
 * delay, which the tests use to run the loop without a real sleep. `handle`
 * is the tracked child the deploy step spawned: when it reports it has
 * exited (hasExited true), the poll ends immediately with a failed result
 * instead of running the full attempt cap, so a crash reports at once. A
 * handle that cannot report its exit state (a stub) keeps the full poll.
 * The poll's URL logging (the one `> GET` line ahead of the settled verdict)
 * rides the shared logHealthPoll wrap when options.onLog carries the run's
 * log sink.
 */
export declare function pollHealth(host: LifecycleHost, plan: LaunchPlan, options?: HealthCheckOptions, handle?: ProcessHandle): Promise<HealthResult>;
/**
 * delay waits `ms` milliseconds. The health polls use it between attempts; a
 * poll interval of 0 skips the wait, which the tests use to run the loop
 * without a real sleep.
 */
export declare function delay(ms: number): Promise<void>;
//# sourceMappingURL=adapters.d.ts.map
