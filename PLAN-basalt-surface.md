# Basalt surface re-baseline: drop the removed `parallel` parameter and recapture the surface

Upstream Basalt 0.7.0 removed the config key `parallel` together with `--batch`
and `--slots`: "a model with pool slots refuses `--batch` and `parallel`", and "a
config that still has `parallel` stops at start"
([0.7.0 Upgrading](https://github.com/jesdga95/basalt/blob/main/docs/changelog/0.7.0.md)).
The Slots table of the
[configuration reference](https://github.com/jesdga95/basalt/blob/main/docs/configuration/index.md)
now carries `max-running` and `kv-pool` only. This plan removes `parallel` from
the plugin's Basalt surface, drops the per-model slot gate that existed only for
it, and recaptures the whole surface, the model facts table, and the capture doc
against upstream `main`.

## Baseline

The audit read a depth-one clone of `jesdga95/basalt` `main` at commit
`354868317e0a41d0bb64210a915d813ecc85e2ba` (2026-12-11), whose changelog tops out
at [0.7.3](https://github.com/jesdga95/basalt/blob/main/docs/changelog/0.7.3.md)
(2026-12-10). The surface this plugin last captured sat at clone commit
`d7c2f0c9`. A depth-one clone at that commit is the working reference; re-create
it with
`git clone --depth 1 https://github.com/jesdga95/basalt.git <dir>`.

## Audit result

A scripted diff (`/tmp/basalt/coverage-diff.mjs`, upstream tables parsed from the
first cell of every settings row of `docs/configuration/index.md`, bundled rows
expanded) reports 143 upstream settings keys against the 48 `BASALT_PARAMETERS`
specs, 47 of which render a config key (the plugin-side `video` switch declares no
config target). The partition is 47 covered plus 96 deferred to Custom Arguments, and
after TASK-004 no rendered key is one the latest docs do not name, the re-run saved at
`/tmp/basalt/coverage-current.txt`. Before that task the same script named exactly one
such key, `parallel`. Every other key is still published, in the block the plugin
places it in. The knock-on effects are semantic:

- `max-running` is the only slot lever. Entry key, `1..64`, default `1`, and "1
  given is the same as leaving it out, on every model".
- ERNIE-5.5-Flash and GLM-5.3-Flash run one slot and refuse `--max-running` above
  1. Every other model in `docs/models/index.md` takes pool slots.
- The `parallelRefused` column of `BASALT_MODEL_FACTS` has no upstream referent.
- Upstream added a model: Qwen4-35B-A3B (`qwen4exp` build id, 1,048,576 context,
  text, image, and video, `jesdga/Qwen4-35B-A3B-Basalt`, published
  `Qwen4-35B-A3B-NVFP4.basalt` at 34,384,266,513 bytes and
  `Qwen4-35B-A3B-MXFP8.basalt` at 61,871,688,510 bytes).

## Questionnaire answers (2026-12-10)

1. Scope: full recapture, including the new Qwen4-35B-A3B pack as an eleventh
   default artifact with its VRAM and preset rows.
2. Slot gate: drop the gate entirely. `parallelRefused` goes, no replacement
   column, and the adapter stops suppressing a slot key. A typed `max-running`
   above 1 on ERNIE-5.5-Flash stops the start with the engine's own message.
3. Docs: rewrite the Slots rows of `docs/basalt-api-gap.md` in place and re-cite
   the capture to `3548683`. No dated amendment section.

## Verification guidelines

- `grep -rn "parallel" packages/providers/src/engines/basalt` returns nothing. The
  identifier is gone from the engine directory, not left inside a description.
- The `parallel` specs of the llama.cpp and Strata surfaces stay untouched. Those
  are those engines' own flags.
- `BASALT_MODEL_FACTS` carries eleven rows, and the default model list, the Basalt
  VRAM models, and the Basalt presets each carry one entry per facts row. A test
  asserts the three counts track the table.
- A stored config that still carries `parallel` from an earlier install renders
  nothing for it: `configFileFromSpecs` walks the declared specs, so an undeclared
  key cannot reach `basalt_config.json`.
- Every coverage count written into `docs/basalt-api-gap.md` comes from the
  coverage script's own output in the same session, never from memory. The same
  arithmetic must reproduce the fix, new, and deferred partition.
- Every `file.md#line` citation that survives a re-cite is re-verified by
  `grep -n` of its carrier string against the clone, not by recall.
- `specConfigValue` is `config[spec.key] ?? spec.defaultValue`, so a declared
  `defaultValue` ships whether or not the field was touched. Any spec whose default
  names a key upstream removed, or pins a figure upstream now calls "the model's
  own", is a defect or a recorded ruling. TASK-015 settles them.
- Curation rule for the recapture: the card's Custom Arguments rows keep carrying
  the settings the surface does not name. A setting earns a spec only when its
  latest row changed meaning for a value the card already renders.

## Micro-tasks

### Phase 1: Baseline and audit record

- [x] [TASK-001-rebaseline-citations](docs/PLAN-basalt-surface-TASK-001-rebaseline-citations.md)
- [x] [TASK-002-gap-doc-slots](docs/PLAN-basalt-surface-TASK-002-gap-doc-slots.md)
- [ ] [TASK-003-gap-doc-citation-sweep](docs/PLAN-basalt-surface-TASK-003-gap-doc-citation-sweep.md) (partial: the scripted pass landed in `a13bf30`, 93 of 199 moved and 105 confirmed; the remaining 94 carry no key, no carrier, or an ambiguous one and need reading, per the task file's Status section)

### Phase 2: Remove the `parallel` parameter

- [x] [TASK-004-drop-parallel-spec](docs/PLAN-basalt-surface-TASK-004-drop-parallel-spec.md)
- [x] [TASK-005-drop-slot-facts-and-gate](docs/PLAN-basalt-surface-TASK-005-drop-slot-facts-and-gate.md)
- [x] [TASK-006-concurrency-specs](docs/PLAN-basalt-surface-TASK-006-concurrency-specs.md)
- [x] [TASK-007-stray-parallel-prose](docs/PLAN-basalt-surface-TASK-007-stray-parallel-prose.md)

### Phase 3: Surface and model recapture

- [x] [TASK-008-model-facts-recapture](docs/PLAN-basalt-surface-TASK-008-model-facts-recapture.md)
- [x] [TASK-009-model-surface-rows](docs/PLAN-basalt-surface-TASK-009-model-surface-rows.md)
- [x] [TASK-010-option-lists-refresh](docs/PLAN-basalt-surface-TASK-010-option-lists-refresh.md)
- [x] [TASK-011-coverage-partition](docs/PLAN-basalt-surface-TASK-011-coverage-partition.md)
- [x] [TASK-015-declared-defaults-settle](docs/PLAN-basalt-surface-TASK-015-declared-defaults-settle.md)
- [x] [TASK-017-kv-dtype-key](docs/PLAN-basalt-surface-TASK-017-kv-dtype-key.md)
- [x] [TASK-016-engine-citation-recite](docs/PLAN-basalt-surface-TASK-016-engine-citation-recite.md)
- [x] [TASK-018-python-floor](docs/PLAN-basalt-surface-TASK-018-python-floor.md)

### Phase 4: Tests, gate, refactor

- [x] [TASK-012-surface-tests](docs/PLAN-basalt-surface-TASK-012-surface-tests.md)
- [ ] [TASK-013-repo-gate](docs/PLAN-basalt-surface-TASK-013-repo-gate.md)
- [ ] [TASK-014-refactor-pass](docs/PLAN-basalt-surface-TASK-014-refactor-pass.md)

## Task dependencies

- Running order, after the TASK-001 finding: TASK-004 next, then TASK-005,
  TASK-006, TASK-007, then TASK-015, then the TASK-002 and TASK-003 doc work, then
  TASK-008 through TASK-014. TASK-015 precedes TASK-011 because its answers move the
  config-render tests TASK-012 pins.
- TASK-004 is a defect fix, not a cleanup. The `parallel` spec carries
  `defaultValue: 1`, `specConfigValue` falls back to the spec default, and two of
  the ten facts rows carry `parallelRefused: false`, `qwen38-flash-next` and
  `hy4-flash`, so an untouched Basalt config on either pack renders `"parallel": 1`
  into the `models[]` entry today. The other eight are unaffected only because the
  adapter gate strips the key. Upstream 0.7.0 stops the start on a config that
  carries that key, so a launch on those two packs against 0.7.x fails until
  TASK-004 lands. Found while proving the render through
  `configFileFromSpecs(BASALT_PARAMETERS, {}, 'json')` during TASK-001; the
  two-pack scope came from its report.
- TASK-001 and TASK-002 and TASK-003 change no behavior; TASK-003 verifies
  TASK-002's output, so it runs after it.
- TASK-004 is independent of TASK-005.
- TASK-005 owns both the facts column and the adapter gate, so the type check
  stays green at its commit.
- TASK-004 and TASK-005 block TASK-006 and TASK-007, which rewrite the text and
  comments those tasks own.
- TASK-005 blocks TASK-008 (the facts rows lose a column before the table grows).
- TASK-008 blocks TASK-009 and TASK-010.
- TASK-004 to TASK-010 block TASK-011, whose counts must describe the finished
  surface.
- TASK-011 blocks TASK-012; TASK-012 blocks TASK-013; TASK-013 blocks TASK-014.
- TASK-016 runs after TASK-008, TASK-010, and TASK-015, the tasks that still add or
  move comment lines in the engine directory, and before TASK-012, so the citation
  pass is the last edit those comments receive.
- TASK-017 was opened by TASK-015's probe: Basalt names its KV format `kv` while the
  estimator and every other engine name it `kvDtype`, so Basalt cards never price a KV
  format. It runs before TASK-016, because it edits the same spec, and before TASK-012,
  because the rename turns more pins red.
- TASK-018 was opened by TASK-016: the Basalt Python plan and probe accept 3.10 while
  upstream 0.7.0 requires 3.12 for `basalt serve`. It runs before TASK-012 for the same
  reason as TASK-017, because its probe assertion is a pin TASK-012 must move.

- TASK-005 deleted the facts column, the adapter's slot gate, and five facts-row
  comments that asserted a slot family upstream no longer names, keeping the two
  claims the model guides still support. It left a citation-drift ledger that the
  task owning each line must clear, because each cited line now carries a different
  row: the DeepSeek facts row cites `docs/configuration/index.md:97` for the 920
  bytes-per-position figure, and line 97 is now the server `script` row while the
  figure lives at `:120` beside `docs/models/deepseek41.md:78`; the Inkling 2 Mini
  row cites `docs/changelog/index.md:9`, which is the 0.7.1 row, for a rule that
  belongs to `docs/changelog/0.7.0.md` Upgrading. Both are TASK-008 territory. The
  `maxRunning` and `kvPool` specs still cite the Slots rows at `#slots:154` and
  `#slots:156`, which sit at `:182` and `:183`, and `maxRunning` still claims a
  per-model ceiling of "DeepSeek 8". Both are TASK-006 territory.

## Findings and rulings

- The largest finding is outside this plan's scope and is left unfixed. `probe()` in
  `packages/providers/src/systemDeps.ts:34` awaits `execFile` imported from
  `node:child_process` at `:18` without a callback, so the await resolves on spawn and
  the helper returns `true` whatever the child exits with. TASK-018 measured it: the
  Basalt Python dependency read green on 3.10, 3.11, 3.12, and 3.14 alike, before and
  after the floor moved, while the promisified copy correctly read false, false, true,
  true. The same helper backs every engine's dependency probes. The fix is one
  `promisify` plus a decision about what each engine then starts reporting red on real
  machines, which is a behaviour change across all engines and belongs in its own plan.
- TASK-017's KV key rename carries a user-visible cost, stated here so it is not lost.
  This repo has no migration or read-side alias for a renamed spec key, so a Basalt card
  that had pinned a KV format loses the pin. The field draws empty, the stale `kv` entry
  round-trips inert in the saved provider record, and the launch falls back to the pack's
  own `kvDefault`. One re-pick in the card recovers it, and nothing prompts for it.
- Two mismatches of the same class are recorded and deliberately not fixed here, because
  neither is a Basalt-surface-versus-upstream defect. Basalt's `vram-reserve-mib` never
  reaches the estimator's `reserveMiB`, so a reserve set on a Basalt card does not move
  the meter. And `hyperqwen.ts:100` still spells its KV format `kv`; Hyper-Qwen registers
  no VRAM model, so nothing notices. Each rename there carries the same stored-config
  cost as the one just paid, and each deserves its own decision.
- Upstream contradicts itself twice in the model tables, and the surface follows the
  per-setting table and the model guides rather than the summary row: the card counts for
  DeepSeek, Hy4-flash, and ERNIE, and whether Qwen4-35B-A3B's peer card runs DFlash 2 or
  the MTP drafter. Both are recorded in the spec comments with both citations.
- The defect's blast radius is two packs, and its mechanism was a declared default,
  not a stale config value. `parallel` was the Concurrency group's first entry with
  `defaultValue: 1`, so the empty-config render carried `models[0].parallel = 1` for
  the two facts rows the gate let through, `qwen38-flash-next` and `hy4-flash`, and
  upstream 0.7.0 stops the start on that key. TASK-004's before-and-after probe is in
  its Result section. TASK-015 covers the same mechanism for the specs whose pinned
  default now overrides a per-model upstream rule: `videoMaxTokens`,
  `vram-reserve-mib`, `residentExperts`, and `kv`.
- Two follow-ons TASK-004 left standing, both owned: `delete entry.parallel` in
  `basaltAdapter.ts` is now unreachable dead code that TASK-005 removes with the
  column, and `docs/basalt-api-gap.md` still documents `parallel` as a live spec,
  citing a `basalt.ts` range the removal deleted. TASK-002 rewrites those rows.
- The two rows that let the key through, `qwen38-flash-next` and `hy4-flash`,
  contradict upstream: the 0.7.0 Upgrading line lists both among the KV-pool models.
  That is the evidence for deleting the `parallelRefused` column outright rather than
  re-pointing it at `max-running`, the ruling the owner chose.
- With Basalt out of the key, the `collectSpecs()` cross-engine dedupe for
  `parallel` is now llama.cpp against Strata only. Both keep their own flag, which
  is correct: it is a real option on each of those engines.
- The `d7c2f0c9` citations inside test files stay. The Basalt spec and dependency
  specs cite the Python and FFmpeg pages that TASK-001 deliberately did not
  re-read, so their anchor is still the tree those claims were verified against.
  Re-citing them to `3548683` would claim a verification nobody ran. Ruled: leave,
  and re-cite them together with their own pages at the next pass over the Basalt
  dependency data.
