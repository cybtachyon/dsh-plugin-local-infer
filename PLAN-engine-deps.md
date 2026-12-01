# PLAN-engine-deps

Move the ownership of engine dependency information into the
`{{engine}}{{OS}}.ts` engine profile sources. After this plan, every engine OS
profile declares the dep selection of every build mode (local, docker,
binary), composed from the shared `systemDeps.ts` catalog for cross-engine
deps; single-engine deps are defined entirely inside their engine's files
(Basalt's Python env dep moves to a new `basaltPython.ts`); the shared catalog
keeps only cross-engine deps; and `packages/providers/src/deps.ts` keeps only
the mechanical derivation of `ENGINE_DEP_PLANS` from the profiles.

## Verification guidelines

- After every task commit, `pnpm build`, `pnpm test`, and `pnpm lint` are all
  green and the touched paths pass `prek run --files <paths>`.
- Tracked `lib/` outputs are committed together with their `src/` changes.
- Docker and binary lists are data-identical (ids and order) before and after
  the move; the move is ownership only, never a data edit.
- Local lists intentionally change where the compiler-declaration audit
  (answer 2) adds toolchain deps; every such list change is pinned by an
  updated test in the same commit.

## Questionnaire answers (2026-11-30)

1. Docker/binary lists: **B.** Every `{{engine}}{{OS}}.ts` that needs them
   declares its own docker/binary list; the core `EngineDepPlan` and the
   service's `deps()` resolution become per-OS for all modes. macOS profiles
   inherit by reusing the shared Linux profile object, as they already do for
   `deps`.
2. `compiler`: **keep in `systemDeps.ts` and audit every engine OS profile's
   source-build toolchain declaration.** Each profile whose source build
   compiles C/C++ must declare the compiler dep (Linux/macOS route) or the
   MSVC `visual-studio` dep (Windows route, the catalog's documented Windows
   embodiment). Missing toolchain deps named by a profile's own build steps
   (for example `-G Ninja` without a `ninja` entry) are added in the same
   audit.
3. Basalt Python env: **new `basaltPython.ts`** under
   `packages/providers/src/engines/basalt/` handles the Python virtual
   environment responsibility, imported by the Basalt OS profiles. It is the
   precedent for per-engine virtual/containerized environment handling in the
   repo. The dep data (probe, install blocks, id `basalt-pip`) moves verbatim
   from `SYSTEM_DEPS.basaltPip`; the serve CLI resolves its python as
   `<src_dir>/.venv/bin/python` if present else system `python3`, and the
   module's doc comment records that rule and why the install blocks target
   the fallback system python (dep install commands carry no checkout
   directory).

## Tasks

### Phase 1: Basalt-owned Python environment module

 - [x] [TASK-001-basalt-python-module](docs/PLAN-engine-deps-TASK-001-basalt-python-module.md)

### Phase 2: Per-OS, per-mode dep ownership on the engine profiles

 - [x] [TASK-002-profile-mode-dep-fields](docs/PLAN-engine-deps-TASK-002-profile-mode-dep-fields.md)
 - [x] [TASK-003-engine-docker-binary-decls](docs/PLAN-engine-deps-TASK-003-engine-docker-binary-decls.md)
 - [x] [TASK-004-compiler-declaration-audit](docs/PLAN-engine-deps-TASK-004-compiler-declaration-audit.md)
 - [x] [TASK-005-plan-derivation-per-os](docs/PLAN-engine-deps-TASK-005-plan-derivation-per-os.md)
 - [ ] [TASK-006-refactor-phase2](docs/PLAN-engine-deps-TASK-006-refactor-phase2.md)

### Phase 3: Verification

 - [ ] [TASK-007-full-verification](docs/PLAN-engine-deps-TASK-007-full-verification.md)

## Task dependencies

- TASK-001 touches only Basalt files, `systemDeps.ts`, and `deps.spec.ts`;
  independent of Phase 2.
- TASK-003 and TASK-004 depend on TASK-002 (the fields must exist before
  profiles carry them; TASK-004 only needs the profile files themselves).
- TASK-005 depends on TASK-003 and TASK-004 (the derivation reads the final
  declarations and the new plan shape must land after them, because the
  per-OS plan records are built from the per-OS profile lists).
- TASK-006 (Refactor) follows TASK-002..005.
- TASK-007 follows everything.
