/**
 * The Strata engine adapter. StrataAdapter is the Strata engine, three build
 * modes. `renderLaunch` renders a `docker run` of the ghcr image (docker
 * mode), a `strata launch` process (binary mode), or a `setup.sh` run with the
 * model (local mode); `deploy` keeps only the binary mode's Terminal-install
 * branch (the install script, then the PATH command spawned as-is) and
 * delegates the docker and source-build plans to the base dispatcher: the
 * base pulls the declared `dockerImage`, and for the source build runs the
 * engine-directory gate, the git-sync acquirer, and the join of `setup.sh` to
 * an absolute path in the checkout (spawn resolves a bare name against PATH,
 * not the cwd); `healthCheck` polls the health URL; the base stop runs the container
 * stop, the `strata launch --stop` line `stopCommands` names for the binary
 * plan, and the tracked-process tail. The model the
 * engine serves is the config model (or the engine's own pick when none is
 * named), and the engine downloads it itself, so the deploy step runs no model
 * download of its own. When the config names no model, `discoverModel`
 * queries the running engine's model endpoint through the terminal for the id
 * it actually loaded (family and size sized to the host), so the registrar
 * publishes the served model, not a placeholder.
 * @module dsh-plugin-local-infer/providers/engines/strata/strataAdapter
 */
import { HEALTH_POLL_DEFAULT_MS, HEALTH_POLL_MAX_ATTEMPTS, EngineAdapter, auditRun, autoRebuildEnabled, customArgEnv, customArgFlags, delay, dockerRunArgv, envFromSpecs, flagsFromSpecs, logHealthPoll, } from '../../../../core/lib/index.js';
import { nodeLifecycleHost } from "../../adapters.js";
import { syncEngineForDeploy } from "../../acquire.js";
import { STRATA_PARAMETERS, strataDefaults, strataModelKey, } from "./strata.js";
import { strataLinuxSourceLaunch } from "./strataLinux.js";
import { strataMacOSSourceLaunch } from "./strataMacOS.js";
import { strataWindowsSourceLaunch } from "./strataWindows.js";
/**
 * The Strata docker image the adapter pulls and runs. The image is the
 * upstream GitHub Container Registry artifact for the newest release's CUDA 13
 * flavor (NVIDIA RTX 20/30/40/50 series, driver 580 or newer); the README pins
 * a version tag when updates should only land on purpose.
 */
export const STRATA_DOCKER_IMAGE = 'ghcr.io/niko1221/strata:latest-cuda13';
/**
 * The one-line install the Strata binary build mode runs: it downloads the
 * `strata` Terminal from the latest release, checks its SHA-256, unpacks it into
 * the user's home folder, and puts `strata` on the PATH. Sourced from
 * docs/AI_SETUP.md step 2 (Linux and Mac; Windows uses the PowerShell twin).
 */
export const STRATA_BINARY_INSTALL = 'curl -fsSL https://github.com/Niko1221/Strata/releases/latest/download/install.sh -o install.sh && sh install.sh';
/**
 * The source-build wrapper is OS-specific (setup.sh on Linux/Mac,
 * START-HERE.bat on Windows), so the launch argv comes from the host OS's
 * launch function. The adapter's renderLaunch reads this map by the hardware
 * profile's os, keeping the per-OS command in its own OS file.
 */
const STRATA_SOURCE_LAUNCH = {
    linux: strataLinuxSourceLaunch,
    macos: strataMacOSSourceLaunch,
    windows: strataWindowsSourceLaunch,
};
/**
 * STRATA_STATE_TAIL_CHARS is how much of the tracked process output
 * `strataPreReadyState` reads: the last 2000 characters. A progress line that
 * scrolled out of the window belongs to a finished phase, which is exactly the
 * reading the phase rule wants; the window only has to hold the newest phase
 * line and the download banners that precede it.
 */
const STRATA_STATE_TAIL_CHARS = 2000;
/**
 * strataPreReadyState reads the phase the strata process is in from the tail of
 * its accumulated output. The Terminal downloads the engine and the model files
 * before it can serve, and prints a progress line for each (Downloading,
 * Unpacking, Checking the package signature, Getting the model files, ...), so
 * a tail that carries one of those reads as downloading. A tail past the
 * download (the engine starting, the API binding) reads as starting. The tail
 * is the most recent output, so a finished download no longer reads as
 * downloading even though its progress lines are still in the buffer.
 */
