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
import { probe } from "../../systemDeps.js";
// The four libraries video input loads (docs/platforms.md#ffmpeg-for-video:71
// -72). find_library returns None for a name the loader cannot resolve, and a
// None or a failed dlopen exits non-zero.
const POSIX_PROBE = "import ctypes, ctypes.util; names = ('avformat', 'avcodec', 'avutil', 'swscale'); " +
    'paths = [p for p in map(ctypes.util.find_library, names) if p]; ' +
    '[ctypes.CDLL(p) for p in paths]; ' +
    'raise SystemExit(0 if len(paths) == 4 else 1)';
// One suffix set (avformat, avcodec, avutil, swscale majors) per FFmpeg
// release 6 through 9; the set is tried as a whole because a release ships
// one major per library, and the first set that loads all four answers
// present. See the module doc for which suffixes the doc attests.
const WINDOWS_PROBE = [
    'import ctypes',
    'for a, c, u, s in ((60, 60, 58, 7), (61, 60, 58, 8), (61, 61, 59, 8),',
    '                   (62, 62, 60, 9), (63, 63, 61, 10)):',
    '    try:',
    '        ctypes.CDLL("avformat-%d.dll" % a)',
    '        ctypes.CDLL("avcodec-%d.dll" % c)',
    '        ctypes.CDLL("avutil-%d.dll" % u)',
    '        ctypes.CDLL("swscale-%d.dll" % s)',
    '        raise SystemExit(0)',
    '    except OSError:',
    '        pass',
    'raise SystemExit(1)',
].join('\n');
/**
 * BASALT_FFMPEG is the video-input runtime dep. The probe asks whether the
 * four shared libraries load; the install blocks put the distribution's
 * runtime packages (not the CLI, not the -dev headers) where the system
 * loader finds them.
 */
export const BASALT_FFMPEG = {
    id: 'basalt-ffmpeg',
    purpose: 'provides the FFmpeg shared libraries video input loads at run time; on Windows place a shared build beside basalt.exe or on PATH',
    requiresSudo: true,
    // The winget host names its interpreter python, the Linux and macOS hosts
    // python3. The scripts differ because the Windows file names carry the
    // release major while the POSIX loader resolves unversioned sonames.
    detect: async (hw) => {
        const host = hw.os === 'windows'
            ? { binary: 'python', script: WINDOWS_PROBE }
            : { binary: 'python3', script: POSIX_PROBE };
        return probe(host.binary, ['-c', host.script])(hw);
    },
    install: {
        // The distribution's runtime packages, which is what the loader reads
        // (docs/platforms.md#ffmpeg-for-video:72-73). The versioned names drift
        // with the distro release (the doc names libavformat62 and siblings on
        // Ubuntu 26.04, the libavformat60 set on 24.04), and apt has no
        // alternatives syntax, so no single command lists both generations; the
        // -dev packages install headers Basalt never links and the ffmpeg CLI
        // package pulls more than the loader needs. The pinned set is the
        // Ubuntu 26.04 (FFmpeg 8) generation, the same release the cudaToolkit
        // apt block targets: the doc names libavformat62 only, and the siblings
        // are FFmpeg 8's majors (libavcodec62, libavutil60, libswscale9). An
        // older release carries the older generation's names; the host edits the
        // line to them when apt refuses these. Untested on a live host, so it
        // rides the catalog's "flagged when untested" rule.
        apt: { commands: ['sudo apt-get install -y libavformat62 libavcodec62 libavutil60 libswscale9'] },
        // Fedora ships the shared libraries in ffmpeg-libs; ffmpeg-devel is for
        // linking, which Basalt does not do. Untested on a live host.
        dnf: { commands: ['sudo dnf install -y ffmpeg-libs'] },
        // Arch ships the shared libraries inside the one ffmpeg package; there is
        // no lib-only split to name.
        pacman: { commands: ['sudo pacman -S --noconfirm ffmpeg'] },
        // macOS registry completeness only: the engine has no Apple route
        // (docs/platforms.md:3-4), so this row serves the catalog, not a host.
        brew: { commands: ['brew install ffmpeg'] },
        // Upstream requires a shared FFmpeg build (from gyan.dev or BtbN) placed
        // beside basalt.exe or in a PATH directory, and the current directory is
        // never searched (docs/platforms.md#ffmpeg-for-video:73-74). No winget
        // package provably places that build's DLLs where the engine's loader
        // reads them, so no command is invented: the empty list renders the
        // by-hand note, and the purpose names the manual step (unpack a shared
        // build into the checkout's bin/ beside basalt.exe, or add its bin
        // directory to PATH).
        winget: { commands: [] },
    },
};
//# sourceMappingURL=basaltFfmpeg.js.map
