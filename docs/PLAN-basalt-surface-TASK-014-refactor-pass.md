# TASK-014 Refactor pass over the touched files

Review the files touched by the previous 13 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Focus this pass

- The `basalt.ts` module header now carries audit prose. Keep the data file's
  header about the data, and move audit narrative that only the capture doc needs
  into `docs/basalt-api-gap.md`.
- `basaltConfigContent` in `basaltAdapter.ts`: the per-model gates after the slot
  gate removal. Say whether the remaining two gates still want one function or a
  small table keyed by facts column.
- The facts table's row comments against the columns: a fact that lives only in a
  comment, and that a gate or a renderer could read, belongs in a column.

## Definition of done

- Each risk is either resolved in a commit or recorded as not present, with the file
  and line that show it.
- `pnpm build`, `pnpm test`, and `pnpm lint` still pass after the last refactor
  commit.

## Result (2026-12-11)

Refactor pass complete on top of `9ec26cc`. The five suspicions resolved to three
refutations and two settleings. One commit:
`refactor(providers): settle the Basalt surface's duplicated facts and gates`.
No behavior change, no public key rename, no new engine, no new spec, no test
deleted, no new `it` case (only assertions added inside existing cases).

### What changed

- `packages/providers/src/engines/basalt/basalt.ts` (comments only):
  - Module header: the 0.7.0 fixed-slot-removal narrative (the changelog quotes,
    the KV-pool slot rule, the `parallel`-stops-at-start rule) compressed to one
    pointer at `docs/basalt-api-gap.md` sections 1.7 and 12. All of it was already
    captured there (`docs/basalt-api-gap.md:29`, `:152-154`, section 12), so the
    header keeps the provenance and drops the audit narrative (focus item 1).
  - `spec` spec: the 16 form cap now cites `docs/configuration/index.md:167`
    ("Qwen3.8-27B: up to 16"). This was the one form bound naming an upstream
    ceiling with no citation next to it (suspicion 5).
  - `vram-reserve-mib`: the 8000 form ceiling recorded as the card's own cap;
    upstream floors the reserve and never ceilings it (docs row :131; parse is a
    bare `std::atoi` at `src/program/cli/arguments.cpp:118` in the `3548683`
    clone), so a re-baseline must not hunt for an upstream 8000.
  - `maxContext`: the 256 form floor recorded as the card's own; the docs models
    row names 1,024 floors for DeepSeek-V4.1-Flash and ERNIE-5.5-Flash
    (`docs/models/index.md:12`) and the engine keeps those.
- `packages/providers/tests/basalt.spec.ts` (test-only):
  - Added `ACCEPTED_ENTRY_DEVIATIONS` (`['max-context']`, one cited comment);
    both deviation checks in 'names no entry key the upstream settings tables do
    not publish' now compare against it instead of repeating the literal and the
    justification (suspicion 1: the exception is expressible once, and now is).
  - `UPSTREAM_ENTRY_KEYS` provenance comment gained the refresh instruction for a
    re-baseline (re-paste from the same table rows at the new clone commit; a
    renamed or retired upstream key surfaces as an unexpected entry key).
  - The options case now pins the header's comment claim as an assertion: the
    `BASALT_KV_OPTIONS` values, as a set, equal the union of the facts table's
    `kvFormats` columns.
- `packages/providers/lib/engines/basalt/basalt.{d.ts,d.ts.map,js,js.map}` ride the
  same build (the tracked `lib` carries the module JSDoc). No phantom `lib` churn
  elsewhere: `pnpm build` ran its own `scripts/build-format.mjs`.

### Suspicion verdicts

1. **`UPSTREAM_ENTRY_KEYS` fixture, double exception**: confirmed, settled as
   above. The 29-key list (fixture lines 66-96 before the change) is upstream
   vocabulary checked one way (surface entry keys must be published, plus the
   named deviations), so upstream keys the surface does not carry
   (`thinking-max-codeblocks`, `vision-exe`) are harmless; only deletions or
   renames upstream can trip the case, and the added refresh clause says what to
   do when that happens. The two assertions stay: one measures the declared
   surface, the other the rendered file, and they guard different paths.
2. **`BASALT_MODEL_FACTS` vs `BASALT_VRAM_MODELS`**: refuted as a second source of
   truth. The tables hold different data; every overlapping fact is already a
   derived value or a pinned invariant. `id` is a join key, checked equal to the
   table's key list (`basalt.spec.ts` 'keys the default models, VRAM rows, and
   presets to the table ids' and `vram.spec.ts:211-226`); `nativeMaxContext` is
   read from `BASALT_MODEL_FACTS[...].contextCeiling` at construction and pinned
   at `vram.spec.ts:220-223`; the `kvBytesPerToken` key domain is set-equal to the
   facts `kvFormats` column, already pinned for every row at
   `vram.spec.ts:228-236`. Every other VRAM term (`weightsBytes`,
   `workspaceBytes`, `seqFixedBytes`, `seqPerToken`, the byte figures) is the
   row's own cited estimate and exists nowhere else. No production change; the
   added options-union assertion closes the one table-to-surface link that was
   comment-only.
