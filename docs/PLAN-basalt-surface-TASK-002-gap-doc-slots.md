# TASK-002 Rewrite the Slots rows of the capture doc in place

## Objective

Update `docs/basalt-api-gap.md`, the row-by-row capture the Basalt source cites,
so its Slots rows, its per-model slot facts, and its baseline commit match
upstream `3548683`. The owner ruled out a dated amendment section: the rows are
rewritten where they stand.

## Sites

- The doc header and its "captured at" statement: name the new baseline commit
  and note that this is the 0.7.x re-baseline of the earlier capture.
- Section "1.7 Slots and stalled requests (group H)":
  - The `max-running` row: now `entry`, `1..64`, default `1` (not "the model's
    most"). Quote: "1 given is the same as leaving it out, on every model ...
    Slots come from the model's KV pool, made beside one conversation of the whole
    `max-context` ... GLM and ERNIE run one slot and refuse it." Record that the
    plugin's `maxRunning` spec carries no `defaultValue` because the docs' default
    of 1 equals an absent key.
  - The `parallel` row: state that the key is removed upstream (#1286) and that
    the plugin surface drops it; keep the row so a reader of an old config finds
    the answer. Cite `docs/changelog/0.7.0.md` Upgrading.
  - The `kv-pool` row: unchanged upstream; refresh the citation line.
  - The `stall-seconds` row: unchanged; refresh the citation line.
- The section that asks "Is Qwen3.8-Flash-Next a KV-pool model or a fixed-slot
  model?": upstream settled it. Every model with more than one slot now takes pool
  slots capped by `max-running`. Replace the open question with the settled
  statement and its citation.
- The per-model facts table (section 11): the "KV-pool, most slots 8" and "fixed
  slots, `parallel` ceiling 8" readings for DeepSeek and Hy4-flash lose their
  basis. Restate those cells from the latest `docs/models/index.md` "Parallel
  slots" row, which says "yes; each slot drafts" for the Qwen packs,
  "yes; each slot drafts; up to 64 (`--max-running`, default 1)" for
  Qwen4-35B-A3B, and "not measured" for Hy4-flash and Inkling 2 Mini.

## Definition of done

- Every rewritten claim carries a citation to an upstream file at the new
  baseline, and the section that named a `parallel` ceiling no longer does.
- The doc's own counts are not edited by hand in this task; TASK-011 regenerates
  the coverage roll-up after the surface settles.
- The file stays valid Markdown, and `prek run --files docs/basalt-api-gap.md`
  passes.

## Result (2026-12-10, executed by the parent agent)

- Header baseline and the "How to read" carrier rule now name `3548683`, and the
  capture-scope bullet names the 0.7.0, 0.7.2, and 0.7.3 API moves with the
  `docs/changelog/index.md:7-10` rows behind them.
- Section 1.7 rewritten: `max-running` cites `index.md#slots:182` with
  `serve/config.py:27` and `:629`, and records that the spec's absent default is the
  upstream default of 1; `parallel` keeps its row as a removed key with the
  `defaultValue: 1` mechanism that made it a live defect; `kv-pool` cites
  `index.md#slots:183`; `stall-seconds` cites `index.md#stalled-requests:189`.
- Section 12's fixed-slot question replaced with the 0.7.0 settlement, quoting
  `0.7.0.md#upgrading:50`. Section 11's DeepSeek and Hy4-flash cells no longer claim
  a slot ceiling of 8 or fixed slots.
- Left for TASK-003 by design: the remaining `d7c2f0c9` baseline sites and every
  other line-number citation in the file.
