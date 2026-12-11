# TASK-003 Re-verify every citation in the capture doc against the clone

## Objective

Prove `docs/basalt-api-gap.md` by script, not by recall. Each of its settings rows
cites an upstream file, heading, and line. After the re-baseline those line
numbers refer to files that moved. Verify each one and correct the drifted ones.

## Status after the parent agent's mechanical pass

A deterministic pass landed before this task started: 93 citations whose carrier key
sits on a settings-table row of the cited file were rewritten in place (the Server
table shifted by two lines, and so on), taking the sweep from 12 OK to 105 OK of 199.
The tool is `/tmp/basalt/citation-fix.mjs` (`node citation-fix.mjs
docs/basalt-api-gap.md <clone> [--apply]`) and the last report is
`/tmp/basalt/citation-report.txt`. What is left is the judgment set, 94 citations:
47 `NO-KEY` (prose citations with no setting key on the line, where the carrier is a
phrase), 28 `NOT-FOUND` (the carrier is gone, which means the row is stale, the
setting was removed, or the file moved), and 19 `AMBIGUOUS` (the key appears on more
than one line, so the row must be chosen by reading). Do not widen the carrier
heuristic to force these green: each one is a claim in the doc that needs a human
call, and the doc's value is that its citations are true.

## Method

A head start exists at `/tmp/basalt/citation-sweep.mjs`. Run it as
`node /tmp/basalt/citation-sweep.mjs docs/basalt-api-gap.md <clone>`. It resolves a
citation path against the doc's own directory and the repo's doc subdirectories,
takes the longest non-path backticked token on the citing line as the carrier, and
prints `OK`, `MOVED <cited> -> <actual>`, `NOT-FOUND`, or `NO-CARRIER` per citation
with a roll-up count. Against the current doc it reports 130 citations, 11 OK, 38
MOVED, 44 NOT-FOUND, 37 NO-CARRIER. The two negative verdicts are heuristic, not
findings: `NOT-FOUND` usually means the line's carrier token is prose rather than
the row's setting key, and `NO-CARRIER` means the line holds no backticked token.
Improve the carrier rule (a table row's carrier is the key in its first cell) until
every citation carries a verdict you can act on, and do not report the heuristic's
raw counts as the sweep result.

1. Take a depth-one clone of `jesdga95/basalt` `main` and confirm its HEAD is the
   baseline commit the doc now names.
2. Extract every citation from the doc with a script. The shapes in use are
   `docs/<path>.md#<heading>:<line>`, `docs/<path>.md:<line>`, and
   `serve/config.py:<line>`. Keep the cited carrier string: the setting name in
   the row's first cell, or the quoted phrase inside the row.
3. For each citation, `grep -n` the carrier string in the cited file at the clone
   and compare the returned line with the cited line. Record every mismatch as
   `old -> new`.
4. For a citation whose carrier string is absent from the file, decide explicitly:
   the setting was removed upstream (say so in the row), the file moved (re-path
   it), or the row is wrong (fix the row).
5. Apply the corrections to the doc. Report the three counts: citations checked,
   lines moved, citations re-pathed or dropped.

The Python source citations (`serve/config.py`) resolve inside the same clone; the
server lives under `serve/`.

## Definition of done

- Every surviving citation in the doc points at a line that `grep -n` confirms at
  the baseline, verified by the script's own output, not by hand.
- The task's commit message or a note in the doc records the three counts.
- `prek run --files docs/basalt-api-gap.md` passes and the file's Markdown tables
  still render.
