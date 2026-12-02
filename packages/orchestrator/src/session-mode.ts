/**
 * The Orchestrator per-chat mode store: one chosen orchestration mode per
 * chat id, persisted under ~/.dsh/local-infer/orchestrator-sessions.json,
 * plus the in-memory holder the prompt seam and the session-mode routes
 * share, and the resolver plus config view that fold one chat's pick into
 * the orchestration-token expansion. The pick lives in this plugin-owned
 * side file rather than in the session log because Harness accepts an
 * unknown stored event only when its envelope is marked ignorable,
 * Session.append() cannot set that marker, and appendPluginRecord is
 * reserved for DSH's own packages and keeps those records only best effort
 * across a Session-format upgrade (TASK-000 A2). The file, holder, and path
 * mechanics come from ./file-store.js, the same shape the prompt store in
 * ./config.js reads; only the sanitizer below is this domain's own.
 * @module dsh-plugin-local-infer/orchestrator/session-mode
 */

import { defineHolder, defineJsonFile, jsonRecord, localInferFile } from './file-store.js'
import { describeModeDomain, getOrchestratorConfig, ORCHESTRATION_DIR_MODES } from './config.js'
import type {
  EffectiveOrchestratorConfig,
  OrchestratorDirMode,
  StoredOrchestratorConfig,
} from './config.js'

/**
 * ORCHESTRATION_NONE is the per-chat mode that injects nothing: the
 * drop-down's "None" entry. It stays out of ORCHESTRATION_DIR_MODES because
 * it names no artifact directory, only the absence of the prompt.
 * isOrchestrationInjected is the only comparison against it.
 */
export const ORCHESTRATION_NONE = 'none'

/**
 * ORCHESTRATION_SESSION_MODES is the per-chat drop-down domain in the order
 * the control lists it: None first, then the three artifact-location modes
 * read from ORCHESTRATION_DIR_MODES in ./config.js, so the four-entry list
 * is visibly derived from that one source and not a second copy.
 */
export const ORCHESTRATION_SESSION_MODES = [
  ORCHESTRATION_NONE,
  ...ORCHESTRATION_DIR_MODES,
] as const

/** OrchestratorSessionMode is one member of ORCHESTRATION_SESSION_MODES. */
export type OrchestratorSessionMode = OrchestratorDirMode | typeof ORCHESTRATION_NONE

/**
 * ORCHESTRATION_NO_PICK is the text a payload carries for a chat that has
 * never picked, so the control shows the package setting. In memory a chat
 * with no pick is simply absent from the map (getOrchestratorSessionMode
 * answers undefined); this constant names the wire form of that absence and
 * is the only '' the per-chat store has.
 */
export const ORCHESTRATION_NO_PICK = ''

/**
 * ORCHESTRATION_SESSION_MODE_MESSAGE is the rejection sentence naming the
 * per-chat domain, composed from the domain array. The setter's TypeError and
 * the route's 400 both throw this one text.
 */
export const ORCHESTRATION_SESSION_MODE_MESSAGE = `mode must be ${describeModeDomain(
  ORCHESTRATION_SESSION_MODES,
)}`

/**
 * MAX_TRACKED_SESSION_MODES bounds the persisted per-chat map: the map is
 * user data that outlives every chat it names, so an unbounded map is a slow
 * leak. The map is keyed by chat id with no ordinal in it, so age is
 * insertion order and dropOldestEntries retires the first keys.
 */
export const MAX_TRACKED_SESSION_MODES = 200

/**
 * orchestratorSessionModePath names the file this store owns. It sits in
 * the shared local-infer dir beside orchestratorConfigPath() so one place
 * holds everything the plugin persists.
 */
export function orchestratorSessionModePath(): string {
  return localInferFile('orchestrator-sessions.json')
}

/** isSessionMode reports whether a read value is one member of the domain. */
function isSessionMode(value: unknown): value is OrchestratorSessionMode {
  return ORCHESTRATION_SESSION_MODES.includes(value as OrchestratorSessionMode)
}

/**
 * sanitizeSessionModes maps any parsed file root into the per-chat map: a
 * missing or unparsable file arrives as undefined, and a non-string or
 * off-domain value drops that chat's entry while the rest survive, so a
 * by-hand edit can only remove a pick, never poison an injected prompt.
 */
function sanitizeSessionModes(json: unknown): Record<string, OrchestratorSessionMode> {
  const modes: Record<string, OrchestratorSessionMode> = {}
  for (const [sessionId, value] of Object.entries(jsonRecord(json))) {
    if (isSessionMode(value)) {
      modes[sessionId] = value
    }
  }
  return modes
}

// The side file this store owns, on the same file mechanics as the prompt
// store.
const sessionModesFile = defineJsonFile<Record<string, OrchestratorSessionMode>>({
  path: orchestratorSessionModePath,
  sanitize: sanitizeSessionModes,
})

// The per-chat map holder: the shared null-until-first-read holder over that
// file, refreshed by the setter after each write.
const sessionModes = defineHolder(() => sessionModesFile.read())

