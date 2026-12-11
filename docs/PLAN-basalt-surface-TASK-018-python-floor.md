# TASK-018 Raise the Basalt Python floor to the 0.7.x requirement

## Objective

The plugin's Basalt Python dependency plan and its probe still work to a 3.10 floor.
Upstream 0.7.0 raised the `basalt serve` floor to Python 3.12, so the card can green-light
a machine that will fail at start. Bring the floor, the probe, and the prose to 3.12.

## Evidence

- TASK-016 found this while settling the `d7c2f0c9` anchor in
  `packages/providers/src/engines/basalt/basaltPython.ts`. That file kept its older
  anchor precisely because the claim changed and the fix was out of its scope.
- Upstream: the 0.7.0 release notes raise the serve floor to Python 3.12+, and
  `docs/platforms.md` at the baseline states the current floor. Re-derive both line
  numbers by grep in `/tmp/basalt/repo`; the clone is shallow and `d7c2f0c9` is
  unreachable in it.
- The probe assertion lives in the Basalt Python dep test and pins the interpreter tuple
  the plan accepts. Find it by grep for the version tuple, not by line number.

## Work

1. Read the whole Basalt Python file and its plan first: what the probe runs, what the
   install block does with the version, and what the prose promises the user.
2. Move every 3.10 floor to 3.12, including the probe's accepted floor, the install
   guidance, and any comment that justifies the older number. Where the older number was
   justified by a machine constraint, re-read that claim before replacing it, and report
   if it still binds.
3. Re-cite the file to the new baseline once the claim matches it, which is the other half
   of what TASK-016 deliberately left undone.
4. Prove it with the probe: show the version each of 3.10, 3.11, and 3.12 resolves to in
   the plan, before and after. Scratch outside the repo, deleted afterwards.

## Out of scope

No other engine's dependency plan, no other Basalt file, no test edits. When the probe
assertion goes red on the new floor, report file, line, and the literal, and leave it for
TASK-012.

## Definition of done

- `grep -rn "3\\.10" packages/providers/src/engines/basalt/` returns nothing outside a
  sentence that explicitly names 3.10 as a rejected version.
- The probe transcript is in the Result section, and the file carries the new baseline
  citation.
- `pnpm build`, `pnpm typecheck`, `pnpm lint` pass; report the red set before and after.

## Result (2026-12-11)

### The floor, verified at `354868317e0a` (`/tmp/basalt/repo`, Basalt 0.7.3 per
`project(basalt VERSION 0.7.3)` in `CMakeLists.txt:13`)

The sentence relied on, from the 0.7.0 release notes `## Upgrading` section:

