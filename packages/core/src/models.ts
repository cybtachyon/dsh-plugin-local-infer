import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * DefaultModel is one entry of the plugin's default model list: the engine it
 * belongs to, the registry key the config `model` field carries, the display
 * label the card's Model dropdown shows, the Hugging Face repo URL the model
 * download pulls from, and the optional artifact file the download targets and
 * the presence check looks for in the model directory. An entry without a
 * `file` downloads the whole repo, and the presence check looks for the
 * repo-name directory the download leaves behind.
 */
export interface DefaultModel {
  engineId: string
  modelId: string
  label: string
  url: string
  file?: string
}

/**
 * ModelDownloadSource is the half of a DefaultModel the presence check, the
 * hf CLI command, and the hub-cache lookup read: the Hugging Face repo URL
 * and the optional artifact file. A full list entry satisfies it, and an
 * adapter that only resolves the download pair composes just these fields
 * instead of restating the entry's inert registry data.
 */
export type ModelDownloadSource = Pick<DefaultModel, 'url' | 'file'>

/**
 * ModelArtifactRef is the per-model deploy data an engine's modelArtifacts()
 * map carries: the Hugging Face repo the download pulls from, the artifact
 * file it lands as, the optional full file list when the artifact ships in
 * several files, and the model id the engine advertises. The three engine
 * artifact shapes (NInfer, llama.cpp, Infernix) satisfy it structurally; the
 * maps themselves stay provider data (core cannot import providers), so the
 * base reads them only through the adapter hook.
 */
export interface ModelArtifactRef {
  repo: string
  file: string
  files?: string[]
  modelId: string
}

/**
 * artifactForModelKey resolves the artifact a model key deploys from an
 * engine's artifact map: the entry the key names, falling back to the entry
 * named `fallbackKey` when the key names no entry, so a bare config always
 * renders a plan. The maps and the fallback key are engine data the caller
 * passes; the lookup rule (the three adapters' identical artifactFor
 * helpers) has one home here. The fallback key must name an entry; the
 * engines' own non-null assertion of it is the same rule.
 */
export function artifactForModelKey<T extends ModelArtifactRef>(
  artifacts: Record<string, T>,
  modelKey: string | undefined,
  fallbackKey: string,
): T {
  const artifact = modelKey !== undefined ? artifacts[modelKey] : undefined
  return artifact ?? artifacts[fallbackKey]!
}

/**
 * isLocalArtifactName reports whether a model key names a local artifact
 * file instead of a registry entry: the key ends with one of the engine's
 * artifact extensions, so renderLaunch names the key itself as the artifact
 * file (a directory-scanned model the user owns) rather than the artifact
 * map's entry. The extensions are engine data the caller passes.
 */
export function isLocalArtifactName(modelKey: string, extensions: readonly string[]): boolean {
  return extensions.some((extension) => modelKey.endsWith(extension))
}

/**
 * repoIdFromUrl turns a Hugging Face repo URL into the `owner/name` repo id
 * the hf CLI takes. A URL with no owner/name pair reads as an empty id, which
 * the command builder degrades to a repo-less download the caller rejects.
 */
export function repoIdFromUrl(url: string): string {
  const match = url.match(/huggingface\.co\/([^/\s]+)\/([^/\s]+)/)
  if (match === null || match[1] === undefined || match[2] === undefined) return ''
  return `${match[1]}/${match[2]}`
}

/**
 * repoNameFromUrl is the last path segment of a Hugging Face repo URL: the
 * directory name a whole-repo `hf download --local-dir` leaves in the model
 * directory.
 */
export function repoNameFromUrl(url: string): string {
  const repo = repoIdFromUrl(url)
  const slash = repo.lastIndexOf('/')
  return slash >= 0 ? repo.slice(slash + 1) : repo
}

/**
 * hubCacheModelDirectory is the per-model directory the hf CLI creates in the
 * hub cache for one repo id: `models--{namespace}--{name}`. A repo id without
 * an owner/name pair reads as an empty directory name, which the callers
 * handle as an absent model.
 */
export function hubCacheModelDirectory(repoId: string): string {
  const slash = repoId.lastIndexOf('/')
  if (slash <= 0) return ''
  return `models--${repoId.slice(0, slash)}--${repoId.slice(slash + 1)}`
}

