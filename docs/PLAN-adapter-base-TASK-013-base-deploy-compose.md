# TASK-013 Base compose deploy and Hyper-Qwen slim-down

**Phase 3. Goal:** the compose lifecycle (card's compose args, the
`formatLaunchCommand` up line with the Auto Rebuild `--pull missing` rule, the
matching `down` line) exists once in the base.

Steps:
1. Implement `deployComposePlan` in `packages/core/src/adapter.ts` with
   Hyper-Qwen's current rule: apply `platform?.dockerTag` to
   `plan.composeArgs`; `formatLaunchCommand(plan, autoRebuildEnabled(...))`;
   `undefined` command reads `{ ok: false, detail: 'compose plan carries no command' }`;
   report `onProgress?.('build')` only when the rebuild is enabled; run
   through `auditRun`; a failed run returns the `compose up failed: ...`
   detail.
2. Move the compose `down` command builder (the `composeArgs` tokens or
   `--profile <profile>` fallback, and the `docker compose -f <file> ... down`
   shape) from `hyperqwenAdapter.ts` into the base as
   `protected composeDownCommand(plan): string`, used by the base `stop` for a
   compose plan. Hyper-Qwen then deletes both `deploy` and `stop`.
3. Hyper-Qwen keeps: `id`, `supports`, `parameters`, `modelRef`,
   `launchSignature` (until TASK-016), `renderLaunch`, `profile`, and its
   `defaultPort`.

Definition of Done: a new compose engine declares `defaultPort` and
`renderLaunch` only; Hyper-Qwen adapter file is under ~120 lines; its spec
green without assertion edits; `pnpm build`, `pnpm test`, `pnpm lint` green;
commit `refactor(core): Run compose deploys from the adapter base (TASK-013)`.
