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

import { isAbsolute, join } from 'node:path'
import { commandLogLine, urlLogLine } from './run-log.ts'
import type {
  CommandLogger,
  DeployResult,
  EngineLaunchState,
  FetchResult,
  HealthCheckOptions,
  HealthResult,
  LaunchPlan,
  LifecycleHost,
  ProcessHandle,
  RunOptions,
} from './adapter.ts'
import type { CommandOutcome } from './deps.ts'
import { hfDownloadCommand, hubCacheSnapshotFilePath, repoIdFromUrl } from './models.ts'
import type { DefaultModel, ModelArtifactRef, ModelDownloadSource } from './models.ts'

/**
 * trackChild stores a spawned handle in the adapter's children map and ties
 * the entry's lifetime to the child's: when the child ends (a crash, a pkill,
 * or the adapter's own stop kill) the entry is dropped, so a later stop never
 * signals a pid a recycled process has taken over. A handle whose host cannot
 * watch (onExit absent) stays tracked until stop removes it.
 */
export function trackChild(
  children: Map<string, ProcessHandle>,
  key: string,
  handle: ProcessHandle,
): void {
  children.set(key, handle)
  handle.onExit?.(() => {
    // Compare identity before deleting: a newer launch that already replaced
    // this key's entry keeps its handle, and only the ended child's entry
    // goes.
    if (children.get(key) === handle) {
      children.delete(key)
    }
  })
}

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
  joinBareName?: boolean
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
export function resolveLaunchArgv(
  engineDir: string | undefined,
  argv: readonly string[] | undefined,
  policy?: LaunchArgvPolicy,
): string[] {
  const resolved = [...(argv ?? [])]
  const first = resolved[0]
  if (
    engineDir !== undefined &&
    first !== undefined &&
    !isAbsolute(first) &&
    (first.includes('\\') || first.includes('/') || policy?.joinBareName === true)
  ) {
    resolved[0] = join(engineDir, first)
  }
  return resolved
}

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
export function autoRebuildEnabled(autoRebuild?: boolean): boolean {
  return autoRebuild !== false
}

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
export async function auditRun(
  host: LifecycleHost,
  command: string,
  log?: CommandLogger,
  options?: RunOptions,
): Promise<CommandOutcome> {
  log?.(commandLogLine(command))
  const outcome = await host.run(command, options)
  if (log !== undefined && outcome.ok && outcome.stdout !== undefined && outcome.stdout !== '') {
    // The host capped the tail (COMMAND_DETAIL_TAIL), so a docker pull or an
    // hf download lands its closing lines without refilling the run.
    log(outcome.stdout.endsWith('\n') ? outcome.stdout : `${outcome.stdout}\n`)
  }
  return outcome
}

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
export function modelDownloadEntry(
  engineId: string,
  modelId: string,
  artifact: ModelArtifactRef,
): DefaultModel {
  const files = artifact.files ?? [artifact.file]
  return {
    engineId,
    modelId,
    label: artifact.modelId,
    url: `https://huggingface.co/${artifact.repo}`,
    ...(files.length > 1 ? {} : { file: artifact.file }),
  }
}

/**
 * downloadModelArtifact runs one model artifact's gated `hf download` through
 * the audited rule (its `$ <command>` line reaches the log sink before the
 * child spawns) and reports the shared DeployResult: ok on success, or the
 * shared `model download failed: <detail>` (the `unknown` fallback for a
 * detail-less outcome) on failure. It is the one hf download every engine's
 * deploy step and the model-list routes run; the caller decides whether to
 * run it (the modelArtifactPresent gate) and what layout to target.
 */
export async function downloadModelArtifact(
  host: LifecycleHost,
  entry: ModelDownloadSource,
  baseDir: string,
  useHubCache: boolean,
  log?: CommandLogger,
): Promise<DeployResult> {
  const download = await auditRun(host, hfDownloadCommand(entry, baseDir, useHubCache), log)
  if (!download.ok) {
    return { ok: false, detail: `model download failed: ${download.detail ?? 'unknown'}` }
  }
  return { ok: true }
}

/**
 * modelArtifactFilePath resolves the concrete file path a model artifact
 * lives at after its download, for the caller that serves or stamps that
 * path (Basalt). Under the hub-cache layout it is the deterministic snapshot
 * pick (hubCacheSnapshotFilePath); a null return means no snapshot holds the
 * file, which the caller reads as an artifact the download never delivered.
 * Under the flat layout it is the model-directory join.
 */
