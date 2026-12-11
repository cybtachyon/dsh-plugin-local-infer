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
