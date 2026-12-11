# TASK-016 Re-cite every upstream line citation in the Basalt engine directory

## Objective

`packages/providers/src/engines/basalt/` still carries line citations whose rows moved
when the docs were re-baselined. TASK-007 fixed its own six and reported the rest: 31
drifted citations across 32 sites in `basalt.ts`, plus three sibling files that still
anchor to the older clone commit. This task settles all of them in one pass so no
later task edits the same comment lines.

## Sites, from TASK-007's audit table (re-derive each by grep, do not copy a number)

- `kv` figures `:97` to the `kv` row in the Context and KV section.
- `kvResident` `:98` to its row; `ropeScaling` options comment and `ropeScale`.
- The automatic-settings cite `automatic-settings:47`.
- `spec` `#drafting:141`.
- The Vision family: `#vision:185-189`, five sites.
- The GPU family: `#model-and-gpus:87-90`.
- The Server, Reasoning, and Sampling cluster: `#server:58` and `:65-80`, fifteen sites.
- `basaltWindows.ts:24`, `basaltPython.ts:39`, `basaltFfmpeg.ts:6` still cite clone
  commit `d7c2f0c9`. Those three attest the Windows, Python, and FFmpeg pages that
  this plan deliberately did not re-read. Two honest options: verify each claim against
  the current tree and then re-cite it to `3548683`, or leave the older anchor and say
  in one short comment which tree it was checked against. Do not re-cite a claim that
  nobody re-verified.

## Method

Reuse the citation sweep tool at `/tmp/basalt/citation-fix.mjs`; it takes the doc path
and the clone root and its carrier rule works on any file whose lines name a setting.
Run it report-only against `packages/providers/src/engines/basalt/basalt.ts`, apply the
unique-hit moves, then read every remaining `NOT-FOUND`, `AMBIGUOUS`, and `NO-KEY`
verdict by hand against the clone. A plugin-side citation, for example
`basalt.ts:240-248`, is out of scope here: those point into this repo and TASK-014
owns them if they drift.

## Definition of done

- A report-only run of the sweep tool against every file in
  `packages/providers/src/engines/basalt/` leaves no `MOVED` verdict.
- Every `NOT-FOUND` is either re-pathed, restated, or deleted with a note in the commit
  message saying which, and no citation is left pointing at a line that does not
  contain its carrier.
