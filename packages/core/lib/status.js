import { GPU_USAGE_BUSY_THRESHOLD } from "./reserve.js";
/**
 * isGpuBusy reports whether a GPU usage reading reads the card as busy: the
 * used VRAM at 75% of the total or more. A missing reading or an empty total
 * is not busy, so a host the detector cannot read never reads as busy.
 */
export function isGpuBusy(usage) {
    if (usage === null || usage === undefined)
        return false;
    if (usage.totalMiB <= 0)
        return false;
    return usage.usedMiB / usage.totalMiB >= GPU_USAGE_BUSY_THRESHOLD;
}
/**
 * namesNoModel reports whether one model field names no model: the absent
 * value or the empty string. The provider side and the engine-ref side of the
 * status tie both read it, so one rule decides both representations.
 */
function namesNoModel(model) {
    return model === undefined || model === '';
}
/**
 * ownedByAnotherProvider reports whether a model-tied ref belongs to a
 * different provider in the same list: another config of this engine on a
 * compatible port naming the ref's model. A provider naming no model owns
 * any tied ref on its port (rule 1 in computeProviderStatuses), and a
 * provider naming the ref's own model owns it too, so only a named,
 * different model loses the ref to its owner.
 */
function ownedByAnotherProvider(providers, candidate, ref) {
    if (namesNoModel(ref.modelId) || namesNoModel(candidate.model))
        return false;
    if (candidate.model === ref.modelId)
        return false;
    return providers.some((other) => other.id !== candidate.id &&
        other.engine === ref.engineId &&
        other.model === ref.modelId &&
        (other.port === undefined || ref.port === undefined || other.port === ref.port));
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
export function computeProviderStatuses(input) {
    const statuses = {};
    for (const provider of input.providers) {
        // A provider that names a port only counts an engine running on that
        // port: two configs of one engine on different ports are distinct
        // engines, and a match on the other port must not confirm (or deny) this
        // config's model. An unnamed port keeps the engine-wide match.
        const matches = input.running.filter((ref) => ref.engineId === provider.engine &&
            (provider.port === undefined || ref.port === undefined || ref.port === provider.port) &&
            !ownedByAnotherProvider(input.providers, provider, ref));
        if (matches.length > 0) {
            // The engine is running. The question is which model it serves: the
            // detector's identified model, if it tied one, else unknown.
            const identified = matches.find((ref) => !namesNoModel(ref.modelId));
            if (identified !== undefined &&
                (namesNoModel(provider.model) || identified.modelId === provider.model)) {
                statuses[provider.id] = 'running';
                continue;
            }
            // The engine is running but the detector could not tie it to a model, or
            // it serves a different model than the provider names: unsure, not a
            // guess.
            statuses[provider.id] = 'unsure';
            continue;
        }
        // No engine of this provider's is running. A busy card (a foreign engine
        // holding the VRAM) reads as unsure; a quiet card reads as stopped.
        statuses[provider.id] = input.gpuBusy ? 'unsure' : 'stopped';
    }
    return statuses;
}
//# sourceMappingURL=status.js.map
