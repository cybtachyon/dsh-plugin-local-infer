# TASK-004: Harden timeout configuration

## Objective

Make Vitest and CI timeout behaviour explicit and derived from measured
durations, without masking hangs.

## Steps

1. Decide from TASK-001/TASK-002 measurements whether explicit
   `testTimeout`/`hookTimeout`, a pool setting, or a CI job adjustment
   is justified. Default: keep the Vitest 5000 ms test timeout so slow
   tests fail loudly instead of passing silently.
2. If a bound changes, derive it from the slowest legitimate test plus
   headroom and record the derivation in a comment in
   `vitest.config.ts`.
3. Do not add retries that hide flakiness unless the questionnaire
   answer authorises it; prefer a deterministic fix from TASK-003.

## Definition of Done

- `vitest.config.ts` and/or `ci.yml` changes, if any, are justified by
  recorded measurements and documented in code comments.
- The full suite still passes with the final configuration.
- If no config change is justified, this task records that decision
  explicitly and changes nothing.
