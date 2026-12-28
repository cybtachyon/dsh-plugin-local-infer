/**
 * The pure, framework-free domain model for the dsh local-inference plugin.
 * Every engine and model composes these same primitives; the `EngineAdapter`
 * base owns the engine lifecycle as template methods (the deploy dispatch for
 * process, docker, and compose plans, health polling, the stop sequence, child
 * tracking, the model-artifact download, the config-file render and write, and
 * the port, build-mode, container-name, health-URL, and launch-signature
 * resolutions), and an engine subclass supplies the parameter surface, the
 * rendering, and the declarations behind its protected hooks, so a new engine,
 * model, or rule is data and a thin subclass, never a core rewire. The
 * estimator and the guideline engine consume the declarations a ParameterSpec
 * carries.
 * @module dsh-plugin-local-infer/core
 */
export { detectHardware, parseNvidiaSmiGpu, } from "./hardware.js";
// deployTargets stays module-internal to spec-render (the gate its three
// spelling helpers share); the barrel carries the spellings the adapters call.
export { configFileFromSpecs, customArgEnv, customArgFlags, envFromSpecs, flagsFromSpecs, } from "./spec-render.js";
export { DEFAULT_OS_RESERVE_MIB, estimateVram, KV_PAGE_TOKENS, pageRoundUp, TIGHT_HEADROOM_BYTES, } from "./estimator.js";
export { GPU_USAGE_BUSY_THRESHOLD, matchLaunchSignature, parseNvidiaSmiGpuUsage, resolveOsReserve, } from "./reserve.js";
export { commandMatchesArgv, launchRecordFromPlan, reLinkRecord, } from "./launch-record.js";
export { COMPOSE_DEFAULT_FILE, COMPOSE_DEFAULT_PROFILE, DOCKER_SERVE_PORT, dockerRunArgv, formatComposeDownCommand, formatLaunchCommand, stampComposeArgs, } from "./launch-command.js";
export { computeProviderStatuses, isGpuBusy, } from "./status.js";
export { DEFAULT_LOG_PATH_TEMPLATE, LOG_FILE_NAME_TEMPLATE, LOG_TAIL_BYTES, LOG_TEMPLATE_ENGINE, LOG_TEMPLATE_HOME, LOG_TEMPLATE_MODEL, LOG_TEMPLATE_TIMESTAMP, formatLogTimestamp, resolveLogPath, slugifyModelName, } from "./logs.js";
export { COMMAND_LOG_PREFIX, URL_LOG_PREFIX, commandLogLine, urlLogLine, } from "./run-log.js";
export { EngineAdapter, LAUNCH_STEPS } from "./adapter.js";
export { HEALTH_POLL_DEFAULT_MS, HEALTH_POLL_MAX_ATTEMPTS, auditRun, autoRebuildEnabled, configContentWithModelPath, delay, downloadModelArtifact, healthStateFromPoll, logHealthPoll, modelArtifactFilePath, modelDownloadEntry, pollHealth, resolveLaunchArgv, stopProcessPlan, trackChild, } from "./deploy-steps.js";
export { NOOP_DEBUG_LOGGER, createCommandDebugLogger, isHarnessLogDebug, } from "./debug.js";
export { constraintId, evaluateGuidelines, modelGuidelines } from "./guideline.js";
export { hardwareClass, presetFromFetch, resolveDefaults, WILDCARD_HARDWARE_CLASS, } from "./defaults.js";
export { AGENT_DEFAULT_MODEL_NAMESPACE, agentDefaultOps, agentDefaultPointsAt, agentDefaultUnsetOps, apiKeyEnvFor, buildModelEntry, defaultApiKeyFor, LLM_PI_AI_NAMESPACE, modelRowsFrom, modelSlug, providerIdFor, providerRegistrationOps, providerRemovalOps, removeModelRow, upsertModelRow, } from "./registrar.js";
export { checkDeps, detectPackageManager, osLabel, planDeps, renderInstallString, runInstall, } from "./deps.js";
export { guardSudoCommand, sudoFailureDetail, SUDO_CLI_NOTE, SUDO_PASSWORD_TIMEOUT_MS, SUDO_PROBE_COMMAND, } from "./sudo.js";
export { CHAT_TEMPLATE_FILE, artifactForModelKey, chatTemplateArtifactPath, chatTemplatePresent, hfChatTemplateCommand, hfDownloadCommand, hfDownloadFileCommand, hubCacheModelDirectory, hubCacheSnapshotFilePath, isLocalArtifactName, isModelDirectoryOverridden, modelArtifactPath, modelArtifactPresent, modelCacheEntriesForEngine, modelEntriesForEngine, repoIdFromUrl, repoNameFromUrl, } from "./models.js";
export { hfDatasetsCacheDirectory, hfHubCacheDirectory, modelDownloadTarget, renderModelArtifactPath, resolveModelDirectory, } from "./hf-cache.js";
export { dshConfigCacheDirectory, dshEngineCacheDirectory, dshInferCacheDirectory, engineConfigFilePath, hfDownloadResultDirectory, } from "./infer-cache.js";
export { foldHfProgressChunk, parseHfProgressLine } from "./progress.js";
export { MAX_BODY_BYTES, RouteError, RouteResponder, defineRoute, } from "./http-route.js";
//# sourceMappingURL=index.js.map
