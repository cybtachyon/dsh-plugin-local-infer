# TASK-001 basalt-python-module

Give the Basalt Python environment dep its own module inside the Basalt
engine folder, so no single-engine dep remains in the shared
`systemDeps.ts` catalog (questionnaire answer 3).

Steps:

1. Create `packages/providers/src/engines/basalt/basaltPython.ts` exporting
   `BASALT_PYTHON` (type `SystemDep`): the data of the current
   `SYSTEM_DEPS.basaltPip` entry moved verbatim (id `basalt-pip`, purpose,
   `requiresSudo`, probe, and every manager install block).
2. The module doc comment states the responsibility: it handles the Basalt
   serve server's Python environment. Record the serve CLI rule (it resolves
   its python as `<src_dir>/.venv/bin/python` if present, else the system
   `python3`) and why the install blocks target the fallback system python
   (dep install commands carry no checkout directory, so a per-checkout venv
   cannot be addressed from here). Name it the precedent for per-engine
   environment handling.
3. Import `BASALT_PYTHON` in `basaltLinux.ts` and `basaltWindows.ts`,
   replacing the `SYSTEM_DEPS.basaltPip` entries in their `deps` lists,
   keeping list order unchanged. `basaltMacOS.ts` needs no import: it is the
   alias `BASALT_MACOS = BASALT_LINUX`, so the dep rides along.
4. Delete the `basaltPip` entry from `SYSTEM_DEPS` in
   `packages/providers/src/systemDeps.ts`; trim the `probe` helper's home or
   export it if `basaltPython.ts` needs it (prefer exporting `probe` from
   `systemDeps.ts` over duplicating the execFile wrapper).
5. Update `packages/providers/tests/deps.spec.ts`: import `BASALT_PYTHON`
   from `../src/engines/basalt/basaltPython.ts` for the basalt pip test;
   `packages/providers/tests/basalt.spec.ts` pins the profile dep ids and
   must pass unchanged.
6. `pnpm build && pnpm test` green; commit `src/` with rebuilt `lib/`.

Definition of Done: `systemDeps.ts` contains no `basalt`-named dep; the two
Basalt OS profiles import the dep from `basaltPython.ts`; all pinned dep-id
lists unchanged; suite green; commit includes `lib/`.

Dependencies: none. Feeds TASK-006 (Refactor).
