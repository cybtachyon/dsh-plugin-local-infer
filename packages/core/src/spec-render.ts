/**
 * Spec-to-target rendering: the translators that turn a ParameterSpec surface
 * and a config into each deploy target's spelling: the CLI flag list
 * (`flagsFromSpecs`), the environment map (`envFromSpecs`), and the config-file
 * content (`configFileFromSpecs`). A spec's declared `deploy` targets gate each
 * spelling, and the card's Custom Arguments rows ride the same seam
 * (`customArgFlags`, `customArgEnv`). The concrete engine adapters compose these
 * outputs into a `LaunchPlan`, so every engine shares one spec-to-spelling
 * implementation.
 * @module dsh-plugin-local-infer/core/spec-render
 */

import { createRequire } from 'node:module'

import type { Config } from './config.ts'
import type { ParameterDeploy, ParameterSpec } from './parameter.ts'

/**
 * deployTargets normalizes a spec's `deploy` declaration into a target list: a
 * single target wraps in a one-element list, a list passes through, and an
 * absent `deploy` reads as an empty list (the un-migrated fallback). It is the
 * module's one read of the declaration: the spelling helpers gate through
 * deploysToTarget and the config-file renderer through this list directly, so a
 * multi-target spec (cli + env, the Strata shared specs) contributes to every
 * matching helper.
 */
export function deployTargets(spec: ParameterSpec): readonly ParameterDeploy[] {
  const deploy = spec.deploy
  if (deploy === undefined) return []
  // Array.isArray narrows to any[], which does not exclude the readonly list
  // arm, so the single-target arm is cast to keep the union narrow.
  if (Array.isArray(deploy)) return deploy
  return [deploy as ParameterDeploy]
}

/**
 * deploysToTarget answers whether a spec's declared targets feed one spelling
 * (the gate flagsFromSpecs and envFromSpecs share): a declared target list must
 * carry the target, and an absent `deploy` (the un-migrated fallback) reads as
 * feeding every spelling. The config-file renderer does not use it: there an
 * absent `deploy` feeds nothing, so it reads deployTargets directly.
 */
function deploysToTarget(spec: ParameterSpec, target: ParameterDeploy['target']): boolean {
  const targets = deployTargets(spec)
  return targets.length === 0 || targets.some((entry) => entry.target === target)
}

/**
 * specConfigValue reads the value a spelling runs over: the config entry for
 * the spec key, falling back to the spec default. An undefined result (both
 * absent) means the spec contributes nothing to the spelling.
 */
function specConfigValue(spec: ParameterSpec, config: Config): unknown {
  return config[spec.key] ?? spec.defaultValue
}

/**
 * flagsFromSpecs turns a spec surface and a config into the CLI flag list: each
 * spec's `toArgv` runs over the config value (falling back to the spec
 * default), and empty results are skipped. A spec with no `toArgv` contributes
 * nothing. A declared `deploy` target gates the spelling: a `cli` target in the
 * spec's target list (or no target, the un-migrated fallback that reads the
 * `toArgv` presence) spells CLI flags, so a spec that deploys only to the env
 * or a config file contributes no flag even when it carries a `toArgv`
 * spelling.
 */
export function flagsFromSpecs(
  specs: readonly ParameterSpec[],
  config: Config,
): string[] {
  const flags: string[] = []
  for (const spec of specs) {
    if (spec.toArgv === undefined) continue
    if (!deploysToTarget(spec, 'cli')) continue
    const value = specConfigValue(spec, config)
    if (value === undefined) continue
    flags.push(...spec.toArgv(value))
  }
  return flags
}

/**
 * customArgFlags turns the card's Custom Arguments rows (`config.customArgs`)
 * into the flat flag list the adapters append to the launch argv. Each row is
 * a key (a flag, e.g. `--kv-dtype`) and an optional value: a row with a value
 * contributes `[key, value]`, a bare row contributes `[key]`. A row with a
 * blank key contributes nothing, and a non-array `customArgs` (an older config
 * that predates the key) reads as no custom args, so an engine that never had
 * the section launches unchanged.
 */
export function customArgFlags(config: Config): string[] {
  const raw = config.customArgs
  if (!Array.isArray(raw)) return []
  const flags: string[] = []
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object') continue
    const key = (entry as { key?: unknown }).key
    if (typeof key !== 'string' || key.trim() === '') continue
    flags.push(key)
    const value = (entry as { value?: unknown }).value
    if (typeof value === 'string' && value !== '') {
      flags.push(value)
    }
  }
  return flags
}

/**
 * customArgEnv turns the card's Custom Arguments rows (`config.customArgs`)
 * into the environment map the compose adapter appends to the plan's env: each
 * row's key becomes an env var set to its value. A row with no value is skipped,
 * because an empty env var is not a meaningful override. A non-array
 * `customArgs` (an older config that predates the key) reads as no custom args.
 */
export function customArgEnv(config: Config): Record<string, string> {
  const raw = config.customArgs
  if (!Array.isArray(raw)) return {}
  const env: Record<string, string> = {}
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object') continue
    const key = (entry as { key?: unknown }).key
    const value = (entry as { value?: unknown }).value
    if (typeof key !== 'string' || key.trim() === '') continue
    if (typeof value !== 'string' || value === '') continue
    env[key] = value
  }
  return env
}

/**
 * envFromSpecs turns a spec surface and a config into the environment map: each
 * spec's `toEnv` runs over the config value (falling back to the spec default).
 * A spec with no `toEnv` contributes nothing. A declared `deploy` target gates
 * the spelling: an `env` target in the spec's target list (or no target, the
 * un-migrated fallback that reads the `toEnv` presence) spells env vars, so a
 * spec that deploys only to the CLI or a config file contributes no var even
 * when it carries a `toEnv` spelling.
 */
