/**
 * The Orchestrator settings routes the Web card talks to: GET
 * /local-infer/orchestrator answers { prompt, defaultPrompt, saved,
 * orchestrationDirMode, orchestrationDirOverride, orchestrationDir } (the
 * effective prompt, the shipped prompt.md default, whether the store holds
 * a saved prompt override, and the artifact-location setting with the
 * directory it currently resolves to), and POST
 * /local-infer/orchestrator/save persists all three settings through one
 * config setter (an empty prompt clears the saved override back to the
 * default; an absent mode or override keeps what is stored) and answers with
 * the same payload. The prompt text the routes carry keeps its
 * {{orchestration-dir}} and {{orchestration-commit-rule}} tokens unexpanded:
 * the expansion happens only where the system-prompt section is assembled.
 * The per-chat session-mode routes add GET
 * /local-infer/orchestrator/session-mode (answers one chat's mode view for
 * the chat named by the required `session` query parameter) and POST
 * /local-infer/orchestrator/session-mode/save (persists one chat's pick and
 * answers the same payload). The save rides its own /save path rather than
 * the GET path: the webServer route table holds one handler per exact path,
 * so the two methods cannot share one seat. The routes are held by an
 * effect, so they go when the component does.
 *
 * The HTTP plumbing is the shared dependency-free template from
 * packages/core/src/http-route.ts (method guard 405, bounded body 413,
 * JSON answer). This package deliberately keeps no dependency on ui:
 * importing ui's route module would load its whole route graph (the
 * service, providers, and core packages) into a component that ships
 * disabled and must stay loadable headless. Core declares no dependencies,
 * so the template alone keeps this row headless-loadable.
 * @module dsh-plugin-local-infer/orchestrator/route
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineRoute, RouteError } from '../../core/lib/http-route.js'
import type { HttpRoute } from '../../core/lib/http-route.js'
import type { OrchestratorDirMode } from './config.js'
import {
  defaultOrchestratorPrompt,
  describeModeDomain,
  getOrchestratorConfig,
  ORCHESTRATION_DIR_MODES,
  resolveOrchestrationDir,
  setOrchestratorSettings,
} from './config.js'
import type { OrchestratorSessionMode } from './session-mode.js'
import {
  getOrchestratorSessionMode,
  isOrchestrationInjected,
  ORCHESTRATION_NO_PICK,
  ORCHESTRATION_SESSION_MODE_MESSAGE,
  ORCHESTRATION_SESSION_MODES,
  resolveOrchestratorSessionMode,
  setOrchestratorSessionMode,
  withOrchestratorSessionMode,
} from './session-mode.js'

export type { WebAuthPolicy } from '../../core/lib/http-route.js'

/**
 * OrchestratorRoute is one webServer route definition the register step holds
 * by an effect. It is the core HttpRoute record the route builders build
 * through defineRoute; the name is kept for the register step.
 */
export type OrchestratorRoute = HttpRoute

/**
 * The webServer service is dsh-specific and absent from the cordis Context
 * type, so the route narrows the scoped context to the one member it needs
 * (same shape as the ui's WebServerService narrowing).
 */
export interface WebServerService {
  register(route: OrchestratorRoute): () => void
}

export type { RouteInput, RouteSpec } from '../../core/lib/http-route.js'

/**
 * OrchestratorPayload is the answer body both routes share: the effective
 * prompt, the shipped prompt.md default, whether the store holds a saved
 * prompt override, and the artifact-location setting the form binds to (the
 * stored mode and override, plus the directory they currently resolve to).
 * The resolved `orchestrationDir` is informational: it lets the card show
 * what the selected mode means without a second round trip. Every field
 * reads the effective-config holder: the first GET reads the file and every
 * save refreshes the holder, so a by-hand file edit shows up after the next
 * save or host restart, not on the next GET.
 */
interface OrchestratorPayload {
  prompt: string
  defaultPrompt: string
  saved: boolean
  orchestrationDirMode: OrchestratorDirMode
  orchestrationDirOverride: string
  orchestrationDir: string
}

function orchestratorPayload(): OrchestratorPayload {
  const config = getOrchestratorConfig()
  return {
    prompt: config.prompt,
    defaultPrompt: defaultOrchestratorPrompt(),
    saved: config.saved,
    orchestrationDirMode: config.orchestrationDirMode,
    orchestrationDirOverride: config.orchestrationDirOverride,
    orchestrationDir: resolveOrchestrationDir(config),
  }
}

