import { auditRun, autoRebuildEnabled, downloadModelArtifact, modelDownloadEntry, pollHealth, resolveLaunchArgv, stopProcessPlan, trackChild, } from "./deploy-steps.js";
import { formatComposeDownCommand, formatLaunchCommand, stampComposeArgs, } from "./launch-command.js";
import { engineConfigFilePath } from "./infer-cache.js";
import { modelDownloadTarget } from "./hf-cache.js";
import { modelArtifactPresent } from "./models.js";
import { configFileFromSpecs } from "./spec-render.js";
/**
 * LAUNCH_STEPS is the step-name tuple the LaunchStep union derives from: the
 * one runtime home of the four phase names. The client machine mirrors the
 * tuple as its LAUNCH_PHASE_STATES (the card bundle carries no core code); the
 * ui suite pins the two sides equal so a name added on one side without the
 * other fails a test, not the button.
 */
export const LAUNCH_STEPS = ['prereqs', 'download', 'build', 'launch'];
/**
 * EngineAdapter is the abstract base one subclass implements per engine. The
 * base owns the lifecycle mechanics as template methods: `deploy` dispatches
 * the plan kind to the process, docker, and compose rules, and the base also
 * holds the health poll, the stop sequence, the children map (`track`,
 * `tracked`, `untrack`), the model-artifact download, the config-file render
 * and write, and the port, build-mode, container-name, health-URL, and
 * launch-signature resolutions. A subclass supplies `id`, `supports`,
 * `parameters`, and `renderLaunch` (plus the optional `modelRef`), and
 * declares its engine data and policy through the protected hooks
 * (`defaultPort`, `defaultBuildMode`, `dockerImage`, `signatureBinary`,
 * `signatureExtras`, `modelArtifacts`, `configFileName`, `configFormat`,
 * `configFileContent`, `stopCommands`, `requiresEngineDirectory`,
 * `launchBinaryInCheckout`) and through the public model-scan data
 * (`modelFileExtensions`, `modelScanExtensions`,
 * `modelScanRepoDirectories`) the Model dropdown scans read. An override
 * of a template method is reserved for
 * a step the shared sequence cannot carry (Strata's binary-install deploy and
 * download-phase health, Basalt's start-phase health map). `deploy` takes the
 * platform config so it clones the fork into the engine directory;
 * `healthCheck` takes poll options so the service prices the poll from the
 * config.
 */
