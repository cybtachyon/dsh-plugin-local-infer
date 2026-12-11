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