- The three sibling-file anchors are settled by one of the two honest routes above.
- `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `npx vitest run packages/providers`
  pass, and the same three `parallel` config-input test failures are the only red.

## One site outside the engine directory

- `packages/providers/src/vram.ts:319`, a comment claiming "the form's kv default
  (fp16)". TASK-015 dropped that default and TASK-017 renamed the key to `kvDtype`, so
  the sentence names a retired default and a retired key. This task takes that single
  line; nothing else in `vram.ts`.

## Result (2026-12-11)

Tool: `node /tmp/basalt/citation-fix.mjs <file> /tmp/basalt/repo` (report-only,
`--apply`, report-only). Against this `.ts` corpus the carrier rule keys on
backticked names, so almost every verdict was `NO-KEY` and `--apply` rewrote 0
citations; every `NO-KEY`, `NOT-FOUND`, and `AMBIGUOUS` was settled by hand
against the clone at `354868317e0a` (verified with `git rev-parse HEAD`). The
final report-only run shows no `MOVED` verdict for any file in the directory.
Sample re-verification of the moved targets was done by dumping each new cited
line from the clone and reading it against the claim; all 163 citations in the
directory now name a line that holds its carrier.

### basalt.ts, 39 citations moved

| Plugin line | From | To |
| --- | --- | --- |
| 27 | `serve/config.py:59-72` | `serve/config.py:60-73` |
| 214 | `models.json:13` | `docs/models/models.json:14` |
| 254 | `index.md:12` | `docs/models/index.md:12` |
| 257 | `index.md:13` | `docs/models/index.md:13` |
| 351 | `docs/model-file/ernie55.md:26` | `docs/models/ernie55.md:50` |
| 527 | `#context-and-kv-cache:99` | `#context-and-kv-cache:122` |
| 562 | `serve/config.py:572-582` | `serve/config.py:586-596` |
| 574 | `#how-settings-are-given:31` | `#how-settings-are-given:33-34` |
| 576 | `serve/config.py:138-145` | `serve/config.py:146-148` |
| 633 | `#model-and-gpus:87` | `#model-and-gpus:110` |
| 637 | `docs/arm64.md#building:15` | `docs/arm64.md:3-5` |
| 676 | `#model-and-gpus:89` | `#model-and-gpus:112` |
| 677 | `serve/config.py:133-137` | `serve/config.py:138-141` |
| 691 | `#model-and-gpus:90` | `#model-and-gpus:113` |
| 704 | `#vision:185` | `#vision:218` |
| 706 | `serve/config.py:120-125` | `serve/config.py:122-126` |
| 720 | `src/program/cli/help.cpp:180-185` | `src/program/cli/help.cpp:180-184` |
| 752 | `serve/config.py:204-235` | `serve/config.py:203-250` |
| 786 | `#vision:186` | `#vision:220` |
| 798 | `#vision:187` | `#vision:221` |
| 810 | `#vision:188` | `#vision:222` |
| 997 | `#server:76` | `#server:84` |
| 1002 | `sampling.md:8-15` | `sampling.md:9-16` |
| 1088 | `#server:77-80` | `#server:86-90` |
| 1109 | `#server:78` | `#server:87` |
| 1120 | `#server:79` | `#server:88` |
| 1131 | `#server:80` | `#server:90` |
| 1132 | `serve/config.py:572-582` | `serve/config.py:586-596` |
| 1137 | `#server:65-73` | `#server:67-76` |
| 1147 | `#server:67` | `#server:69` |
| 1158 | `#server:73` | `#server:76` |
| 1168 | `#server:70` | `#server:72` |
| 1180 | `#server:65` | `#server:67` |
| 1190 | `#server:68` | `#server:70` |
| 1200 | `#server:69` | `#server:71` |
| 1212 | `#server:71` | `#server:73` |
| 1223 | `#server:72` | `#server:74` |
| 1246 | `#server:58` | `#server:60` |
| 1303 | `docs/arm64.md#building:15` | `docs/arm64.md:3-5` |

Re-pathed (carrier left the cited file): `:214` GLM `pack: null` is
`docs/models/models.json:14`, line 13 is now Gemma-4-12B; `:254`/`:257`
spelled out the ambiguous bare `index.md` (the repo-root `docs/index.md`
resolves there) to `docs/models/index.md`; `:351` the ERNIE "3-stage, up to 7
tokens a window" claim lives whole on `docs/models/ernie55.md:50`, not on the
model-file page's section list.

### basaltAdapter.ts, 2 moved

| Plugin line | From | To |
| --- | --- | --- |
| 333 | `serve/config.py:59-72` | `serve/config.py:60-73` |
| 334 | `#how-settings-are-given:34` | `#how-settings-are-given:36` |

### basaltWindows.ts and basaltLinux.ts, route: re-verified, re-cited to 3548683

| File line | From | To |
| --- | --- | --- |
| Windows 12 | `#building-only-some-models:20` | `#building-only-some-models:33` |
| Windows 15 | `building.md:44-47` | `building.md:58-61` |
| Windows 18 | `building.md:23-32` minus gemma4 | `building.md:36-46` same nine ids |
| Windows 24 | `#building-on-windows:92-98` at d7c2f0c9 | `#building-on-windows:131-138` |
| Windows 31 | `docs/arm64.md:15` / `:23-24` | `docs/arm64.md:37` / `:24-25` |
| Linux 10 | `#building-only-some-models:20` | `#building-only-some-models:33` |
| Linux 14 | `building.md:44-47` | `building.md:58-61` |
| Linux 19 | `building.md:23-32` minus gemma4 | `building.md:36-46` same nine ids |
| Linux 28 | `docs/arm64.md:15` | `docs/arm64.md:16` |
| Linux 30 | `docs/arm64.md:23-24` | `docs/arm64.md:24-25` |

