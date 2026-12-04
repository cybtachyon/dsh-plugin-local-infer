# TASK-006 deps-ffmpeg

Phase 3 - Implementation. Depends on: TASK-002.

- `basaltPython.ts`: add `pypdf` to every install command's pip list
  (upstream requirements.txt added pypdf); keep the PEP 668 handling.
- New `packages/providers/src/engines/basalt/basaltFfmpeg.ts`: an FFmpeg
  runtime `SystemDep` following `basaltPython.ts` as the engine-owned dep
  precedent. Per docs/platforms.md#ffmpeg-for-video: video loads libavformat,
  libavcodec, libavutil, libswscale at run time (release 6, 7, 8 or 9).
  - apt/dnf/pacman: install the distribution's FFmpeg runtime packages;
    probe by loading the four libraries (e.g. python3 ctypes find_library or
    ldconfig -p grep).
  - brew (macOS, registry completeness only): `brew install ffmpeg`.
  - winget (Windows): the doc names shared builds placed beside basalt.exe
    or on PATH (gyan.dev/BtbN); use a winget package if one provably places
    the DLLs on PATH, else model the dep as probe-only with a purpose string
    naming the manual step. State the choice in the comment.
- Wire `BASALT_FFMPEG` into `BASALT_LINUX` (and thus macOS) and
  `BASALT_WINDOWS` `deps` lists per the Q3 gating decision.
- `deps.ts`: confirm the basalt engine dep plan carries the new dep id.
- Header-comment refresh in `basaltWindows.ts`: cite upstream's documented
  Windows floor (MSVC 19.44 / VS 2022, CMake 3.24+, Ninja, per
  `docs/platforms.md` at d7c2f0c9) beside the step's VS 18 Community
  vcvars64 target (this machine's toolchain); replace the uncited "Build
  requires compiler 19.50 or newer" claim. Do not change the step string or
  SYSTEM_DEPS floors.

**Decision (Q3):** option (a). The dep rides the OS profile deps lists (Get
can satisfy video users); the `video` toggle gates only the config rendering
(TASK-003/004). Comment the profile rows that the dep is needed only for
video input.

## Definition of Done

- Probe and install blocks cite the platforms.md row in comments.
- `engine-os.spec.ts` (or a new basaltFfmpeg spec) asserts the dep is in the
  linux/windows profiles.
- `pnpm typecheck` passes.