/**
 * isModelDirectoryOverridden reports whether a model directory field (the
 * config's or a download request's) names a path (a non-blank string), the
 * one rule every download route and view model shares to decide the layout:
 * a named directory targets that directory flat (`--local-dir`), an unnamed
 * one takes the hub-cache layout (no `--local-dir`, the
 * `models--{ns}--{name}` directories the hf CLI writes into the hub cache).
 * The predicate form lets callers narrow the field to a string without
 * restating the blank check.
 */
export function isModelDirectoryOverridden(modelDirectory: unknown): modelDirectory is string {
  return typeof modelDirectory === 'string' && modelDirectory.trim() !== ''
}

/**
 * modelArtifactPath is the path a model download's artifact lands at in the
 * model directory: the entry's artifact file when it names one, else the
 * repo-name directory a whole-repo download leaves behind. With the hub-cache
 * layout (`useHubCache`), it resolves into the per-model cache directory's
 * `blobs` folder, the content-addressed store the hf CLI writes without
 * `--local-dir`; the `directory` is then the hub cache root, not the per-model
 * folder. Every presence decision (the card-facing checks and the engines'
 * deploy re-fetch gates) resolves the deterministic snapshot instead
 * (modelArtifactPresent); the hub-cache form here stays the blobs-store path.
 */
export function modelArtifactPath(
  entry: ModelDownloadSource,
  directory: string,
  useHubCache = false,
): string {
  if (useHubCache) {
    const modelDir = hubCacheModelDirectory(repoIdFromUrl(entry.url))
    if (modelDir !== '') return join(directory, modelDir, 'blobs')
  }
  if (entry.file !== undefined && entry.file !== '') {
    return join(directory, entry.file)
  }
  return join(directory, repoNameFromUrl(entry.url))
}

/**
 * hfDownloadFileCommand renders the hf CLI download for one repo and file
 * pair: the repo, the file (omitted when blank, a whole-repo download), the
 * `--local-dir` target when the hub-cache layout does not apply, and the
 * `--format human` flag. The flag overrides the non-TTY default (`auto` picks
 * `agent`, which prints no progress) so the hf CLI prints tqdm progress
 * lines to stderr, which the progress streaming tasks consume. The string is
 * the single source every hf download command renders through: the model and
 * chat-template builders below, and the Infernix extra-download commands the
 * Get step streams.
 */
export function hfDownloadFileCommand(
  repo: string,
  file: string,
  directory: string,
  useHubCache = false,
): string {
  const filePart = file !== '' ? ` ${file}` : ''
  const localDir = useHubCache ? '' : ` --local-dir ${directory}`
  return `hf download ${repo}${filePart}${localDir} --format human`
}

/**
 * hfDownloadCommand renders the hf CLI download for one model download
 * source: the repo, the artifact file when the entry names one, and the
 * `--local-dir` target. With the hub-cache layout (`useHubCache`), the `--local-dir` is
 * dropped so the hf CLI writes into the hub cache's `models--{ns}--{name}`
 * directory (the content-addressed `blobs/` plus the `snapshots/`). The
 * string is the single source the download route runs and the card shows
 * beside its Download button, rendered through hfDownloadFileCommand.
 */
export function hfDownloadCommand(
  entry: ModelDownloadSource,
  directory: string,
  useHubCache = false,
): string {
  const repo = repoIdFromUrl(entry.url)
  const file = entry.file !== undefined && entry.file !== '' ? entry.file : ''
  return hfDownloadFileCommand(repo, file, directory, useHubCache)
}

/**
 * The chat template file the hf CLI pulls into the model directory. The
 * NInfer deploy step and the template download route both target this name, so
 * a template the user selects lands where the engine reads it.
 */
export const CHAT_TEMPLATE_FILE = 'chat_template.jinja'

/**
 * hfChatTemplateCommand renders the hf CLI download for one chat template repo
 * reference into the model directory: the repo, the template file, and the
 * `--local-dir` target. With the hub-cache layout (`useHubCache`), the
 * `--local-dir` is dropped so the template lands in the hub cache's
 * `models--{ns}--{name}` directory. The string is the single source the
 * template download route runs and the card shows beside its Download button
 * and in the System dependencies box when the auto-download is unavailable,
 * rendered through hfDownloadFileCommand.
 */
