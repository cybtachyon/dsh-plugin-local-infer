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

import type { Context } from '@deepseek-ai/cordis'
import { getOrchestratorConfig, getOrchestratorPrompt, withOrchestrationTokens } from './config.js'
import {
  isOrchestrationInjected,
  resolveOrchestratorSessionMode,
  withOrchestratorSessionMode,
} from './session-mode.js'
import { registerOrchestratorRoutes } from './route.js'
import type { WebServerService } from './route.js'

export {
  defaultOrchestratorPrompt,
  getOrchestratorConfig,
  getOrchestratorPrompt,
  ORCHESTRATION_COMMIT_RULES,
  ORCHESTRATION_DIR_IN_REPO,
  ORCHESTRATION_DIR_MODES,
  ORCHESTRATION_TOKENS,
  orchestratorConfigPath,
  readOrchestratorConfig,
  resolveOrchestrationCommitRule,
  resolveOrchestrationDir,
  setOrchestratorSettings,
  withOrchestrationTokens,
  writeOrchestratorConfig,
} from './config.js'
export type {
  EffectiveOrchestratorConfig,
  OrchestratorDirMode,
  OrchestratorSettings,
  StoredOrchestratorConfig,
} from './config.js'
export {
  getOrchestratorSessionMode,
  getOrchestratorSessionModes,
  isOrchestrationInjected,
  orchestratorSessionModePath,
  ORCHESTRATION_NO_PICK,
  ORCHESTRATION_NONE,
  ORCHESTRATION_SESSION_MODES,
  readOrchestratorSessionModes,
  resolveOrchestratorSessionMode,
  setOrchestratorSessionMode,
  withOrchestratorSessionMode,
} from './session-mode.js'
export type { OrchestratorSessionMode } from './session-mode.js'

export const name = 'local-infer-orchestrator'

// No required top-level services: the `agents`, `systemPrompt`, and
// `webServer` seams are pulled with scoped injects in their own effects, so
// the component stays loadable in profiles that lack any of them.
export const inject: string[] = []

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
    name: string
    order: number
    text: string | ((context?: { scope?: object }) => string)
    interpolate?: boolean
  }): () => void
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
    readonly id: string
    readonly session: {
      readonly header: { readonly origin?: 'subagent' | 'side' }
    }
  }[]
}

// The section placement: the deployment persona prefix sits at 0 and the
// first centrally allocated policy section (PLAN_POLICY) at 500, so 100
// puts the Orchestrator instructions just after the persona and ahead of
// first-party guidance. dsh-system-prompt allocates nothing between 0 and
// 500, and external contributions may pick any finite order.
const orchestratorSectionOrder = 100

/**
 * mountSeam pulls one optional service through a scoped inject and mounts
 * the half that needs it. A profile without the seam never runs the
 * callback, and a mount failure is logged and swallowed so the component
 * still loads without that half. `skipped` names the half in the catch log.
 */
function mountSeam(
  ctx: Context,
  service: string,
  skipped: string,
  mount: (scope: Context) => void,
): void {
  ctx.inject([service], (scope) => {
    try {
      mount(scope as Context)
    } catch (error) {
      console.error(`[local-infer] orchestrator ${skipped}: ${error}`)
    }
  })
}

/**
 * isPrimaryAssembly reports whether a prompt assembly should receive the
 * Orchestrator prompt. Returns true when the `agents` seam never arrived
 * (no agent runtime: nothing to exclude), when `scope` is undefined (a
 * global unscoped assembly), or when the scope is a live agent the registry
 * does not classify as a sub-agent (an absent `origin` is an ordinary
 * Session); the agent object itself is the ScopeKey. Returns false only for
 * a definitively sub-agent scope: the empty text the gate then contributes
 * is dropped by dsh-system-prompt's renderPrompt.
 */
function isPrimaryAssembly(
  agents: AgentRegistryService | undefined,
  scope: object | undefined,
): boolean {
  return (
    agents === undefined ||
    scope === undefined ||
    agents
      .list()
      .some((agent) => agent === scope && agent.session.header.origin !== 'subagent')
  )
}

/**
 * sessionIdOfScope answers the live agent's `id` (its chat's session id) when
 * `scope` is one of the entries `agents.list()` answers, identity comparison,
 * the same identity `isPrimaryAssembly` relies on, and `undefined` otherwise,
 * including when the registry seam never arrived or the scope is a global
 * unscoped assembly. A prompt assembly hands over the scope, not a session
 * id, so the live registry is the only bridge back.
 */
function sessionIdOfScope(
  agents: AgentRegistryService | undefined,
  scope: object | undefined,
): string | undefined {
  if (agents === undefined || scope === undefined) {
    return undefined
  }
  return agents.list().find((agent) => agent === scope)?.id
}

/**
 * orchestratorSectionText answers one prompt assembly's Orchestrator text: the
 * empty text for an assembly scoped to a live sub-agent or an unregistered
 * scope, or for a chat whose own pick injects nothing (dsh-system-prompt's
 * renderPrompt drops the empty text, the same mechanism serves both), and
 * otherwise the effective prompt with both orchestration tokens expanded from
 * that chat's own mode. Both gate answers read the same live registry, so the
 * primary check and the mode lookup cannot disagree about which chat is
 * asking.
 */
function orchestratorSectionText(
  agents: AgentRegistryService | undefined,
  scope: object | undefined,
): string {
  const mode = resolveOrchestratorSessionMode(sessionIdOfScope(agents, scope))
  if (!isPrimaryAssembly(agents, scope) || !isOrchestrationInjected(mode)) {
    return ''
  }
  return withOrchestrationTokens(
    getOrchestratorPrompt(),
    withOrchestratorSessionMode(getOrchestratorConfig(), mode),
  )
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
export function apply(ctx: Context): void {
  if (typeof ctx.inject !== 'function') {
    return
  }
  // Local holder for the registry: left undefined in profiles without
  // dsh-agent, where isPrimaryAssembly then treats every assembly as
  // primary.
  let agents: AgentRegistryService | undefined
  mountSeam(ctx, 'agents', 'agent registry skipped', (scope) => {
    agents = (scope as Context & { agents: AgentRegistryService }).agents
  })
  mountSeam(ctx, 'systemPrompt', 'prompt section skipped', (scope) => {
    const systemPrompt = (scope as Context & { systemPrompt: SystemPromptService }).systemPrompt
    systemPrompt.section({
      name: 'orchestrator',
      order: orchestratorSectionOrder,
      // dsh-system-prompt interpolates nothing here: this package expands
      // {{orchestration-dir}} and {{orchestration-commit-rule}} itself,
      // and every other {{var}} in the user's text stays literal instead
      // of failing every later prompt assembly.
      interpolate: false,
      // Provider form re-reads the holders per assembly, so a settings
      // Save or a per-chat pick reaches the next assembly without a host
      // restart.
      text: (assembly) => orchestratorSectionText(agents, assembly?.scope),
    })
  })
  mountSeam(ctx, 'webServer', 'settings routes skipped', (scope) => {
    registerOrchestratorRoutes(scope as Context & { webServer: WebServerService })
  })
}

const plugin = { name, inject, apply }
export default plugin
