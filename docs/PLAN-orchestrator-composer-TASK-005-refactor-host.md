# TASK-005: Refactor the host half

Review the files touched by the previous 4 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

# Scope

The files the four host tasks touched: `packages/orchestrator/src/config.ts`,
`packages/orchestrator/src/session-mode.ts`, `packages/orchestrator/src/index.ts`,
`packages/orchestrator/src/route.ts`, and their specs.

Carried-in risks to resolve here so they are not raised again in Phase 3:

- Two file stores with the same shape: scratch dir creation, sanitize-on-read, the
  null-until-first-read holder, refresh-after-write. Name the shared shape once
  (one small local helper or an explicitly recorded reason to keep two).
- The `''` "no entry" sentinel appears in the store, the resolver, and the route
  payload. One named constant.
- `readDirMode` and `readSessionMode` must stay two honest validators over two
  domains, not one validator with a flag parameter.
- `MAX_TRACKED_SESSION_MODES` and the eviction rule need their reason inline.
- The `ORCHESTRATION_NONE` comparison appears in the section provider, the route
  payload, and the resolver. Confirm `injected` is computed in one place only.

# Definition of Done

- Each risk above is either fixed or recorded as not present, in the Results
  section at the bottom of this file.
- `npx vitest run packages/orchestrator/tests` is green and
  `npx tsc -b packages/orchestrator/tsconfig.json --force` is clean.
- `pnpm lint` is clean for the touched paths.
- The regenerated `packages/orchestrator/lib/**` emit is committed with the
  refactor.

# Dependencies

- Depends on: TASK-001 through TASK-004.
- Gates: TASK-011.

# Results

Every risk reviewed against the four host commits' files, with what changed.

**Multiple Sources of Truth: five found, all fixed.**

- The two file stores repeated four mechanics each: scratch-dir creation,
  sanitize-on-read over a missing or broken file, the null-until-first-read
  holder, and refresh-after-write. They now share the new
  [file-store.ts](../packages/orchestrator/src/file-store.ts): `localInferFile`
  (the `~/.dsh/local-infer` join, `homedir()` read per call so a spec can point
  HOME at a scratch dir), `jsonRecord` (a parsed root narrowed to key/value,
  `{}` for a missing, null, array, or scalar root), `defineJsonFile` (read with
  the caller's sanitizer, write with mkdir and 2-space stringify), and
  `defineHolder` (get once, refresh after a write). Each export has exactly two
  readers, the two stores. The per-field type checks stayed with their domains:
  `sanitizeStoredConfig` in [config.ts](../packages/orchestrator/src/config.ts)
  and `sanitizeSessionModes` in
  [session-mode.ts](../packages/orchestrator/src/session-mode.ts).
- The rejection sentence naming the per-chat domain was built by the same
  expression in `setOrchestratorSessionMode` (a `TypeError`) and
  `readSessionMode` (a 400). `ORCHESTRATION_SESSION_MODE_MESSAGE` holds it once,
  composed from `ORCHESTRATION_SESSION_MODES` through the new
  `describeModeDomain`, which `readDirMode` uses for its own
  `orchestrationDirMode must be ...` text. Both pinned strings are unchanged.
- `ORCHESTRATION_NONE` was compared in three places: the section provider, the
  route payload, and the config fold. `isOrchestrationInjected` (a type guard,
  so the fold still narrows to `OrchestratorDirMode`) is now the only such
  comparison, and `injected` is computed in one place only: the
  `injected: isOrchestrationInjected(effectiveMode)` line in
  `orchestratorSessionModePayload`, which the provider and the fold read as the
  same predicate.
- `defaultStoredConfig()` and the inline fallbacks inside `readOrchestratorConfig`
  were two copies of the same three defaults. `sanitizeStoredConfig` is now the
  only defaults source; the store hands it `undefined` both for a missing file
  and for text that does not parse.
- `toEffectiveConfig` tested the prompt sentinel twice (`=== ''` for the prompt,
  `!== ''` for `saved`). It computes `saved` once and derives both fields.

**Duplicate Code: fixed inside the package, kept across packages.** `route.ts`
still copies the ui package's `defineRoute` template (method guard, 64 KiB body
cap, JSON answer) and `config.ts` still mirrors ui's sanitize-on-read
discipline. That duplication is deliberate and both module doc comments say so:
importing ui's route module would load the service, providers, and core graphs
into a component that ships disabled and must stay loadable headless. The two
copies change together by hand.