/**
 * OrchestratorSessionModePayload is the answer body both session-mode routes
 * share: one chat's own pick, the package setting, the mode the chat actually
 * runs, whether anything is injected for it, and the artifact location that
 * mode resolves to. `sessionMode` is ORCHESTRATION_NO_PICK when the chat has
 * never been picked (the control then shows `configuredMode`);
 * `configuredMode` and `effectiveMode` never carry it, they always name a
 * mode. `effectiveMode` is resolveOrchestratorSessionMode's answer (the
 * chat's pick, else the package setting). `injected` is
 * isOrchestrationInjected's answer for that mode, so the control reads the
 * host's decision instead of deriving it. `orchestrationDir` is '' when
 * `injected` is false (a None chat gets no directory to read), otherwise
 * resolveOrchestrationDir over the chat's own mode;
 * `orchestrationDirOverride` is the stored override, `''` when unset, the
 * same meaning it carries in OrchestratorPayload.
 */
interface OrchestratorSessionModePayload {
  sessionId: string
  sessionMode: OrchestratorSessionMode | typeof ORCHESTRATION_NO_PICK
  configuredMode: OrchestratorDirMode
  effectiveMode: OrchestratorSessionMode
  injected: boolean
  orchestrationDir: string
  orchestrationDirOverride: string
}

function orchestratorSessionModePayload(sessionId: string): OrchestratorSessionModePayload {
  const config = getOrchestratorConfig()
  const effectiveMode = resolveOrchestratorSessionMode(sessionId)
  const injected = isOrchestrationInjected(effectiveMode)
  return {
    sessionId,
    sessionMode: getOrchestratorSessionMode(sessionId) ?? ORCHESTRATION_NO_PICK,
    configuredMode: config.orchestrationDirMode,
    effectiveMode,
    injected,
    // withOrchestratorSessionMode folds the chat's mode into the config
    // view, so resolveOrchestrationDir stays the one directory resolver.
    orchestrationDir: injected
      ? resolveOrchestrationDir(withOrchestratorSessionMode(config, effectiveMode))
      : '',
    orchestrationDirOverride: config.orchestrationDirOverride,
  }
}

/**
 * readDirMode validates a save body's orchestrationDirMode against
 * ORCHESTRATION_DIR_MODES. An absent field answers undefined and the setter
 * keeps the stored mode: a client that has not learned the field yet must
 * not reset the user's choice.
 */
function readDirMode(value: unknown): OrchestratorDirMode | undefined {
  if (value === undefined) {
    return undefined
  }
  if (
    typeof value !== 'string' ||
    !ORCHESTRATION_DIR_MODES.includes(value as OrchestratorDirMode)
  ) {
    throw new RouteError(
      400,
      `orchestrationDirMode must be ${describeModeDomain(ORCHESTRATION_DIR_MODES)}`,
    )
  }
  return value as OrchestratorDirMode
}

/**
 * readDirOverride validates a save body's orchestrationDirOverride. An
 * absent field answers undefined and the setter keeps the stored override.
 * The empty string is a legitimate value (it clears the override;
 * resolveOrchestrationDir then falls back to the temp dir), so only a
 * non-string is a rejection.
 */
function readDirOverride(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    throw new RouteError(400, 'orchestrationDirOverride must be a string')
  }
  return value
}

/**
 * readSessionMode validates a session-mode save body's mode against
 * ORCHESTRATION_SESSION_MODES, the four-entry per-chat domain. Two sibling
 * validators cover two different domains and must stay separate:
 * readDirMode guards the package settings save, which picks where artifacts
 * live and has no None entry (the component-wide setting always injects
 * something), while a chat's pick adds None to stop injection for that chat
 * alone. Unlike readDirMode, an absent field is a rejection, not a keep:
 * every session-mode save names one chat's mode.
 */
function readSessionMode(value: unknown): OrchestratorSessionMode {
  if (
    typeof value !== 'string' ||
    !ORCHESTRATION_SESSION_MODES.includes(value as OrchestratorSessionMode)
  ) {
    throw new RouteError(400, ORCHESTRATION_SESSION_MODE_MESSAGE)
  }
  return value as OrchestratorSessionMode
}