3. **`GPU_MODE_OPTIONS` / `BASALT_KV_OPTIONS` per-model prose**: the prose is
   render data (`packages/client/src/render/02-components/Field.tsx:91,180`
   appends `option.note` to the control label), and the membership and default
   clauses do restate the facts `kvFormats` and `kvDefault` columns in words.
   Refused a derivation anyway: each note's load-bearing payload is per-model byte
   and card-count figures that live in no column, so generating notes from facts
   means inventing per-model bytes/maxGpus columns no other code reads. Accepted
   as drift-prone card prose; the machine paths (`basaltConfigContent` gate,
   estimator rows, preset picker) all read the table. `GPU_MODE_OPTIONS` shares no
   column with the facts table at all; its notes are the only place the per-model
   card counts live. Refute, recorded.
4. **`basaltConfigContent` gates**: refute. The function keeps one job (seal the
   rendered block map into the v2 envelope), and the two gates are heterogeneous:
   `video-max-tokens` is gated by a config switch AND `facts.inputs`, `kv` by
   membership in `facts.kvFormats`, in different blocks. A facts-column table at
   n = 2 needs a per-key predicate closure, which is the same two `if`s in a
   heavier dress (the checklist's own Overengineering risk). Each gate stays a
   three-line cited delete with its own pin (`basalt.spec.ts`
   'renders video-max-tokens only when the video switch meets a video-capable
   model' and 'omits a kv format the model does not accept instead of shipping a
   refusal'). Focus item 2 answer: one function, not a table.
5. **Magic numbers naming an upstream bound without a citation**: one found, the
   `spec` form's 16; now cited (change above). Audited against the clone:
   `videoMaxTokens` 64..262144 cites `index.md#vision:223` (row verified);
   `maxRunning` 1..64 cites `index.md#slots:182` and `RUNNING_MAX`
   (`serve/config.py:22,565-571`); `penaltyLastN` 4096 cites
   `docs/configuration/sampling.md:15` ("0..4096", row verified); `maxPayloadMib`
   256, `stallSeconds` 60, `peerReserveMib` 600, `thinkingLoopTokens` 256,
   `reasoningBudgetTokens` 0 and `maxContext` 8192 each cite their row
   (`options.hpp:19` for the last). `vram-reserve-mib` 8000 and `maxContext` 256
   name no upstream bound and are now recorded as card-owned so they stop reading
   like one.

### Facts-table comments vs columns (focus item 3)

No comment-only fact has a gate or renderer that could read it today, so every
candidate column would be a column without a reader. The candidates, each with
where a future reader would come from:
- the one-slot `max-running` refusal ERNIE-5.5-Flash (and GLM-5.3-Flash, which has
  no row) carries, in the `maxRunning` description prose: a facts column plus a
  third envelope gate would stop shipping a refused value, but dropping or clamping
  a typed user value is a behavior change, so it is recorded as a finding, not
  landed here.
- the per-model unset `vram-reserve-mib` spares (700/300/1 GiB/1536/512), the
  Qwen3.8-27B yarn-to-pass-262,144 rule, and the per-model card counts: all
  engine-enforced at start by the surface's recorded design (the file header's
  hardwareConstraint paragraph), with no plugin-side reader.
- `specDefault` and `buildId` are table columns that no code reads yet; they are
  capture data mirroring `docs/models/index.md:9,13` and stand beside the readers
  rather than being duplicated in comments.

### Refused

- Generating option notes or spec descriptions from the facts table (framework for
  prose; card text drift stays a recorded risk).
- New facts columns (`vramReserveDefault`, `maxRunningCap`, rope-extended ceiling,
  `maxGpus`) with no current reader (dead data; the `max-running` clamp is also a
  behavior change).
- Reshaping the two `basaltConfigContent` gates into a keyed table.
- Rebuilding `BASALT_VRAM_MODELS` rows by mapping the facts table (only `id` and
  `nativeMaxContext` are shared, and both are already derived or pinned).

### Gates (measured with this change on top of `9ec26cc`)

- `pnpm build`: green (`verify-emit: 788 tsc artifacts intact`).
- `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm lint`: green.
- `pnpm test`: 104 files, 2094 tests, 0 failed; the diff against the
  2094-passing baseline is zero (no case added or removed).
- `pnpm test:coverage`: exit 0; All files 96.34% statements / 88.02% branches /
  96.27% functions / 96.77% lines against the `vitest.config.ts:36` thresholds
  90 / 78 / 93 / 90.
- `prek run --files` on all committed paths: green.