> - `basalt serve` needs Python 3.12 or newer (#1259). — `docs/changelog/0.7.0.md:52`

Three more lines agree, and one of them is the enforcement the probe stands in
for:

- `docs/platforms.md:15` (the platform card row): `| CUDA, Python | 13, 3.12+ |
  13, 3.12+ | 13, 3.12+ | 13.4+, 3.12+ |`.
- `docs/platforms.md:39` (the `## Release archives` "Needs:" list, heading at
  :17): "Python 3.12+ with the requirements in a `.venv` at the archive's top
  directory, which `bin/basalt serve` uses when it is there".
- `serve/server.py:25-27`: `if sys.version_info < (3, 12):` then
  `print("[server] error: Python 3.12 or newer is required", file=sys.stderr)`
  and `raise SystemExit(2)`.
- `docs/changelog/0.7.0.md:45` (Build and CI): "Python 3.12 is the minimum for
  the server (#1259, giveen)".

**Scope, narrower than "everything Basalt runs."** `serve/server.py:25` is the
only Python version gate in the tree (`grep -rn "version_info\|python_requires"
--include="*.py" .` outside `tests/` returns that one line). It is not a
build-time rule for the C++ engine: that build asks for GCC 13+/MSVC 19.44,
CMake 3.24+ and Ninja (`docs/platforms.md:14`), and the converter and tools
declare no interpreter. The floor binds exactly the Python server `basalt
serve` starts, which is what this dep's probe gates (the interpreter the serve
CLI falls back to per `src/platform/system.cpp:230-232`, POSIX). So the probe
floor moves to `(3, 12)` and nothing else does.

### What moved in `packages/providers/src/engines/basalt/basaltPython.ts`

| Line | Change |
| --- | --- |
| 38 | probe assert `sys.version_info >= (3, 10)` → `>= (3, 12)` |
| 33-36 | comment now names the server's own exit check instead of a bare "version floor" |
| 76-80 | floor comment: `3.10+ at d7c2f0c9` → `3.12+ at 3548683`, citing `docs/platforms.md#platforms:15`, `docs/changelog/0.7.0.md:52`, `serve/server.py:25-27`; "failing the launch at import" → "exiting 2 at start" |
| 17-26 | new module-doc paragraph stating the floor's scope (the server's, not the engine's) and that no install block selects an interpreter |
| 74 | `purpose` names the interpreter floor, since that string is what the card row and the copy/paste header print |

Re-citations to `3548683`, each re-read against the clone line it names:

| Plugin line | From | To |
| --- | --- | --- |
| 52-54 | `requirements.txt at d7c2f0c9` (nine names) | `requirements.txt:2-10 at 3548683`, same nine names in the same order |
| 54-55 | "citations attest `d7c2f0c9` … not re-read" | "re-read against the `3548683` baseline (Basalt 0.7.3)" |
| 11-13 | `python_interpreter in src/platform/system.cpp` | `src/platform/system.cpp:230-232`, plus `:159-161` for the Windows `.venv/Scripts/python.exe` fallback to `python` |
| 63 | `requirements.txt:11, pypdf==7.0.1` | `requirements.txt:9, pypdf==7.0.1` |
| 64-65 | `serve/api/documents.py:251-257` | `serve/api/documents.py:253-257` (the `try: from pypdf import PdfReader` / `except ImportError` / raise block) |

The module-doc line 59 and the install blocks are unchanged; `grep -rn
"3\.10" packages/providers/src/engines/basalt/` returns nothing.

### User-visible effect, and the upgrade path the plan actually offers

The install block never provides an interpreter. Every command in it is a pip
bootstrap plus a package list: `sudo apt-get install -y python3-pip && sudo
python3 -m pip install --break-system-packages numpy jinja2 markupsafe regex
pyyaml tqdm pillow pypdf psutil` (dnf and pacman the same shape; brew and
winget run only the pip install, on an interpreter they assume already exists).
`python3-pip` / `python-pip` is the pip package, not a version selector: where
an interpreter is present the package manager leaves it alone, so on the hosts
this change affects (python3 3.10, as Ubuntu 22.04 ships, or 3.11, as Debian 12
ships) running the offered command installs packages for the interpreter that
is already too old and the dep still reads missing afterwards. Raising the
floor therefore turns a today-green machine into a tomorrow-red one whose only
offered remedy cannot clear the cause. That is why `purpose` now says the probe
needs a Python 3.12+ interpreter "which these install commands do not provide":
the row is `dep.id` + `dep.purpose` + a warning dot (`DepsPanel.tsx:110-112`)
and the same string is the `# basalt-pip: …` header above the commands
(`core/src/deps.ts:243`), so the floor is the one thing the current panel can
say. Anything more (a 3.12 install route, or splitting the version probe from
the import probe into two deps) is a plan change outside this task.

**Why no machine changes color today.** `probe()` in
`packages/providers/src/systemDeps.ts:34-43` (emitted to
`packages/providers/lib/systemDeps.js:30-40`) calls the callback-style
`execFile` with no callback and `await`s the result, which resolves to the
`ChildProcess` on spawn rather than to the exit status. `BASALT_PYTHON.detect`
therefore
returns `true` for every interpreter, before and after this change. The floor
is correct data now; it gates nothing until that helper awaits the child (see
the transcript). Out of scope here: the helper is shared by every engine's dep
probes, not a Basalt file.

### Probe transcript (scratch `/tmp/task018-python-floor`, deleted after)

Three uv-managed interpreters, each in its own venv with the nine probe imports
installed (`regex`, `numpy`, `jinja2`, `pyyaml`, `tqdm`, `pillow`, `pypdf`,
`psutil`, `markupsafe`), reached as `python3` through a PATH shim so the run
goes through the plugin's own `BASALT_PYTHON.detect` and the exact probe string
reassembled from the file. `detect-if-it-awaited-the-child` is the same
`execFile` promisified, i.e. what `detect()` would answer once the helper
awaits the child.

```
=== BEFORE-3.10-floor ===
probe string: import sys; assert sys.version_info >= (3, 10), sys.version; import regex, numpy, jinja2, yaml, tqdm, PIL, psutil
  python 3.10.22  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)
  python 3.11.17  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)
  python 3.12.15  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)
  python 3.14.10  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)

=== AFTER-3.12-floor ===
probe string: import sys; assert sys.version_info >= (3, 12), sys.version; import regex, numpy, jinja2, yaml, tqdm, PIL, psutil
  python 3.10.22  detect() -> true  detect-if-it-awaited-the-child -> false  raw exit=1  last stderr line: AssertionError: 3.10.22 (main, Oct  9 2026, 15:21:30) [Clang 22.1.3 ]
  python 3.11.17  detect() -> true  detect-if-it-awaited-the-child -> false  raw exit=1  last stderr line: AssertionError: 3.11.17 (main, Oct  9 2026, 15:21:28) [Clang 22.1.3 ]
  python 3.12.15  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)
  python 3.14.10  detect() -> true  detect-if-it-awaited-the-child -> true   raw exit=0  last stderr line: (no stderr)
```

3.10 and 3.11 pass before and fail after, each naming its own version (the
assert's message); 3.12 and the 3.14 host pass both ways. Nothing about the
import leg differs across the three, by design: the only variable is the tuple.

### Red set before and after

`npx vitest run packages/providers`: 15 failed / 466 passed before, 15 failed /
466 passed after, the identical set (basalt.spec.ts 9, model-defaults.spec.ts 3,
presets.spec.ts 1, providers.spec.ts 1, vram.spec.ts 1). Whole suite: 16 failed
/ 2072 passed of 2088 before and after (the same 15 plus
`packages/bundle/tests/bundle.spec.ts :: loads all five plugin rows into one
Context without error`). New failures: none. Fixed: none. All 16 are TASK-012's.

**The probe assertion did not go red, because none exists.** `grep -rn
"version_info\|(3, 1[0-9])\|3\.10\|3, 10"` over `packages/*/tests/*.ts` returns
nothing: no test pins the interpreter tuple the plan accepts. The closest is
`packages/providers/tests/deps.spec.ts:87`, `expect(typeof (await
dep.detect!(APT))).toBe('boolean')`, which stays green on any floor. For
TASK-012: that is where the floor belongs. Its comment at `:88` also still
cites "requirements.txt at d7c2f0c9", a test-file citation this task must not
edit.

### Checks

`pnpm build` clean (verify-emit: 788 artifacts); `pnpm typecheck` clean;
`pnpm lint` clean; `prek run --files` on the five touched paths passes. Touched
paths: the `.ts` plus the four `packages/providers/lib/engines/basalt/basaltPython.*`
artifacts the build moved (the doc comment and the probe string both land in them).
