/**
 * The Basalt Python environment dep. It owns the Python side of the Basalt
 * serve/ server: the probe that reads whether the server's imports resolve and
 * the install blocks that put them there. The Basalt OS profiles compose it
 * into their `deps` lists, so no single-engine dep stays in the shared
 * systemDeps catalog. Use it as the precedent for per-engine environment
 * handling: an engine-owned runtime environment lives beside the engine, not in
 * the cross-engine catalog.
 *
 * The serve CLI resolves its python as `<src_dir>/.venv/bin/python` if present,
 * else the system `python3` (python_interpreter in src/platform/system.cpp).
 * The install blocks target the fallback system python because a dep install
 * command carries no checkout directory, so a per-checkout venv cannot be
 * addressed from here.
 * @module dsh-plugin-local-infer/providers/engines/basalt/basaltPython
 */

import type { HardwareProfile, SystemDep } from 'dsh-plugin-local-infer/core'
import { probe } from '../../systemDeps.ts'

// The startup import set (module doc) plus the version floor. pypdf is
// absent on purpose: the server imports it lazily for PDF document input.
const PYTHON_PROBE =
  'import sys; assert sys.version_info >= (3, 10), sys.version; ' +
  'import regex, numpy, jinja2, yaml, tqdm, PIL, psutil'

/**
 * basaltPythonBinary names the system interpreter a Basalt dep probe reads:
 * the winget host's `python`, the Linux and macOS hosts' `python3` (a
 * python3 pinned to POSIX only would read a fed Windows interpreter as
 * missing forever). Both Basalt engine-dep probes share this one read.
 */
export function basaltPythonBinary(os: HardwareProfile['os']): 'python' | 'python3' {
  return os === 'windows' ? 'python' : 'python3'
}

/**
 * The Python packages the Basalt serve/ server needs (requirements.txt at
 * d7c2f0c9: numpy, jinja2, markupsafe, regex, pyyaml, tqdm, pillow, pypdf,
 * psutil). The line citations in this file attest the `d7c2f0c9` tree, not
 * the `3548683` baseline of the current clone; they were not re-read against
 * it. The C++ basalt binary launches the Python server, which fails at
 * import when a module is missing, so the launch reads as a 120-attempt
 * health-poll timeout. The serve CLI resolves its python as
 * <src_dir>/.venv/bin/python if present, else the system python3
 * (python_interpreter in src/platform/system.cpp), so the probe and install
 * target the system python the CLI falls back to. The probe imports the
 * modules the server imports at start; the install pulls them all through
 * pip. pypdf (requirements.txt:11, pypdf==7.0.1) stays out of the probe: the
 * server imports it lazily inside the PDF reader (serve/api/documents.py:251
 * -257) and answers "pypdf is missing" only when a request names a PDF, so
 * its absence never stops a start; it serves document input
 * (docs/configuration/documents.md) alone. The install bootstraps pip
 * through the package manager (python3-pip on apt/dnf, python-pip on pacman)
 * first, because the system python3 may lack the pip module (Arch without
 * python-pip).
 */
export const BASALT_PYTHON: SystemDep = {
  id: 'basalt-pip',
  purpose: 'installs the Basalt serve server Python requirements',
  requiresSudo: true,
  // Upstream needs Python 3.10+ at d7c2f0c9 (docs/platforms.md#platforms:15);
  // the version assert keeps an older interpreter from passing the probe and
  // failing the launch at import. The probe reads the interpreter its
  // install block fed: basaltPythonBinary names it per OS.
  detect: async (hw: HardwareProfile): Promise<boolean> =>
    probe(basaltPythonBinary(hw.os), ['-c', PYTHON_PROBE])(hw),
  install: {
    // PEP 668: on Arch / CachyOS, Debian 12+, and Ubuntu 23.04+ the system
    // python3 is externally managed, so the pip install passes
    // --break-system-packages. The brew and winget interpreters are not
    // externally managed, so they run the plain install.
    apt: { commands: ['sudo apt-get install -y python3-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'] },
    dnf: { commands: ['sudo dnf install -y python3-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'] },
    pacman: { commands: ['sudo pacman -S --noconfirm python-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'] },
    brew: { commands: ['python3 -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'] },
    // The Windows interpreter is python, not python3, so the winget host
    // installs through the python alias the OS ships.
    winget: { commands: ['python -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow pypdf psutil'] },
  },
}
