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
import type { SystemDep } from 'dsh-plugin-local-infer/core';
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
export declare const BASALT_PYTHON: SystemDep;
//# sourceMappingURL=basaltPython.d.ts.map
