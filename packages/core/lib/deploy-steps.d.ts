/**
 * The deploy-step mechanics the engine adapters drive: the command audit
 * (`auditRun`), the Auto Rebuild acquisition gate (`autoRebuildEnabled`), the
 * tracked-children bookkeeping (`trackChild`), the launch argv resolution
 * (`resolveLaunchArgv`), the model-artifact download rule
 * (`modelDownloadEntry`, `downloadModelArtifact`, `modelArtifactFilePath`),
 * the pid-tail stop (`stopProcessPlan`), the health poll with its URL logging
 * and delay (`pollHealth`, `logHealthPoll`, `delay`) and the poll-to-start-
 * phase map (`healthStateFromPoll`), and the config-file model-path stamp
 * (`configContentWithModelPath`). They run through a `LifecycleHost` and
 * touch no child process: the node host implementation
 * (`createNodeLifecycleHost`) stays in `packages/providers/src/adapters.ts`,
 * so the core base can inherit these steps while providers keeps the
 * child-process wiring.
 * @module dsh-plugin-local-infer/core/deploy-steps
 */
import type { CommandLogger, DeployResult, EngineLaunchState, HealthCheckOptions, HealthResult, LaunchPlan, LifecycleHost, ProcessHandle, RunOptions } from './adapter.ts';
import type { CommandOutcome } from './deps.ts';
import type { DefaultModel, ModelArtifactRef, ModelDownloadSource } from './models.ts';
/**
 * trackChild stores a spawned handle in the adapter's children map and ties
 * the entry's lifetime to the child's: when the child ends (a crash, a pkill,
 * or the adapter's own stop kill) the entry is dropped, so a later stop never
 * signals a pid a recycled process has taken over. A handle whose host cannot
 * watch (onExit absent) stays tracked until stop removes it.
 */
export declare function trackChild(children: Map<string, ProcessHandle>, key: string, handle: ProcessHandle): void;
/**
 * LaunchArgvPolicy tunes resolveLaunchArgv's first-token rule.
 * `joinBareName` extends the join to a bare relative token (no separator):
 * an engine whose launch command is a script inside the checkout (Strata's
 * setup.sh / START-HERE.bat, spawned with cwd = the engine directory) can
 * never resolve through the PATH and must be spelled as a checkout path.
 * Absent keeps the PATH rule for engines whose bare binaries the rebuild's
 * symlink step puts on the path.
 */
export interface LaunchArgvPolicy {
    joinBareName?: boolean;
}
/**
 * resolveLaunchArgv resolves a plan's launch argv against the engine
 * directory the spawn runs in: a relative path that carries a separator (a
 * build-tree binary, the NInfer Windows tree) is joined into an absolute
 * path, and a bare name (a binary on the path after the rebuild's symlink
 * step) is left as-is, so the spawn resolves the right command on every
 * platform. The policy's joinBareName extends the join to bare names for an
 * engine whose launch command lives only in the checkout.
 */
export declare function resolveLaunchArgv(engineDir: string | undefined, argv: readonly string[] | undefined, policy?: LaunchArgvPolicy): string[];
/**
 * autoRebuildEnabled reports whether a launch's engine acquisition steps
 * (the git sync with its conditional rebuild, the docker image pull, the
 * Strata binary installer, the compose `--pull` mode, the Get steps'
 * sync/build skip) run: the card's Auto Rebuild flag, with only an explicit
 * false disabling them so the already-present checkout, image, or binary
 * launches as-is. An absent flag (a CLI launch, a legacy caller) reads as
 * enabled. Every guard prices the flag through this one predicate, so the
 * absent-means-enabled rule cannot drift between adapters. It lives with the
 * deploy steps it gates (the docker pull, the compose up line, the checkout
 * acquisition), which is what keeps the launch-command formatter off the
 * adapter base (the cycle edge TASK-013 finding 26 recorded, broken here by
 * TASK-017).
 */
export declare function autoRebuildEnabled(autoRebuild?: boolean): boolean;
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
 * modelDownloadEntry builds the `DefaultModel` download entry one engine's
 * deploy step and the download routes share for one model artifact: the
 * engine id, the registry key the plan carried, the advertised model id as
 * the label, the Hugging Face repo URL, and the artifact file. A multi-file
 * artifact drops the `file` key so the download pulls the whole repo, whose
 * n-gram volume sits beside the shards the engine loads; the Infernix
 * Flash-Next shards are the entry that ships this way. A single-file artifact
 * keeps its file, so the download fetches just that file.
 */
export declare function modelDownloadEntry(engineId: string, modelId: string, artifact: ModelArtifactRef): DefaultModel;
/**
 * downloadModelArtifact runs one model artifact's gated `hf download` through
 * the audited rule (its `$ <command>` line reaches the log sink before the
 * child spawns) and reports the shared DeployResult: ok on success, or the
 * shared `model download failed: <detail>` (the `unknown` fallback for a
 * detail-less outcome) on failure. It is the one hf download every engine's
 * deploy step and the model-list routes run; the caller decides whether to
 * run it (the modelArtifactPresent gate) and what layout to target.
 */
export declare function downloadModelArtifact(host: LifecycleHost, entry: ModelDownloadSource, baseDir: string, useHubCache: boolean, log?: CommandLogger): Promise<DeployResult>;
/**
 * modelArtifactFilePath resolves the concrete file path a model artifact
 * lives at after its download, for the caller that serves or stamps that
 * path (Basalt). Under the hub-cache layout it is the deterministic snapshot
 * pick (hubCacheSnapshotFilePath); a null return means no snapshot holds the
 * file, which the caller reads as an artifact the download never delivered.
 * Under the flat layout it is the model-directory join.
 */
export declare function modelArtifactFilePath(entry: ModelDownloadSource, baseDir: string, useHubCache: boolean): string | null;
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
 * healthStateFromPoll maps a poll verdict onto the start phase an engine
 * reports: a healthy poll is ready; a result the poll loop already stamped
 * failed (its tracked child exited) passes that verdict through ahead of any
 * log read; and a poll that timed out reads starting when the tracked handle
 * has produced output (the engine is coming up) or failed when it has none,
 * so a silent or missing handle (no deploy tracked one) reads as a start
 * that never began. An engine whose healthCheck override adds the start-phase
 * reading runs the shared poll through this rule (Basalt does), so the phase
 * mapping has one home for a fifth engine too. An engine with its own phase
 * to read (Strata's download phase) keeps its own loop instead.
 */
export declare function healthStateFromPoll(result: HealthResult, handle?: ProcessHandle): EngineLaunchState;
/**
 * delay waits `ms` milliseconds. The health polls use it between attempts; a
 * poll interval of 0 skips the wait, which the tests use to run the loop
 * without a real sleep.
 */
export declare function delay(ms: number): Promise<void>;
/**
 * configContentWithModelPath returns config file content with the JSON
 * payload's first model entry stamped with the concrete artifact path,
 * replacing the renderLaunch placeholder (the deploy step calls it after the
 * model download resolves the real file). `fields` names a non-default
 * envelope: `arrayField` is the payload field holding the model entries and
 * `entryKey` the entry field the path lands in; the default is the Basalt
 * v2 shape (`models[0].model`), so a Basalt plan restamps unchanged. Content
 * that is not a JSON object carrying an entries array with at least one
 * object entry (a hand-built plan, a plan carrying an unrelated payload)
 * returns as-is: deploy still writes what the plan carries and never
 * crashes.
 */
export declare function configContentWithModelPath(content: string, modelPath: string, fields?: {
    arrayField?: string;
    entryKey?: string;
}): string;
//# sourceMappingURL=deploy-steps.d.ts.map
