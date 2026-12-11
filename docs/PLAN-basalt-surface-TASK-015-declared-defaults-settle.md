# TASK-015 Settle the specs that override a per-model upstream default

## Objective

`specConfigValue` is `config[spec.key] ?? spec.defaultValue`, so a spec that
declares a `defaultValue` ships that value whether or not the user touched the
field. The plan's own rule is that a spec declares no default when upstream's rule
is "absent", "off by leaving it out", or "the model's own". Two specs no longer
satisfy that rule, and one carries a ruling that needs restating at the new
baseline.

## Evidence (scripted, at upstream `3548683`)

25 of the 49 specs carried a `defaultValue`; two of those matches are comment text
that the extractor's regex picked up (`kvPool`, `penaltyLastN`, which declare no
default), and `parallel` was the one whose default named a key upstream removed.
The remaining review items:

- `videoMaxTokens` declares `defaultValue: 8192`. The latest `video-max-tokens` row
  gives the default as "the model's own video budget, else 8192". The plugin's
  pinned 8192 overrides the pack's own budget for every model.
- `vram-reserve-mib` declares `defaultValue: 700`. The latest
  `vram-reserve-mib` row changed shape: "unset: each model's own spare (700 on
  Flash-Next, which lowers it to 300 on a card with too few slots; 1 GiB on Gemma 4
  and Inkling-2-Mini; 1536 on Hy4-flash with one card, 512 a card on a split)". 700
  was a flat engine default at the old baseline; it is now one model's figure, and
  the plugin pins it over the others.
- `residentExperts` declares `defaultValue: true` against "on with a profile". The
  spec comment already records the forced true as the accepted alternative. Confirm
  that ruling still reads correctly against the row and leave the value.
- `kv` declares `defaultValue: 'fp16'` against per-model defaults (DeepSeek and
  ERNIE-5.5-Flash default fp8). The spec comment reasons from the engine-block
  rule; every model accepts `kv`, so that reasoning needs checking against
  `docs/configuration/models.md#checks-at-start` before it is kept.

## Decision each spec needs

Either drop the `defaultValue`, which lets the renderer omit the key and the pack's
own rule apply, or keep it and state in the spec comment what the pinned value buys
that the model's own rule does not. Say which, and why, in the commit message. Do
not change a value without settling its default.

## Definition of done

- Each of the four specs above either declares no default or carries a comment that
  names the upstream default it overrides.
- Re-run the default comparison (`defaultValue` per spec against the row's Default
  column) and record in the commit that every remaining difference is a stated
  ruling.
- `pnpm build`, `pnpm typecheck`, and `npx vitest run packages/providers` pass, and
  the config-render tests in `packages/providers/tests/basalt.spec.ts` reflect any
  key that stopped rendering by default.
