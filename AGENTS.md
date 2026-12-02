# Technical Overview

- This is a DeepSeek Harness (Cordis) plugin that manages local inference engines.
  User-facing behavior (install, use, platforms, hardware) is documented in
  [README.md](README.md); this file covers how the code is built and verified.

# Architecture

- PNPM Workspace: `packages/{core,service,providers,orchestrator,tool,ui,client,bundle}`.
  - `./package.json` is the installable bundle
  - Packages mounted with (`dsh.bundle.patch` → `cordis.patch.yml`).
- **core** is the parameter ↔ hardware data model:
  - `ParameterSpec`
  - `HardwareProfile`
  - `EngineAdapter`
  - `VramEstimator`
  - `GuidelineEngine`
  - `DefaultsResolver`
  - `DshModelRegistrar`
  - `SystemDepProvisioner`
- **service** is the `ctx.localInfer` Cordis service:
  - Registries
    - engines
    - VRAM models
    - presets
    - guidelines
    - dep plans
    - platform configs
  - Orchestration entry points
    - `estimate`
    - `guidelines`
    - `deps`
    - `installString`
    - `runInstall`
    - `launch`
    - `stop`
    - `registerModel`
    - `removeModel`
    - `detectHardware`
    - `detectOsReserve`
    - `resolveDefaults`
    - `fetchPreset`
  - The estimator and guideline engine consume the core model declarations.
- **providers** The concrete adapters (NInfer, Hyper-Qwen, llama.cpp,
  Strata etc.) and the data: parameter surfaces, measured VRAM models, presets,
  built-in guidelines, per-OS install blocks, and the engine registry.
- **orchestrator** is the editable Orchestrator Prompt component: a prompt
  persisted under `~/.dsh/local-infer`, defaulted from the shipped
  `prompt.md`, and injected into the system prompt while the component is
  enabled. One chat can override the mode that prompt expands for itself: the
  picks persist to `~/.dsh/local-infer/orchestrator-sessions.json`, and a chat
  set to `none` gets no prompt section at all.
- **tool** registers the model-facing tools:
  - **ui** carries the web routes (`/local-infer/*`) and the render models.
  - **client** is the browser card source:
    - `packages/client` is the source private workspace package
    - ESBuild bundles to lazy-CJS artifact `dsh/client.js`.
    - **bundle** is the tree-shaken compiled meta-package.
    - `src/render` is the view in four numbered tiers:
      - `00-global`: `tokens.ts` (every `--dsw-*` token named once, plus the
        style objects more than one renderer reads), `keyframes.ts` (the
        `@keyframes` text a layout injects at the card root), `inject-style.ts`
        (the once-per-document style-element write the CSS-owning atoms share),
        and `session-modes.ts` (the four-row per-chat mode table the composer
        seat renders).
      - `01-atoms`: the guarded primitives, inputs, and buttons.
      - `02-components`: the panels, fields, banners, and rows.
      - `03-layouts`: `Card.tsx` (the engine card), `OrchestratorCard.tsx`
        (the prompt editor), and `OrchestrationModeControl.tsx` (the composer's
        per-chat mode drop-down).
    - The seams sit directly under `render`, outside the numbered tiers:
      `react.ts`, `primitives-seam.ts`, `locale.ts`. Any tier may read them;
      they are the only files where `react` or the primitives appear as
      values.
    - Dependency direction: `01-atoms` reads `00-global` and the seams;
      `02-components` adds `01-atoms`; only `03-layouts` composes tiers
      below it. No barrel files: every file is imported by its own path.
    - A style constant lives in the one file that reads it; a constant two
      or more files read lives in `00-global/tokens.ts`.
    - Outside `render`, the `src` root holds `index.ts`, `plugin.ts`,
      `text.ts`, `api/`, `machine/`, and `store/`. `plugin.ts` is the only
      importer from outside `render`: it reads the three layouts and the
      seams.
    - Nothing under `render` may add a runtime `require`: the bundle keeps
      exactly two, both in `plugin.ts`.
- **client build pipeline** `pnpm build`:
  - Runs `tsc -b --force` (type-checks and always re-emits every project's
    `lib`, so stale tsbuildinfo state or emptied outputs cannot survive it).
  - Then `node scripts/build-client.mjs` esbuild-bundles
    `packages/client/src/index.ts` to (`dsh/.build/client.cjs`) and wraps it in
    `window.__ModuleLoader__.load({ id, factory: (require) => ... })` contract.
    to write `dsh/client.js`.
  - Then `node scripts/build-format.mjs` normalizes the trailing newlines of
    the emitted lib artifacts (`.js`, `.d.ts`, `.js.map`, and `.d.ts.map` in
    `dsh` and every `packages/*/lib`) so the build leaves the tree clean.
  - `react` and `@deepseek-ai/dsh-client-ui-primitives` are esbuild externals:
    they stay out of the bundle and resolve at runtime through the DSH's
    frozen platform module table with `require` calls.
  - The client TypeScript source is not shipped; the root `files` list
    ships only `dsh/client.js` and `dsh/host.js` from the client half.
