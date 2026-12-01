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
import { probe } from "../../systemDeps.js";
/**
 * The Python packages the Basalt serve/ server imports (numpy, jinja2,
 * regex, pyyaml, tqdm, pillow, psutil). The C++ basalt binary launches the
 * Python server, which fails at import when a module is missing, so the
 * launch reads as a 120-attempt health-poll timeout. The serve CLI resolves
 * its python as <src_dir>/.venv/bin/python if present, else the system
 * python3 (python_interpreter in src/platform/system.cpp), so the probe and
 * install target the system python the CLI falls back to. The probe imports
 * the modules the server needs; the install pulls them through pip. The
 * install bootstraps pip through the package manager (python3-pip on
 * apt/dnf, python-pip on pacman) first, because the system python3 may lack
 * the pip module (Arch without python-pip).
 */
export const BASALT_PYTHON = {
    id: 'basalt-pip',
    purpose: 'installs the Basalt serve server Python requirements',
    requiresSudo: true,
    detect: probe('python3', ['-c', 'import regex, numpy, jinja2, yaml, tqdm, PIL, psutil']),
    install: {
        // PEP 668: on Arch / CachyOS, Debian 12+, and Ubuntu 23.04+ the system
        // python3 is externally managed, so the pip install passes
        // --break-system-packages. The brew and winget interpreters are not
        // externally managed, so they run the plain install.
        apt: { commands: ['sudo apt-get install -y python3-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil'] },
        dnf: { commands: ['sudo dnf install -y python3-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil'] },
        pacman: { commands: ['sudo pacman -S --noconfirm python-pip && sudo python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil'] },
        brew: { commands: ['python3 -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil'] },
        // The Windows interpreter is python, not python3, so the winget host
        // installs through the python alias the OS ships.
        winget: { commands: ['python -m pip install numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil'] },
    },
};
//# sourceMappingURL=basaltPython.js.map
