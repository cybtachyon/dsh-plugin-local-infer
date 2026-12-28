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
import { execFile, spawn as nodeSpawn } from 'node:child_process';
import { mkdir, writeFile as fsWriteFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { guardSudoCommand, LOG_TAIL_BYTES, SUDO_PROBE_COMMAND, sudoFailureDetail, } from '../../core/lib/index.js';
/**
 * The cancel grace period in ms: an aborted run gets SIGINT first, and a child
 * still alive after the grace period gets SIGTERM, so a stuck child cannot
 * keep the run open.
 */
const RUN_ABORT_GRACE_MS = 5_000;
/**
 * The plain-run cap in ms: a 10-minute ceiling, so a hung CUDA build cannot
 * hang the panel. The streaming surface carries no overall cap (a full CUDA
 * build legitimately runs long), so the ceiling applies to run only.
 */
const RUN_TIMEOUT_MS = 600_000;
/**
 * The tail kept of a command's combined output: the detail a failed
 * CommandOutcome carries, and the stdout tail a clean-exit CommandOutcome
 * carries, are each the last KiB of stdout plus stderr, so a chatty run
 * stays readable without growing the host's memory or the log sink.
 */
const COMMAND_DETAIL_TAIL = 1_024;
/**
 * The streaming output's high-water mark and tail: a streamed command's
 * collected output is trimmed to the last KiB once it passes the mark, so a
 * long build's stream cannot grow the host's memory without bound.
 */
const STREAM_OUTPUT_HIGH_WATER = 2_048;
const STREAM_OUTPUT_TAIL = 1_024;
/**
 * The credential probe's timeout: a hung sudo must not sit in front of the
 * guarded command, so a slow probe reads as "a prompt is coming" (the safe
 * side), matching the service install runner's probe timeout.
 */
const SUDO_PROBE_TIMEOUT_MS = 5_000;
/**
 * sudoProbeCached answers whether sudo already holds cached (or NOPASSWD)
 * credentials: it runs SUDO_PROBE_COMMAND non-interactively and reads a clean
 * exit as cached. A refused -n, a missing sudo, and a hung probe all read as
 * "a prompt is coming", the safe side. Each package owns its child-process
 * wiring (the watchChildAbort note), so the lifecycle host keeps its own copy
 * beside the service's sudoProbe.
 */
function sudoProbeCached() {
    const [command, ...args] = SUDO_PROBE_COMMAND;
    if (command === undefined)
        return Promise.resolve(false);
    return new Promise(resolve => {
        execFile(command, args, { timeout: SUDO_PROBE_TIMEOUT_MS }, (error) => {
            resolve(error === null);
        });
    });
}
/**
 * The children createNodeLifecycleHost spawned detached (process-group
 * leaders: the plain run and the streaming run). signalProcess reads the
 * set so the negative-pid group signal only ever targets a child that
 * actually leads its group.
 */
const detachedChildren = new WeakSet();
/**
 * signalProcess delivers one signal to one child: a process-group leader
 * gets it through its negative pid, so a compound command line
 * (`a && sudo b`) dies whole instead of leaving sudo as a group survivor;
 * every other child gets the direct signal. A simple sudo line is already
 * safe there: the shell execs a lone command, so the shell process is sudo
 * itself. A group that is already gone (ESRCH) or a platform that rejects
 * negative pids falls back to the direct signal, which reaches the shell.
 */
function signalProcess(child, signal) {
    if (child.pid !== undefined && detachedChildren.has(child)) {
        try {
            process.kill(-child.pid, signal);
            return;
        }
        catch {
            // Group gone or unsupported: the direct signal below still reaches the
            // shell, and a child that already exited no-ops the way ChildProcess
            // .kill always does.
        }
    }
    child.kill(signal);
}
/**
 * signalChild signals an in-flight child with the cancel rule: SIGINT first,
 * and SIGTERM after the grace period if the child is still alive. The child
 * already marked killed or exited is left alone. The optional graceMs
 * overrides the 5 s constant so a test can exercise the escalation without
 * waiting. The abort watch and the sudo deadline kill share this one rule,
 * the mirror of the service's copy (packages/service/src/index.ts,
 * signalChild): each package owns its child-process wiring, so a change to
 * the escalation rule lands in two places by design.
 */
function signalChild(child, graceMs) {
    if (child.killed || child.exitCode !== null)
        return;
    signalProcess(child, 'SIGINT');
    const escalate = setTimeout(() => {
        // A group signal never marks ChildProcess.kill, so the guard reads the
        // exit state: a child that has neither exited nor been signalled is
        // still alive and gets SIGTERM.
        if (child.exitCode === null && child.signalCode === null)
            signalProcess(child, 'SIGTERM');
    }, graceMs ?? RUN_ABORT_GRACE_MS);
    escalate.unref();
}
/**
 * watchChildAbort kills the in-flight child when the RunOptions signal
 * aborts (the card's cancel of a Get/Launch download) through the shared
 * signalChild rule. A signal that is already aborted kills immediately. A
 * near-identical copy lives in the service package
 * (packages/service/src/index.ts, the download runner's abort path): each
 * package owns its own child-process wiring, so a change to the escalation
 * rule lands in two places by design.
 */
function watchChildAbort(child, signal, graceMs) {
    if (signal === undefined)
        return;
    const onAbort = () => {
        signalChild(child, graceMs);
    };
    if (signal.aborted) {
        onAbort();
        return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
}
/**
 * watchProcessExit settles one exit contract for a spawned child: 'error'
 * names a child that never ran (onSpawnError lets the caller fold the detail
 * into its own log accumulator), 'exit' records the signal, and 'close'
 * settles once the pipes drain. The first settled source wins, so the
 * handle's onExit listener (crash, pkill, or clean stop) fires exactly once
 * with the detail. The returned onExit fires a late listener immediately when
 * the child already ended, and hasExited reads the settle state the health
 * poll's early-exit check consumes.
 */
function watchProcessExit(child, onSpawnError) {
    const listeners = new Set();
    let exitInfo = null;
    const settle = (info) => {
        if (exitInfo !== null)
            return;
        exitInfo = info;
        for (const listener of listeners) {
            try {
                listener(info);
            }
            catch {
                // A listener that throws must not re-raise into the child's event
                // pipeline and take the host down the way an unlistened 'error' did.
            }
        }
        listeners.clear();
    };
    let exitSignal = null;
    child.on('error', (error) => {
        onSpawnError(error.message);
        // The error fires before the stdio drains; settle immediately so a
        // launch of a missing binary reports rather than hangs the watcher.
        settle({ code: null, signal: null, error: error.message });
    });
    child.on('exit', (_code, signal) => {
        exitSignal = signal;
    });
    child.on('close', (code, signal) => {
        settle({ code, signal: signal ?? exitSignal });
    });
    return {
        onExit: (listener) => {
            // A listener registered after the child already ended fires
            // immediately, so a late attach (the service wiring after deploy)
            // never misses the crash that landed in between.
            if (exitInfo !== null) {
                listener(exitInfo);
                return;
            }
            listeners.add(listener);
        },
        // A state read of the settle state the onExit listener reads: a live
        // child reports false, and a child that ended (a crash, a pkill, or
        // a spawn failure) reports true.
        hasExited: () => exitInfo !== null,
    };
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
export function createNodeLifecycleHost(debug, sudo) {
    // The debug logger is a no-op outside debug mode, so the guard reads as
    // "log when a real sink is wired" and the command path stays quiet otherwise.
    const log = debug ?? undefined;
    /**
     * guardSudo drives core's sudo-prompt rule for one declared run: the run
     * carries needsSudo and the host has the hook, so the command probes first,
     * announces once, and arms the password deadline whose fire calls kill. An
     * undeclared run, or a host without the hook, resolves undefined: the run
     * goes through exactly as before.
     */
    const guardSudo = async (command, options, kill) => {
        if (sudo === undefined || options?.needsSudo !== true)
            return undefined;
        return guardSudoCommand({
            needsSudo: true,
            command,
            probe: sudoProbeCached,
            notify: sudo.notify,
            kill,
            ...(sudo.timeoutMs === undefined ? {} : { timeoutMs: sudo.timeoutMs }),
        });
    };
    return {
        async run(command, options) {
            log?.(`run: ${command}`);
            // The guard arms before the spawn; the outer child exists so the
            // deadline's kill reaches the run through the shared signalChild rule.
            let child;
            const guard = await guardSudo(command, options, () => {
                if (child !== undefined)
                    signalChild(child, options?.graceMs);
            });
            try {
                const outcome = await new Promise((resolve) => {
                    // A profile shell (the Windows vcpkg route's pwsh.exe) runs the
                    // command line in that shell; absent keeps the system default.
                    // The shell spawns detached so it leads its own process group and
                    // signalProcess's negative-pid signal reaches the whole line (a
                    // dash shell forks the command instead of exec-ing it, so a direct
                    // signal would hit only the shell). libuv's detached spawn only
                    // changes the process group (Node >= 22 ships libuv >= 1.48, which
                    // does not create a session), so a sudo prompt still reaches the
                    // launching terminal.
                    const started = nodeSpawn(command, {
                        shell: options?.shell ?? true,
                        detached: true,
                        stdio: ['ignore', 'pipe', 'pipe'],
                    });
                    child = started;
                    detachedChildren.add(started);
                    watchChildAbort(started, options?.signal, options?.graceMs);
                    let stdout = '';
                    let stderr = '';
                    started.stdout.on('data', (chunk) => {
                        stdout = (stdout + chunk.toString('utf8')).slice(-COMMAND_DETAIL_TAIL);
                    });
                    started.stderr.on('data', (chunk) => {
                        stderr = (stderr + chunk.toString('utf8')).slice(-COMMAND_DETAIL_TAIL);
                    });
                    // spawn carries no timeout option that signals the group, so the
                    // 10-minute cap is a timer that signals the group directly; the
                    // close below settles the outcome the cap killed. Cleared on
                    // settle so a settled run never signals a reused pid.
                    const timeout = setTimeout(() => {
                        signalProcess(started, 'SIGTERM');
                    }, RUN_TIMEOUT_MS);
                    timeout.unref();
                    started.on('error', (error) => {
                        clearTimeout(timeout);
                        resolve({ ok: false, detail: error.message });
                    });
                    started.on('close', (code, signal) => {
                        clearTimeout(timeout);
                        if (code === 0) {
                            // A clean exit still carries its output tail: the run's log
                            // sink (auditRun, the Get extras fallback) appends it after
                            // the `$ <command>` line, so success output reaches the Logs
                            // section the way streamed output does.
                            const output = `${stdout}${stderr}`.trim();
                            resolve(output === ''
                                ? { ok: true }
                                : { ok: true, stdout: output.slice(-COMMAND_DETAIL_TAIL) });
                            return;
                        }
                        const failure = signal !== null && signal !== undefined
                            ? `Command failed: ${command} (killed by ${signal})`
                            : `Command failed: ${command} (exit ${code})`;
                        const detail = `${stderr}${stdout}Error: ${failure}`.trim().slice(-COMMAND_DETAIL_TAIL);
                        resolve({ ok: false, detail });
                    });
                });
                // The password deadline killed the child: name the missed sudo prompt
                // regardless of the exit the signalled child reported.
                if (guard?.timedOut() === true) {
                    return { ok: false, detail: sudoFailureDetail(command) };
                }
                return outcome;
            }
            finally {
                // The command settled (its close or error path resolved it): the
                // password deadline is no longer owed.
                guard?.disarm();
            }
        },
        async runStream(command, onOutput, options) {
            log?.(`run: ${command}`);
            let child;
            const guard = await guardSudo(command, options, () => {
                if (child !== undefined)
                    signalChild(child, options?.graceMs);
            });
            try {
                const outcome = await new Promise((resolve) => {
                    // No overall timeout: a full CUDA build legitimately runs long, and
                    // the card prices a stalled step with its own output-idle watchdog.
                    // A profile shell (the Windows vcpkg route's pwsh.exe) runs the
                    // command line in that shell; absent keeps the system default.
                    // The build shell spawns detached so it leads its own process
                    // group and signalProcess's negative-pid signal reaches the whole
                    // line (build commands are compound). libuv's detached spawn only
                    // changes the process group (Node >= 22 ships libuv >= 1.48, which
                    // does not create a session), so a sudo prompt still reaches the
                    // launching terminal.
                    const started = nodeSpawn(command, {
                        shell: options?.shell ?? true,
                        detached: true,
                        stdio: ['ignore', 'pipe', 'pipe'],
                    });
                    child = started;
                    detachedChildren.add(started);
                    watchChildAbort(started, options?.signal, options?.graceMs);
                    let output = '';
                    const append = (chunk) => {
                        const text = chunk.toString('utf8');
                        onOutput(text);
                        output += text;
                        if (output.length > STREAM_OUTPUT_HIGH_WATER) {
                            output = output.slice(-STREAM_OUTPUT_TAIL);
                        }
                    };
                    started.stdout.on('data', append);
                    started.stderr.on('data', append);
                    started.on('error', error => {
                        resolve({ ok: false, detail: error.message });
                    });
                    started.on('close', code => {
                        if (code === 0) {
                            // The stdout tail of a clean exit (see the plain run's rule); a
                            // streaming caller has already seen the chunks live, so only a
                            // sink-less reader needs the collected tail.
                            const tail = output.trim();
                            resolve(tail === '' ? { ok: true } : { ok: true, stdout: tail.slice(-COMMAND_DETAIL_TAIL) });
                            return;
                        }
                        resolve({
                            ok: false,
                            detail: `exit ${code}: ${output.trim().slice(-COMMAND_DETAIL_TAIL)}`,
                        });
                    });
                });
                // The password deadline killed the child: name the missed sudo prompt
                // regardless of the exit the signalled child reported.
                if (guard?.timedOut() === true) {
                    return { ok: false, detail: sudoFailureDetail(command) };
                }
                return outcome;
            }
            finally {
                guard?.disarm();
            }
        },
        spawn(argv, env, cwd) {
            log?.(`spawn: ${argv.join(' ')}${cwd !== undefined ? ` (cwd: ${cwd})` : ''}`);
            // An empty argv (or an empty command) would spawn '' and hang the watcher
            // on a child that never starts. Settle the handle with a spawn error
            // detail instead, so the launch step reports the missing command.
            const command = argv[0];
            if (command === undefined || command === '') {
                const detail = 'spawn: no command in argv';
                const info = { code: null, signal: null, error: detail };
                return {
                    pid: -1,
                    kill: () => { },
                    logs: detail,
                    onExit: (listener) => {
                        listener(info);
                    },
                    // It settled with the spawn error at construction, so the state read
                    // reports true from the start.
                    hasExited: () => true,
                };
            }
            const child = nodeSpawn(command, argv.slice(1), {
                env: { ...process.env, ...env },
                cwd,
                detached: true,
                // Pipe the child's stdout and stderr so the launch step can surface the
                // engine's log output in the card and write it to the configured log
                // file; stdin stays ignored.
                stdio: ['ignore', 'pipe', 'pipe'],
            });
            child.unref();
            // Accumulate the child's output into a single string the handle exposes.
            // The cap keeps a chatty engine from growing the host's memory without
            // bound; the tail is what the log file and the card keep.
            let logs = '';
            const append = (chunk) => {
                logs = (logs + chunk.toString('utf8')).slice(-LOG_TAIL_BYTES);
            };
            child.stdout?.on('data', append);
            child.stderr?.on('data', append);
            // An EventEmitter with no 'error' listener turns the event into a thrown
            // uncaughtException, which takes the DSH host down with it. A spawn that
            // cannot start (a missing engine binary, an ENOENT) and a stream that
            // breaks on a crashing child both emit 'error' here, so every path gets
            // a listener and the failure lands in the logs instead of the crash.
            child.stdout?.on('error', (error) => {
                logs = (logs + `stdout error: ${error.message}\n`).slice(-LOG_TAIL_BYTES);
            });
            child.stderr?.on('error', (error) => {
                logs = (logs + `stderr error: ${error.message}\n`).slice(-LOG_TAIL_BYTES);
            });
            // The one-shot exit contract rides watchProcessExit; the spawn-error
            // detail folds into this handle's log accumulator like every other
            // child output.
            const exit = watchProcessExit(child, (message) => {
                logs = (logs + `spawn error: ${message}\n`).slice(-LOG_TAIL_BYTES);
            });
            return {
                pid: child.pid ?? -1,
                kill: () => {
                    child.kill('SIGTERM');
                },
                get logs() {
                    return logs;
                },
                onExit: exit.onExit,
                // A state read of the settle state the onExit listener reads: a live
                // child reports false, and a child that ended (a crash, a pkill, or
                // a spawn failure) reports true.
                hasExited: exit.hasExited,
            };
        },
        async writeFile(path, content) {
            log?.(`writeFile: ${path}`);
            // The parent directory may not exist (a fresh model directory), so the
            // mkdir runs before the write; recursive keeps an existing dir a no-op.
            await mkdir(dirname(path), { recursive: true });
            await fsWriteFile(path, content);
        },
        async fetch(url) {
            try {
                const response = await fetch(url);
                return { status: response.status, ok: response.ok };
            }
            catch {
                return { status: 0, ok: false };
            }
        },
        ...(log !== undefined ? { debug: log } : {}),
    };
}
/**
 * nodeLifecycleHost is the default live host the service wires in: the node
 * implementation with no debug logger, so a normal (non-debug) run logs no
 * commands. The providers' apply step swaps in a debug-aware host when DSH is
 * in debug mode.
 */
export const nodeLifecycleHost = createNodeLifecycleHost();
//# sourceMappingURL=adapters.js.map