- **client** One store (`packages/client/src/store`):
  - `draft` is the source for form field values.
  - `summary` is never rendered as a field value.
  - `state.launch` is the lifecycle state (the per-provider machine, driven
    by `launchNextState`).
  - `title-bar` control renders from (`deriveLifecycleControl`).
  - Every server mutation goes through `performAction` (a `pending -> ack |
    timeout` transition).
  - Field edits are local-only and schedule a debounced re-estimate.
- **Data-driven invariant:**
  - Adding an engine is one adapter plus its parameter data.
    - The `EngineAdapter` base owns the mechanics: deploy dispatch for
      process, docker, and compose plans, the checkout-sync acquisition
      through the injected `EngineAcquirer`, model-artifact download,
      config-file render and write, health polling, the stop sequence,
      child tracking, and the port, build mode, container name, health
      URL, and launch signature resolutions.
    - An adapter supplies `id`, `supports`, `defaultPort`, `parameters`,
      `renderLaunch`, and `modelRef`, plus the declarations it needs:
      `dockerImage`, `modelArtifacts`, `configFileName`, `signatureBinary`,
      `signatureExtras`, `stopCommands`, `requiresEngineDirectory`,
      `launchBinaryInCheckout`, `modelFileExtensions`,
      `modelScanExtensions`, and `modelScanRepoDirectories`.
  - Adding a model is a data edit (the model artifact maps).

# Dev Environment Tips

- Query the codebase using the `codegraph` tool. Prefer existing API and
  programming patterns over new code.
- When implementing, do not rely on memory. Look up the tool's documentation
  for the current version, or use online resources, to ensure accuracy.
- DeepSeek Harness supports a Creator Mode for deep introspection. If not
  active, request the user to set it for the next turn.
- Read class methods and properties with the `codegraph` tool before writing
  code, e.g. `codegraph explain FileName`.
- Use Vitest tests to answer questions, verify code, and test functionality.
- Sub-packages import each other by relative path
  (`../../core/lib/index.js`). A self-referencing bare specifier
  (`dsh-plugin-local-infer/core`) only resolves when the package has a
  self-link inside a `node_modules` tree, so it fails on local/pnpm installs.
- Tracked `lib/` outputs land with their `src/` changes. A `git clean` after
  a verification build can delete emitted outputs while the git-ignored
  `packages/*/tsconfig.tsbuildinfo` survives, and then a bare `tsc -b`
  (or `pnpm typecheck`) reports "up to date" over the missing outputs.
  `pnpm build` is immune: it forces the emit and `scripts/verify-emit.mjs`
  fails the build if any expected artifact is missing or emptied.
- A forced build of a `packages/<p>/tsconfig.tests.json` project (`tsc -b
  --force`) also rebuilds its referenced projects and re-emits their tracked
  `lib` without the `scripts/build-format.mjs` newline normalization, leaving
  roughly a hundred one-line phantom diffs. Run `node scripts/build-format.mjs`
  (or `git checkout --` the churned `lib` directories) before staging. A later
  unforced `tsc -b` then reads "up to date" over the normalized outputs.
- A bundle with a client half needs a bare-package carrier row: a no-op
  `dsh/host.js` module, a root `.` export, and a bundle row named after the
  bare package. The client-module scan keys `dsh.client` on a bare
  package-root entry, never a subpath, so without it the browser card is
  never loaded.
- Client-side and host-side changes activate differently. A page refresh picks
  up a new `dsh/client.js`, but host-side packages (service, providers, tool,
  the ui route) load into the host process at startup: a bundle reinstall
  rewrites `~/.dsh/profiles/<profile>/node_modules`, and the running host keeps
  its in-memory modules until a restart or a bundle toggle off/on. Verify a
  host-side change by restarting the host, not by reloading the page.

# DSH UI Component Library

- Use the DSH UI component library, `@deepseek-ai/dsh-client-ui-primitives`,
  wherever a control or renderer is needed. It is the only place a control can
  be shared between plugins (a plugin cannot import another plugin's
  component). Reuse what fits and lift a deliberate visual difference into a
  prop rather than starting a second copy.
- Discovery entry points for an agent:
  - **Component catalog:** the package README's table (the installed
    `node_modules/@deepseek-ai/dsh-client-ui-primitives/README.md`, source at
    `packages/client/ui-primitives/` in the DSH checkout). It maps every
    export to what it is: `Button`, `Checkbox`, `Switch`, `Menu` /
    `MenuItemButton`, `SegmentedControl`, `SegmentedTabs`, `Tag`, `Pill`,
    `StateDot`, `PathLabel`, `DisclosureRow`, `Modal`, `RiskConfirmation`,
    `Tooltip`, `HoverCard`, `ImageLightbox`, `Toast`, `SettingsForm` family,
    `JsonTree` / `JsonBlock`, `MarkdownText` / `CodeBlock`, the agent-output
    cards (`TerminalBlock`, `ReadBlock`, `DiffBlock`, `SearchBlock`,
    `WebBlock`), and the `Icon*` / artwork sets.
  - **Export surface:** the root export `lib/index.js` (types at
    `lib/types/index.d.ts`). That single import is the whole API.
  - **Theme tokens:** components take `--dsw-*` design tokens. Query the
    client `Theme` inspect provider's `listTokens` method for the current
    token names and light/dark override requirements.
  - **Live slot topology:** the client `Slots` inspect provider's
    `listSubTree` method shows where a card can mount.