**Bloaters: two fixed.** `apply`'s `text` provider had grown the whole gate
(guard, mode lookup, expansion) inside the section registration; it is now the
named `orchestratorSectionText`, and the registration reads
`text: (assembly) => orchestratorSectionText(agents, assembly?.scope)`.
`setOrchestratorSessionMode` did validation, merge, age trim, write, and
refresh inline; the trim is now `dropOldestEntries(modes,
MAX_TRACKED_SESSION_MODES)`. `route.ts` stays one 465-line module: four route
builders, the local `defineRoute` template, three validators, and two payload
builders, all one subject (the wire contract), so splitting it would only move
a payload shape away from the doc comment that pins it.

**Data Clumps: not present.** `orchestrationDirMode` and
`orchestrationDirOverride` travel together only inside
`StoredOrchestratorConfig`, `OrchestratorSettings`, and the two payload
interfaces, which are already the names for that pair. In `index.ts` the
`(agents, scope)` pair goes to three helpers; each answers one read-only
question about the same two arguments and they now have a single call site, so
a new carrier type would add a name without removing a repetition.

**Shotgun Edits: reduced.** A fifth artifact-location mode used to need four
host edits: the domain array, the per-chat domain, and two hand-copied
rejection texts. The texts now derive from the arrays, so the host edit is one
array row in `config.ts` (`ORCHESTRATION_SESSION_MODES` follows it, and the
client labels are Phase 2's own single table). Nothing in these five files
carried a one-off change to a single field elsewhere.

**Feature Envy: reviewed, kept.** `orchestratorSessionModePayload` reads
session-mode and config accessors more than anything route.ts owns, but the
field set it builds is the wire contract documented in that file, and moving it
would put the payload shape in two modules. `sessionIdOfScope` touches only the
`agents` registry: two lines that are the scope-to-session-id bridge the plan
measured, and it is the only bridge from an assembly's `ScopeKey` back to a
chat.

**Magic Numbers: none unresolved.** `MAX_BODY_BYTES`, `orchestratorSectionOrder`,
and `MAX_TRACKED_SESSION_MODES` are named consts whose comments carry the
reason; the per-route `failStatus` values are HTTP semantics.
`MAX_TRACKED_SESSION_MODES` now states why insertion order is the age order (a
chat id carries no ordinal, so insertion order is all the store has), and
`dropOldestEntries` names the eviction rule at its one call.

**Overengineering: reviewed, nothing removed.** `dropOldestEntries` and
`orchestratorSectionText` have one call site each; each exists because this
task's scope asked for its rule to be named and reasoned where a reader meets
it. The four `file-store.ts` exports all have two readers. `readDirMode` and
`readSessionMode` stay two honest validators over two domains: one guards the
package setting (an absent field keeps what is stored, no None entry), the other
guards one chat's pick (an absent field is a 400, None allowed). Merging them
behind a flag would hide exactly that difference.

**Gates run.**

- `npx vitest run packages/orchestrator/tests`: 5 files, 99 passed (same count
  as before the refactor; no case dropped).
- `npx tsc -b packages/orchestrator/tsconfig.json --force` clean, then
  `node scripts/build-format.mjs`; the regenerated `packages/orchestrator/lib/**`
  (including the new `lib/file-store.*`) is committed with the `src` change.
- `npx tsc -b packages/orchestrator/tsconfig.tests.json --force` clean.
- `npx tsc -b --dry` reports all seven projects up to date, so no repo-wide
  emit churn was provoked.
- `pnpm lint` clean. `pnpm test` (the full suite): 102 files, 2034 passed.

**Discovered while refactoring.**

- `orchestrator-config.spec.ts` "yields the empty string when prompt.md is
  unreadable" copied one emitted module (`lib/config.js`) into a scratch dir and
  imported it, which silently assumed that module imported nothing from its own
  package. The new `./file-store.js` import made it fail with `Cannot find
  module './file-store.js'` before any fix to the spec. Fixed with `strayCopy`,
  which copies a module plus every sibling `./name.js` it imports, each with its
  sourcemap pointer stripped, so a later internal module needs no spec edit.
  Grep found no other lone-module copy trick in the repo
  (`packages/ui/tests/bootstrap.spec.ts` imports the built entry in place).
- The `''` "no entry" sentinel named in this task's scope had already narrowed
  during TASK-001 and TASK-002: in memory an unpicked chat is an absent key
  (`getOrchestratorSessionMode` answers `undefined`), and only the route payload
  maps that to `''`. `ORCHESTRATION_NO_PICK` names that single wire text now.
  The constant is host-side: TASK-007's client API and TASK-008's control read
  `sessionMode === ''` off the wire and keep their own literal, since the card
  cannot import this package.
- `MAX_TRACKED_SESSION_MODES` is exported from `session-mode.ts` but deliberately
  not re-exported from `index.ts`; the new `ORCHESTRATION_SESSION_MODE_MESSAGE`
  follows that precedent (store-internal vocabulary), while
  `isOrchestrationInjected` and `ORCHESTRATION_NO_PICK` joined the barrel because
  they name the domain's two public facts.
