# TASK-003 engine-docker-binary-decls

Declare every engine's docker and binary mode dep lists on its OS profiles
directly, composed from `SYSTEM_DEPS`, so the lists currently spelled in
`packages/providers/src/deps.ts` have their home in the engine files
(questionnaire answer 1, option B). Ids and order move unchanged.

Declarations to land:

- `ninferLinux.ts`: `dockerDeps`: docker, nvidia-container-toolkit, hfCli.
  `ninferWindows.ts`: the same list (the Windows container route exists on
  its own profile object). macOS inherits via the `NINFER_MACOS =
  NINFER_LINUX` alias.
- `hyperqwenLinux.ts`: `dockerDeps`: docker, nvidia-container-toolkit,
  hfCli. Windows and macOS inherit via their aliases.
- `llamacppLinux.ts` and `llamacppWindows.ts`: `dockerDeps`: docker, hfCli.
- `strataLinux.ts` and `strataWindows.ts`: `dockerDeps`: docker,
  nvidia-container-toolkit (model downloads run inside the container, so no
  hf CLI); `binaryDeps`: curl.
- infernix and basalt ship no container image and no binary install path:
  their profiles carry neither field (absent reads as the empty list).

Steps:

1. Add the fields with terse end-of-line comments where the list needs a
   why (mirroring the existing deps comments).
2. Do not touch `deps.ts` in this task (TASK-005 rewires the derivation);
   the profile fields are additive here and the old literals keep the suite
   green.
3. `pnpm build && pnpm test` green; commit `src/` with rebuilt `lib/`.

Definition of Done: each list above exists on the named OS files (the macOS
aliases included for free); `deps.ts` untouched; suite green; commit
includes `lib/`.

Dependencies: TASK-002. Blocks TASK-005.