- In the lazy-CJS card (`dsh/client.js`, the esbuild artifact from
  `packages/client`), React and the primitives come from the shell's frozen
  platform module table: `require('react')` and
  `require('@deepseek-ai/dsh-client-ui-primitives')`. A missing seed is a
  fallback to native controls, not an error, so guard every primitive use
  (`primitives && typeof primitives.Button === 'function'`).

# Code Style

- Follow [TypeScript Do's and Don'ts](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html).
  Be concise, declarative, and factual.
- Use a declarative and explicit coding style. Ensure single sources of truth
  and use language mechanics for deterministic behavior. Use tools like
  Object Literal Unions, Decorators, and Mixins if they fit the problem.
- Organize code with Services like Managers or Event Subscribers to keep code
  DRY and avoid reinventing the wheel.
- Never use grammatical shortcuts like emdash. Use separate sentences; commas
  and semicolons if necessary. Avoid pronouns and adverbs whenever possible.
- **Doc comments** start with the name and state what it does. Structure:
  `// [Name] [verb]s [what]. [Optional: when/why to use it].`
  Put useful information where users make decisions: usually the constructor,
  not methods.
- **Inline comments** are terse. Prefer end-of-line when short enough.
- **Explain why, not what.** The code shows what it does; comments should
  explain reasoning, non-obvious decisions, or edge cases.
- **Wrap comments** at ~80 characters, continuing naturally at word
  boundaries.
- **Naming matters.** Before proposing a name, stop and review existing names
  in the file. Ask: what would someone assume from this name? Does it fit with
  how similar things are named? A good name is accurate on its own and
  consistent in context. Do not use single-letter variable names besides the
  common `i, j, k, n, x, y, z` in loops.
- **Comment content:**
  - Add information beyond what the code shows (not tautologies)
  - State directly: "Returns X" (not "Note that this returns X")
  - Drop filler: "basically", "actually", "really" add nothing

# Docs

Fetch these docs to answer questions about their covered topic.
- [DeepSeek Harness Cordis Framework](https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/refs/heads/master/docs/cordis-tutorial/index.md)

# Testing Instructions

- Build with `pnpm build` (runs `tsc -b --force`, then
  `node scripts/build-client.mjs` to produce the `dsh/client.js` card
  artifact, then `node scripts/build-format.mjs`, then
  `node scripts/verify-emit.mjs` which fails the build when any expected
  `lib` artifact is missing or emptied).
- Typecheck the sources with `pnpm typecheck` (runs `tsc -b`) and the test
  fixtures with `pnpm typecheck:tests` (runs `tsc -b` over each package's
  `tsconfig.tests.json`, covering `packages/*/tests` of all eight packages).
  Run `pnpm build` first: the tests projects typecheck against the committed
  `lib`, not the `src`.
- Run the full test suite with `pnpm test` (runs `vitest run`).
- Run coverage with `pnpm test:coverage`; the suite must clear the thresholds
  in `vitest.config.ts` (lines 90 / functions 93 / branches 78 / statements 90).
- Lint the whole repo with `pnpm lint` (runs `eslint .`). This is the
  repo-wide lint gate; do not run `npx eslint` on a subset.
- Lint GitHub Actions with `jactionlint` (installed via mise; run
  `mise x jactionlint@2.3.0 -- jactionlint` to check the repo, or pass
  explicit workflow file paths; a bare `jactionlint` checks the nearest
  `.github/workflows` directory). A `jactionlint` prek hook in `prek.toml`
  runs it when workflow files are staged.
- For testing GitHub Actions Workflows, use the local docker image
  `w-act-latest:chrome` = `catthehacker/ubuntu:act-latest` + Google Chrome
  stable 153:
  ```
  act --env-file .env --secret-file .secrets -s GUESTWISE_SSH_PRIVATE_KEY="${GUESTWISE_SSH_PRIVATE_KEY}" --pull=false -W .github/workflows/{{my-push-workflow}}.yml push
  act --env-file .env -W .github/workflows/{{my-schedule-workflow}}.yml schedule
  ```
- Run `prek run --files <paths>` before committing (verify pre-commit hooks).
  The installed prek takes `--files`, not `--filename`.
- A prek `commit-msg` hook (`scripts/check_commit_msg_attribution.py`)
  rejects commit messages matching the pattern `claude|anthropic`,
  case-insensitive, because this repo's commits carry no external assistant
  attribution. A fresh clone must run `prek install --hook-type commit-msg`
  to get it; `git commit --no-verify` is the documented bypass.
