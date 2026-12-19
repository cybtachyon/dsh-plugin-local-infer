import { GPU_USAGE_BUSY_THRESHOLD } from './reserve.ts'
import type { GpuUsageProbe } from './reserve.ts'
import type { Config } from './config.ts'

/**
 * ProviderStatus is the running-state the plugin card paints each saved
 * provider's status dot: green while the engine is confirmed serving the
 * model, red while the engine is not running, and yellow (unsure) while the
 * detector cannot tell which model, if any, is live.
 */
export type ProviderStatus = 'running' | 'stopped' | 'unsure'

/**
 * ProviderRef is the identity side of one saved provider config: the stable
 * id the card renders and the engine and model it serves. The model is
 * optional: a config that names no model (an absent or empty value) confirms
 * against a plugin-launched engine the detector tied to any model on its
 * port, and reads as unsure only while no running engine carries a model tie.
 * The config is
 * optional and lets the detector price the provider's own launch signature
 * (the engine binary the build mode runs, the port it binds) rather than the
 * adapter's default-port signature; the port is the resolved bind port the
 * detector read from that signature, and the resolver ties a running engine
 * to the provider only when the ports agree.
 */
export interface ProviderRef {
  id: string
  engine: string
  model?: string
  config?: Config
  port?: number
}

/**
 * RunningEngineRef is one engine the detector confirmed live: the engine id,
 * the port it binds when the signature carries one, and the model it serves
 * when the detector could identify it. A ref without a modelId is an engine
 * the detector saw running but could not tie to a model, which is the
 * "engine running, model unknown" case that reads as unsure.
 */
export interface RunningEngineRef {
  engineId: string
  port?: number
  modelId?: string
}

/**
 * ProviderStatusInput is the detector's answer the pure resolver consumes:
 * the saved providers, the engines the process probe confirmed running, and
 * whether the card is busy (its VRAM usage at the 75% threshold). The
 * resolver is a pure function of these, so a test prices a busy card or a
 * foreign engine without a live nvidia-smi or ps.
 */
export interface ProviderStatusInput {
  providers: readonly ProviderRef[]
  running: readonly RunningEngineRef[]
  gpuBusy: boolean
}

/**
 * isGpuBusy reports whether a GPU usage reading reads the card as busy: the
 * used VRAM at 75% of the total or more. A missing reading or an empty total
 * is not busy, so a host the detector cannot read never reads as busy.
 */
export function isGpuBusy(usage?: GpuUsageProbe | null): boolean {
  if (usage === null || usage === undefined) return false
  if (usage.totalMiB <= 0) return false
  return usage.usedMiB / usage.totalMiB >= GPU_USAGE_BUSY_THRESHOLD
}

/**
 * namesNoModel reports whether one model field names no model: the absent
 * value or the empty string. The provider side and the engine-ref side of the
 * status tie both read it, so one rule decides both representations.
 */
function namesNoModel(model: string | undefined): boolean {
  return model === undefined || model === ''
}

/**
 * ownedByAnotherProvider reports whether a model-tied ref belongs to a
 * different provider in the same list: another config of this engine on a
 * compatible port naming the ref's model. A provider naming no model owns
 * any tied ref on its port (rule 1 in computeProviderStatuses), and a
 * provider naming the ref's own model owns it too, so only a named,
 * different model loses the ref to its owner.
 */
function ownedByAnotherProvider(
  providers: readonly ProviderRef[],
  candidate: ProviderRef,
  ref: RunningEngineRef,
): boolean {
  if (namesNoModel(ref.modelId) || namesNoModel(candidate.model)) return false
  if (candidate.model === ref.modelId) return false
  return providers.some(
    (other) =>
      other.id !== candidate.id &&
      other.engine === ref.engineId &&
      other.model === ref.modelId &&
      (other.port === undefined || ref.port === undefined || other.port === ref.port),
  )
}

/**
 * computeProviderStatuses resolves each saved provider's running-state from
 * the detector's answer. The numbered rules below are the contract:
 * 1. A provider whose engine the process probe confirmed running is running
 *    (green) when the detector tied that engine to the provider's exact model,
 *    or when the provider names no model and the detector tied the engine to
 *    any model: only this plugin's launches and re-links stamp a model tie, so
 *    a model-tied engine on the provider's port is that provider's own engine.
 *    A model-tied running ref owned by another provider in the same list (a
 *    second config of one engine on one port, whose live process serves the
 *    other provider's model) is not this provider's match at all: it falls
 *    through to rule 2 instead of reading unsure. A provider reads as unsure
 *    (yellow) when the engine serves an unidentified or a different model
 *    that no provider in the list claims. A running engine using its VRAM
 *    does not read as a busy card, so the dot is green, not the
 *    unattributable yellow.
 * 2. A provider whose engine is not running falls back to the card state: a
 *    busy card (a foreign engine holding the VRAM at 75% or more) reads as
 *    unsure, because a full card cannot be attributed to a single model, and
 *    a quiet card reads as stopped (red): the process probe saw no engine, so
 *    a saved config whose engine is down is stopped.
 */
export function computeProviderStatuses(
  input: ProviderStatusInput,
): Record<string, ProviderStatus> {
  const statuses: Record<string, ProviderStatus> = {}
  for (const provider of input.providers) {
    // A provider that names a port only counts an engine running on that
    // port: two configs of one engine on different ports are distinct
    // engines, and a match on the other port must not confirm (or deny) this
    // config's model. An unnamed port keeps the engine-wide match.
    const matches = input.running.filter(
      (ref) =>
        ref.engineId === provider.engine &&
        (provider.port === undefined || ref.port === undefined || ref.port === provider.port) &&
        !ownedByAnotherProvider(input.providers, provider, ref),
    )
    if (matches.length > 0) {
      // The engine is running. The question is which model it serves: the
      // detector's identified model, if it tied one, else unknown.
      const identified = matches.find((ref) => !namesNoModel(ref.modelId))
      if (
        identified !== undefined &&
        (namesNoModel(provider.model) || identified.modelId === provider.model)
      ) {
        statuses[provider.id] = 'running'
        continue
      }
      // The engine is running but the detector could not tie it to a model, or
      // it serves a different model than the provider names: unsure, not a
      // guess.
      statuses[provider.id] = 'unsure'
      continue
    }
    // No engine of this provider's is running. A busy card (a foreign engine
    // holding the VRAM) reads as unsure; a quiet card reads as stopped.
    statuses[provider.id] = input.gpuBusy ? 'unsure' : 'stopped'
  }
  return statuses
}
