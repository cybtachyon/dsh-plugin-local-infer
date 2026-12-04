# TASK-003 parameters-surface

Phase 3 - Implementation. Depends on: TASK-002.

Update `packages/providers/src/engines/basalt/basalt.ts`
`BASALT_PARAMETERS` per the fix rows of `docs/basalt-api-gap.md`:

- KV options: the per-model value sets and bytes-per-cell notes
  (fp16, int8, q4_0, k8v4, k8v5, nvfp4, fp8); document which model families
  accept which values in the option notes since a model refuses another's
  value.
- `parallel`: max 64 (upstream 0.6.0, Inkling 2 Mini 64 slots).
- `maxContext`: form max 1,048,576; keep the 8192 engine default note.
- `vram-reserve-mib`: bounds/defaults text (min 256, 128 on Linux; the
  Inkling-2-Mini unset reserve behavior).
- `gpu` hardwareConstraint: accept SM 120 and 121 (DGX Spark GB10 is 12.1);
  keep Blackwell-only otherwise.
- Video support: add the video toggle spec per the Q3 decision (`video`
  boolean, `video-max-tokens` range 64..65536 default 8192, models[] block).
- Any other fix rows Q2 admits.

Keep the house code style (AGENTS.md). Every spec change cites its upstream
doc row in the comment.

**Decision (Q2):** add the A/B-core/H/J/L/N/O group fields listed in
TASK-002 (each placed in its documented block: server options in `server`,
entry settings in `models[]`, engine flags in `engine`; `alias` is
adapter-owned and must not render from the surface when the adapter stamps
it). Add a `customArgs` key/value list spec mirroring the infernix/ninfer
surfaces, merged verbatim into the config (entry keys per its `Where` column
is not knowable generically: land customArgs in the `engine` block, the
documented top-level home for engine flags).
**Decision (Q3):** `video` boolean (models[] block); on renders
`video-max-tokens` (number, 64..65536, default 8192) into the models entry,
off omits the key.

## Definition of Done

- Each changed/added spec cites its docs/configuration (or running.md) row.
- `pnpm typecheck` passes.

## Result (2026-12-03)

`BASALT_PARAMETERS` carries 49 specs (13 refreshed in place, the 35 Q2 group
fields, and the Q3 `video` boolean) over the groups Engine, Vision,
Concurrency, Memory, Sampling, Reasoning, Server, Artifacts. Each spec's
comment cites its `docs/configuration/index.md` (or `running.md`) row and,
where the bound is only in code, the `serve/config.py` line. The per-model
value sets and ceilings live in the enum `note` fields and the descriptions;
no facts table was added (TASK-007 owns it).

Two decisions from the task text landed as recorded deviations:

- `customArgs` is not a spec. No engine surface declares it; the card's
  Custom Arguments panel writes `config.customArgs` (the `modelDirectory`
  precedent) and the adapter appends `customArgFlags(config)` to the serve
  command line, the documented home for words upstream has no option for
  (`serve/config.py:59-72`). A spec would have added a duplicate control that
  hides the panel's rows, and an `engine`-block config target would have
  written the raw row list into a block whose unknown keys stop the start
  (`serve/config.py:204-235`). TASK-004 wires the argv append; the surface doc
  comment names the carrier.
- `video` declares an empty deploy target list, so it renders nothing today:
  upstream has no such key, and the render gate that turns the switch into
  the presence or absence of `video-max-tokens` is the adapter's (TASK-004).
  `alias` does declare its docs placement (`models[]`, key `alias`), with a
  comment recording that the adapter's `basaltServedName` stamp overrides it.

`spec`'s pinned default is gone: the renderer omits a spec with neither a
config value nor a default (`core/src/spec-render.ts` `specConfigValue` into
`configFileFromSpecs`), verified and pinned by the surface test, so the
engine's per-model drafting window rules when the field is untouched.

Gates: `pnpm build` (verify-emit 784 artifacts, tree clean but the six touched
files), `npx vitest run packages/providers packages/core` 907 passed, full
suite 2074 passed, `pnpm typecheck`, `pnpm typecheck:tests`, `pnpm lint` all
clean.
