# TASK-006: Add the composer mode copy to the client label tables

The composer control names four options and explains itself in two short lines.
Add every string to `packages/client/src/text.ts` so the en and zh tables stay
the single home for card copy.

# Read first

- `packages/client/src/text.ts`: the `TEXT.en` object, the `zh` object typed
  against it, and the existing `orchestratorDir*` keys.
- Answers A5 and A6 in
  [TASK-000](PLAN-orchestrator-composer-TASK-000-questionnaire.md).

# Steps

1. Add these keys to `en`:
   - `orchestratorModeNone`, `orchestratorModeRepo`, `orchestratorModeTemp`,
     `orchestratorModeOverride`: the option names, `None`, `In Repo`, `In Temp`,
     `In Override`. These are the short names; the card's existing
     `orchestratorDir*` option strings keep their longer explanatory form.
   - `orchestratorModeAria`: the trigger's accessible-name base, naming what the
     control chooses for this chat (the orchestration mode), composed by the
     control with the current option name.
   - `orchestratorModeDirNote`: the tooltip base for a chat that is injecting,
     naming the directory the artifacts go to; the control appends the path the
     host resolved.
   - `orchestratorModeOffNote`: the one-line tooltip for a chat set to `None`,
     saying no Orchestrator instructions go into that chat.
   - `orchestratorModeFromSettings`: a short marker saying the value shown is the
     one from the plug-in settings rather than a pick this chat made, used in the
     tooltip only.
2. Add `orchestratorDirSessionNote` to the card's copy: one sentence saying that
   any chat can override this default from its own composer, and that a chat set
   to None gets no Orchestrator instructions. Render it in
   `packages/client/src/render/03-layouts/OrchestratorCard.tsx` under the
   existing `orchestratorDirHelp` note, using the same `NOTE_STYLE` pattern, so
   the setting and the new seat explain each other.
3. Translate every new key in `zh` (the compiler enforces the key set).
4. If `packages/client/tests/text.spec.ts` pins a key count or an exhaustive key
   list, update it.

# Definition of Done

- `npx tsc -b packages/client/tsconfig.json --force` is clean (typed key parity
  proves the zh table is complete).
- `npx vitest run packages/client/tests/text.spec.ts`
  `npx vitest run packages/client/tests/card.spec.ts` are green.
- The regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js`
  (`node scripts/build-client.mjs && node scripts/build-format.mjs`) are
  committed with the change; check `packages/ui/tests/client.spec.ts` pins for
  fragments the card note line moved.

# Dependencies

- Depends on: TASK-000 (A5, A6).
- Gates: TASK-009.

# Results

- Key set added to `packages/client/src/text.ts`, translated in `zh` (typed
  key parity enforced): `orchestratorModeNone`/`Repo`/`Temp`/`Override` (the
  short option names, paired with the card's longer `orchestratorDir*`
  strings), `orchestratorModeAria` (accessible-name base the control
  composes with the option label), `orchestratorModeDirNote` (tooltip base
  ending in a colon; the control appends the host-resolved path),
  `orchestratorModeOffNote`, `orchestratorModeFromSettings` (tooltip-only
  marker), and `orchestratorDirSessionNote` rendered in `OrchestratorCard`
  under `orchestratorDirHelp` with the same `NOTE_STYLE`.
- New pin `keeps the composer mode copy fixed` in `text.spec.ts` was seen
  red against the pre-change `text.ts` (1 failed: "expected undefined to be
  'None'"), green after.
- Gates run: `npx tsc -b packages/client/tsconfig.json --force` and
  `npx tsc -b packages/client/tsconfig.tests.json` clean; `npx vitest run
  packages/client packages/ui` 43 files / 881 tests passed, covering
  `text.spec.ts`, `card.spec.ts`, `mount-e2e.spec.ts`, `bundle.spec.ts`
  freshness, and the `packages/ui/tests/client.spec.ts` pins (that spec
  pins no orchestrator fragment, so no pin moved); `pnpm lint` clean.
  Regenerated `packages/client/lib/**` and the rebuilt `dsh/client.js`
  (163282 bytes, `verify-emit` intact) are committed with the `src` change.
- No pre-existing issues discovered.
