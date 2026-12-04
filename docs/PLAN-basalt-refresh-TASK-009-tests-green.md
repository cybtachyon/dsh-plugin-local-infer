# TASK-009 tests-green

Phase 4 - Verification. Depends on: TASK-008.

- Update/extend Vitest coverage for every Phase 3 change (parameters,
  adapter video, OS profiles, deps, defaults, vram, presets, guidelines;
  remember `packages/bundle/tests/bundle.spec.ts` engine/guideline id lists
  and `packages/ui/tests/summary.spec.ts`).
- Run `pnpm build`, `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage`
  (clear vitest.config.ts thresholds), `pnpm lint`.
- `prek run --files <paths>` on the staged set before committing.

## Definition of Done

- All gates green in one pass; commit staged with prek clean.