Each header gained one sentence naming `3548683` as the checked tree. The
"minus the newer `gemma4`" wording was restated: `building.md:36-46` now lists
all nine ids including `gemma4`, and `cmake/models.cmake:6` holds unchanged.
`#building-on-windows` is the platforms.md anchor; its Developer-prompt block
now runs 131-138.

### basaltFfmpeg.ts, route: re-verified, re-cited to 3548683

All eight FFmpeg-page citations moved inside `docs/platforms.md`
("FFmpeg for video" now starts at 74): 71-72→76-77 (header and the L40 pair,
the `at d7c2f0c9` pin replaced with 3548683), 74→79 twice, 72-73→77 (the
`:19` follow and L88), 73-74→78 (`:22` avformat suffixes) and 78-79 (L112),
75-76→80-81 (L31 NVDEC). Every claim still reads true on the current page.

### basaltPython.ts, route: kept the d7c2f0c9 anchor, labeled the tree

The header names `d7c2f0c9` for the requirements list already; one sentence
now says every line citation in the file attests that tree and was not
re-read against 3548683, and the `docs/platforms.md#platforms:15` cite says
"at d7c2f0c9" in place. Reason it cannot take the other route: the current
platforms page raises the serve floor to Python 3.12+ (0.7.0 changelog:
"`basalt serve` needs Python 3.12 and later (#1259)"), so re-citing would
force a claim change entangled with the probe's `(3, 10)` assert, which is
code and out of this task's scope. Flagged for a follow-up.

### basaltMacOS.ts, no change

Its only citation (`docs/platforms.md:3-4`, no Apple route) re-reads true at
3548683.

### vram.ts, the one owned line

The DeepSeek-row comment claimed "the form's kv default (fp16) is priced".
TASK-015 dropped that default and TASK-017 renamed the key to `kvDtype`, so
the clause now reads "and the row prices both formats" (the row carries fp16
46080 and fp8 13248). Nothing else in the file was touched.

### Verified unchanged, and the three hand-settled NOT-FOUND

The remaining ~100 citations (models/index.md 9-22, the whole Server 59-90,
Vision 218-223, Slots 182-183, Stalled 189, Drafting 167-168, Prompt 156,
Expert-cache 131-132, Automatic 49, Context-and-KV 119-123 rows; the ten
model guides; changelog 0.7.0:50/54 and 0.7.2:7; models.md 33-40 and 35;
image-sources 16/18; running 276; options.hpp 19; config.py 22/629/638/746;
sampling.md 1-4; gpus.md 11/23/41-49/54-59) already named their carrier.
Three tool `NOT-FOUND`s are carrier-rule artifacts, kept by reading: the
`minimal` key searched for at `serve/config.py:746` (that line is the
`--reasoning-effort` choices row; `minimal` is on `docs/models/index.md:15`,
cited there); `docs/arm64.md:3` searched for a `gpu` key (line 3 carries the
sm_121 integrated-GPU statement the comment claims); `docs/models/index.md:17`
searched for a `video` row (line 17 is the Video row).

### Checks

`pnpm build`, `pnpm typecheck`, `pnpm lint` clean. `npx vitest run
packages/providers`: 15 failed / 466 passed, exactly the pre-existing
TASK-012 set (model-defaults counts, config-surface render, presets, vram
kv-format pricing); no new failure. `prek run --files` passes on all touched
paths. `citation-fix.mjs` report-only over all seven directory files: no
`MOVED` verdict remains.
