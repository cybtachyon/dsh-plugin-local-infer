/**
 * The Orchestrator capability: an editable "Orchestrator Prompt" persisted
 * under `~/.dsh/local-infer`, defaulted from the shipped `prompt.md`, and
 * injected into the system prompt of primary (top-level) agents while the
 * component is enabled. Sub-agent prompt assemblies receive nothing: the
 * orchestration instructions belong to the agent that delegates work, and
 * sub-agents do their focused work without them. Each primary assembly
 * expands the orchestration tokens from its own chat's picked mode, and a
 * chat picked `none` receives nothing at all.
 *
 * The prompt store (saved file, shipped default, effective-config holder),
 * the orchestration-dir resolvers, and the orchestration-token expansion
 * live in ./config.js and are re-exported here as the single source of
 * truth the system-prompt seam and the settings routes pull from. The
 * per-chat mode store (orchestrator-sessions.json, one picked mode per
 * chat) lives in ./session-mode.js and is re-exported the same way.
 * @module dsh-plugin-local-infer/orchestrator
 */
import type { Context } from '@deepseek-ai/cordis';
export { defaultOrchestratorPrompt, getOrchestratorConfig, getOrchestratorPrompt, ORCHESTRATION_COMMIT_RULES, ORCHESTRATION_DIR_IN_REPO, ORCHESTRATION_DIR_MODES, ORCHESTRATION_TOKENS, orchestratorConfigPath, readOrchestratorConfig, resolveOrchestrationCommitRule, resolveOrchestrationDir, setOrchestratorSettings, withOrchestrationTokens, writeOrchestratorConfig, } from './config.js';
export type { EffectiveOrchestratorConfig, OrchestratorDirMode, OrchestratorSettings, StoredOrchestratorConfig, } from './config.js';
export { getOrchestratorSessionMode, getOrchestratorSessionModes, isOrchestrationInjected, orchestratorSessionModePath, ORCHESTRATION_NO_PICK, ORCHESTRATION_NONE, ORCHESTRATION_SESSION_MODES, readOrchestratorSessionModes, resolveOrchestratorSessionMode, setOrchestratorSessionMode, withOrchestratorSessionMode, } from './session-mode.js';
export type { OrchestratorSessionMode } from './session-mode.js';
export declare const name = "local-infer-orchestrator";
export declare const inject: string[];
/**
 * SystemPromptService narrows the dsh-system-prompt service to the one
 * member this package uses. That package augments the cordis Context with
 * `systemPrompt` and is not a dependency here, so the scoped inject casts
 * the scope locally (same shape as the ui's WebServerService narrowing).
 */
export interface SystemPromptService {
    /**
     * Registers one ordered prompt section in the calling scope and returns
     * the Cordis effect disposer. `text` may be a provider re-evaluated at
     * each assembly with that assembly's context; `scope` is the opaque
     * ScopeKey of the agent the prompt is being assembled for.
     */
    section(section: {
        name: string;
        order: number;
        text: string | ((context?: {
            scope?: object;
        }) => string);
        interpolate?: boolean;
    }): () => void;
}
/**
 * AgentRegistryService narrows the dsh-agent service named `agents` to the
 * one member this package uses. dsh-agent is not a dependency here, so the
 * scoped inject casts the scope locally (same pattern as the
 * SystemPromptService narrowing above). `session.header.origin` replaces the
 * `roots()` query dsh-agent removed at dsh-v0.2.3-alpha.3: the documented
 * migration (upgrade guide subagent-runtime-ownership) filters `list()` by
 * `origin !== 'subagent'`, and `list()`, `Agent.session`, and the optional
 * `origin` header field all exist at the older hosts too, so one filter
 * serves both host lines.
 */
export interface AgentRegistryService {
    /** All live agents, primary and sub-agent, in registration order. The
     * public Agent type carries `id` (the chat's session id) and `session`,
     * whose durable header classifies a sub-agent child through `origin`. */
    list(): readonly {
        readonly id: string;
        readonly session: {
            readonly header: {
                readonly origin?: 'subagent' | 'side';
            };
        };
    }[];
}
/**
 * Mount the Orchestrator prompt. The scoped `agents` inject captures the
 * live agent registry that gates the prompt to primary agents and maps an
 * assembly's scope back to its chat id, so it is pulled first. The scoped
 * `systemPrompt` inject registers the one global `orchestrator` section
 * where the seam exists, injecting only into a primary-agent assembly whose
 * own chat has not picked `none`; the effect scope ties the registration to
 * the plugin, so it unregisters with the plugin. The scoped `webServer`
 * inject registers the /local-infer/ orchestrator settings routes where that
 * seam exists, so a headless profile keeps no routes.
 */
export declare function apply(ctx: Context): void;
declare const plugin: {
    name: string;
    inject: string[];
    apply: typeof apply;
};
export default plugin;
//# sourceMappingURL=index.d.ts.map