export function strataPreReadyState(logs) {
    const tail = logs.slice(-STRATA_STATE_TAIL_CHARS);
    const downloading = /Downloading|Unpacking|Checking the package signature|Test-starting|Getting the model files|Getting your model ready|Getting the helper packages/i.test(tail);
    return downloading ? 'downloading' : 'starting';
}
/**
 * strataServedModelId reads the served model id out of a /v1/models answer:
 * the id of the first entry in the JSON `data` list. The engine names the
 * model it auto-selected with family and size (qwen3.8-flash-next-iq3_s), so
 * the registrar can publish the id the engine actually serves. A body that is
 * not JSON, or carries no usable id (an error page, a truncated answer), reads
 * as no discovery.
 */
export function strataServedModelId(body) {
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start < 0 || end <= start) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(body.slice(start, end + 1));
        const list = Array.isArray(parsed.data) ? parsed.data : [];
        for (const item of list) {
            const id = typeof item === 'object' && item !== null ? item.id : undefined;
            if (typeof id === 'string' && id !== '') {
                return id;
            }
        }
    }
    catch {
        // A partial or non-JSON answer (an error page, a truncated body) carries
        // no served id.
    }
    return undefined;
}
/**
 * StrataAdapter is the Strata engine, three build modes. `renderLaunch` renders
 * a `docker run` of the ghcr image (docker mode), a `strata launch` process
 * (binary mode), or a `setup.sh` run with the model (local mode); `deploy`
 * keeps only the binary mode's Terminal-install branch (the install script,
 * then the PATH command spawned as-is) and delegates the docker and
 * source-build plans to the base dispatcher: the base pulls the declared
 * `dockerImage`, and for the source build runs the engine-directory gate, the
 * git-sync acquirer, and the join of `setup.sh` to an absolute path in the
 * checkout (spawn resolves a bare name against PATH, not the cwd);
 * `healthCheck` polls the health URL;
 * the base stop stops the named container, runs the `strata launch --stop` line
 * `stopCommands` names for the binary plan, and signals the
 * tracked process. The model the engine serves is the config model (or the
 * engine's own pick when none is named), and the engine downloads it itself, so
 * the deploy step runs no model download of its own. When the config names no
 * model, `discoverModel` queries the running engine's model endpoint through
 * the terminal for the id it actually loaded (family and size sized to the
 * host), so the registrar publishes the served model, not a placeholder.
 */
