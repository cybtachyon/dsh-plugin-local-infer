# TASK-007 Sweep the remaining `parallel` prose

## Objective

Remove every remaining reference to the removed flag from the Basalt source, so the
surface stops describing a lever the engine does not have.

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

## Definition of done

- `grep -rn "parallel" packages/providers/src/engines/basalt` returns nothing.
- Every restated sentence carries its citation in the comment or description where
  it lands.
- `pnpm typecheck` and `npx vitest run packages/providers` pass, and `pnpm build`
  runs before the commit so the tracked `.d.ts` outputs move with the JSDoc.
