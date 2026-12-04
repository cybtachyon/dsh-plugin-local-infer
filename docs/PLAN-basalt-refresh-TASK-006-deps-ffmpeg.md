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

## Result (2026-12-03)

`basaltPython.ts`: `pypdf` rides the pip list of all five managers
(requirements.txt at `d7c2f0c9` pins `pypdf==7.0.1`), order matching the
upstream file. The probe does NOT import pypdf: the server imports it lazily
inside the PDF reader (`serve/api/documents.py:251-257`) and answers "pypdf
is missing" only when a request names a PDF, so it is absent from the
startup import set the probe models. The comment names the carrier
(`docs/configuration/documents.md`). Two smaller fixes from the gap file's
pip section, assigned to TASK-006 there: the probe asserts Python 3.10+
(`docs/platforms.md#platforms:15`), so a 3.9 host reads missing instead of
passing and failing the launch at import; and the probe now reads the
interpreter its install block fed (`python` on the winget host, `python3`
elsewhere; the old `python3`-only probe read a fed Windows interpreter as
missing forever). PEP 668 handling kept verbatim.

`basaltFfmpeg.ts` (new): the engine-owned `basalt-ffmpeg` dep on the
basaltPython precedent. Truth: `docs/platforms.md#ffmpeg-for-video:71-76` at
d7c2f0c9: video loads libavformat, libavcodec, libavutil and libswscale of
release 6, 7, 8 or 9 at run time; nothing is linked or shipped; Linux finds
the distro runtime packages via the system loader; Windows needs a shared
build (gyan.dev or BtbN; `avformat-62.dll` for 8, `avformat-63.dll` for 9)
beside `basalt.exe` or in a `PATH` directory, the current directory never
searched; GPU decode needs an NVDEC-capable build. Probes follow the
`probe()` helper's shape over the host interpreter: POSIX resolves the four
unversioned names through `ctypes.util.find_library` and dlopens each (the
system-loader move the doc names); Windows attempts `CDLL` over one
release-suffix set per FFmpeg release 6 through 9. The module doc states the
probe limits instead of hiding them: only the avformat suffixes 62/8 and
63/9 are doc-attested, the sibling majors follow FFmpeg's set for 6 to 8
with the release-9 row extrapolated; a DLL placed beside `basalt.exe` but
not on `PATH` is outside python's load path and reads missing; and the
`ffmpeg -version` CLI is deliberately not the primary probe (that is the
gap's section 13 issue 6 on `SYSTEM_DEPS.ffmpeg`, which stays as it is for
the engines that link the codecs).

Install blocks: apt names the Ubuntu 26.04 (FFmpeg 8) runtime set
`libavformat62 libavcodec62 libavutil60 libswscale9`, never the CLI or the
-dev headers. Stated tradeoff, per the task's request: the versioned names
drift with the distro release (the doc names `libavformat62` on 26.04, the
`libavformat60` set on 24.04), apt has no alternatives syntax for one
command to carry both generations, so the command pins one generation,
chosen to match the ubuntu2604 target the `cudaToolkit` apt block already
uses; the doc names `libavformat62` only, and the siblings are FFmpeg 8's
majors. dnf takes `ffmpeg-libs`; pacman takes `ffmpeg` (Arch ships the
libraries in the one package, no lib-only split); brew is registry
completeness only. winget is probe-only with a `purpose` naming the manual
step: no winget package provably places a shared build's DLLs beside
`basalt.exe` or on `PATH`, so no command was invented, and the empty block
renders the by-hand note.

Wiring and derivation: `BASALT_FFMPEG` rides the end of `BASALT_LINUX`
(macOS inherits) and `BASALT_WINDOWS` deps, per the Q3 ruling (dep plans
take no config input; the `video` toggle gates only the config rendering).
`engineDepPlan('basalt')` picked the dep up with no `deps.ts` edit, as
asserted. Tests: the profile id-list pair and a new ride test in
`basalt.spec.ts`; the derived-plan pair, the dep-data test, and two
install-string renderings in `deps.spec.ts`. One pre-existing premise
updated: `engine-os.spec.ts` pinned `git` as the last Linux dep for Basalt
too; Basalt's list now ends with the engine-owned video runtime, so that
profile asserts `git` present and `basalt-ffmpeg` last.

`basaltWindows.ts` header: the uncited "Build requires compiler 19.50 or
newer" is replaced by upstream's documented floor (MSVC 19.44 / VS 2022,
CMake 3.24+, Ninja; `docs/platforms.md#platforms:14`, `#building-on-windows:
92-98`) beside the note that the step targets this machine's VS 18
Community vcvars64 install. The step string and the `SYSTEM_DEPS` floors
are untouched.

Gates: `pnpm build` (verify-emit 788 artifacts, all dirty files intended),
`npx vitest run packages/providers` 473 passed, full suite 2080 passed,
`pnpm typecheck`, `pnpm typecheck:tests`, and `pnpm lint` clean. The new
assertions were seen to fail (7 red) with the profile wiring reverted.
