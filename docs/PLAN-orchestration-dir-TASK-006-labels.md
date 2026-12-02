# TASK-006: Add the card labels for the setting

All new copy is the request's copy, verbatim in English; the Chinese table
carries a faithful translation.

## Changes

- `packages/client/src/text.ts`
  - Add to the `en` table (the key set of record) and mirror every key in `zh`:
    - `orchestratorDirLabel`: `Default for storing orchestration markdown artifacts:`
    - `orchestratorDirRepo`: `In Repo: As portable markdown files with docs commits`
    - `orchestratorDirTemp`: `In Temp: /tmp files that do not persist`
    - `orchestratorDirOverride`: `In Override: A dedicated directory:`
    - `orchestratorDirHelp`:
      `In Repo is more portable and resumable. In Temp adds less clutter but is difficult to port or resume. If Override is not set, but selected, it will fall back to /tmp.`
      Rendered on three lines, so keep the three sentences as separate lines in
      the rendered output (a `whiteSpace: 'pre-line'` note style with `\n`
      separators, or three stacked lines); do not collapse them into one
      paragraph.
    - `orchestratorDirOverrideLabel`: `Orchestration Directory Override`
    - `orchestratorPromptTokensHelp`:
      `Supported tokens: {{orchestration-dir}}, {{orchestration-commit-rule}}`
      The request fixed this line for one token; the Q4 answer in
      [TASK-000](PLAN-orchestration-dir-TASK-000-questionnaire.md) adds the
      second. Keep both literals exact.
  - The `zh` table is typed `TextTable`, so a missing key is a compile error.
    Translate the meaning, keeping `/tmp` and `{{orchestration-dir}}` literal.

## Definition of Done

- `pnpm typecheck:tests` and `pnpm typecheck` are clean (key parity enforced by
  the `TextTable` mapping).
- `pnpm test packages/client` stays green; if a spec enumerates the label keys,
  it is updated in TASK-009.
- No new key goes in without a `zh` value.

## Dependencies

None. Gates TASK-008.
