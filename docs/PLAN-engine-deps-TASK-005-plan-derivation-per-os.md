# TASK-005 plan-derivation-per-os

Make the whole dep-plan pipeline per-OS and purely derived (questionnaire
answer 1, option B): `deps.ts` keeps no dep lists of its own, the core plan
type carries per-OS records for every mode, and the service resolves every
mode per-OS.

Steps:

1. `packages/core/src/deps.ts`: change `EngineDepPlan` so `docker`, the
   optional `binary`, and `local` are all
   `Partial<Record<'linux' | 'windows' | 'macos', readonly SystemDep[]>>`
   (keep key names; update the doc comment: every mode's list is per-OS, a
   host reads its own entry, an OS with no entry falls back to `linux`).
2. `packages/service/src/index.ts` `deps()`: resolve
   `plan[buildMode]?.[hw.os] ?? plan[buildMode]?.linux ?? []` for every
   mode; update the doc comment.
3. `packages/providers/src/deps.ts`: extend the profile-reading seam (one
   helper taking mode, or `engineLocalDeps` plus siblings) so each plan
   entry becomes:
   - `local: { linux: ..., windows: ... }` from `profile.deps`,
   - `docker: { linux: ..., windows: ... }` from `profile.dockerDeps`,
   - `binary: { linux: ..., windows: ... }` from `profile.binaryDeps`
     (omit the key entirely when neither OS profile declares it),
   read through `engineOsProfile(engineId, os)`. Delete all literal lists.
   A profile without the field yields `[]` (registration rejects nothing).
   Rewrite the module header: every per-mode selection has one home in the
   engine OS profiles; this module is derivation plus the `SYSTEM_DEPS`
   re-export.
4. Keep `packages/providers/src/index.ts` exports compiling (it re-exports
   `ENGINE_DEP_PLANS`, `SYSTEM_DEPS`, `engineLocalDeps`).
5. Tests:
   - `packages/service/tests/local-infer.spec.ts`: the `depPlan` helper and
     the inline per-OS plan fixture move to the new record shape; the
     per-OS resolution test now covers docker too (register different linux
     and windows docker lists; assert each host reads its own and macOS
     falls back).
   - `packages/service/tests/sudo.spec.ts`: `depPlan` helper moves to the
     new shape.
   - `packages/providers/tests/deps.spec.ts`: docker/binary pins now read
     `plan.docker?.linux` etc.; the registration and host-resolution tests
     keep their expectations (providers data is content-identical).
6. `pnpm build && pnpm test` green; commit `src/` with rebuilt `lib/`.

Definition of Done: `grep -n "SYSTEM_DEPS\." packages/providers/src/deps.ts`
shows only the import/re-export lines; all modes resolve per-OS in the
service; suite green; commit includes `lib/`.

Dependencies: TASK-003, TASK-004. Blocks TASK-006.
