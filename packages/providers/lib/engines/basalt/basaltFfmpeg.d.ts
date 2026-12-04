/**
 * The Basalt FFmpeg runtime dep. It owns the read of whether the shared
 * libraries video input needs can be loaded, and the install blocks that put
 * them there. Basalt links and ships no FFmpeg code: video input loads
 * libavformat, libavcodec, libavutil and libswscale of release 6, 7, 8 or 9
 * at run time (`docs/platforms.md#ffmpeg-for-video:71-72` at d7c2f0c9), and
 * without them video is off and the server says why (`:74`). Follow the
 * basaltPython.ts precedent: an engine-owned runtime lives beside the engine,
 * not in the cross-engine systemDeps catalog. The shared SYSTEM_DEPS.ffmpeg
 * dep is a different contract: it provisions the -dev packages and probes the
 * `ffmpeg` CLI, which suits the engines that link the codecs. Basalt loads
 * the shared objects at run time and uses neither the headers nor the CLI,
 * so it rides this dep instead (gap file section 13 issue 6).
 *
 * The probes follow the systemDeps probe helper's shape (execFile plus a
 * timeout, every failure reading as missing) and ask the host python, whose
 * ctypes reaches the same loaders the engine uses. POSIX: resolve the four
 * unversioned names through ctypes.util.find_library and dlopen each, the
 * system-loader move the doc names (`:72-73`). Windows: the DLL file names
 * carry the release major, so the probe attempts CDLL over one suffix set per
 * FFmpeg release; the doc attests only the avformat suffixes (62 for 8, 63
 * for 9, `:73-74`), and the sibling majors follow FFmpeg's own set for
 * releases 6 to 8, with the release 9 row extrapolated from the doc's
 * avformat-63. Two known probe limits, stated because they are real: the
 * Windows probe sees only DLLs inside the interpreter's own load path, so a
 * shared build placed beside basalt.exe but not on PATH reads as missing
 * (the current directory is never searched, `:74`); and the `ffmpeg -version`
 * CLI hint is deliberately unused as a primary because the CLI is not what
 * Basalt loads. macOS is registry completeness only (no Apple route,
 * `docs/platforms.md:3-4`). GPU decode needs an NVDEC-capable FFmpeg build,
 * else frames decode on the CPU (`:75-76`); neither probe can read the
 * NVDEC presence, so the dep answers only the load question.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltFfmpeg
 */
import type { SystemDep } from 'dsh-plugin-local-infer/core';
/**
 * BASALT_FFMPEG is the video-input runtime dep. The probe asks whether the
 * four shared libraries load; the install blocks put the distribution's
 * runtime packages (not the CLI, not the -dev headers) where the system
 * loader finds them.
 */
export declare const BASALT_FFMPEG: SystemDep;
//# sourceMappingURL=basaltFfmpeg.d.ts.map
