# TASK-010 docs-readme

Phase 4 - Docs. Depends on: TASK-009.

- Refresh README.md Basalt sections: supported model list (seven new), video
  support toggle, FFmpeg dependency, the `-DBASALT_MODELS=all` build
  command, SM 120/121 support note.
- Check `packages/orchestrator` prompt.md for Basalt statements that the
  refresh contradicts; update if so.

## Definition of Done

- README diff reviewed row-by-row against docs/basalt-api-gap.md; committed.

## Findings

- [x] Task completed (2026-12-03).

- The README carried no Basalt content at all: no engine bullet, no Engines
  table row, no section. The refresh created them: the engine bullet, an
  Engines table row, and a `### Basalt` subsection under Supported Platforms
  (ten-pack model table with repos and pack files, the Q5 GLM-5.3-Flash
  note, the video toggle with the FFmpeg 6-to-9 rules and the section 12
  video verdict, the in-pack drafter note, and the `-DBASALT_MODELS=all`
  build command with the narrowing id list).
- `packages/orchestrator/prompt.md` names no engine, model, or capability
  (grep for basalt and every model family returns nothing); nothing to
  update. The file is at the package root, not `src/`.
- `basalt.ts` comment touch-ups: the module-header customArgs line, the
  `video` spec comment, and the `videoMaxTokens` comment now state the
  shipped adapter behavior in present tense; data values untouched, the
  four `lib` artifacts re-emitted in the same commit.
- Upstream `docs/building.md:23-32` names eight `-DBASALT_MODELS` ids and
  omits `gemma4`; `cmake/models.cmake:6` lists nine, and the facts table
  carries `gemma4` as the Gemma build id. The README names all nine.
  The two OS-profile headers still mirror the stale eight (out of this
  task's file scope).
- The `video` spec's user-facing `description` still names only
  Qwen3.8-Flash-Next and Qwen3.8-27B as video readers; the facts table and
  the adapter's `modelInput` also serve Qwen3.6-35B-A3B. Copy, not a
  comment; left for the parent.
- `docs/zh/README.md` stays untranslated: the task scope named `README.md`
  only, so the zh file now lacks the new Basalt section.
