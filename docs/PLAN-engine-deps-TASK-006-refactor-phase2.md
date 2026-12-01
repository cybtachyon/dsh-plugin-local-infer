# TASK-006 Refactor: phase 2 owning commits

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

Scope note: the review range is the commits landed by TASK-002 through
TASK-005 (plus TASK-001's commit where it touched the same files, such as
`systemDeps.ts` and the Basalt profiles). A resolved risk gets its own
commit; a risk deliberately kept gets a one-line reason appended here.

Carried items from TASK-001 to close here:

- `packages/providers/tests/deps.spec.ts`: the two whole-catalog invariant
  loops ("carries a probe, a purpose, and at least one manager block for
  every dep" and "runs every detect probe and reads a boolean answer")
  iterate `Object.values(SYSTEM_DEPS)` and now miss engine-owned dep objects
  (`BASALT_PYTHON`). Extend them to compose every dep the plans actually
  ship (for example a set built from every `ENGINE_DEP_PLANS` entry), so the
  shape and probe invariants keep their reach as deps spread into engine
  files.
- `packages/providers/tests/basalt.spec.ts` line 246 comment still names the
  removed `basaltPip` catalog key; reword it to `BASALT_PYTHON`.

Carried items from TASK-005 to close here:

- `packages/providers/src/deps.ts`: `engineLocalDeps` is now a one-line
  delegate to `engineModeDeps` (a possible Overengineering slim method). Its
  only consumers are the `packages/providers/src/index.ts` re-export and a
  `deps.spec.ts` pin. Decide either to drop it and publish `engineModeDeps` on
  the index, or to keep it with a one-line reason naming the published seam.
- `packages/providers/src/deps.ts`: the per-OS record spelling is written twice
  (the module-local `PerOsDeps` alias and the three inline
  `Partial<Record<'linux' | 'windows' | 'macos', readonly SystemDep[]>>` fields
  of core's `EngineDepPlan`). Consider one exported core type name for it.
  Note the deliberate part: no derivation ever writes a `macos` entry, because
  the service's `?? linux` fallback covers macOS (questionnaire answer 1).

Definition of Done: each listed risk is either resolved in a commit or
recorded here as a deliberate keep with its reason; `pnpm build`, `pnpm
test`, and `pnpm lint` green; commits include rebuilt `lib/` when `src/`
moved.

Dependencies: TASK-002..005. Blocks TASK-007.