export class EngineAdapter {
    /**
     * modelFileExtensions are the model artifact file extensions this engine
     * loads. The hub-cache model scan offers a cached repo whose snapshot
     * holds one of them, and the local-artifact-name rule
     * (isLocalArtifactName) reads a config model key ending in one as a file
     * the user owns rather than a registry key. The default is empty: an
     * engine that recognizes no artifact extension declares none, and the
     * scans offer it nothing its declaration does not name.
     */
    modelFileExtensions = [];
    /**
     * modelScanExtensions are the extensions the flat model-directory scan
     * lists in the Model dropdown: the top-level artifact files the engine
     * serves straight out of the directory. The default is empty, the form
     * for an engine whose models never come from a directory listing (its
     * dropdown offers the defaults list and the hub cache only).
     */
    modelScanExtensions = [];
    /**
     * modelScanRepoDirectories declares the directory form of the flat
     * model-directory scan: the listing offers the top-level Hugging Face
     * repo directories that hold a `.safetensors` weight file (the
     * ModelDirectoryEntry weight marker) instead of files matched against
     * modelScanExtensions. An engine whose server consumes a repo directory
     * (Hyper-Qwen's vLLM) declares true and leaves modelScanExtensions
     * empty; the default false keeps the file form.
     */
    modelScanRepoDirectories = false;
    /**
     * The build mode the engine renders when the config names no mode the
     * engine supports: 'local' (the source build), except for an engine whose
     * documented one-line install is the prebuilt binary (Strata declares
     * 'binary').
     */
    defaultBuildMode = 'local';
    /**
     * deploy dispatches the rendered plan to the shared rule for its kind: the
     * docker plan through deployDockerPlan, the compose plan through
     * deployComposePlan, and the process plan through deployProcessPlan. The
     * base owns the whole sequence; an adapter overrides only a build mode the
     * shared rules cannot carry (Strata's binary install) and delegates the
     * rest through super.
     */
    async deploy(plan, platform, onProgress, options) {
        if (plan.kind === 'docker') {
            return this.deployDockerPlan(plan, onProgress, options);
        }
        if (plan.kind === 'compose') {
            return this.deployComposePlan(plan, platform, onProgress, options);
        }
        return this.deployProcessPlan(plan, platform, onProgress, options);
    }
    /**
     * launchSignature is the launch signature the engine's toArgv/toEnv produce
     * for a config: the command marker signatureBinary names, the port it binds,
     * and the extra fields signatureExtras adds. The service's OS-reserve probe
     * matches running processes against these signatures to detect a foreign
     * local inference the plugin did not launch. An engine whose process leaves
     * no host process declares no signatureBinary marker, this returns
     * undefined, and the reserve falls back to the GPU-usage rule.
     */
    launchSignature(config = {}) {
        const binary = this.signatureBinary(config);
        if (binary === undefined) {
            return undefined;
        }
        return { binary, port: this.port(config), ...this.signatureExtras(config) };
    }
    /** The LifecycleHost the adapter drives its run, spawn, and fetch steps through. */
    host;
    /**
     * The engine processes this adapter spawned, keyed by planKey: track
     * fills it, tracked reads it, and untrack or the child's own exit empties
     * it.
     */
    children = new Map();
    /**
     * The checkout acquirer the base process deploy runs when the platform
     * names an engine directory and Auto Rebuild is on; undefined for an
     * adapter that never syncs a checkout (a core fixture, an engine with no
     * git source), whose deploy then skips the acquisition step.
     */
    acquire;
    /**
     * requiresEngineDirectory declares an engine whose process launch cannot
     * start without the platform's engine directory: the base deploy reports
     * the engine-directory failure before any acquisition or spawn. Default
     * false (a missing directory only skips the sync step); Strata's
     * source-build wrapper runs from inside the checkout, so it declares true.
     */
    requiresEngineDirectory = false;
    /**
     * launchBinaryInCheckout declares an engine whose launch command is a bare
     * name living inside the checkout (Strata's setup.sh / START-HERE.bat:
     * spawn resolves a bare name against the PATH, not the cwd): the shared
     * argv rule joins a bare first token against the engine directory too.
     * Default false keeps the rule of joining only a relative path that
     * carries a separator, the shape whose binaries resolve on the PATH.
     */
    launchBinaryInCheckout = false;
    /**
     * EngineAdapter binds the LifecycleHost the adapter drives its deploy,
     * health-check, and stop steps through, the optional checkout acquirer the
     * base process deploy runs for an engine-directory sync, and starts the
     * children map empty. Every subclass supplies its own host: each concrete
     * adapter's constructor defaults its host parameter to the node host and
     * its acquire parameter to the provider git sync and forwards both here,
     * and the test fixtures forward a stub.
     */
    constructor(host, acquire) {
        this.host = host;
        if (acquire !== undefined) {
            this.acquire = acquire;
        }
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
     * healthUrl is the URL the health poll reads for an engine bound to a
     * port: loopback-only (`127.0.0.1`), never the wildcard interface, with
     * the engine's `/health` endpoint. renderLaunch stamps the result on the
     * plan, so the plan's URL and the poll's URL are one spelling (the rule
     * ten render branches used to carry, drift row 15).
     */
    healthUrl(port) {
        return `http://127.0.0.1:${port}/health`;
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
    /**
     * dockerImage is the image this engine's docker plans pull and run. The
     * default is undefined, meaning the engine ships no docker image: its
     * docker deploy fails instead of spawning nothing. A docker-capable
     * engine declares its image here and inherits the whole pull-and-start
     * rule from deployDockerPlan.
     */
    dockerImage() {
        return undefined;
    }
    /**
     * containerName is the docker container a plan names for a port: the
     * `<engineId>-<port>` rule renderLaunch stamps onto the plan, and the
     * base stop signals the plan's name, so the launched container and the
     * container the stop step targets are one spelling (the rule three render
     * bodies used to carry, drift row 17).
     */
    containerName(port) {
        return `${this.id}-${port}`;
    }
    /**
     * signatureBinary is the command-line marker the reserve probe matches the
     * engine's process on: the resolved buildMode's declared dockerImage (a
     * docker run command line carries the image name), otherwise the engine's
     * declared local marker (the binary name its launch argv runs). The default
     * is undefined on both arms: an engine that declares no marker leaves no
     * matchable host process and launchSignature reports no signature. A
     * docker-capable engine overrides with `super.signatureBinary(config) ??
     * '<marker>'` to inherit the image arm; a local-only or compose engine
     * returns its marker directly.
     */
    signatureBinary(config) {
        if (this.buildMode(config) === 'docker') {
            return this.dockerImage();
        }
        return undefined;
    }
    /**
     * signatureExtras are the engine-specific signature fields the base merge
     * adds beside binary and port: Basalt's portInArgv false (its serve CLI
     * binds the port from the config file, so the matcher never sees the number
     * in the command line) and Hyper-Qwen's envKeys (the toEnv names of the
     * .env its compose file reads). The default adds none.
     */
    signatureExtras(_config) {
        return {};
    }
    /**
     * deployDockerPlan starts a docker plan through the shared pull-and-start
     * rule: while the launch's Auto Rebuild flag is on it reports the 'build'
     * progress phase and pulls this engine's dockerImage through auditRun,
     * returning a failed result before any spawn when the pull fails; then it
     * spawns the plan's raw argv and env and tracks the handle. The argv
     * stays raw because `docker` resolves on the PATH. The engine supplies
     * the image through dockerImage; one that declares none gets a failed
     * result, never a silent no-op spawn.
     */
    async deployDockerPlan(plan, onProgress, options) {
        const image = this.dockerImage();
        if (image === undefined) {
            return { ok: false, detail: `${this.id} ships no docker image` };
        }
        if (autoRebuildEnabled(options?.autoRebuild)) {
            onProgress?.('build');
            const pull = await auditRun(this.host, `docker pull ${image}`, options?.onLog);
            if (!pull.ok) {
                return { ok: false, detail: `docker pull failed: ${pull.detail ?? 'unknown'}` };
            }
        }
        const handle = this.host.spawn(plan.argv ?? [], plan.env ?? {});
        this.track(plan, handle);
        return { ok: true, handle };
    }
    /**
     * deployComposePlan starts a compose plan through the shared up rule: the
     * shared stampComposeArgs rule stamps the platform's docker-tag field onto
     * the plan as the card's compose arguments (the profile the up step
     * selects), so the up line and the card's Logs section agree; the core
     * `formatLaunchCommand` is the single source of the up line, whose Auto
     * Rebuild `--pull` rule starts the already-present image when the flag is
     * off; the run reports the 'build' progress phase only when the rebuild is
     * on, the rule the pull-guarded docker deploy follows; and auditRun logs
     * the `$ <command>` line through the run's log sink before the child
     * spawns. A compose up is a short-lived
     * command, so a successful result carries no tracked handle, and the
     * health poll polls the plan's URL with nothing to ride.
     */
    async deployComposePlan(plan, platform, onProgress, options) {
        stampComposeArgs(plan, platform);
        const autoRebuild = autoRebuildEnabled(options?.autoRebuild);
        const command = formatLaunchCommand(plan, autoRebuild);
        if (command === undefined) {
            return { ok: false, detail: 'compose plan carries no command' };
        }
        if (autoRebuild) {
            onProgress?.('build');
        }
        const up = await auditRun(this.host, command, options?.onLog);
        if (!up.ok) {
            return { ok: false, detail: `compose up failed: ${up.detail ?? 'unknown'}` };
        }
        return { ok: true };
    }
    /**
     * modelArtifacts is the per-model deploy data this engine's process deploy
     * downloads from: the map from the model registry key (the plan's modelId)
     * to the artifact (its repo, artifact file, optional full file list, and
     * advertised model id) that ensureModelDownloads reads. The maps are
     * provider data (each engine's own `*_MODEL_ARTIFACTS`), so the engine
     * supplies its map here and the base never imports the providers. The
     * default is undefined: an engine whose artifact path is resolved from the
     * plan's model file rather than a registry key (Basalt) declares none and
     * drives the shared download steps itself.
     */
    modelArtifacts() {
        return undefined;
    }
    /**
     * modelRefFor renders the modelRef pair for one advertised id: the id the
     * engine serves on its OpenAI endpoint is also the display name the
     * registrar publishes, so id and name carry the same string (the shape the
     * five artifact-lookup and served-name modelRef bodies spelled; an engine
     * whose entry id differs from its display name, like Hyper-Qwen's fixed
     * pair, composes the object itself).
     */
    modelRefFor(advertisedId) {
        return { id: advertisedId, name: advertisedId };
    }
    /**
     * ensureModelDownloads runs the shared model-artifact download rule once for
     * a process plan: it reads this engine's modelArtifacts() map at the plan's
     * modelId, and an unmapped key is a local artifact file name the user owns
     * (a directory-scanned model) that launches as-is with no download and no
     * host call. A mapped artifact resolves the download target (the hub-cache
     * layout for the default model directory, the flat `--local-dir` target for
     * a user override), builds the one download entry, and short-circuits on
     * the shared presence gate: a model the Get steps already downloaded (the
     * deterministic snapshot, never a bare blobs folder) launches without a
     * re-fetch, so a launch after a Get downloads nothing. Only when a download
     * actually runs does it report the 'download' progress phase (the accurate
     * placement the plan asked every engine to share) and run the gated,
     * audited hf download; a failure returns through the shared detail.
     */
    async ensureModelDownloads(plan, options) {
        const artifacts = this.modelArtifacts();
        const modelId = plan.modelId;
        const artifact = artifacts !== undefined && modelId !== undefined ? artifacts[modelId] : undefined;
        if (artifact === undefined || modelId === undefined) {
            // A plan that names no model key, or one the map does not name, is a
            // local file name (the renderLaunch rule stamps it), not a registry
            // artifact: the file the user already has on disk launches untouched.
            return { ok: true };
        }
        // The hub-cache layout (no --local-dir) applies when the model directory
        // is the plugin default; a user override keeps the flat --local-dir target.
        const { baseDir, useHubCache } = modelDownloadTarget(plan.modelDirectory);
        const entry = modelDownloadEntry(this.id, modelId, artifact);
        // A model the shared Get-steps routine already downloaded is on disk, so
        // the deploy step skips the re-fetch and a launch after a Get does no
        // duplicate download. Presence is the deterministic snapshot the resolved
        // layout holds (modelArtifactPresent), never a bare blobs folder: a cache
        // whose snapshot links are missing re-runs the cheap hf download, which
        // reuses the blobs and writes the links.
        if (modelArtifactPresent(entry, baseDir, useHubCache)) {
            return { ok: true };
        }
        // The 'download' phase is reported only when a download actually runs, so
        // a launch whose artifact is already on disk reports no download step.
        options?.onProgress?.('download');
        return downloadModelArtifact(this.host, entry, baseDir, useHubCache, options?.onLog);
    }
    /**
     * configFileName is the name of the config file this engine's deploy
     * writes, inside the engine's config cache subdirectory: the base composes
     * the landing path (configFilePath), renders the content from the
     * parameter surface (configFileContent), lands it in the process deploy,
     * and renderLaunch stamps the pair onto the plan. The default is
     * undefined: an engine that carries every setting in argv or env declares
     * no file, and the base renders and writes nothing.
     */
    configFileName() {
        return undefined;
    }
    /**
     * configFormat is the on-disk format configFileContent renders: 'json' for
     * every shipped engine today; an engine whose config file is YAML or a
     * flat .env document declares that format here.
     */
    configFormat() {
        return 'json';
    }
    /**
     * configFilePath is where this engine's config file lands: the shared
     * engineConfigFilePath home composed with the engine id and the declared
     * configFileName, the one home of the path rule. Undefined for an engine
     * that declares no config file name.
     */
    configFilePath() {
        const fileName = this.configFileName();
        return fileName === undefined ? undefined : engineConfigFilePath(this.id, fileName);
    }
    /**
     * configFileContent renders this engine's config-file body through the
     * shared configFileFromSpecs renderer over its own parameter surface in
     * the declared configFormat: the specs with a `config` deploy target are
     * the whole render declaration. An engine whose file needs a shape the
     * block map cannot carry (Basalt's versioned envelope) overrides this.
     */
    configFileContent(config) {
        return configFileFromSpecs(this.parameters(), config, this.configFormat());
    }
    /**
     * renderConfigFile composes the plan's `configFile` pair: the declared
     * landing path and the rendered content. renderLaunch stamps the result,
     * and the base process deploy writes it before the spawn. Undefined for
     * an engine that declares no config file name: that declaration is how an
     * engine opts out of config-file support.
     */
    renderConfigFile(config) {
        const path = this.configFilePath();
        if (path === undefined) {
            return undefined;
        }
        return { path, content: this.configFileContent(config) };
    }
    /**
     * beforeSpawn runs the engine's pre-spawn steps in the shared process
     * sequence: a model download, a config artifact stamp, a chat-template
     * rewrite. The default passes; the options carry the run's log sink and
     * progress sink, so a step logs its `$ <command>` line and reports its
     * 'download' phase where the deleted per-adapter bodies did. A failed
     * result returns through the build-log wrapper and skips the spawn.
     */
    async beforeSpawn(_plan, _options) {
        return { ok: true };
    }
    /**
     * resolveProcessArgv resolves a process plan's launch argv against the
     * engine directory through the shared resolveLaunchArgv rule: a relative
     * path is joined into an absolute one, and a bare first token joins too
     * only when the engine declares launchBinaryInCheckout.
     */
    resolveProcessArgv(plan, engineDir) {
        return resolveLaunchArgv(engineDir, plan.argv, {
            joinBareName: this.launchBinaryInCheckout,
        });
    }
    /**
     * deployProcessPlan runs the local-build sequence once for every engine:
     * the requiresEngineDirectory gate, the gated checkout acquisition (the
     * captured build logs wrap every later result through withLogs), the
     * beforeSpawn hook, the plan configFile write, the launch argv resolution
     * stamped onto plan.argv before the spawn (the launch record must name the
     * argv the spawn really ran, the re-link rule), then the tracked spawn.
     */
    async deployProcessPlan(plan, platform, onProgress, options) {
        const engineDir = platform?.engineDirectory;
        if (this.requiresEngineDirectory && engineDir === undefined) {
            // Strata's hard-fail message, kept verbatim: a source build cannot
            // run its OS wrapper without the Get-step checkout.
            return {
                ok: false,
                detail: 'the source build needs an engine directory (the Get step checkout) to run the OS wrapper',
            };
        }
        let buildLogs = '';
        if (engineDir !== undefined && autoRebuildEnabled(options?.autoRebuild)) {
            const acquire = this.acquire;
            if (acquire !== undefined) {
                const sync = await acquire(this.host, {
                    engineId: this.id,
                    directory: engineDir,
                    // engineDir is platform?.engineDirectory, so the enclosing
                    // engineDir guard has already settled platform: the else arm can
                    // never spread.
                    ...(platform !== undefined ? { platform } : /* istanbul ignore next */ {}),
                    ...(options !== undefined ? { options } : {}),
                    // The host OS the plan rendered for: a Windows host reads the
                    // engine's Windows build steps (the vcpkg route) when the user
                    // carries no build-command override.
                    ...(plan.os !== undefined ? { os: plan.os } : {}),
                    ...(onProgress !== undefined ? { onProgress } : {}),
                });
                buildLogs = sync.buildLogs;
                if (!sync.ok) {
                    return { ok: false, detail: sync.detail ?? 'unknown', logs: buildLogs };
                }
            }
        }
        // Drift row 14: the identical build-log wrapper leaves the five adapters
        // and lives here; an engine whose sync captured output rides it onto
        // every later result, ok or failed.
        const withLogs = (result) => buildLogs !== '' ? { ...result, logs: buildLogs } : result;
        const hookOptions = {
            ...options,
            ...(onProgress !== undefined ? { onProgress } : {}),
        };
        const before = await this.beforeSpawn(plan, hookOptions);
        if (!before.ok) {
            return withLogs(before);
        }
        if (plan.configFile !== undefined) {
            // The base lands the plan's config file here: after beforeSpawn, so a
            // content stamp inside the hook (Basalt's model path) rides into the
            // written bytes, and before the argv resolution and spawn, so the
            // engine's config flag points at a path that exists (Questionnaire
            // answer 3: no adapter calls the write step itself).
            if (this.host.writeFile === undefined) {
                return withLogs({ ok: false, detail: 'the host cannot write the config file' });
            }
            await this.host.writeFile(plan.configFile.path, plan.configFile.content);
        }
        const resolvedArgv = this.resolveProcessArgv(plan, engineDir);
        const originalArgv = plan.argv ?? [];
        if (resolvedArgv.length !== originalArgv.length ||
            resolvedArgv.some((token, index) => token !== originalArgv[index])) {
            // The launch record reads plan.argv, and the re-link rule matches the
            // record against the live spawn: the stamp keeps them naming the same
            // command (findings 1 and 3).
            plan.argv = resolvedArgv;
        }
        const handle = this.host.spawn(resolvedArgv, plan.env ?? {}, engineDir);
        this.track(plan, handle);
        return withLogs({ ok: true, handle });
    }
    /**
     * healthCheck polls the plan's health URL through the shared pollHealth
     * loop until a 200 or the attempt cap, riding the tracked child handle
     * into the poll: a child that exits (a crash, a pkill, a spawn failure)
     * ends the poll at once with the failed result instead of burning the
     * whole cap. This is the default health reading; the override point is an
     * engine whose start has a phase to read from it (Basalt maps the verdict
     * onto the start phase through healthStateFromPoll, Strata reads its
     * download phase from the tracked process output); the poll loop itself is
     * shared.
     */
    async healthCheck(plan, options) {
        return pollHealth(this.host, plan, options, this.tracked(plan));
    }
    /**
     * stop runs the shared stop sequence for the plan: the named container's
     * `docker stop` (a docker plan that names one) or the compose plan's
     * `formatComposeDownCommand` line, then the engine's `stopCommands` lines,
     * then the tracked handle's kill with its map entry dropped, or for an
     * untracked plan the pid tail: stopProcessPlan signals the pid a stored
     * launch record stamped, reaching a process this adapter instance did not
     * spawn (an engine a DSH restart re-adopted). The order is binding: a plan
     * that names both a container or compose stack and a re-adopted pid gets
     * both signals, so the stop never returns after its head. An engine adds
     * its own stop lines through `stopCommands`. The optional `log` is the stop
     * run's log sink: every command writes its `$ <command>` line through it
     * before the child runs, so the stop's live run reads the command first; a
     * stop that only signals a tracked handle logs nothing.
     */
    async stop(plan, log) {
        if (plan.kind === 'docker' && plan.containerName !== undefined) {
            await auditRun(this.host, `docker stop ${plan.containerName}`, log);
        }
        if (plan.kind === 'compose') {
            // The down head is gated on the plan kind, so an engine that never
            // renders a compose plan never runs one, and the stop keeps going to
            // the handle kill or the pid tail below (finding 7's order).
            await auditRun(this.host, formatComposeDownCommand(plan), log);
        }
        for (const command of this.stopCommands(plan)) {
            await auditRun(this.host, command, log);
        }
        const handle = this.tracked(plan);
        if (handle !== undefined) {
            handle.kill();
            this.untrack(plan);
            return;
        }
        await stopProcessPlan(this.host, plan, log);
    }
    /**
     * stopCommands returns the engine-specific stop command lines the base stop
     * runs (through auditRun, in order) after the container stop and before the
     * tracked-handle kill or the pid tail. The default is none; an engine whose
     * CLI carries its own stop command declares it here (Strata names
     * `strata launch --stop` for its binary plan).
     */
    stopCommands(_plan) {
        return [];
    }
}
//# sourceMappingURL=adapter.js.map