export class StrataAdapter extends EngineAdapter {
    id = 'strata';
    supports = { docker: true, local: true, binary: true };
    /**
     * The `.gguf` and `.safetensors` artifact extensions: the hub-cache scan
     * offers cached repos holding either (the Terminal loads both forms). The
     * flat model-directory scan lists nothing (the engine picks its own
     * model), and the model rule never reads a local artifact name here.
     */
    modelFileExtensions = ['.gguf', '.safetensors'];
    /**
     * The port a bare config launches on: 8080, the port the strata launch
     * CLI binds by default.
     */
    defaultPort = 8080;
    /**
     * The build mode a bare config renders: the binary install is the
     * README's one-line path (the one docs/AI_SETUP.md walks an agent
     * through), so a config naming no mode renders the binary plan.
     */
    defaultBuildMode = 'binary';
    /** The ghcr image the base `deployDockerPlan` pulls and the docker plan runs. */
    dockerImage() {
        return STRATA_DOCKER_IMAGE;
    }
    /**
     * requiresEngineDirectory: the source-build plan runs the OS wrapper from
     * inside the checkout, so a launch without the platform's engine directory
     * fails at the base gate before any acquisition or spawn. The binary plan
     * (the PATH command) is intercepted in `deploy` before that gate.
     */
    requiresEngineDirectory = true;
    /**
     * launchBinaryInCheckout: the source-build wrapper (setup.sh, the .bat on
     * Windows) is a bare name in the checkout, and spawn resolves a bare name
     * against the PATH, not the cwd, so the shared argv rule joins it to an
     * absolute path and stamps plan.argv. The binary plan's `strata` never
     * reaches the rule: `deploy` intercepts that branch.
     */
    launchBinaryInCheckout = true;
    constructor(host = nodeLifecycleHost, acquire = syncEngineForDeploy) {
        super(host, acquire);
    }
    parameters() {
        return STRATA_PARAMETERS;
    }
    modelRef(config) {
        // Strata serves the model under the name the config names (or the engine
        // default when none), so the registrar publishes that name and a chat turn
        // routes to it.
        const model = strataModelKey(config);
        return model !== '' ? this.modelRefFor(model) : { id: 'strata', name: 'Strata' };
    }
    async discoverModel(config) {
        // A config that names a model already routes through modelRef; discovery
        // answers only for the model the engine auto-selected for the host.
        if (strataModelKey(config) !== '') {
            return undefined;
        }
        // The terminal query: curl the running engine's model list, capped at a
        // few seconds so a down engine fails fast rather than parking the
        // register route. A host without output capture cannot read the answer,
        // so it discovers nothing and the route falls back to modelRef.
        const runStream = this.host.runStream;
        if (runStream === undefined) {
            return undefined;
        }
        const port = this.port(config);
        const chunks = [];
        const outcome = await runStream.call(this.host, `curl -fsS --max-time 3 http://127.0.0.1:${port}/v1/models`, (chunk) => {
            chunks.push(chunk);
        });
        if (!outcome.ok) {
            return undefined;
        }
        const id = strataServedModelId(chunks.join(''));
        return id === undefined ? undefined : { id, name: id };
    }
    modelInput(config) {
        // Strata's models read pictures and the vision control is on by default
        // (on, gpu, and cpu all enable a vision runner), so only 'off' withholds
        // the Image input on the DSH model row.
        return config.vision === 'off' ? ['text'] : ['text', 'image'];
    }
    /**
     * signatureBinary: the docker plan's host process is docker run of the ghcr
     * image (the base image arm); the binary and source-build plans run the
     * strata command, the command-line marker the reserve probe matches on.
     */
    signatureBinary(config) {
        return super.signatureBinary(config) ?? 'strata';
    }
    renderLaunch(config, _hw) {
        const port = this.port(config);
        const model = strataModelKey(config);
        const modelId = model !== '' ? model : undefined;
        const customArgs = customArgFlags(config);
        const mode = this.buildMode(config);
        if (mode === 'docker') {
            // The container env is the spec surface's toEnv spellings (FAMILY,
            // CONTEXT, VISION, ...) plus the card's Custom Arguments, plus the model
            // the container serves. The model download happens inside the container
            // on first start into the strata-data volume, so no host download.
            const env = { ...envFromSpecs(STRATA_PARAMETERS, config), ...customArgEnv(config) };
            if (model !== '') {
                env.MODEL = model;
            }
            const envFlags = Object.entries(env).flatMap(([key, value]) => ['-e', `${key}=${value}`]);
            const containerName = this.containerName(port);
            return {
                engineId: this.id,
                kind: 'docker',
                argv: dockerRunArgv({
                    image: STRATA_DOCKER_IMAGE,
                    port,
                    // The detached Strata container names itself before the GPU flag,
                    // a token order of its own the skeleton preserves.
                    head: ['-d', '--name', containerName, '--gpus', 'all'],
                    tail: [
                        '--ulimit',
                        'memlock=-1:-1',
                        '--shm-size',
                        '2g',
                        '--stop-timeout',
                        '120',
                        '-v',
                        'strata-data:/data',
                        ...envFlags,
                    ],
                    command: customArgs,
                }),
                env: {},
                containerName,
                ...(modelId !== undefined ? { modelId } : {}),
                port,
                healthUrl: this.healthUrl(port),
                os: _hw.os,
            };
        }
        if (mode === 'binary') {
            // The strata Terminal the install script places on the PATH: a
            // non-interactive launch that downloads what it needs and serves.
            const flags = flagsFromSpecs(STRATA_PARAMETERS, config);
            return {
                engineId: this.id,
                kind: 'process',
                argv: [
                    'strata',
                    'launch',
                    ...(model !== '' ? ['--model', model] : []),
                    '--yes',
                    '--no-tui',
                    '--port',
                    String(port),
                    ...flags,
                    ...customArgs,
                ],
                env: {},
                ...(modelId !== undefined ? { modelId } : {}),
                port,
                healthUrl: this.healthUrl(port),
                os: _hw.os,
            };
        }
        // The source build: run the OS wrapper (setup.sh on Linux/Mac,
        // START-HERE.bat on Windows) with the model. It reuses the engine the Get
        // step built (the acquisition build step), downloads the named model, and
        // starts the engine. Running the wrapper (rather than a pre-written
        // run-<model> start script) is model-aware and self-contained, so the
        // launch does not depend on the build step having written a script for this
        // exact model. The deploy step resolves the wrapper to an absolute path in
        // the checkout before spawning.
        // The source-build wrapper is OS-specific (setup.sh on Linux/Mac,
        // START-HERE.bat on Windows), so the argv comes from the host OS's launch
        // function. The config reads (family, vision, context) are OS-agnostic and
        // resolve their defaults from the parameter surface, so the defaults have
        // one home.
        const { family, vision, context } = strataDefaults(config);
        const sourceLaunch = STRATA_SOURCE_LAUNCH[_hw.os];
        return {
            engineId: this.id,
            kind: 'process',
            argv: sourceLaunch({ model, family, vision, context, port, customArgs }),
            env: {},
            ...(modelId !== undefined ? { modelId } : {}),
            port,
            healthUrl: this.healthUrl(port),
            os: _hw.os,
        };
    }
    /**
     * deploy keeps only the build mode the shared rules cannot carry: the
     * binary plan's build step is the one-line Terminal install (never the git
     * sync the acquirer runs for the source build), and its bare `strata`
     * command spawns as-is from the PATH. The docker and source-build plans
     * delegate to the base dispatcher whole.
     */
    async deploy(plan, platform, onProgress, options) {
        const argv = plan.argv;
        if (plan.kind === 'process' && argv?.[0] === 'strata') {
            // Auto Rebuild off (the card's checkbox): the install is skipped and
            // the already-installed strata command starts. The install script
            // downloads the Terminal: the card's button reads "Downloading..."
            // for it, and its `$ <command>` line reaches the launch run's log
            // sink before the child spawns.
            if (autoRebuildEnabled(options?.autoRebuild)) {
                onProgress?.('download');
                const install = await auditRun(this.host, STRATA_BINARY_INSTALL, options?.onLog);
                if (!install.ok) {
                    return { ok: false, detail: `strata install failed: ${install.detail ?? 'unknown'}` };
                }
            }
            const handle = this.host.spawn(argv, plan.env ?? {}, platform?.engineDirectory);
            this.track(plan, handle);
            return { ok: true, handle };
        }
        return super.deploy(plan, platform, onProgress, options);
    }
    async healthCheck(plan, options) {
        // The Strata Terminal downloads its engine and the model files before it
        // can serve, so the health endpoint is not up for a long time (the model
        // download can be tens of gigabytes). A plain poll times out and reads the
        // start as broken, so this poll reads the tracked process's output and
        // reports the start phase: a 200 is ready, a process that ended before
        // readiness is failed, and a process still fetching its files after the
        // attempt cap is downloading (in progress, not a failure) so the card
        // re-polls instead of showing a broken launch. The shared logHealthPoll
        // wrap carries the URL-query rule (one `> GET` line ahead of the settled
        // verdict, retries silent).
        return logHealthPoll(options?.onLog, plan.healthUrl, async () => {
            const pollMs = options?.pollMs ?? HEALTH_POLL_DEFAULT_MS;
            const maxAttempts = options?.maxAttempts ?? HEALTH_POLL_MAX_ATTEMPTS;
            // The tracked handle is read before the loop: trackChild drops the map
            // entry when the child ends, so a late read would miss the exit state
            // the early-exit check needs.
            const handle = this.tracked(plan);
            let last = { status: 0, ok: false };
            let lastPreReady = null;
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                // The state read runs before the fetch: a child that settled (a crash,
                // a pkill, or a spawn failure) will never report 200, so the poll
                // ends here with a failed result instead of the full attempt cap.
                if (handle?.hasExited?.() === true) {
                    return {
                        healthy: false,
                        status: last.status,
                        state: 'failed',
                        detail: 'the engine process exited before it reported ready',
                    };
                }
                last = await this.host.fetch(plan.healthUrl);
                if (last.status === 200) {
                    return { healthy: true, status: 200, state: 'ready' };
                }
                // A running tracked process reports its start phase from its output. A
                // missing handle (no deploy tracked one, or the process already ended)
                // falls through to the plain poll: the health URL stays down, so the
                // loop times out and reads the start as failed.
                if (handle !== undefined) {
                    lastPreReady = strataPreReadyState(handle.logs ?? '');
                }
                if (pollMs > 0 && attempt < maxAttempts) {
                    await delay(pollMs);
                }
            }
            // The engine did not report ready within the attempt cap. If it was still
            // downloading its files, read the start as in progress (downloading): the
            // download is not a broken launch, and the card re-polls until the engine
            // reports ready. If the download was done and the engine was starting,
            // read the start as failed (a stuck start timed out).
            if (lastPreReady === 'downloading') {
                return {
                    healthy: false,
                    status: last.status,
                    state: 'downloading',
                    detail: 'the engine is still downloading its model files',
                };
            }
            return {
                healthy: false,
                status: last.status,
                state: 'failed',
                detail: `health check did not return 200 within ${maxAttempts} attempts`,
            };
        });
    }
    /**
     * stopCommands names the binary plan's CLI stop line, `strata launch
     * --stop`, which the base stop runs through its shared sequence. The
     * source-build plan has no strata command, so it stops by signalling the
     * tracked process.
     */
    stopCommands(plan) {
        return plan.kind === 'process' && plan.argv?.[0] === 'strata'
            ? ['strata launch --stop']
            : [];
    }
}
//# sourceMappingURL=strataAdapter.js.map