/**
 * readOrchestratorSessionModes reads the whole per-chat map through the file
 * store, dropping every entry the sanitizer rejects (see
 * sanitizeSessionModes).
 */
export function readOrchestratorSessionModes(): Record<string, OrchestratorSessionMode> {
  return sessionModesFile.read()
}

/**
 * getOrchestratorSessionModes returns the whole per-chat map, the shape a
 * route payload carries. The first call reads the file once and caches, so
 * neither the prompt seam nor the routes pay a per-call disk read.
 */
export function getOrchestratorSessionModes(): Record<string, OrchestratorSessionMode> {
  return sessionModes.get()
}

/**
 * getOrchestratorSessionMode returns one chat's picked mode, or undefined
 * when the chat has never been picked; callers fall back to the package
 * setting in that case.
 */
export function getOrchestratorSessionMode(
  sessionId: string,
): OrchestratorSessionMode | undefined {
  return getOrchestratorSessionModes()[sessionId]
}

/**
 * dropOldestEntries trims the map in place to the newest `cap` entries.
 * Insertion order is the age order: setOrchestratorSessionMode re-inserts a
 * re-set chat last, so the keys it drops are the ones no recent pick touched.
 */
function dropOldestEntries(
  modes: Record<string, OrchestratorSessionMode>,
  cap: number,
): void {
  const keys = Object.keys(modes)
  for (const key of keys.slice(0, Math.max(0, keys.length - cap))) {
    delete modes[key]
  }
}

/**
 * setOrchestratorSessionMode records one chat's pick, persists the map, and
 * refreshes the holder from the file, so the next prompt assembly and the
 * next route read agree without another disk read of their own. A re-set
 * moves the chat to the newest position, keeping an active chat out of the
 * eviction order. Throws a plain TypeError naming the domain when mode is
 * off-domain (the route turns it into a 400) or sessionId is empty; nothing
 * is stored in either case.
 */
export function setOrchestratorSessionMode(
  sessionId: string,
  mode: OrchestratorSessionMode,
): void {
  if (!isSessionMode(mode)) {
    throw new TypeError(ORCHESTRATION_SESSION_MODE_MESSAGE)
  }
  if (sessionId === '') {
    throw new TypeError('sessionId must be a non-empty string')
  }
  const modes = sessionModesFile.read()
  // delete first: re-insertion places a re-set chat last, the newest slot
  // dropOldestEntries measures age from.
  delete modes[sessionId]
  modes[sessionId] = mode
  dropOldestEntries(modes, MAX_TRACKED_SESSION_MODES)
  sessionModesFile.write(modes)
  sessionModes.refresh()
}

/**
 * isOrchestrationInjected answers whether a mode contributes any prompt text,
 * and narrows it to the artifact-location modes that do: ORCHESTRATION_NONE is
 * the only member of the domain that names no directory and injects nothing.
 * The prompt seam's empty-text gate, the session-mode payload's `injected`
 * field, and the config fold all read it, so this is the one place that
 * decision lives.
 */
export function isOrchestrationInjected(
  mode: OrchestratorSessionMode,
): mode is OrchestratorDirMode {
  return mode !== ORCHESTRATION_NONE
}

/**
 * resolveOrchestratorSessionMode answers one chat's effective orchestration
 * mode: the chat's own stored pick when it has one, else the mode selected
 * in the package configuration settings. No cross-chat inheritance
 * (TASK-000 A1): a never-picked chat, and an absent sessionId, can only
 * fall through to the sanitized config default. Distinct from config.js's
 * resolveOrchestrationDir, which turns a stored config into a directory
 * string; this function only picks a mode, reading the two in-memory
 * holders and never the file system.
 */
export function resolveOrchestratorSessionMode(
  sessionId: string | undefined,
): OrchestratorSessionMode {
  const stored =
    sessionId === undefined ? undefined : getOrchestratorSessionMode(sessionId)
  return stored ?? getOrchestratorConfig().orchestrationDirMode
}

/**
 * withOrchestratorSessionMode returns a StoredOrchestratorConfig view whose
 * orchestrationDirMode is one chat's mode, with prompt and
 * orchestrationDirOverride kept as stored. It is the only place a per-chat
 * pick folds into the config view the token resolvers read, so
 * resolveOrchestrationDir and resolveOrchestrationCommitRule stay untouched.
 * A mode that injects nothing names no directory, so the view keeps the
 * config's own mode and stays well-formed for the resolvers; deciding whether
 * to inject anything for such a chat is the caller's call, not this view's.
 */
export function withOrchestratorSessionMode(
  config: EffectiveOrchestratorConfig,
  mode: OrchestratorSessionMode,
): StoredOrchestratorConfig {
  return {
    prompt: config.prompt,
    orchestrationDirMode: isOrchestrationInjected(mode) ? mode : config.orchestrationDirMode,
    orchestrationDirOverride: config.orchestrationDirOverride,
  }
}
