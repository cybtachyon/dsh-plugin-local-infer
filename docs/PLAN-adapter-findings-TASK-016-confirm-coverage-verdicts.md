# TASK-016: Close the recorded coverage verdicts with tests

Finding C6. Seven branch or statement partials were recorded as unreachable or
defensive while the thresholds passed, and the TASK-001 and TASK-006 reviews
added two and one more: ten sites in the table below.

## Decision (Question 6)

Cover every site that reachable by data reaches. Only a site proven
unreachable-by-construction gets an ignore annotation, and the proof (the
attempted route and why it cannot reach the arm) lands in the commit body.

## Sites to close

| site | plan |
| ---- | ---- |
| `packages/core/src/adapter.ts:934` | The `platform !== undefined` false arm sits inside `if (engineDir !== undefined …)` and `engineDir` is `platform?.engineDirectory`, so no call can reach it. Confirm, then annotate with the reason named in the comment. |
| `packages/core/src/models.ts:303` | The `statSync` catch in `hubCacheSnapshotFilePath` guards a snapshot directory that vanishes between the `existsSync` on the file and the `statSync` on its directory. The baseline recorded it as statement 302; TASK-005's edit shifted it by one line. Attempt a real reach first (a `mkdtemp` cache whose snapshot directory is removed concurrently, or a mode that makes `statSync` fail while `existsSync` on the inner file still succeeds). If no route reaches it, annotate and record the attempted routes; a guard no test can reach is itself a reportable finding. |
| `packages/core/src/spec-render.ts:73` | `flagsFromSpecs` skips a spec with no `toArgv`. Reachable: a table case with one bare spec beside one `toArgv` spec. |
| `packages/core/src/spec-render.ts:120` | `customArgFlags` malformed rows (`null`, a number, a string). Reachable: a table case. |
| `packages/core/src/spec-render.ts:123` | `customArgFlags` blank or non-string keys. Reachable: a table case. |
| `packages/core/src/spec-render.ts:148` | `customArgEnv` guard arms. Reachable: a table case. |
| `packages/core/src/spec-render.ts:199` | `configFileFromSpecs` `spec.toConfig(value) ?? value`. Check whether any shipped spec's `toConfig` can return `undefined`; if none can, cover with a synthetic spec that does, which is what the fallback exists for. |
| `packages/providers/src/engines/ninfer/ninferAdapter.ts:325` | Added by the TASK-001 review: the `chat template download failed: …` return. Reachable with a host whose run answers `{ ok: false }` for the template hf command. |
| `packages/providers/src/engines/ninfer/ninferAdapter.ts:332` | Added by the TASK-001 review: the post-download re-resolution returning null. Reachable with a run that reports success without creating the file. |
| `packages/service/src/index.ts` `watchAdoptedEngine` | Added by the TASK-006 review: the `record.pid === undefined` guard is unreachable through the public path, because `reLinkRecord` answers 'foreign' for a pid-less record first, so only pid-bearing records reach the watcher. Defense in depth: the expected verdict is an ignore annotation naming that ordering. |

## Rules

- Tests go in the owning spec (`packages/core/tests/spec-render.spec.ts`,
  `models.spec.ts`, `deploy-process.spec.ts` or `core.spec.ts` for the adapter
  site) and follow the existing table-case style.
- No production behavior change. The only permitted `src` edits are an ignore
  annotation with its reason comment.
- From TASK-015 on, `pnpm typecheck:tests` runs; a new test case must type-check
  under it.

## Definition of Done

- `pnpm test:coverage` clears the `vitest.config.ts` thresholds
  (lines 90 / functions 93 / branches 78 / statements 90).
- A fresh coverage run shows each of the ten sites closed (covered) or
  annotated, and the commit body carries the per-site outcome.
- `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm typecheck:tests` green.

## Question answer

- Question 6: cover every site reachable by data; annotate only what is proven
  unreachable.