/**
 * orchestratorGetRoute builds the GET /local-infer/orchestrator route. The
 * client treats any non-404 answer as proof the route is mounted, so the
 * payload answers 200 even before anything is saved.
 */
function orchestratorGetRoute(): OrchestratorRoute {
  return defineRoute({
    name: 'local-infer-orchestrator',
    path: '/local-infer/orchestrator',
    method: 'GET',
    auth: 'required',
    failStatus: 500,
    run: async (_input, res) => {
      res.json(200, orchestratorPayload())
    },
  })
}

/**
 * orchestratorSaveRoute builds the POST /local-infer/orchestrator/save route:
 * the prompt, the mode, and the override persist through one
 * setOrchestratorSettings call, a single read-merge-write (an empty prompt
 * clears the saved override back to the default; an absent mode or override
 * keeps what is stored, so one save never drops the field it does not
 * carry). Validation lands before the write, so a rejected body stores
 * nothing. The answer carries the GET payload shape so the card re-renders
 * from one response.
 */
function orchestratorSaveRoute(): OrchestratorRoute {
  return defineRoute({
    name: 'local-infer-orchestrator-save',
    path: '/local-infer/orchestrator/save',
    method: 'POST',
    auth: 'required',
    failStatus: 400,
    tooLargeMessage: 'orchestrator payload too large',
    run: async ({ body }, res) => {
      if (typeof body.prompt !== 'string') {
        throw new RouteError(400, 'prompt must be a string')
      }
      setOrchestratorSettings({
        prompt: body.prompt,
        orchestrationDirMode: readDirMode(body.orchestrationDirMode),
        orchestrationDirOverride: readDirOverride(body.orchestrationDirOverride),
      })
      res.json(200, orchestratorPayload())
    },
  })
}

/**
 * orchestratorSessionModeGetRoute builds the GET
 * /local-infer/orchestrator/session-mode route: the required `session`
 * query parameter names the chat, and a chat that has never been picked is
 * not an error, it answers the payload at 200 with sessionMode ''.
 */
function orchestratorSessionModeGetRoute(): OrchestratorRoute {
  return defineRoute({
    name: 'local-infer-orchestrator-session-mode',
    path: '/local-infer/orchestrator/session-mode',
    method: 'GET',
    auth: 'required',
    failStatus: 500,
    run: async ({ url }, res) => {
      const sessionId = url.searchParams.get('session')
      if (sessionId === null || sessionId === '') {
        throw new RouteError(400, 'session query parameter must be a non-empty string')
      }
      res.json(200, orchestratorSessionModePayload(sessionId))
    },
  })
}

/**
 * orchestratorSessionModeSaveRoute builds the POST
 * /local-infer/orchestrator/session-mode/save route: `session` names the
 * chat and `mode` is the pick, validated before the write so a rejected
 * body stores nothing. The answer carries the GET payload shape so the
 * composer control re-renders from one response.
 */
function orchestratorSessionModeSaveRoute(): OrchestratorRoute {
  return defineRoute({
    name: 'local-infer-orchestrator-session-mode-save',
    path: '/local-infer/orchestrator/session-mode/save',
    method: 'POST',
    auth: 'required',
    failStatus: 400,
    tooLargeMessage: 'session-mode payload too large',
    run: async ({ body }, res) => {
      if (typeof body.session !== 'string' || body.session === '') {
        throw new RouteError(400, 'session must be a non-empty string')
      }
      const mode = readSessionMode(body.mode)
      setOrchestratorSessionMode(body.session, mode)
      res.json(200, orchestratorSessionModePayload(body.session))
    },
  })
}

/**
 * registerOrchestratorRoutes registers the settings GET and save routes
 * plus the session-mode GET and save routes on the web server and holds
 * them by an effect, so a component switch off removes them before the next
 * switch on re-registers. The scoped context carries the webServer.
 */
export function registerOrchestratorRoutes(
  scope: Context & { webServer: WebServerService },
): void {
  const routes: OrchestratorRoute[] = [
    orchestratorGetRoute(),
    orchestratorSaveRoute(),
    orchestratorSessionModeGetRoute(),
    orchestratorSessionModeSaveRoute(),
  ]
  scope.effect(
    () => {
      const disposers = routes.map((route) => scope.webServer.register(route))
      return () => {
        for (const dispose of disposers) {
          dispose()
        }
      }
    },
    'local-infer-orchestrator: settings routes',
  )
}