export function envFromSpecs(
  specs: readonly ParameterSpec[],
  config: Config,
): Record<string, string> {
  const env: Record<string, string> = {}
  for (const spec of specs) {
    if (spec.toEnv === undefined) continue
    if (!deploysToTarget(spec, 'env')) continue
    const value = specConfigValue(spec, config)
    if (value === undefined) continue
    const [key, valueString] = spec.toEnv(value)
    env[key] = valueString
  }
  return env
}

/**
 * ConfigFileFormat is the on-disk format a `config` deploy target renders to:
 * JSON (the built-in stringify), a flat `.env` file, or YAML.
 */
export type ConfigFileFormat = 'json' | 'yaml' | 'env'

/**
 * configFileFromSpecs turns a spec surface and a config into the content of the
 * config file the deploy step writes: every spec whose target list carries a
 * `config` target resolves its value (`toConfig(value) ?? value`, falling back
 * to the spec default) and nests it under that target's `block` / `key` (the
 * key defaults to the spec key), then the result renders in the requested
 * format. A spec with no `deploy`, or no `config` target, contributes nothing.
 *
 * A `block` ending in `[]` (e.g. `models[]`) follows the array-entry
 * convention: the key lands inside the single object of a one-element array
 * named by the prefix, and every spec sharing that block merges into that one
 * entry. A plain block name nests as before, into one top-level object.
 *
 * A spec that carries both a `config` and a `cli` target contributes nothing
 * here: the launch spells the CLI flag and leaves the on-disk config file (and
 * any hand edits in it) untouched. Only a spec whose sole deploy path is the
 * config file writes it.
 *
 * The YAML format loads the `yaml` package lazily (a root devDependency, so the
 * JSON and env paths never touch it at runtime); a missing package throws only
 * when the YAML format is requested.
 */
export function configFileFromSpecs(
  specs: readonly ParameterSpec[],
  config: Config,
  format: ConfigFileFormat,
): string {
  const object: Record<string, unknown> = {}
  for (const spec of specs) {
    const targets = deployTargets(spec)
    const deployTarget = targets.find((target) => target.target === 'config')
    if (deployTarget === undefined) continue
    // Prefer the CLI flag over the config write: a spec that also carries a
    // cli target spells the flag and leaves the on-disk config file (and any
    // hand edits in it) untouched.
    if (targets.some((target) => target.target === 'cli')) continue
    const value = specConfigValue(spec, config)
    if (value === undefined) continue
    const resolved = spec.toConfig === undefined ? value : (spec.toConfig(value) ?? value)
    const block = deployTarget.block
    const key = deployTarget.key ?? spec.key
    if (block === undefined) {
      object[key] = resolved
      continue
    }
    configBlockEntry(object, block)[key] = resolved
  }
  switch (format) {
    case 'json':
      return JSON.stringify(object, null, 2)
    case 'env':
      return renderEnv(object)
    case 'yaml':
      return renderYaml(object)
  }
}

/**
 * ARRAY_BLOCK_PATTERN matches the array-entry block convention: the name in
 * front of `[]` is the array's key, the `[]` marks the block's keys as entry
 * keys. A plain block name never matches.
 */
const ARRAY_BLOCK_PATTERN = /^(?<name>.+)\[\]$/

/**
 * configBlockEntry returns the object one config block merges its keys into,
 * creating it on first use. A plain block names a top-level object. A `name[]`
 * block names the single object of a one-element array under `name`, so every
 * spec sharing the block writes into the same entry.
 */
function configBlockEntry(
  object: Record<string, unknown>,
  block: string,
): Record<string, unknown> {
  const arrayBlock = ARRAY_BLOCK_PATTERN.exec(block)
  const name = arrayBlock?.groups?.name ?? block
  const existing = object[name]
  // The array form reads back the entry it created and re-stamps the
  // one-element array, so the rendered shape stays `{"name": [{...}]}`.
  const held = arrayBlock === null
    ? existing
    : Array.isArray(existing)
      ? existing[0]
      : undefined
  const entry =
    held !== null && typeof held === 'object'
      ? (held as Record<string, unknown>)
      : {}
  object[name] = arrayBlock === null ? entry : [entry]
  return entry
}

/**
 * renderEnv flattens a nested config object into flat `KEY=VALUE` lines: a
 * top-level block object emits one line per leaf (the leaf key, not the block),
 * and a top-level scalar emits itself. Non-string leaves stringify through
 * String (numbers, booleans) or JSON (objects, arrays).
 */
function renderEnv(object: Record<string, unknown>): string {
  const lines: string[] = []
  for (const [key, value] of Object.entries(object)) {
    if (value !== null && typeof value === 'object') {
      for (const [leaf, leafValue] of Object.entries(value as Record<string, unknown>)) {
        lines.push(`${leaf}=${envValue(leafValue)}`)
      }
    } else {
      lines.push(`${key}=${envValue(value)}`)
    }
  }
  return lines.join('\n')
}

/**
 * envValue stringifies one `.env` leaf: strings pass through, numbers and
 * booleans through String, and anything else through JSON.
 */
function envValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

/**
 * renderYaml stringifies a config object through the `yaml` package. The
 * package is a root devDependency (the YAML format is a test and optional path),
 * so it loads lazily through createRequire and the JSON/env paths never pay for
 * it at runtime.
 */
function renderYaml(object: Record<string, unknown>): string {
  // createRequire anchors the lookup at this file, so the root devDependency
  // resolves through the parent node_modules even from the compiled lib/.
  const { stringify } = createRequire(import.meta.url)('yaml') as {
    stringify: (value: unknown) => string
  }
  return stringify(object)
}