export function modelArtifactFilePath(
  entry: ModelDownloadSource,
  baseDir: string,
  useHubCache: boolean,
): string | null {
  if (useHubCache) {
    return hubCacheSnapshotFilePath(baseDir, repoIdFromUrl(entry.url), entry.file ?? '')
  }
  return entry.file === undefined || entry.file === ''
    ? null
    : join(baseDir, entry.file)
}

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
export async function stopProcessPlan(
  host: LifecycleHost,
  plan: LaunchPlan,
  log?: CommandLogger,
): Promise<void> {
  if (plan.pid === undefined) return
  const command = plan.os === 'windows' ? `taskkill /PID ${plan.pid} /T` : `kill ${plan.pid}`
  const outcome = await auditRun(host, command, log)
  if (!outcome.ok) {
    throw new Error(`stop: signal pid ${plan.pid} failed: ${outcome.detail ?? 'unknown'}`)
  }
}

/**
 * The health poll's defaults: the interval between attempts in ms and the
 * attempt cap. The service passes the config's healthPollMs and
 * healthMaxAttempts through, and an adapter that polls without options (or
 * with a partial one) reads these, so the defaults have one home.
 */
export const HEALTH_POLL_DEFAULT_MS = 1_000
export const HEALTH_POLL_MAX_ATTEMPTS = 120

/**
 * logHealthPoll brackets a health poll with the URL-query logging rule (the
 * exec rule's URL twin): the one `> GET <url>` line reaches the run's log
 * sink before the first request, the retries stay silent, and the settled
 * verdict line (`> GET <url> ready`, Strata's still-downloading line, or the
 * `!!` failure with the last detail) lands after the poll returns. The
 * shared poll and the Strata poll both wrap their loop in this, so the rule
 * has one home. `log` absent (a headless poll) runs the poll unlogged.
 */
export async function logHealthPoll(
  log: CommandLogger | undefined,
  url: string,
  poll: () => Promise<HealthResult>,
): Promise<HealthResult> {
  log?.(urlLogLine(url))
  const result = await poll()
  if (log !== undefined) {
    log(
      result.healthy
        ? urlLogLine(url, 'ready')
        : result.state === 'downloading'
          ? urlLogLine(url, `still downloading${result.detail !== undefined ? `: ${result.detail}` : ''}`)
          : `!! health check failed for ${url}: ${result.detail ?? `last status ${result.status ?? 'unknown'}`}\n`,
    )
  }
  return result
}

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
export async function pollHealth(
  host: LifecycleHost,
  plan: LaunchPlan,
  options?: HealthCheckOptions,
  handle?: ProcessHandle,
): Promise<HealthResult> {
  return logHealthPoll(options?.onLog, plan.healthUrl, async () => {
    const pollMs = options?.pollMs ?? HEALTH_POLL_DEFAULT_MS
    const maxAttempts = options?.maxAttempts ?? HEALTH_POLL_MAX_ATTEMPTS
    let last: FetchResult = { status: 0, ok: false }
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      // The state read runs before the fetch: a child that settled (a crash,
      // a pkill, or a spawn failure) will never report 200, so the poll ends
      // here with a failed result naming the exit.
      if (handle?.hasExited?.() === true) {
        return {
          healthy: false,
          state: 'failed',
          detail: 'the engine process exited before it reported ready',
        }
      }
      last = await host.fetch(plan.healthUrl)
      if (last.status === 200) {
        return { healthy: true, status: 200 }
      }
      if (pollMs > 0 && attempt < maxAttempts) {
        await delay(pollMs)
      }
    }
    return {
      healthy: false,
      status: last.status,
      detail: `health check did not return 200 within ${maxAttempts} attempts`,
    }
  })
}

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
export function healthStateFromPoll(
  result: HealthResult,
  handle?: ProcessHandle,
): EngineLaunchState {
  if (result.healthy) {
    return 'ready'
  }
  if (result.state === 'failed') {
    return 'failed'
  }
  return handle !== undefined && (handle.logs ?? '') !== '' ? 'starting' : 'failed'
}

/**
 * delay waits `ms` milliseconds. The health polls use it between attempts; a
 * poll interval of 0 skips the wait, which the tests use to run the loop
 * without a real sleep.
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms)
  })
}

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
export function configContentWithModelPath(
  content: string,
  modelPath: string,
  fields?: { arrayField?: string; entryKey?: string },
): string {
  let envelope: unknown
  try {
    envelope = JSON.parse(content)
  } catch {
    return content
  }
  const arrayField = fields?.arrayField ?? 'models'
  const entryKey = fields?.entryKey ?? 'model'
  const entries =
    envelope !== null && typeof envelope === 'object'
      ? (envelope as Record<string, unknown>)[arrayField]
      : undefined
  if (
    !Array.isArray(entries) ||
    entries.length === 0 ||
    entries[0] === null ||
    typeof entries[0] !== 'object'
  ) {
    return content
  }
  entries[0] = { ...(entries[0] as Record<string, unknown>), [entryKey]: modelPath }
  return JSON.stringify(envelope, null, 2)
}
