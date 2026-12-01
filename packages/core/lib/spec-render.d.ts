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
import type { Config } from './config.ts';
import type { ParameterDeploy, ParameterSpec } from './parameter.ts';
/**
 * deployTargets normalizes a spec's `deploy` declaration into a target list: a
 * single target wraps in a one-element list, a list passes through, and an
 * absent `deploy` reads as an empty list (the un-migrated fallback). It is the
 * module's one read of the declaration: the spelling helpers gate through
 * deploysToTarget and the config-file renderer through this list directly, so a
 * multi-target spec (cli + env, the Strata shared specs) contributes to every
 * matching helper.
 */
export declare function deployTargets(spec: ParameterSpec): readonly ParameterDeploy[];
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
export declare function flagsFromSpecs(specs: readonly ParameterSpec[], config: Config): string[];
/**
 * customArgFlags turns the card's Custom Arguments rows (`config.customArgs`)
 * into the flat flag list the adapters append to the launch argv. Each row is
 * a key (a flag, e.g. `--kv-dtype`) and an optional value: a row with a value
 * contributes `[key, value]`, a bare row contributes `[key]`. A row with a
 * blank key contributes nothing, and a non-array `customArgs` (an older config
 * that predates the key) reads as no custom args, so an engine that never had
 * the section launches unchanged.
 */
export declare function customArgFlags(config: Config): string[];
/**
 * customArgEnv turns the card's Custom Arguments rows (`config.customArgs`)
 * into the environment map the compose adapter appends to the plan's env: each
 * row's key becomes an env var set to its value. A row with no value is skipped,
 * because an empty env var is not a meaningful override. A non-array
 * `customArgs` (an older config that predates the key) reads as no custom args.
 */
export declare function customArgEnv(config: Config): Record<string, string>;
/**
 * envFromSpecs turns a spec surface and a config into the environment map: each
 * spec's `toEnv` runs over the config value (falling back to the spec default).
 * A spec with no `toEnv` contributes nothing. A declared `deploy` target gates
 * the spelling: an `env` target in the spec's target list (or no target, the
 * un-migrated fallback that reads the `toEnv` presence) spells env vars, so a
 * spec that deploys only to the CLI or a config file contributes no var even
 * when it carries a `toEnv` spelling.
 */
export declare function envFromSpecs(specs: readonly ParameterSpec[], config: Config): Record<string, string>;
/**
 * ConfigFileFormat is the on-disk format a `config` deploy target renders to:
 * JSON (the built-in stringify), a flat `.env` file, or YAML.
 */
export type ConfigFileFormat = 'json' | 'yaml' | 'env';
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
export declare function configFileFromSpecs(specs: readonly ParameterSpec[], config: Config, format: ConfigFileFormat): string;
//# sourceMappingURL=spec-render.d.ts.map
