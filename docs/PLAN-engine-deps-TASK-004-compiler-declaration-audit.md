# TASK-004 compiler-declaration-audit

Audit every engine OS profile's local-build toolchain declaration against
its own build steps, and declare the missing compiler deps
(questionnaire answer 2: add to all provider files that require a compiler
and validate the declaration for their source builds).

Rules:

- A Linux/macOS cmake source build compiles C/C++: it declares
  `SYSTEM_DEPS.compiler`.
- A Windows source build's compiler is the MSVC toolchain: it declares
  `SYSTEM_DEPS.visualStudio` (the catalog documents visual-studio as the
  Windows embodiment of compiler; the compiler winget block is empty by
  design).
- A build step that names a tool (`-G Ninja`) implies that tool is declared.

Changes to land (list order: toolchain cluster first, matching
`basaltLinux`'s `cmake, compiler, ...` cluster shape):

- `ninferLinux.ts`: add `compiler` after `cmake`.
- `infernixLinux.ts`: add `compiler` after `cmake`.
- `llamacppLinux.ts`: add `compiler` after `cmake`, and add `ninja` (its
  build step names `-G Ninja`).
- `llamacppWindows.ts`: add `visualStudio` and `ninja` (same `-G Ninja`
  step on a Windows host; MSVC replaces g++ there).
- `strataWindows.ts`: add `visualStudio` (the profile header documents that
  the START-HERE.bat compile needs the Visual Studio C++ workload).
- `strataLinux.ts`: keep `[git, curl]`; record the deliberate keep in this
  file: the engine's own setup.sh downloads what it needs.
- `git` rides every source-build profile: the local mode git-clones the
  engine repo. `ninferLinux.ts`, `infernixLinux.ts`, `llamacppLinux.ts`, and
  `basaltLinux.ts` currently omit it while their Windows twins carry it;
  append `git` there (strata and the Windows profiles already declare it).
- Fix `llamacppLinux.ts`'s inline comment ("the compiler and the hf CLI")
  while touching its list: the comment names a compiler the list never had.
- `ninferWindows.ts`, `infernixWindows.ts`, `basaltWindows.ts`: already
  declare `visualStudio`; unchanged.
- macOS profiles alias their Linux profile; nothing to do.
- hyperqwen is docker-only; nothing to do.

Tests: update every pinned local-list id array and render check in
`packages/providers/tests/deps.spec.ts` (NInfer linux list, the apt/pacman
render tests may already pass since they use `toContain`; add the compiler
line where a render pin should show it) and in
`packages/providers/tests/ninfer.spec.ts` / `infernix.spec.ts` /
`llamacpp.spec.ts` if they pin profile deps. Search first:
`grep -rn "'cmake'" packages/providers/tests`.

Definition of Done: every source-building OS profile declares its compiler
per the rules above (or records a deliberate keep here); all pinned lists
updated in the same commit; `pnpm build && pnpm test` green; commit
includes `lib/`.

Dependencies: TASK-002 only for the shared profile shape (no new fields);
independent of TASK-003. Blocks TASK-005 and TASK-006.

## Results

Every enumerated declaration landed, with the pinned lists updated in the same
commit. `pnpm build`, `pnpm test`, and `pnpm lint` green; docker and binary
lists untouched. `engine-os.spec.ts` gained the profile-side local-list pins
(the Infernix lists had no pin before this audit), and
`strataLinux.ts` carries the deliberate keep.

Two gaps the enumeration missed:
`basaltWindows.ts` and `llamacppWindows.ts` declare no `git`, while the rule
above ("git rides every source-build profile") holds for their Linux twins and
for the other Windows profiles (ninfer, infernix, strata). The local build mode
runs `git clone` on every OS (`acquire.ts`), so both lists are candidates for
the same append. Left unchanged during the audit because this file listed no
git change for them.

Decision (plan owner, 2026-11-30): the rule wins over the enumeration. `git`
appended to `basaltWindows.ts` and `llamacppWindows.ts` in the follow-up
commit, with the `BASALT_WINDOWS`, llamacpp-Windows, and plan pins updated in
the same commit. The audit's enumeration is now fully consistent.