export function hfChatTemplateCommand(
  repo: string,
  directory: string,
  useHubCache = false,
): string {
  return hfDownloadFileCommand(repo, CHAT_TEMPLATE_FILE, directory, useHubCache)
}

/**
 * chatTemplateArtifactPath is the path the flat-layout chat-template presence
 * check looks for: the template file joined onto the model directory. The
 * hub-cache layout resolves through chatTemplatePresent instead (the
 * deterministic snapshot pick), not through this join.
 */
export function chatTemplateArtifactPath(directory: string): string {
  return join(directory, CHAT_TEMPLATE_FILE)
}

/**
 * modelArtifactPresent reports whether a model download source's artifact is
 * on disk. With the hub-cache layout it resolves the deterministic hub-cache
 * snapshot holding the file (the same pick the model-directory display uses),
 * so a `blobs` folder left by any download never reads as present on its
 * own; a blank `file` (a whole-repo download) reads the repo's snapshot
 * directories. With the flat layout it checks the artifact path joined onto
 * the base directory. `baseDir` is the hub cache root under the cache layout,
 * the flat override otherwise.
 */
export function modelArtifactPresent(
  entry: ModelDownloadSource,
  baseDir: string,
  useHubCache = false,
): boolean {
  if (useHubCache) {
    return hubCacheSnapshotFilePath(baseDir, repoIdFromUrl(entry.url), entry.file ?? '') !== null
  }
  return existsSync(modelArtifactPath(entry, baseDir))
}

/**
 * chatTemplatePresent reports whether a chat template repo's template file is
 * on disk: the deterministic hub-cache snapshot pick under the hub-cache
 * layout (a per-repo `snapshots` folder alone never reads as present), the
 * flat file join otherwise. `baseDir` follows the modelArtifactPresent rule.
 */
export function chatTemplatePresent(repo: string, baseDir: string, useHubCache = false): boolean {
  if (useHubCache) {
    return hubCacheSnapshotFilePath(baseDir, repo, CHAT_TEMPLATE_FILE) !== null
  }
  return existsSync(chatTemplateArtifactPath(baseDir))
}

/**
 * hubCacheSnapshotFilePath resolves the concrete file path of one file in the
 * hub cache's snapshots, matching what the hf CLI treats as the active
 * revision: the commit recorded in `refs/main` wins when its directory under
 * `models--{ns}--{name}/snapshots/` holds the file; otherwise the snapshot
 * with the newest mtime wins, covering a repo with no ref and a ref naming a
 * commit that lacks the file. Ties break on readdir order. Returns null when
 * no snapshot holds the file (the file is not downloaded), which the caller
 * reads as absent. The `hubCache` is the hub cache root.
 */
export function hubCacheSnapshotFilePath(
  hubCache: string,
  repoId: string,
  file: string,
): string | null {
  const modelDir = hubCacheModelDirectory(repoId)
  if (modelDir === '') return null
  const modelRoot = join(hubCache, modelDir)
  const snapshots = join(modelRoot, 'snapshots')
  // The hf CLI writes the revision it last downloaded into refs/main; that
  // commit is the cache's active one, so it outranks mtime.
  const active = readHubCacheRef(join(modelRoot, 'refs', 'main'))
  if (active !== '') {
    const activePath = join(snapshots, active, file)
    if (existsSync(activePath)) return activePath
  }
  let commits: string[]
  try {
    commits = readdirSync(snapshots)
  } catch {
    return null
  }
  let newestPath: string | null = null
  let newestMtime = -Infinity
  for (const commit of commits) {
    const path = join(snapshots, commit, file)
    if (!existsSync(path)) continue
    const snapshotDir = join(snapshots, commit)
    let mtime: number
    try {
      mtime = statSync(snapshotDir).mtimeMs
    } catch {
      // A directory that cannot be stat'ed mid-scan cannot win the pick.
      continue
    }
    if (mtime > newestMtime) {
      newestMtime = mtime
      newestPath = path
    }
  }
  return newestPath
}

