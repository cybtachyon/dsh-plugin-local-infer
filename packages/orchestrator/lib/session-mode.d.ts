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
 * across a Session-format upgrade (TASK-000 A2). Mirrors the
 * sanitize-on-read discipline of the prompt store in ./config.js.
 * @module dsh-plugin-local-infer/orchestrator/session-mode
 */
import type { EffectiveOrchestratorConfig, OrchestratorDirMode, StoredOrchestratorConfig } from './config.js';
/**
 * ORCHESTRATION_NONE is the per-chat mode that injects nothing: the
 * drop-down's "None" entry. It stays out of ORCHESTRATION_DIR_MODES because
 * it names no artifact directory, only the absence of the prompt.
 */
export declare const ORCHESTRATION_NONE = "none";
/**
 * ORCHESTRATION_SESSION_MODES is the per-chat drop-down domain in the order
 * the control lists it: None first, then the three artifact-location modes
 * read from ORCHESTRATION_DIR_MODES in ./config.js, so the four-entry list
 * is visibly derived from that one source and not a second copy.
 */
export declare const ORCHESTRATION_SESSION_MODES: readonly ["none", "repo", "temp", "override"];
/** OrchestratorSessionMode is one member of ORCHESTRATION_SESSION_MODES. */
export type OrchestratorSessionMode = OrchestratorDirMode | typeof ORCHESTRATION_NONE;
/**
 * MAX_TRACKED_SESSION_MODES bounds the persisted per-chat map. The map is
 * user data that outlives every chat it names, so an unbounded map is a
 * slow leak; past the cap the oldest keys drop first.
 */
export declare const MAX_TRACKED_SESSION_MODES = 200;
/**
 * orchestratorSessionModePath names the file this store owns. It sits in
 * the shared local-infer dir beside orchestratorConfigPath() so one place
 * holds everything the plugin persists.
 */
export declare function orchestratorSessionModePath(): string;
/**
 * readOrchestratorSessionModes reads the whole per-chat map. A missing or
 * unparsable file, a non-object root, a non-string value, and an off-domain
 * value each read as "no entry" for that chat, never as a throw and never
 * as a mode, so a by-hand edit can only remove a pick, never poison an
 * injected prompt.
 */
export declare function readOrchestratorSessionModes(): Record<string, OrchestratorSessionMode>;
/**
 * getOrchestratorSessionModes returns the whole per-chat map, the shape a
 * route payload carries. The first call reads the file once and caches, so
 * neither the prompt seam nor the routes pay a per-call disk read.
 */
export declare function getOrchestratorSessionModes(): Record<string, OrchestratorSessionMode>;
/**
 * getOrchestratorSessionMode returns one chat's picked mode, or undefined
 * when the chat has never been picked; callers fall back to the package
 * setting in that case.
 */
export declare function getOrchestratorSessionMode(sessionId: string): OrchestratorSessionMode | undefined;
/**
 * setOrchestratorSessionMode records one chat's pick, persists the map, and
 * refreshes the holder from the file, so the next prompt assembly and the
 * next route read agree without another disk read of their own. A re-set
 * moves the chat to the newest position, keeping an active chat out of the
 * eviction order. Throws a plain TypeError naming the domain when mode is
 * off-domain (the route turns it into a 400) or sessionId is empty; nothing
 * is stored in either case.
 */
export declare function setOrchestratorSessionMode(sessionId: string, mode: OrchestratorSessionMode): void;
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
export declare function resolveOrchestratorSessionMode(sessionId: string | undefined): OrchestratorSessionMode;
/**
 * withOrchestratorSessionMode returns a StoredOrchestratorConfig view whose
 * orchestrationDirMode is one chat's mode, with prompt and
 * orchestrationDirOverride kept as stored. It is the only place a per-chat
 * pick folds into the config view the token resolvers read, so
 * resolveOrchestrationDir and resolveOrchestrationCommitRule stay untouched.
 * ORCHESTRATION_NONE names no directory, so the view keeps the config's own
 * mode and stays well-formed for the resolvers; deciding whether to inject
 * anything for a None chat is the section provider's call, not this view's.
 */
export declare function withOrchestratorSessionMode(config: EffectiveOrchestratorConfig, mode: OrchestratorSessionMode): StoredOrchestratorConfig;
//# sourceMappingURL=session-mode.d.ts.map
