/**
 * The node `LifecycleHost` the engine adapters drive: `createNodeLifecycleHost`
 * builds the `run`, `runStream`, `spawn`, `writeFile`, and `fetch`
 * implementation over the system shell and node child processes (with the sudo
 * probe, the abort-grace signal rule, and the detached process-group
 * bookkeeping), and `nodeLifecycleHost` is what the service wires in on a live
 * host. The shared deploy, health, and stop step mechanics the concrete
 * adapters (the `engines/<engine>/<engine>Adapter.ts` files) call live in core
 * (`packages/core/src/deploy-steps.ts`).
 * @module dsh-plugin-local-infer/providers/adapters
 */
import type { DebugLogger, LifecycleHost } from '../../core/lib/index.js';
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
//# sourceMappingURL=adapters.d.ts.map