// readHubCacheRef returns the commit the hf CLI ref file names, or '' when
// the ref is absent or unreadable (a cache written by an older CLI).
function readHubCacheRef(refPath: string): string {
  try {
    return readFileSync(refPath, 'utf8').trim()
  } catch {
    return ''
  }
}

/**
 * ModelDirectoryEntry is one top-level entry of a model directory listing:
 * the entry name, whether it is a directory, and for directories whether the
 * entry holds a `.safetensors` weight file, the marker of a usable Hugging
 * Face model repo the Hyper-Qwen engine consumes.
 */
export interface ModelDirectoryEntry {
  name: string
  isDirectory: boolean
  hasSafetensors?: boolean
}

/**
 * modelEntriesForEngine filters a model directory listing down to the model
 * entries the engine's Model dropdown offers: NInfer takes `.ninfer`
 * artifacts, Infernix takes `.ninfer` artifacts and its own `.infernix`
 * files, llama.cpp takes `.gguf` files, and Hyper-Qwen takes the repo
 * directories that hold a `.safetensors` weight file. Every other engine
 * (Strata) offers nothing, matching its empty default list. The result is
 * sorted, so the dropdown order is stable across summary fetches.
 */
export function modelEntriesForEngine(
  entries: readonly ModelDirectoryEntry[],
  engineId: string,
): string[] {
  let names: string[]
  switch (engineId) {
    case 'ninfer':
      names = entries
        .filter((entry) => !entry.isDirectory && entry.name.endsWith('.ninfer'))
        .map((entry) => entry.name)
      break
    case 'infernix':
      // Infernix loads NInfer artifacts unchanged plus its own `.infernix`
      // files, so the dropdown offers both extensions.
      names = entries
        .filter(
          (entry) =>
            !entry.isDirectory &&
            (entry.name.endsWith('.ninfer') || entry.name.endsWith('.infernix')),
        )
        .map((entry) => entry.name)
      break
    case 'llamacpp':
      names = entries
        .filter((entry) => !entry.isDirectory && entry.name.endsWith('.gguf'))
        .map((entry) => entry.name)
      break
    case 'hyperqwen':
      names = entries
        .filter((entry) => entry.isDirectory && entry.hasSafetensors === true)
        .map((entry) => entry.name)
      break
    default:
      names = []
  }
  return names.sort()
}

/**
 * ModelCacheEntry is one `models--*` directory in the hub cache: the repo id
 * the directory names (the `{namespace}/{name}` decoded from the
 * `models--{ns}--{name}` form) and the artifact file names the snapshots hold
 * (the union across every commit), the data the per-engine cache scan filters.
 */
export interface ModelCacheEntry {
  repoId: string
  files: string[]
}

/**
 * modelCacheEntriesForEngine filters the hub cache's `models--*` directories
 * down to the models the engine's Model dropdown offers, by the artifact types
 * each engine serves: Basalt `.basalt`, NInfer `.ninfer`, Infernix
 * `.ninfer`/`.infernix`, llama.cpp `.gguf`, Hyper-Qwen a repo holding a
 * `.safetensors` weight file, and Strata `.gguf`/`.safetensors`. An engine with
 * no matching cached model lists none. The result is the repo ids the
 * dropdown shows, sorted for a stable order across summary fetches.
 */
export function modelCacheEntriesForEngine(
  entries: readonly ModelCacheEntry[],
  engineId: string,
): string[] {
  const serves = (files: readonly string[]): boolean => {
    switch (engineId) {
      case 'basalt':
        return files.some((file) => file.endsWith('.basalt'))
      case 'ninfer':
        return files.some((file) => file.endsWith('.ninfer'))
      case 'infernix':
        return files.some(
          (file) => file.endsWith('.ninfer') || file.endsWith('.infernix'),
        )
      case 'llamacpp':
        return files.some((file) => file.endsWith('.gguf'))
      case 'hyperqwen':
        return files.some((file) => file.endsWith('.safetensors'))
      case 'strata':
        return files.some(
          (file) => file.endsWith('.gguf') || file.endsWith('.safetensors'),
        )
      default:
        return false
    }
  }
  return entries
    .filter((entry) => serves(entry.files))
    .map((entry) => entry.repoId)
    .sort()
}
