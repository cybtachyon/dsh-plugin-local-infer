/**
 * Infer cache directory resolution: the plugin-owned locations under the user
 * home where engine checkouts live and engine config files land. One module
 * owns every `~/.cache/dsh/infer` path so adapters, routes, and view models
 * consume these builders instead of restating the literal. Models stay
 * outside it: the hub cache remains the model download home.
 * @module dsh-plugin-local-infer/core/infer-cache
 */

import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { hubCacheSnapshotFilePath } from './models.ts'

/**
 * dshInferCacheDirectory is the plugin's cache root:
 * `~/.cache/dsh/infer`. Engine checkouts and engine config files live under
 * it; model downloads do not.
 */
export function dshInferCacheDirectory(): string {
  return join(homedir(), '.cache', 'dsh', 'infer')
}

/**
 * dshEngineCacheDirectory is the default checkout home for one engine:
 * `~/.cache/dsh/infer/{engineId}` (e.g. `~/.cache/dsh/infer/basalt`). One
 * checkout per engine, never a subfolder of a model directory.
 */
export function dshEngineCacheDirectory(engineId: string): string {
  return join(dshInferCacheDirectory(), engineId)
}

/**
 * dshConfigCacheDirectory is the default home for engine config files the
 * plugin writes: `~/.cache/dsh/infer/config`. Engines that require a
 * specific placement are the exception; every other config file lands here
 * in a per-engine subdirectory (engineConfigFilePath composes it).
 */
export function dshConfigCacheDirectory(): string {
  return join(dshInferCacheDirectory(), 'config')
}

/**
 * engineConfigFilePath is the default landing path for one engine config
 * file: `~/.cache/dsh/infer/config/{engineId}/{fileName}`, the per-engine
 * subdirectory layout `LaunchPlan.configFile` documents. Engines that
 * require a specific placement compose their own path instead.
 */
export function engineConfigFilePath(engineId: string, fileName: string): string {
  return join(dshConfigCacheDirectory(), engineId, fileName)
}

/**
 * hfDownloadResultDirectory is the directory the hf CLI's hub-cache download
 * of one repo file lands in: the snapshot directory under
 * `models--{ns}--{name}/snapshots/` that holds the artifact, resolved
 * through hubCacheSnapshotFilePath. Returns null when the artifact is not in
 * the cache, which the caller reads as "fall back to the hub cache root as
 * the download base". A blank `file` names no artifact (a whole-repo
 * download has no single snapshot directory to name), so it resolves to null
 * for the same fallback.
 */
export function hfDownloadResultDirectory(
  hubCache: string,
  repoId: string,
  file: string,
): string | null {
  if (file === '') return null
  const path = hubCacheSnapshotFilePath(hubCache, repoId, file)
  return path === null ? null : dirname(path)
}
