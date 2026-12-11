# TASK-007 Sweep the remaining `parallel` prose

## Objective

Remove every remaining claim that the removed flag is a usable lever, so the surface
stops describing a control the engine does not have. Keep the two module-header
sentences that record the removal itself: they are the audit trail, and they are what
stops a later pass from re-adding the spec.

## Sites

- The `vram-reserve-mib` description: "it is raised to the floor the kernels need
  when a big parallel count asks (320 for --parallel 4 on Linux)". The latest row
  (`docs/configuration/index.md`, Expert cache and memory) says: "The one exception
  is a floor the model needs (128 MiB on Linux, 256 on Windows and WSL2, which a
  driver pages below; GLM's late-loading room can set it higher): a smaller value is
  raised to it, and the start log's `VRAM reserve` line says so." Rewrite the
  sentence to those floors and keep the form's 128 Linux floor. Its per-model
  figures also moved: "unset: each model's own spare (700 on Flash-Next, which
  lowers it to 300 on a card with too few slots; 1 GiB on Gemma 4 and Inkling-2-Mini;
  1536 on Hy4-flash with one card, 512 a card on a split)".
- The `basalt.ts` module header and the `BasaltModelFacts` comment: drop the
  fixed-slot-versus-pool framing that only `parallel` justified.
- The model-facts comments for Inkling-2-Mini (the `vram-reserve-mib` exception
  note) and Qwen3.8-27B, Qwen3.6-35B-A3B and Gemma 4 (the "KV-pool, up to N
  requests" notes): restate them from the latest `docs/models/index.md` and the
  model guides, and say which figures upstream marks "not measured".
- The per-model `max-running` claim in the `residentExperts` and `kvResident`
  notes, and any other line that cites the old Slots lines
  (`index.md#slots:154-156`).

## Scope extension: the engine directory's remaining citation drift

TASK-006 and TASK-005 found line citations in this directory that the baseline moved
and no other task claims. They are the same kind of edit as the prose sweep, so this
task owns them. Re-derive each by grep; do not copy a number from this list.

- `ropeScaling` cites `#context-and-kv-cache:99`; the `rope-scaling` row is at `:122`
  and `rope-scale` at `:123`.
- `ropeScale` carries the same family.
- `stallSeconds` cites `#stalled-requests:162`; the row is at `:189`.
- `vram-reserve-mib` cites `#expert-cache-and-memory:108` (the section header moved to
  `:127`) and `docs/running.md#memory-floors:202`.
- The DeepSeek facts row cites `docs/configuration/index.md:97` for a bytes-per-position
  figure; that line is now the server `script` row, and the figure sits on the `kv` row
  around `:120`, beside `docs/models/deepseek41.md:78`.
- The Inkling 2 Mini facts row cites `docs/changelog/index.md:9`, which is the 0.7.1
  table row, for a rule that belongs to `docs/changelog/0.7.0.md` Upgrading.
- `docs/models/qwen36-35b-a3b.md:19` and any sibling model-guide cite that names a card
  or slot count: re-check, because TASK-005 deleted the slot claims nearby.

A citation whose carrier string no longer exists is a claim to fix or delete, not a
number to nudge. `grep -rn "d7c2f0c9" packages/providers/src/engines/basalt` must stay
empty, which TASK-001 already settled.

## Definition of done

- `grep -rn -i "parallel" packages/providers/src/engines/basalt` returns only the
  module-header sentences that record the removal. They quote upstream's
  "`--batch`, `--slots` and the config's `parallel` are gone" and the "a config that
  still has `parallel` stops at start" rule, and they are the reason a later reader
  will not re-add the spec. Keep them. Every other hit goes: the Concurrency group
  comment that calls `parallel` a usable lever, and the `vram-reserve-mib`
  description's `--parallel 4` example.
- `grep -rn "fixed.slot\|fixed slot" packages/providers/src/engines/basalt` returns
  nothing outside a sentence that names the retired upstream grouping as retired.
- Every restated sentence carries its citation in the comment or description where
  it lands.
- `pnpm typecheck` and `npx vitest run packages/providers` pass, and `pnpm build`
  runs before the commit so the tracked `.d.ts` outputs move with the JSDoc.

## Result (2026-12-10)

Landed with this commit: `packages/providers/src/engines/basalt/basalt.ts` and the
three `packages/providers/lib/engines/basalt/basalt.*` artifacts the build moved
(`.js`, `.js.map`, `.d.ts.map`; no `.d.ts` text changed, the edited prose sits in
values and comments).

### Surface edits

- The two module-header sentences that quote the removal (`basalt.ts:8` and `:11`)
  are untouched, and `:7` still names the retired lever retired. They are the only
  `parallel` and `fixed slot` text left in the directory.
- The Concurrency group comment no longer calls the removed key a lever. It states
  the one-lever-per-slot-question rule (`max-running` how many slots run,
  `kv-pool` how their cells are back) and cites the Slots rows plus the changelog
  Upgrading line that removed every other slot control.
- The `vram-reserve-mib` description carries the current rule: the unset per-model
  spare (700 on Flash-Next, lowered to 300 on a card with too few slots; 1 GiB on
  Gemma 4 and Inkling-2-Mini; 1536 on Hy4-flash with one card, 512 a card on a
  split), that a given value means the same on every model and is kept, 0 included,
  and the one floor exception (128 MiB Linux, 256 Windows and WSL2, a smaller value
  raised to it, the start log says so). The `--parallel 4` example is gone. Its
  `defaultValue: 700` and its form floor are untouched, as briefed (TASK-015 owns
  the default).
- Facts rows restated from the guides: Qwen3.8-27B, Qwen3.6-35B-A3B, Inkling-2-Mini
  and the Gemma 4 group now say "one request runs at a time unless `--max-running`
  asks for up to 64 slots" with the guide line that says it, instead of the
  KV-pool-versus-fixed-slot phrasing. Inkling's row cites the guide's slot section
  (`docs/models/inkling2.md:222`, up to 64 on one card or two) in place of the
  changelog-table row, and its reserve note now names the 1 GiB it shares with
  Gemma 4 rather than "the one exception".
- Inkling 2 Mini and Gemma 4 both say the figure upstream marks not measured
  (`docs/models/index.md:22`, the Parallel slots row) beside the guide figure.
- `basalt.ts:870` ("not a context split between fixed lanes", TASK-006's wording)
  stays: it records the pool reading of the Slots row, not a lever claim.

### Citations re-derived against the clone at `3548683`

| Site (basalt.ts) | Claim | Was | Now |
| --- | --- | --- | --- |
| `:887` | `ropeScaling` spec cite, the `rope-scaling` row | `#context-and-kv-cache:99` | `#context-and-kv-cache:122` |
| `:901` | `ropeScale` spec cite, the `rope-scale` row | `#context-and-kv-cache:100` | `#context-and-kv-cache:123` |
| `:808` | `stallSeconds` spec cite, the `stall-seconds` row | `#stalled-requests:162` | `#stalled-requests:189` |
| `:822` | `vram-reserve-mib` row | `#expert-cache-and-memory:108` | `#expert-cache-and-memory:131` |
| `:824` | the floors bullet | `running.md#memory-floors:202` | `running.md#memory-floors:276` |
| `:236` | DeepSeek 920 bytes per position | `index.md:97` (now the server `script` row) | `#context-and-kv-cache:120` (`kv` row) plus `docs/models/deepseek41.md:78` |
| `:302` | Inkling 64-request rule | `docs/changelog/index.md:9` (now the 0.7.1 table row) | `docs/models/inkling2.md:222`, cited by line: upstream's section is titled "Parallel slots", and its anchor would trip this task's own `-i parallel` gate |
| `:270` | Qwen3.6-35B-A3B card count | `qwen36-35b-a3b.md:19` (the Context row) | `qwen36-35b-a3b.md:18` (the Single-card row); the Slots bullet holds at `:20` |
| `:254` | Qwen3.8-27B slot rule | `qwen38-27b.md:64` | unchanged, re-verified |
| `:303`, `:340` | Inkling and Gemma 4 not-measured note | none | `docs/models/index.md:22` |
| `:339` | Gemma 4 slot rule | none | `docs/models/gemma4.md:87` |

Kept citations that this pass re-verified by grep: `changelog/0.7.0.md#upgrading:50`,
`#slots:182-183`, `docs/models/index.md:9` to `:18`, `qwen36-35b-a3b.md:20`,
`inkling2.md:19`, `gemma4.md:49`, `ernie55.md:7` and `:11`,
`model-file/ernie55.md:26`, `glm-5-3-flash.md:40`, `changelog/0.7.0.md:54`.

### Checks

- `pnpm build` passes (`verify-emit: 788 tsc artifacts intact across 7 packages`).
- `pnpm typecheck` clean. `pnpm lint` clean. `prek run --files` clean on the five
  committed paths.
- `npx vitest run packages/providers`: 478 passed, 3 failed, the same three as the
  baseline and no fourth. Each fails only on a missing `"parallel"` key in an
  expected rendered config (fixture lines 299, 330, 377, 890, 951): TASK-012's.
  - `Basalt parameter surface > renders a representative config into a { server,
    models, engine } JSON object`
  - `Basalt parameter surface > renders the spec defaults for unset settings and
    omits the defaultless gpu`
  - `BasaltAdapter.renderLaunch > renders a serve process plan with the v2 config
    envelope the surface renders`
- Gate greps: `grep -rn -i "parallel" packages/providers/src/engines/basalt` returns
  only `basalt.ts:8` and `:11`. `grep -rn -i "fixed.slot\|fixed slot"` returns only
  `basalt.ts:7`, the header sentence that names the lever retired.

### Drift found in this file and left for its owner

A full citation sweep of `basalt.ts` against the clone found the rows below still
numbered as they were at `d7c2f0c9`. They are named-row drift of the same kind as
the six this task was handed, but they sit in the Vision, Server, Reasoning,
Sampling, GPU and Drafting specs, outside this task's prose sites, so none of them
was touched. Line numbers verified by grep at `3548683`.

| basalt.ts | Spec or comment | Cites | The row now sits at |
| --- | --- | --- | --- |
| `:385` | KV option notes, the per-cell figures | `#context-and-kv-cache:97` | `:120` (`kv`) |
| `:490` | `ROPE_SCALING_OPTIONS` doc comment | `#context-and-kv-cache:99` | `:122` (`rope-scaling`) |
| `:854` | `kvResident` | `#context-and-kv-cache:98` | `:121` (`kv-resident`) |
| `:924` | `residentExperts` | `#automatic-settings:47` | `:49` (`resident`) |
| `:683` | `spec` | `#drafting:141` | `:167` (`spec`) |
| `:430`, `:660` | vision modes and the `vision` spec | `#vision:185` | `:218` (`vision`) |
| `:735` | `imageUrlHost` | `#vision:186` | `:220` (`image-url-host`) |
| `:747` | `imageDir` | `#vision:187` | `:221` (`image-dir`) |
| `:759` | `imageRemoteOnly` | `#vision:188` | `:222` (`image-remote-only`) |
| `:721` | `videoMaxTokens` | `#vision:189` | `:223` (`video-max-tokens`) |
| `:591` | `gpu` | `#model-and-gpus:87` | `:110` (`gpu`) |
| `:620` | `gpuMode` | `#model-and-gpus:88` | `:111` (`gpu-mode`) |
| `:632` | `gpuShare` | `#model-and-gpus:89` | `:112` (`gpu-share`) |
| `:647` | `peerReserveMib` | `#model-and-gpus:90` | `:113` (`peer-reserve-mib`) |
| `:504` | thinking-level options | `#server:77` | `:86` (`reasoning-effort`) |
| `:1022` | Reasoning group comment | `#server:77-80` | `:86-90` |
| `:1030` | `reasoningEffort` | `#server:77` | `:86` |
| `:1042` | `reasoningBudgetTokens` | `#server:78` | `:87` |
| `:1053` | `thinkingLoopTokens` | `#server:79` | `:88` |
| `:1064` | `answerRoom` | `#server:80` | `:90` |
| `:1070` | Server group comment, the entry-side block | `#server:65-73` | `:67-76` |
| `:1080` | `lazy` | `#server:67` | `:69` |
| `:1091` | `maxPayloadMib` | `#server:73` | `:76` |
| `:1101` | `modelCacheMib` | `#server:70` | `:72` |
| `:1113` | `fitMaxTokens` | `#server:65` | `:67` |
| `:1123` | `idleUnload` | `#server:68` | `:70` |
| `:1133` | `idleSleep` | `#server:69` | `:71` |
| `:1145` | `minFreeVramMib` | `#server:71` | `:73` |
| `:1156` | `grammar` | `#server:72` | `:74` |
| `:1179` | `alias` | `#server:58` | `:60` |
| `:931` | Sampling group comment, the nine keys | `#server:76` | the `temperature` and `tfs` rows sit at `:84-85`; the block needs its own re-derivation |

### Pre-existing issues outside this file

- `grep -rn "d7c2f0c9" packages/providers/src/engines/basalt` is not empty: it
  returns `basaltWindows.ts:24`, `basaltPython.ts:39` and `basaltFfmpeg.ts:6`.
  TASK-001 (`4b15cda`) moved the marker out of `basalt.ts` and `basaltAdapter.ts`
  only, while this task's file states the grep must stay empty. Not touched here.
- `docs/models/index.md:22` marks the Inkling 2 Mini and Gemma 4 slot figures "not
  measured" while their own guides describe runs of up to 64 slots. Both readings
  are now cited in the facts rows, so a later pass that drops one will not lose the
  other.
- The `#model-and-gpus` and `#server` anchors point at rows that now live in the
  `## Server` and `## Model and GPUs` tables in the other order, so an owner
  re-citing those specs should re-check the anchor as well as the number.
