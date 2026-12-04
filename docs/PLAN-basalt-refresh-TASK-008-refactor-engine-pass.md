# TASK-008 Refactor: engine pass

Phase 3 close. Depends on: TASK-003, TASK-004, TASK-005, TASK-006, TASK-007.

Review the files touched by the previous 5 commits and identify the
following code risks:

- **Multiple Sources of Truth**: Same calculations done in multiple places.
- **Duplicate Code**: Nearly-identical code in multiple methods.
- **Bloaters**: Too many things done in a single method or class.
- **Data Clumps**: Single variables that travel in a group for multiple methods.
- **Shotgun Edits**: Commits with singular changes that touch multiple files.
- **Feature Envy**: Method where over 50% of the code manipulates a different class.
- **Magic Numbers**: Literals without context in method bodies.
- **Overengineering**: Methods with single lines of code or slim classes.

Then address and resolve each risk.

## Definition of Done

- Findings list in the commit message; each risk fixed or argued away.
- `pnpm typecheck` and `pnpm test` still pass.

## Findings

- [x] Task completed (2026-12-03).

- **Multiple Sources of Truth**: three found, all fixed. (1) The
  facts-row-by-artifact-file lookup was computed twice: the
  `basaltServedName` table loop in `basalt.ts` and the adapter-private
  `basaltFactsRow` in `basaltAdapter.ts`. One exported `basaltFactsRow`
  now lives in `basalt.ts` beside the table; `basaltServedName` delegates
  to it and the adapter imports it. (2) The accepted SM capability pair
  {120, 121} was spelled twice: the `gpu` `hardwareConstraint` and the
  `basalt-needs-blackwell` guideline `when`. Both gate on the new
  `basaltSmSupported` in `basalt.ts`; the deliberate pair values are
  unchanged (TASK-003/007 ruling), a future capability widens one line.
  (3) `vram.ts` restated each row's documented context cap as
  `nativeMaxContext` literals duplicating the facts `contextCeiling`;
  all ten Basalt rows now read the table column (the `vram.spec.ts`
  equality pin stays green, now by construction).
- **Duplicate Code**: two found, both fixed. (1) Ten nearly-identical
  Basalt preset rows in `presets.ts` collapsed to a projection over
  `BASALT_MODEL_FACTS` with `basaltPresetKv` (int8 where the model
  accepts it, else fp8): byte-identical rows, pinned by `presets.spec.ts`
  and the facts-consistency test. (2) The winget-host interpreter rule
  (`windows` reads `python`, else `python3`) was duplicated in the
  `basaltPython.ts` and `basaltFfmpeg.ts` probes; `basaltPythonBinary` is
  exported from `basaltPython.ts` and both probes read it. Argued away:
  the Linux/Windows/macOS profile header prose (documentation for the
  per-file reader; macOS already aliases the Linux profile object, and
  the Windows step legitimately differs in its vcvars/Ninja wrapper);
  the per-OS `deps` arrays reference the shared dep constants, and their
  ffmpeg-row comments record the per-file Q3 decision, not a computation.
- **Bloaters**: none. `basalt.ts` is a data module (the facts-table home
  is the TASK-002 ruling); `basaltConfigContent` seals one artifact with
  three cited per-model gates; `renderLaunch` mirrors the sibling
  adapters' shape. No method does two jobs.
- **Data Clumps**: none left. The `config -> modelValue -> modelFile ->
  facts` chain is already single-sourced through `basaltModelKey`,
  `basaltModelFileName`, and `basaltFactsRow`; call sites compose the
  three named resolvers instead of restating steps, and
  `basaltConfigContent`/`basaltDownloadEntry` receive the derived pair as
  parameters computed once at their owner.
- **Shotgun Edits**: real in `a0b20a9` (adding one model touched five
  source files). Now reduced to two data homes per model: the facts row
  and its VRAM estimate row (the only per-model figures the facts table
  cannot carry). Default models, served names, and presets project from
  the table, so the preset target of the shotgun is gone.
- **Feature Envy**: one found, fixed: the adapter's private
  `basaltFactsRow` read `BASALT_MODEL_FACTS` entirely (a move-method
  smell); it moved to the table's module (finding 1 above). Nothing else
  spends over half its body on another module's data.
- **Magic Numbers**: two found, fixed: the `32768` restated in ten
  preset rows is now `BASALT_PRESET_MAX_CONTEXT` (cited to the facts
  ceilings), and the `120`/`121` pair now has one home
  (`basaltSmSupported`). Argued away: the VRAM byte figures, the FFmpeg
  DLL suffix matrix, and the apt package generation are cited data values
  whose provenance comment sits at the literal.
- **Overengineering**: none in the five commits: the single-entry option
  arrays follow the expert-cache precedent, and `repeatableList`,
  `basaltFactsRow`, `basaltSmSupported`, `basaltPresetKv`, and
  `basaltPythonBinary` each serve two or more call sites across module
  edges.

No new tests were needed: every fix sits behind an existing pin (the
served-name table-scan test, the envelope-gate tests, the SM 120/121
constraint and guideline tests, the preset per-artifact tests, and the
`vram.spec.ts` ceiling equality).

Pre-existing notes handed to the parent (not touched): the
`BasaltKvFormat` union and `BASALT_KV_OPTIONS` spell the seven kv values
twice (type and form list, each pinned); the OS-profile headers restate
the eight build ids the facts table carries (kept per the TASK-005
ruling); `basaltDownloadEntry`'s last-resort fallback restates the hub
URL shape that `model-defaults.ts` builds from `facts.repo` (reachable
only if the defaults list lost its own default row).
