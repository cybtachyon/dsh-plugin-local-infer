# TASK-001: Gate the NInfer chat-template download beat

Finding A1. `packages/providers/src/engines/ninfer/ninferAdapter.ts`
`beforeSpawn` fires `options?.onProgress?.('download')` unconditionally before
`resolveChatTemplate`, so a launch whose chat template is already on disk,
absent, or a bare file name still announces a download to the card. TASK-014
unified the model-artifact beat (base `ensureModelDownloads` reports
`'download'` only when a download runs); this beat predates the rule.

## Change

- Move the `'download'` beat from `beforeSpawn` into the one branch of
  `resolveChatTemplate` that actually runs the `hf` chat-template download (the
  `localPath === null` path that reaches `auditRun`).
- Thread `options?.onProgress` into `resolveChatTemplate` (it currently takes
  only `onLog`).
- Keep the phase order the same otherwise: the beat still lands before the
  download command runs, matching the base model-artifact rule.

## Files

- `packages/providers/src/engines/ninfer/ninferAdapter.ts`
- `packages/providers/lib/**` (committed emit)
- `packages/providers/tests/adapters.spec.ts`

## Definition of Done

- A plan with no `--chat-template` flag reports no extra beat. The two pins
  that include the phantom beat are retuned: `adapters.spec.ts` "reports the
  download and build phases through the progress sink" (`['download', 'build',
  'download', 'download']`, both argv lists carry no `--chat-template`) and
  "reports no build phase when the checkout is up to date"
  (`['download', 'download', 'download']`).
- New pins in the same file: a `--chat-template` HF repo reference that is
  absent on disk reports exactly one extra `'download'`; a `--chat-template`
  value already present on disk reports none.
- `pnpm build`, `pnpm test`, `pnpm lint` green; `lib` emit committed.

## Question answers

- Question 1 (scope): all six findings run in this plan.
