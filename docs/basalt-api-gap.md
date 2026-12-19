# Basalt API gap

Phase 2 capture, re-baselined on the 0.7.x API. Upstream truth is the clone at
`354868317e0a41d0bb64210a915d813ecc85e2ba` (branch `main`, 2026-12-11, the docs of
release `0.7.3`). The previous capture read
`d7c2f0c9f05f289275bbe0f9f1580ce14d6e281e` (`v0.6.2-376-gd7c2f0c9`). The plugin side is
`packages/providers/src/engines/basalt/` plus the Basalt rows of `model-defaults.ts`,
`vram.ts`, `presets.ts`, `guidelines.ts`, `deps.ts`, and `platform.ts` as they stand on
this branch.

## How to read this file

- Verdict cells name tasks from the 0.6.x capture pass that made each fix, such as
  `fix (TASK-005)`. That plan is no longer in the tree; section 14 says what each id
  owned. The 0.7.x pass that re-baselined this file kept no task ids of its own in the
  cells, and its commits are the record.
- Every row cites its carrier as `docs/<file>#<heading>` with the line of the row at
  `3548683`. Read it in the checked-out tree of a depth-one clone of `main`: that clone
  fetches no tags, so `git describe` has no name to give it. Source-level truth is cited
  `path:line`.
- Engine-flag spelling truth is the source, not the binary: `--list-flags` is generated
  from the flag literals in `src/program/cli`, `src/program/generate`, `src/program/serve`,
  `src/model`, and `src/models/<id>` (`cmake/engine_flags.cmake:9-25`), printed by
  `src/program/cli/startup.cpp:112-118`, and consumed by the server in
  `serve/config.py:32-43`. Server-option names and their block rules come from
  `serve/config.py:607-765` (`build_parser`), `:24-28` (`ENTRY_OPTIONS`, `MODEL_OPTIONS`),
  and `:185-245` (`load_config_file`). The checkout's `bin/basalt` is a stale build of the
  previous snapshot and predates `--list-flags`; it was never run for this file.
- The surface was first captured against clone commit `f19f69e6`, which `git describe`
  read `v0.3.2-39-gf19f69e6` (2026-11-08), then re-captured at `d7c2f0c9`, and is
  re-captured here at `3548683`. Everything between `d7c2f0c9` and `3548683` is in
  scope; `docs/changelog/index.md:7-10` names the releases that moved the API
  (`0.7.0` removed `--batch`, `--slots`, and the config's `parallel`, and added
  Qwen4-35B-A3B; `0.7.2` added the 8-bit Qwen4-35B-A3B pack; `0.7.3` put that pack's
  NVFP4 K/V on the tensor cores). What moved between `v0.3.2` and `d7c2f0c9` stays
  recorded where it was written: `0.5.7` replaced the multi-GPU settings and removed
  `gpu: auto`; `0.6.0` made `-DBASALT_MODELS` required, removed `--slot-full-context`,
  and added Arm64; `0.6.1` added Qwen3.6-35B-A3B and GLM-5.3-Flash.
- Verdicts follow the recorded Q2 answer (curated surface): **fix** is one of the existing
  13 `BASALT_PARAMETERS` refreshed, the `video` boolean, `video-max-tokens`, or a new field
  in the Q2 groups A, B-core, H, J, L, N, O, or `customArgs`; **defer** means reachable
  through `customArgs` and no form field; **never** means the diagnostics page, which the
  Q2 answer excludes outright.
- Group letters are the Q2 answer's tags, copied onto the rows they name; they are not
  upstream names.
- Roll-up: the tables of `docs/configuration/index.md` name 108 settings across 95 rows
  (the sampling row bundles nine keys). Of those, 13 are the existing specs (7 needing a
  value or bound change, 6 confirmed) and 35 are new Q2-group fields, leaving 60 deferred
  keys; the plugin side adds the `video` boolean, and `customArgs` is the carrier for the
  deferred keys. The diagnostics page is never, and the server options that appear only in
  `serve/config.py` (section 1.1) defer too.

## 1. Parameter surface

Carrier for the settings tables: `docs/configuration/index.md#how-settings-are-given`
(lines 11-37) states the envelope rules: keys are flag names without dashes (line 31), a
repeatable option takes a list (`allowed-host`, `cors-origin`, `image-url-host`,
`image-dir`, line 31), precedence is command line, file, defaults (line 34), `api-key`
cannot be in a file (line 35), and a row that names its models is checked per block
(line 33, table `docs/configuration/models.md#checks-at-start`).

Plugin file: `packages/providers/src/engines/basalt/basalt.ts:161-314`.
Block placement is the `deploy` target of each spec; the adapter seals the envelope
(`basaltAdapter.ts:105-119`).

### 1.1 Server block

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `model` (`index.md#server:59`) | model entry, path, required | `model` spec (`basalt.ts:240-248`), restamped to the absolute artifact path (`basaltAdapter.ts:331-340`) | none | confirmed |
| `alias` (`index.md#server:60`) | model entry, string, default the name in the file | not a field; the adapter stamps it from `basaltServedName` (`basalt.ts:339-343`) | no user control over the served name | fix (J) |
| `host` (`index.md#server:61`) | server, address, `127.0.0.1`; `0.0.0.0` never without `api-key` | `host` spec (`basalt.ts:176-185`) | no guard for `0.0.0.0` without a key (see section 9) | confirmed; guard row in section 9 |
| `port` (`index.md#server:62`) | server, integer, `8080` | `port` spec (`basalt.ts:162-175`), `BASALT_DEFAULT_PORT` | none | confirmed |
| `api-key` (`index.md#server:63`) | command line only | absent by design | none | keep CLI-only, never a field, never the file (Q2) |
| `api-key-file` (`index.md#server:64`) | command line only | absent | reachable as a CLI word after `serve` | defer |
| `allowed-host` (`index.md#server:65`) | server, repeatable string | absent | list value | defer |
| `cors-origin` (`index.md#server:66`) | server, repeatable string | absent | list value | defer |
| `fit-max-tokens` (`index.md#server:67`) | entry, switch, off | absent | | fix (J) |
| `open` (`index.md#server:68`) | server, switch, off | absent | the card never wants a browser opened | defer |
| `lazy` (`index.md#server:69`) | server, switch, off | absent | | fix (J) |
| `idle-unload` (`index.md#server:70`) | entry, seconds, off | absent | | fix (J) |
| `idle-sleep` (`index.md#server:71`) | entry, seconds, off, Linux only | absent | Linux-only; the plugin has no OS gate on fields | fix (J), note the platform caveat |
| `model-cache-mib` (`index.md#server:72`) | server, MiB, off, several models and Linux | absent | moot while the plugin renders one entry (section 2) | fix (J), low value |
| `min-free-vram-mib` (`index.md#server:73`) | entry, integer, off | absent | | fix (J) |
| `grammar` (`index.md#server:74`) | entry, switch with `--no-grammar`, on | absent, so the upstream default holds | | fix (J) |
| `max-payload-mib` (`index.md#server:76`) | server, MiB, `256` | absent | | fix (J) |
| `debug` (`index.md#server:78`) | server, switch, off | absent | | defer |
| `request-lines` (`index.md#server:79`) | server, switch, off | absent | | defer |
| `temperature`, `top-p`, `top-k`, `min-p`, `presence-penalty`, `frequency-penalty`, `repetition-penalty`, `penalty-last-n`, `seed` (`index.md#server:84`) | entry, number; integers for `top-k`, `penalty-last-n`, `seed`; default the model file's `sampling`, else the engine's | absent | 9 fields; bounds in `docs/configuration/sampling.md:9-15` (`penalty_last_n` 0..4096 with default 64 at line 14; `top_k` >= 0 with 0 or -1 off); the keys are declared at `serve/config.py:436-427` (`SAMPLING_KEYS`) | fix (L) |
| `reasoning-effort` (`index.md#server:86`) | entry, `none`/`low`/`medium`/`high`/`xhigh`/`max`, unset | absent | per-model effort sets differ (`docs/models/index.md:15`) | fix (N) |
| `reasoning-budget-tokens` (`index.md#server:87`) | entry, integer, `0` | absent | | fix (N) |
| `thinking-loop-tokens` (`index.md#server:88`) | entry, integer, `256` | absent | | fix (N) |
| `answer-room` (`index.md#server:90`) | entry, `auto` or integer, `auto` | absent | `serve/config.py:768-582` accepts `auto` or a whole number | fix (N) |
| `config` (`index.md#server:91`) | command line only | argv (`basaltAdapter.ts:299`) | none | confirmed |

Server options that exist in `serve/config.py` but in no settings table (deliberately not
in the doc, so out of the curated surface): `--mock-engine`, `--script`, `--tokenizer`,
`--more-samplers`, `--gbnf-grammar`, `--force-call-on-reopen`, `--totals-file`,
`--totals-reset`, `--cost-in`, `--cost-out`, `--cost-cache-write`, `--cost-cache-hit`
(`serve/config.py:610-764`), and the horde sampler keys `tfs`, `typical`, `top_a`,
`xtc-*`, `dynatemp-*`, `smoothing-*` (`serve/config.py:406-427`). All defer.

### 1.2 Model and GPUs (group A)

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `gpu` (`index.md#model-and-gpus:110`; `gpus.md#gpus:11`) | entry, `"0"`, `"0,1"`, `"all"`; default GPU 0 alone | `gpu` text spec, placeholder `0`, description and card text say "auto to take every Blackwell card" (`basalt.ts:187-196`) | `auto` has been an error since 0.5.7 (`gpus.md#gpus:23`, `docs/changelog/0.5.7.md#upgrading`); the word is `all` | fix (existing spec) |
| `gpu-mode` (`index.md#model-and-gpus:111`; `gpus.md#modes`) | entry, `peer`/`split`/`tensor`, required with 2 or more cards, error with one | absent | per-model mode support differs (`gpus.md#modes` table, `docs/models/index.md:19-20`) | fix (A) |
| `gpu-share` (`index.md#model-and-gpus:112`) | entry, `"3,1"`, default by the mode | absent | accepts a comma string or a list of numbers (`serve/config.py:133-137`) | fix (A) |
| `peer-reserve-mib` (`index.md#model-and-gpus:113`) | engine, MiB, 600 | absent | | fix (A) |

### 1.3 Context and KV cache (group B, core)

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `max-context` (`index.md#context-and-kv-cache:119`; per-model bounds `docs/models/index.md:12`) | engine, tokens, 8192 (`include/basalt/program/options.hpp:18`) | `maxContext` spec, default 4096, bound 256..262144, rendered into `models[]` (`basalt.ts:265-273`) | default 8192, not 4096; the bound is model-dependent: DeepSeek 1,024..1,048,576, Hy4-flash, Inkling-2-Mini, ERNIE and GLM 1,048,576, Qwen3.8-27B, Qwen3.6-35B-A3B and Gemma 4 262,144 (`docs/models/index.md:12`); the plugin's single 262,144 cap blocks four models outright | fix (existing spec) |
| `kv` (`index.md#context-and-kv-cache:120`; per-model sets `docs/models/index.md:18`) | engine, per-model value sets with per-model defaults | `BASALT_KV_OPTIONS` = fp16, int8, q4_0, k8v4, default fp16, one enum for every model (`basalt.ts:99-112`, `:250-263`) | missing `k8v5`; missing `nvfp4` and `fp8`; DeepSeek and ERNIE default to `fp8`, not `fp16`; a value a model does not take stops the start (`docs/configuration/models.md#checks-at-start`) | fix (existing spec, per-model option sets) |
| `kv-resident` (`index.md#context-and-kv-cache:121`) | engine, cells (Flash-Next min 20,480) or 0, default 0 | absent | Flash-Next and Qwen3.8-27B only; incompatible with `q4_0`, `k8v4`, `k8v5` (`index.md:121`) | fix (B core) |
| `rope-scaling` (`index.md#context-and-kv-cache:122`) | engine, `none`/`linear`/`yarn`, model's else none | absent | Flash-Next and Qwen3.8-27B | fix (B core) |
| `rope-scale` (`index.md#context-and-kv-cache:123`) | engine, number, model's else 1 | absent | | fix (B core) |
| `rope-freq-base`, `rope-freq-scale` (`index.md#context-and-kv-cache:124`) | engine, number, 0 | absent | | defer |
| `yarn-orig-ctx`, `yarn-ext-factor`, `yarn-attn-factor`, `yarn-beta-fast`, `yarn-beta-slow` (`index.md#context-and-kv-cache:125`) | engine, numbers | absent | Q2 keeps the yarn detail on customArgs | defer |

### 1.4 Expert cache and memory

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `vram-reserve-mib` (`index.md#expert-cache-and-memory:131`; floors `docs/running.md#memory-floors:276`) | engine, MiB, at least 256 (128 on Linux), default 700; Flash-Next lowers to 300 on a card with too few slots; Inkling-2-Mini defaults to unset (1 GiB); raised to the kernel floor with `--parallel 4` on Linux (320) | `vram-reserve-mib` spec, min 256, max 8000, default 700 (`basalt.ts:211-219`) | the Linux floor is 128; the per-model floors are unrepresented; Arm64 integrated GPUs have no default at all (`docs/arm64.md#memory:61`) | fix (existing spec) |
| `resident-experts` (`index.md#expert-cache-and-memory:132`) | engine, switch, on with a profile, Flash-Next only | `residentExperts` boolean default true in the shared `engine` block (`basalt.ts:294-303`) | a flag a model lacks is left out for that model from the `engine` block, so the default true is safe | confirmed |
| `expert-cache` (`index.md#expert-cache-and-memory:145`) | engine, `auto` or a count, `auto` | `expertCache` combo (`basalt.ts:274-283`) | none | confirmed |
| `ram-reserve-mib` (`index.md#expert-cache-and-memory:146`) | engine, MiB, 2048 | absent | | defer |
| `resident-budget-gib`, `mmap-experts`, `shared-expert-arena`, `expert-profile`, `expert-profile-save`, `expert-profile-save-every`, `resident-cpu-experts`, `vram-elastic`, `vram-segment-mib` (`index.md#expert-cache-and-memory:133-118`) | engine | absent | `vram-elastic` also needs the `POST /v1/vram` route (`docs/running.md#lending-vram-post-v1vram:172-180`) | defer |
| `adapt-every`, `adapt-swaps`, `peer-adapt-swaps`, `adapt-decay` (`index.md#expert-cache-and-memory:147-124`) | engine, Flash-Next only | absent | adaptive tier (`docs/configuration/adaptive.md`) | defer |

### 1.5 Prompt processing

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `prefill` (`index.md#prompt-processing:156`) | engine, `auto`, `auto:N` with N in 8192/16384/32768, or tokens, `auto`, Flash-Next only | `prefill` text spec default `auto` (`basalt.ts:284-293`) | none | confirmed |
| `prefill-cpu-share`, `short-read` (`index.md#prompt-processing:157-132`) | engine, Flash-Next only | absent | | defer |
| `no-prompt-skip` (`index.md#prompt-processing:159`) | engine, switch, off, DeepSeek only | absent | | defer |

### 1.6 Drafting

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `spec` (`index.md#drafting:167`; per-model defaults `docs/models/index.md:13`) | engine, integer; 8 MTP (Flash-Next, Qwen3.6-35B-A3B), 6 DeepSeek DSpark and Hy4 DFly2, 16 Qwen3.8-27B, 8 Inkling 2 Mini and ERNIE DSpark, "draft count plus one" Gemma 4, 0 GLM | `spec` number spec, default 8, bound 0..16, always rendered (`basalt.ts:305-313`) | the surface pins 8 for every model, so the shipped DeepSeek row already overrides upstream's 6; adding the other models pins 8 over 16, 6, 8, and 0 | fix (existing spec) |
| `draft-experts` (`index.md#drafting:170`) | engine, 32/64/96/128/0, 32, DeepSeek only | absent | ERNIE documents a 0 default for the same flag (`docs/models/ernie55.md#settings:124`) | defer |
| `suffix-draft`, `mtp-max-t`, `mtp-window` (`index.md#drafting:171-145`) | engine | absent | | defer |
| `relaxed-drafting`, `route-tail-skip`, `route-prior` (`index.md#drafting:174-148`) | engine, changes output | absent | | defer |

### 1.7 Slots and stalled requests (group H)

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `max-running` (`index.md#slots:182`; `serve/config.py:27` `MODEL_OPTIONS`, `:629` the `running_count` argument) | entry, 1..64, default 1 | `maxRunning` number spec, bound 1..64, no `defaultValue` | "1 given is the same as leaving it out, on every model", so the absent key is the default and an untouched field stays out of the entry; slots come from the model's KV pool, and a card that cannot hold them all beside one conversation gets fewer, never a smaller context; GLM and ERNIE run one slot and refuse the key | fix (H), landed |
| `parallel` (`0.7.0.md#upgrading:50`) | removed upstream with `--batch` and `--slots` (#1286), no row in the Slots table | was a `parallel` number spec bound 1..8 with `defaultValue: 1`, deleted at 7f590db | "a config that still has `parallel` stops at start", and the declared default meant the empty-config render shipped `models[0].parallel` for every model the adapter gate let through; a `parallel` left in a saved config now renders nothing, because the renderer walks the declared specs | removed, landed |
| `kv-pool` (`index.md#slots:183`; `serve/config.py:27`, `:638`) | entry, switch with `--no-kv-pool`, on | `kvPool` boolean spec, no `defaultValue` | off needs `max-running` 2 or more; DeepSeek refuses it | fix (H), landed |
| `stall-seconds` (`index.md#stalled-requests:189`) | engine, seconds, 60 (`0` = never) | `stallSeconds` number spec, default 60 | none | fix (H), landed |

### 1.8 Conversation cache (all defer)

`prompt-cache` (168), `checkpoint-pool-mib` (169), `prompt-cache-every` (170),
`prompt-cache-root` (171), `turn-token` (172), `tail-role-token` (173),
`conversation-cache-mib` (174), `conversation-cache-slots` (175),
`conversation-cache-min-free-mib` (176), `conversation-cache-min-tokens` (177),
`conversation-cache-disk-mib` (178), `conversation-cache-dir` (179), all
`docs/configuration/index.md#conversation-cache`, engine block, all defer.

### 1.9 Vision and video (group O, plus the Q3 boolean)

| Upstream setting (carrier, line) | Where, type, default | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `vision` (`index.md#vision:218`; modes `serve/config.py:635-638`, `serve/engine/vision.py:817`; per-model restriction `docs/models/index.md:16`) | entry, `off`/`dynamic`/`cpu`/GPU number, `off` | `BASALT_VISION_OPTIONS` combo off/dynamic/cpu plus free-text GPU number (`basalt.ts:121-135`, `:231-239`) | only Flash-Next takes a GPU number or `cpu`; DeepSeek, Hy4-flash, Inkling 2 Mini and Gemma 4 read `dynamic` only; Qwen3.8-27B and Qwen3.6-35B-A3B read `dynamic`; ERNIE has no vision; GLM not ported (`docs/models/index.md:16`); booleans are refused for this key (`serve/config.py:120-125`, `serve/engine/vision.py:821-827`) | fix (existing spec, per-model option sets) |
| `image-url-host` (`index.md#vision:220`; `image-sources.md#image-sources:18`) | server, `HOST` or `HOST:PORT`, repeatable | absent | list value | fix (O) |
| `image-dir` (`index.md#vision:221`) | server, directory, repeatable | absent | list value | fix (O) |
| `image-remote-only` (`index.md#vision:222`; `image-sources.md#image-sources:16`) | server, switch, off | absent | | fix (O) |
| `video-max-tokens` (`index.md#vision:223`; validator `serve/config.py:763-604`, default `serve/engine/vision.py:32`) | entry, 64..65536, 8192 | absent | | fix (O and Q2's named field) |
| `video` (no upstream switch) | plugin-side control | absent | Q3 decision: a boolean that renders `video-max-tokens` when on and omits the key when off, and gates the FFmpeg dep | fix (Q3) |

`modelInput` (`basaltAdapter.ts:228-240`) returns `['text']` or `['text', 'image']` from
the `vision` value alone. Video-capable models (`docs/models/models.json:3,5,6`) need
`'video'` in the list when `vision` is on and the model takes video. Fix (Q3 and Q4).

### 1.10 Automatic settings

These four keys exist to be left out: when absent, the engine picks them and prints one
`[server] auto` line (`docs/configuration/index.md#automatic-settings:41-49`).

| Upstream setting (carrier, line) | Where, type | Plugin state | Delta | Verdict |
| --- | --- | --- | --- | --- |
| `peer-exclusive` (`index.md#automatic-settings:48`) | engine, switch, Flash-Next only, automatic | absent | rendering a value overrides the automatic rule | defer |
| `resident` (`index.md#automatic-settings:49`) | engine, automatic, Flash-Next only; the printed figure is the `resident-budget-gib` amount | `residentExperts` always renders true (`basalt.ts:294-303`) | a forced `true` replaces the automatic sizing with the whole complement | defer with the existing spec, note in TASK-003 |
| `pool-affinity` (`index.md#automatic-settings:50`) | engine, `auto` | absent | | defer |
| `pool-workers` (`index.md#automatic-settings:51`) | engine, automatic from the core count | absent | | defer |

### 1.11 Control vectors and diagnostics

`control-vector`, `control-vector-scaled`, `control-vector-layer-range`, `cvec-mode`,
`cvec-dir` (`docs/configuration/index.md#control-vectors:239-204`), all defer. Note for the
customArgs route: `control-vector-layer-range` is the one engine flag taking two values
(`serve/config.py:76`), so it needs two words after it.

The diagnostics page (`docs/configuration/diagnostics.md`, reached from
`docs/configuration/index.md:191`) is **never** per Q2.

## 2. Adapter and config envelope

| Upstream truth (carrier, line) | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| The file is `{version, models, engine, server}`; an unexpected top-level key stops the start; a v1 file or a missing `models` stops the start with the migration hint (`serve/config.py:158-182`; `index.md#how-settings-are-given:22-27`) | `basaltConfigContent` seals exactly those four keys with `version: 2` (`basaltAdapter.ts:105-119`, `basalt.ts:54`) | none | confirmed |
| Block rules: `server` takes server options only; `engine` takes engine flags plus model options; a model entry takes its own; a misplaced key names the block that wants it (`serve/config.py:197-235`) | specs declare `server`, `models[]`, `engine` (`basalt.ts:161-314`) | `max-context` renders into `models[]` while the doc row says `engine` (`index.md#context-and-kv-cache:96`); both placements are accepted and every model has the flag, so behaviour is identical | confirmed deviation, no change |
| A flag a model lacks stops the start from an entry and is left out for that model from the top-level `engine` (`docs/configuration/models.md#checks-at-start`) | `kv`, `spec`, `resident-experts`, `prefill`, `expert-cache` ride `engine` on that rationale (`basalt.ts:250-263`) | the rationale comment still reads "DeepSeek-V4.1-Flash (no KV format choice)"; upstream now gives DeepSeek `fp8` and `fp16` (`docs/models/index.md:18`) | fix (comment plus the per-model kv work) |
| `api-key` in any block stops the start (`serve/config.py:199-200`) | no api-key key anywhere | none | confirmed |
| `--model` and `--alias` are refused beside `--config` (`serve/config.py:256-259`) | the argv carries neither (`basaltAdapter.ts:299`) | none | confirmed |
| Keys are the flag names lowercased with `_` written as `-` (`index.md#how-settings-are-given:31`; `serve/config.py:154-156`) | every deploy key is the dash form; the camelCase form key `maxContext` reaches the file as `max-context` (`basalt.ts:272`) | none | confirmed |
| Paths in the file are relative to the file (`index.md#how-settings-are-given:32`; `serve/config.py:22,148-149`) | the entry carries an absolute artifact path (`basaltAdapter.ts:331-340`) | none | confirmed |
| `basalt serve` injects `--engine-bin <this binary>` itself (`src/program/cli/serve.cpp:56`) and the option is hidden from `--help` (`serve/config.py:627`) | the argv also passes `--engine-bin` with the build-tree path (`basaltAdapter.ts:299`) | redundant; both words name the same file, and argparse takes the last, so the effect is unchanged; the key is refused inside a config file (`serve/config.py:627-207`) | confirmed |
| `basalt serve [--python PY]` selects the interpreter, defaulting to `<install root>/.venv/bin/python`, else `python3` (`src/program/cli/serve.cpp:36,51`; `src/platform/system.cpp:230-231`) | never passed; the plugin installs into the system interpreter (`basaltPython.ts:10-15`) | a checkout `.venv` would shadow the system install; the plugin's rationale stays correct | confirmed, note in TASK-006 |
| The install root is the directory above the binary, which is where `serve/`, `tools/`, `data/` and `pack/` are read from (`src/program/cli/serve.cpp:47-52`; `docs/platforms.md#release-archives:21-21`) | `buildDir: 'bin'` over the checkout (`basaltLinux.ts:24-27`) | correct for a source build | confirmed |
| One config can list several models and the router swaps between them (`docs/configuration/models.md`) | the renderer emits exactly one `models[]` entry (`spec-render.ts:225-239`, `basaltAdapter.ts:112`) | no multi-model support; `model-cache-mib`, `--alias` collisions and the router are out of reach | defer (structural) |
| The server refuses to start against an engine binary that predates `--list-flags`: `ValueError "... does not list its flags (--list-flags): rebuild the engine"` (`serve/config.py:34-43`) | the plugin never checks the binary's flag surface; the checkout's `bin/basalt` is that stale build | every launch of the current source with the existing build fails before the model loads | fix, see section 10 |
| The health endpoint answers the load (`docs/running.md#start-up:7`) | `healthUrl` from the base rule | none | confirmed |

## 3. OS build profiles

Carriers: `docs/building.md#building-only-some-models`, `docs/platforms.md#building-on-windows`,
`docs/platforms.md#platforms` (the OS table at lines 11-15), `docs/arm64.md#building`.

| Upstream truth (carrier, line) | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| `-DBASALT_MODELS=<ids>` is required: a configure that leaves it out stops and says so; ids are `qwen4exp`, `deepseek41`, `qwen35`, `qwen35moe`, `hy4flash`, `inkling2`, `ernie55`, `glm5next`; `all` builds every model (`building.md#building-only-some-models:20-32`) | Linux/macOS step `cmake -S {dir} -B {dir}/build -DCMAKE_BUILD_TYPE=Release && cmake --build` (`basaltLinux.ts:21-23`); Windows step with `-G Ninja` (`basaltWindows.ts:24-26`) | the option is missing, so both routes fail at configure | fix (TASK-005): add `-DBASALT_MODELS=all`, or a per-model list fed by the selected defaults |
| Windows: MSVC 19.44 (VS 2022), CMake 3.24+, Ninja, CUDA 13, Python 3.12+; from a Developer prompt or after `vcvarsall.bat x64`; the executables land in `bin/` (`platforms.md#building-on-windows:94-106`, `platforms.md#platforms:14`) | the step calls the VS 18 Community `vcvars64.bat` by absolute path (`basaltWindows.ts:25`) | the hardcoded path names a different Visual Studio generation than the doc's floor; the tested Windows-on-Arm pair is MSVC 19.52 with CUDA 13.5 (`arm64.md#windows-on-arm:32`) | fix (TASK-005): resolve the developer prompt instead of pinning one edition |
| Linux and Arm64: GCC 13+, CMake 3.24+, CUDA 13, Python 3.12+ (`platforms.md#platforms:14-15`) | deps `cmake`, `compiler`, `cudaToolkit`, `hfCli`, `git`, `BASALT_PYTHON` (`basaltLinux.ts:33-43`) | nothing enforces the GCC or CMake floors; the CUDA dep is untested per its own comment (`systemDeps.ts:136-138`) | fix (TASK-005/TASK-006): version floors as probe notes |
| Arm64 builds for compute capability 12.1 with `-DCMAKE_CUDA_ARCHITECTURES=121`; a binary holds one capability and refuses a card of another (`arm64.md#building:15,24`) | no arch concept: `HardwareProfile` carries `os` only (`packages/core/src/hardware.ts:20-28`), and no provider file names `arm64` | the plugin cannot build or launch on a DGX Spark or an RTX Spark laptop | fix (TASK-005): an arch-aware build step, or a documented "x86-64 only" gate |
| `-DPEER_ADA=ON` lets an sm_89 Ada card act as a peer for Flash-Next, GLM-5.3-Flash, DeepSeek and Hy4-flash (`platforms.md#platforms:7-9`; `gpus.md#gpus:17-18`) | no build-flag surface at all | | defer |
| Release archives exist for linux-x64, linux-arm64 and windows-x64 and need driver R580+, CUDA 13 runtime libraries, glibc 2.38 (Linux), and a `.venv` for the server (`platforms.md#release-archives:17-43`) | no prebuilt-binary route for Basalt: `binaryDeps` is undeclared, so `ENGINE_DEP_PLANS.basalt` carries no `binary` entry (`deps.ts:101-108`) | source build only, which is slow for a 2,136-commit engine | defer (TASK-005 may note it) |
| A container image builds the engine, the server and its venv, entrypoint `basalt serve --config /data/basalt_config.json --host 0.0.0.0` (`platforms.md#container-image:45-63`) | `supports = { docker: false, local: true }` (`basaltAdapter.ts:178`) | upstream supports a route the plugin disables | defer, flagged to the lead |
| macOS: not a platform upstream supports at all (`platforms.md#platforms:11-15`) | `BASALT_MACOS` aliases `BASALT_LINUX` (`basaltMacOS.ts:13`) | harmless today (the `gpu` constraint errors first), but it advertises CUDA tooling to a Mac | defer |

## 4. Python and pip

Carrier: `requirements.txt` at `d7c2f0c9`; the interpreter rule
(`src/platform/system.cpp:230-231`, `src/program/cli/serve.cpp:36,51`).

| Upstream truth | Plugin state (`basaltPython.ts:34-52`) | Delta | Verdict |
| --- | --- | --- | --- |
| Pinned: `numpy` (three python-version selectors), `jinja2`, `markupsafe`, `regex`, `pyyaml`, `tqdm`, `pillow`, `pypdf`, `psutil` (`requirements.txt:1-13`) | probe imports `regex, numpy, jinja2, yaml, tqdm, PIL, psutil`; installs `numpy jinja2 markupsafe regex pyyaml tqdm pillow psutil` unpinned | `pypdf` is absent from both lists; the server raises "this server cannot read PDF documents: pypdf is missing" only when a request names a PDF (`serve/api/documents.py:254-256`) | fix (TASK-006) |
| Python 3.12+ (`platforms.md#platforms:15`, `platforms.md#release-archives:39`, enforced at `serve/server.py:25-27`) | the probe asserts `sys.version_info >= (3, 12)` (`basaltPython.ts:38`) | the floor moved with 0.7.0 (#1259), and the plugin followed. The dep plan still only probes: no install block selects an interpreter, so a host shipping 3.10 or 3.11 reads the dependency as missing with no upgrade route offered | landed, with a gap left |
| Unpinned installs drift from the tested versions | unpinned across apt, dnf, pacman, brew and winget blocks | version drift is a live-support risk, not a hard break | defer, note |
| `.venv` at the archive or checkout root is the interpreter `basalt serve` prefers (`src/platform/system.cpp:231`; `platforms.md#release-archives:34-39`) | installs into the system interpreter because a dep command carries no checkout directory (`basaltPython.ts:10-15`) | the `--python` flag exists (`src/program/cli/serve.cpp:36`) and could point at a checkout venv | defer, note |
| `requirements-test.txt` adds `safetensors` for the tool tests | not installed | the plugin never runs the engine's own suites | defer |

## 5. FFmpeg for video

Carriers: `docs/platforms.md#ffmpeg-for-video:69-76`, `docs/running.md#video:257-258`,
`docs/configuration/index.md#vision:189`.

| Upstream truth | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| Video loads FFmpeg's shared libraries at run time (libavformat, libavcodec, libavutil, libswscale of release 6, 7, 8 or 9); nothing is linked or shipped | absent from every Basalt profile (`basaltLinux.ts:33-43`, `basaltWindows.ts:36-47`) | video is silently off; the server prints `video off` with the reason (`running.md#video:258`) | fix (TASK-006, gated on the `video` boolean per Q3) |
| Linux: the distribution's runtime packages (`libavformat62` on Ubuntu 26.04, `libavformat60` on 24.04), found by the system loader | `SYSTEM_DEPS.ffmpeg` installs `libavformat-dev libavcodec-dev libavutil-dev libswscale-dev` on apt, `ffmpeg-devel` on dnf, `ffmpeg` on pacman and brew (`systemDeps.ts:109-122`) | the dev packages satisfy the loader, but the probe is `ffmpeg -version`, the CLI, which the runtime-only packages do not install; the apt block is also release-pinned to the `-dev` names | fix (TASK-006): a Basalt-owned dep that probes the shared objects |
| Windows: a shared FFmpeg build (`avformat-62.dll` for 8, `avformat-63.dll` for 9) beside `basalt.exe` or on `PATH`; the current directory is never searched | `SYSTEM_DEPS.ffmpeg` declares no `winget` block at all | a Windows host has no install route and no probe | fix (TASK-006) |
| GPU decoding needs an FFmpeg build with NVDEC; without it frames decode on the CPU | not modelled | a slow-path note only | defer |
| Video limits: 1 GiB per video and per request, frames 2 a second, 4 to 768, one scale to fit `video-max-tokens` (`running.md#video:252-258`; `image-sources.md#image-sources:12`) | not modelled | informational | defer |
| Dep plans are keyed by engine, mode and OS only (`packages/core/src/deps.ts:81-91`; `providers/src/deps.ts:101-123`; registered at `providers/src/index.ts:145`) | the Q3 gate is per-config | the current shape cannot make FFmpeg conditional on the `video` boolean; either FFmpeg rides the Basalt profiles unconditionally, or the dep read grows a config input | fix decision needed in TASK-006, flagged to the lead |

## 6. Default models and served names

Carriers: `docs/models/models.json:3-13`, the Packs row of
`docs/models/index.md:10`, each guide's Pack section, and the Hugging Face repo listings
checked on 2026-12-03 (metadata listing only, no downloads).

| Upstream truth | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| 11 models in `models.json` | 2 Basalt rows in `DEFAULT_MODELS` (`model-defaults.ts:129-142`) | 8 new rows per Q4 and A4 (all three Gemma sizes), Q5 skips GLM-5.3-Flash | fix (TASK-007) |
| Canonical per-model names and pack repos (`models.json:3-13`) | two constant pairs (`basalt.ts:34-46`) plus `basaltServedName` mapping two file names (`basalt.ts:339-343`) | the constant-pair pattern does not scale to ten models; `models.json`'s `id` and `name` fields are the alias truth | fix (TASK-007): a per-model table in `basalt.ts` |
| `alias` defaults to the name stored in the pack (`index.md#server:60`) | the adapter stamps a plugin-chosen name because `meta.name` is unknown | still correct; the chosen names should equal `models.json`'s `id` so `/v1/models` matches upstream's own naming | fix (TASK-007) |
| `DefaultModel` carries `engineId`, `modelId`, `label`, `url`, `file` only (`packages/core/src/models.ts:14-20`) | same | no place for per-model capability data (kv sets, vision modes, context ceilings, `spec` defaults); the Basalt side needs its own table | structural note for TASK-003 and TASK-007 |
| GLM-5.3-Flash: `"pack": null`, "no published pack" (`models.json:13`; `glm-5-3-flash.md#pack`) | absent | matches the recorded Q5 answer | keep out; README note in TASK-010 |

## 7. VRAM rows

Carrier for the per-format byte figures: `docs/configuration/index.md#context-and-kv-cache:97`;
per-model format sets `docs/models/index.md:18`; per-model context `docs/models/models.json`.

| Upstream truth | Plugin state (`vram.ts:276-320`) | Delta | Verdict |
| --- | --- | --- | --- |
| Flash-Next per-cell costs: `int8` 1,056 B, `k8v4` 816 B, `k8v5` 928 B per cell (`index.md:97`) | row priced fp16 196608, int8 98304, q4_0 49152, k8v4 73728 per token, `source: 'estimated'` | missing the `k8v5` key; the estimates are not reconciled with the published per-cell figures | fix (TASK-007, estimates per A6) |
| DeepSeek default `kv` is `fp8` (920 B per position), `fp16` is 3,200 B (`index.md:120`) | the row prices one key `fp16` at 46080 per token and its comment says the pack has no KV-format choice (`vram.ts:300,316-318`) | the default format is unpriced and the comment is stale | fix (TASK-007) |
| Qwen3.8-27B `k8v5` 29 KiB per position against `int8`'s 33; Qwen3.6-35B-A3B `k8v5` 9.1 KiB against 10.3 (`index.md:97`) | no rows | add with the model rows | fix (TASK-007, estimates) |
| Inkling 2 Mini `int8` 18 KiB per position, `nvfp4` 10 KiB on the 8 full-attention visits, sliding-window rings stay FP8 (`index.md:97`) | no rows | mixed-attention layout: one flat per-token figure understates it | fix (TASK-007, estimate with the caveat) |
| ERNIE-5.5-Flash `fp8` ~4.5 KB per position against `fp16` ~8.7 KB (`index.md:120`) | no rows | | fix (TASK-007, estimates) |
| Pack sizes published on the hub (section 11) | estimates (24e9 for Flash-Next, 130e9 for DeepSeek) | the published file sizes are a better weights floor than the current guesses | fix (TASK-007) |
| `spec` is a window count, not a named backend, so neither Basalt row carries a `speculation` table (`vram.ts:270-274`) | same | unchanged | confirmed |

## 8. Presets

| Upstream truth | Plugin state (`presets.ts:150-177`) | Delta | Verdict |
| --- | --- | --- | --- |
| Per-model `kv` and context defaults (section 1.3) | two wildcard-class rows, `kv: 'int8'` plus `maxContext: 32768` for Flash-Next, `maxContext: 32768` only for DeepSeek, both `isDefault` | the DeepSeek row's comment ("the pack has no KV-format choice") is stale; a row per new model is needed | fix (TASK-007) |
| `docs/community/runs/<model>/*.json` carries community run figures per model | the Basalt presets have no fetch source; `PRESET_SOURCES` names only NInfer (`presets.ts:212-219`) | a fetch source for Basalt runs is available upstream | defer |

## 9. Guidelines and hardware check

Carriers: `docs/platforms.md#platforms:3-9`, the peer-card rule at
`docs/configuration/gpus.md#gpus:17-18`, and `docs/arm64.md#building:3-5`.

| Upstream truth | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| Main card is always Blackwell sm_120 on x86-64; Arm64 is an integrated sm_121 GPU; an sm_89 peer is allowed only in a `-DPEER_ADA=ON` build | `gpu` hardwareConstraint errors when `sm < 120` (`basalt.ts:197-207`) | the constraint already accepts sm_121 | fix: state the two accepted capabilities explicitly |
| Same | `basalt-needs-blackwell` errors when `hw.gpu?.sm !== 120` (`guidelines.ts:86-98`) | the rule rejects an sm_121 DGX Spark while the parameter constraint accepts it: the two disagree today | fix: allow 121, and match the build's capability |
| `0.0.0.0` "never without `api-key`" (`index.md#server:61`); shared machines should set a key (`image-sources.md#image-sources:25`) | no rule; `api-key` is CLI-only by decision | a card-set `0.0.0.0` produces an open endpoint silently | fix: a warn-level guideline (section 13, item 5) |
| `--image-remote-only` for forwarders and shared machines (`image-sources.md#image-sources:16,23-25`) | field absent (group O) | after the field lands, a warn-level note becomes possible | defer with the field |

## 10. customArgs pass-through and the flag gate

| Upstream truth | Plugin state | Delta | Verdict |
| --- | --- | --- | --- |
| Words after `basalt serve` that argparse does not know go to the engine as typed, with `--flag=VALUE` split in two (`serve/config.py:627-72,281-282,300-309`); the command line wins over the file for every model (`index.md#how-settings-are-given:34`) | the Basalt argv is fixed and carries no custom words (`basaltAdapter.ts:292-315`); `customArgs` exists for the other engines through `customArgFlags` (`packages/core/src/spec-render.ts:83-128`) | the Q2 route needs the Basalt spec set plus the adapter appending `customArgFlags(config)` after `--engine-bin` | fix (Q2) |
| An unknown name stops the start in either block (`docs/configuration/models.md#checks-at-start`), and an engine word the binary does not list is rejected with "`--x` is not an engine flag" (`serve/config.py:312-320`) | no validation | a typo in a custom row fails the launch, not the form | accepted; note in TASK-010 |
| `gpu`, `gpu-mode` and `gpu-share` are refused in engine position (`serve/config.py:317-318`) | n/a | custom rows must use the server-option spelling, which is the same word | note |
| The server reads the engine's flags with `--list-flags` and raises `ValueError` when the binary predates it (`serve/config.py:34-43`) | the checkout's `bin/basalt` is the 2026-11-08 build, which rejects `--list-flags` (recorded in the plan's TASK-001 log) | with the source now at `d7c2f0c9`, a launch against the stale build fails before the model loads; the plan forbids building the clone | fix in TASK-011 (rebuild) and worth a pre-launch note now |

## 11. Model facts

Truth carriers: `docs/models/models.json:3-13` (id, maxContext, input, maxGpus, pack),
`docs/building.md#building-only-some-models:23-32` (build ids), `docs/models/index.md`
(kv 18, peer 19, split 20, drafting 13, images 16, video 17, parallel slots 22), the model
guides, and each pack repo's hub file listing (checked 2026-12-03, sizes are the published
`.basalt` sizes in decimal GB). The Muse Glimmer 1.5 row cites
`docs/models/museglimmer.md` fetched 2026-12-19; the machine-readable
`models.json` row lags upstream's own guide and the `docs/models/index.md`
column (text-only input, `pack: null`, `maxGpus: 1`), and the guide rules: the
row-by-row capture stays at the `3548683` baseline for every other model.

| Model | Build id | maxContext | Input | `kv` formats (default) | Slot and card notes | Pack repo | Published `.basalt` (size) | Drafter |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Qwen3.8-Flash-Next | `qwen4exp` | 262144 | text, image, video | fp16 (default), int8, q4_0, k8v4, k8v5 (experimental) | maxGpus 8; peer to 4 cards, split to 8 (`docs/models/index.md:9-20`); slot model contested, see section 12 | `jesdga/Qwen3.8-Flash-Next-Basalt` | `Qwen3.8-FN-NVFP4-DQ6_K.basalt` (131.7, default per `docs/models/index.md:9`), `-NVFP4-DQ8` (132.4), `-Q8_0` (192.2), `-UD-IQ1_S` (70.4), `-UD-IQ1_M` (72.0), `-UD-IQ2_XS` (79.9), `-UD-IQ3_XXS` (87.6), `-UD-IQ4_XS` (97.6), `-UD-Q4_K_XL` (115.3), `-UD-Q5_K_XL` (162.3), `-UD-Q6_K_XL` (173.1) | MTP in the pack, `--spec` 8 |
| DeepSeek-V4.1-Flash | `deepseek41` | 1048576 | text, image | fp8 (default), fp16 | maxGpus 5; KV-pool slots, `max-running` up to 64 (`docs/changelog/0.7.0.md#upgrading:50`) | `jesdga/DeepSeek-V4.1-Flash-1017-Basalt` | `DeepSeek-V4.1-Flash-1017-UD-IQ1_M.basalt` (260.0, default), `-UD-IQ2_XXS.basalt` (285.5), `-NVFP4.basalt` (428.4; named in the guide at `docs/models/deepseek41.md:17-19` and published) | DSpark `dspark/gguf` inside the pack (`docs/model-file/deepseek.md:9-15`), `--spec` 6 |
| Qwen3.8-27B | `qwen35` | 262144 (past it with `--rope-scaling yarn`, `docs/models/index.md:9`) | text, image, video | fp16 (default), int8, nvfp4, k8v5 (experimental) | maxGpus 8; KV-pool, up to 64 requests (`docs/models/qwen38-27b.md:25`) | `jesdga/Qwen3.8-27B-Basalt` | `Qwen3.8-27B-QUASAR-NVFP4.basalt` (21.1); the repo holds this one file, so `Qwen3.8-27B-QUASAR-NVFP4-UBTree.basalt` at `docs/model-file/qwen38-27b.md:15` is a converter output, not a published pack | DFlash 2 block drafter in the pack (else the MTP layer), `--spec` 16 |
| Qwen4-35B-A3B | `qwen4exp` | 1048576 | text, image, video | fp16 (default), int8 (recommended), nvfp4; q4_0, k8v4 and k8v5 accepted and not measured (`docs/models/index.md:18`) | maxGpus 1; KV-pool, up to 64 slots with `--max-running` default 1 (`docs/models/index.md:22`); peer and split as Flash-Next, not measured on this model (`docs/models/index.md:19-20`); on a 16 GB card the experts it cannot hold stay in RAM (`docs/models/index.md:21`) | `jesdga/Qwen4-35B-A3B-Basalt` | `Qwen4-35B-A3B-NVFP4.basalt` (34.4, the default, `docs/models/qwen4-35b-a3b.md:12`), `Qwen4-35B-A3B-MXFP8.basalt` (61.9, the 8-bit pack published in 0.7.2, one card only, `docs/changelog/0.7.2.md#highlights:7`) | DFlash 2 block drafter in the pack (the MTP with a layer split or `--drafter mtp`), `--spec` 8 |
| Qwen3.6-35B-A3B | `qwen35moe` | 262144 | text, image, video | fp16 (default), int8, nvfp4, k8v5 (experimental) | maxGpus 1; multi-GPU refused (`docs/models/qwen36-35b-a3b.md:19`); KV-pool, up to 64 (`:20`) | `jesdga/Qwen3.6-35B-A3B-Basalt` | `Qwen3.6-35B-A3B-NVFP4.basalt` (22.6) | MTP in the pack, `--spec` 8 |
| Hy4-flash | `hy4flash` | 1048576 | text, image | fp16 (default), fp8 | maxGpus 4; KV-pool slots, `max-running` up to 64 (`docs/changelog/0.7.0.md#upgrading:50`) | `jesdga/Hy4-flash-Basalt` | `Hy4-flash-NVFP4.basalt` (158.7); `Hy4-flash-Q4_K_M-test.basalt` is a test-pack conversion (`docs/model-file/hy4-flash.md:53`), not a published pack | DFly2 in the pack, `--spec` 6 |
| Inkling-2-Mini | `inkling2` | 1048576 | text, image | fp16 (default), fp8, int8, nvfp4 | maxGpus 2; KV-pool, 64 requests on one card since 0.6.0 (`docs/changelog/index.md:9`); `vram-reserve-mib` default unset, 1 GiB (`index.md#expert-cache-and-memory:108`) | `jesdga/Inkling-2-Mini-Basalt` | `Inkling-2-Mini-NVFP4-MX8.basalt` (19.6) is the only pack in the repo; `Inkling-2-Mini-NVFP4-DQ8.basalt` is named as loadable at `docs/models/inkling2.md:28-21` but is not published | DSpark in the pack (BF16, 0.6 GB), `--spec` 8 |
| ERNIE-5.5-Flash | `ernie55` | 1048576 | text (preview is text-only, `docs/models/ernie55.md:43`) | fp8 (default), fp16 | maxGpus 4; sequential, 1 slot per pass, takes no slot flag (`docs/models/index.md:9`, `docs/configuration/index.md#slots:155`) | `florian862-art/ERNIE-5.5-Flash-Preview-Basalt` | `ERNIE-5.5-Flash-Preview-MXFP4.basalt` (166.7, published with DSpark attached, `docs/models/ernie55.md:43-16`) | DSpark `dspark` section, 3-stage, up to 7 tokens a window (`docs/model-file/ernie55.md:20`, `docs/models/ernie55.md:43`), `--spec` 8 |
| Gemma-4-26B-A4B | `gemma4` | 262144 | text, image | fp16 (default), fp8 (`docs/models/index.md:9`) | maxGpus 1; KV-pool, `--max-running` up to 16 for this size (`docs/models/gemma4.md:34`) | `jesdga/Gemma-4-Basalt` | `Gemma-4-26B-A4B-it-NVFP4-F8.basalt` (18.4) | assistant drafter in the pack, `--spec` default its draft count plus one (`docs/models/index.md:9`) |
| Gemma-4-31B | `gemma4` | 262144 | text, image | fp16 (default), fp8 | maxGpus 1 | `jesdga/Gemma-4-Basalt` | `Gemma-4-31B-it-NVFP4-F8.basalt` (26.1) | assistant drafter, same rule |
| Gemma-4-12B | `gemma4` | 262144 | text | fp16 (default), fp8 | maxGpus 1; reads text only (`docs/models/index.md:9`) | `jesdga/Gemma-4-Basalt` | `Gemma-4-12B-it-F8.basalt` (14.4) | assistant drafter, same rule |
| GLM-5.3-Flash (skip the default row per Q5) | `glm5next` | 1048576 | text | fp16; alternatives not measured (`docs/models/index.md:18`) | maxGpus 2; one sequence, takes no slot flag (`docs/models/index.md:22`, `docs/configuration/index.md#slots:155`) | `"pack": null`, no published pack (`models.json:13`) | none; `GLM5.3-Flash-UD-IQ1_S.basalt` and `-UD-IQ2_XXS` are convert outputs from Unsloth's GGUFs (`docs/models/glm-5-3-flash.md:10-13`) | the pack's next-n block `blk.45`, off unless asked, `--spec` 0 |
| Muse Glimmer 1.5 | `museglimmer` | 1048576 | text, image, video (the guide; the current `models.json` row still says text-only and `pack: null`) | fp16 (default), int8, fp8, nvfp4 (`docs/models/museglimmer.md#memory`) | dense 52 layers (39 windowed, 13 global); KV-pool slots up to 64 (`#slots`); split to 8 cards with the main card filled first, peer refused (`#several-cards`, `#not-supported`) | `jesdga/Muse-Glimmer-1.5-Basalt` | `Muse-Glimmer-1.5-30B-NVFP4.basalt` (17.98 GiB published; 16.24 GiB without the drafter, `#pack`) | DFlash 2 in the pack (1.74 GiB), `--spec` 16 (`#drafter`) |

### Pack name provenance

- Published names are the hub listing plus a docs `hf download` line where one exists:
  Qwen3.8-27B (`docs/models/qwen38-27b.md:19`), Qwen3.6-35B-A3B
  (`docs/models/qwen36-35b-a3b.md:9`), Hy4-flash (`docs/models/hy4-flash.md:19`),
  ERNIE-5.5-Flash (`docs/models/ernie55.md:16`).
- Exemplified, not published, so later tasks must not copy them: `Gemma-4-26B-A4B-it.basalt`
  and `Gemma-4-31B-it.basalt` are `convert.py --out` examples
  (`docs/model-file/gemma4.md:13,16`); the published Gemma names carry the `-NVFP4-F8` and
  `-F8` suffixes (`docs/models/index.md:10`, confirmed by the repo listing). Likewise
  `DeepSeek-V4.1-Flash-1017-UD-Q2_K_XL.basalt` (`docs/models/deepseek41.md:15-16`),
  `GLM5.3-Flash-*.basalt`, `Hy4-flash-Q4_K_M-test.basalt`, `Qwen3.8-27B-QUASAR-NVFP4-UBTree.basalt`,
  and every `PACK.basalt`, `FILE.basalt`, `BASE.basalt` placeholder in `docs/model-file/`.
- Not published despite being named as loadable: `Inkling-2-Mini-NVFP4-DQ8.basalt`
  (`docs/models/inkling2.md:19-21`).
- Drafter truth behind the `spec` option and the per-model preset rows: every drafter named here, DSpark included,
  lives inside the single `.basalt` file (`docs/model-file.md:3`; the optional
  `dspark/gguf` section `docs/basalt-file-changelog.md:38`; the `dspark` section appended by
  `tools/convert/dspark_ernie55_attach.py`, `docs/model-file/ernie55.md:6-13`). No pack
  ships a separate drafter artifact to download, so the plugin's model-artifact maps need
  one file per model, and `--spec` is the only drafter control.

## 12. Upstream rows that disagree

- Settled by `0.7.0`, which removed the disagreement rather than resolving it. The
  question was whether Qwen3.8-Flash-Next takes KV-pool slots or fixed `parallel`
  slots: `docs/running.md#concurrent-requests` listed it among the KV-pool models while
  the Slots table put it in the fixed-slot group. `0.7.0.md#upgrading:50` retired the
  fixed-slot path outright: "Every model with more than one slot (Qwen3.6-35B-A3B,
  Qwen3.8-27B, Gemma 4, Inkling 2 Mini, Qwen3.8-Flash-Next, DeepSeek-V4.1-Flash,
  Hy4-flash and Qwen4-35B-A3B) makes its slots from its KV pool, and `--max-running`
  caps them (up to 64)." One slot lever remains, so the surface exposes one, and the
  plugin's `parallel` spec is deleted with it.
- Which models read video? `docs/running.md#video:243` names Qwen3.8-Flash-Next and
  Qwen3.8-27B and says the others do not. `docs/models/models.json:6` gives Qwen3.6-35B-A3B
  `["text","image","video"]` and its guide row `docs/models/index.md:17` says "with images,
  and FFmpeg on the machine". Flagged. The plugin should follow `models.json`, the machine-
  readable page, and treat Qwen3.6-35B-A3B as video-capable.
- Which `kv` sets exist per model? `docs/configuration/index.md#context-and-kv-cache:97`
  names seven models and omits Gemma 4 and GLM-5.3-Flash; `docs/models/index.md:18` lists
  all nine (Gemma `fp16` default plus `fp8`, GLM `fp16` with alternatives unmeasured).
  Flagged as a coverage gap, not a contradiction; use `docs/models/index.md:18`.
- `docs/models/index.md:20` lists DeepSeek `gpu-mode split` as "refused", while
  `docs/configuration/gpus.md#modes:44` gives it split on 2 cards and
  `docs/changelog/index.md:8` records 0.6.1 adding `--gpu-mode split` on
  DeepSeek-V4.1-Flash. The models table is stale next to the 0.6.1 entry. Flagged; trust
  `gpus.md#modes`.
- Qwen3.8-27B context ceiling: `docs/models/models.json:5` says 262144 while
  `docs/configuration/index.md#context-and-kv-cache:99` documents `--max-context` up to
  262,144 times `--rope-scale` for this model. Both readings are correct in their own terms
  (native versus extended); a form bound must state which one it enforces. Flagged.

## 13. Pre-existing plugin issues found during this pass

Not caused by this capture, listed for whoever picks up the next one:

1. `basalt.ts:187-196` still suggests `auto` for `gpu`. Upstream has rejected it since
   0.5.7 (`docs/configuration/gpus.md#gpus:23`, `docs/changelog/0.5.7.md#upgrading`), so any
   saved config carrying it now fails at start.
2. `guidelines.ts:86-98` (`sm !== 120`) and `basalt.ts:197-207` (`sm < 120`) disagree about
   an sm_121 integrated GPU: the guideline errors while the parameter check passes.
3. `basalt.ts:305-313` pins `spec` to 8 and always renders it, which already overrides the
   documented DeepSeek default of 6 (`docs/configuration/index.md#drafting:141`).
4. `vram.ts:308-319` prices the DeepSeek KV pool under the single `fp16` key, while upstream's
   DeepSeek default format is `fp8` (`docs/models/index.md:18`), so the meter misprices the
   shipped default; the comment at `vram.ts:292-306` repeats the stale premise.
5. No rule warns about `host: 0.0.0.0` with no `api-key`, which upstream calls out as the
   unsafe combination (`docs/configuration/index.md#server:59`).
6. `SYSTEM_DEPS.ffmpeg` (`systemDeps.ts:109-122`) has no `winget` block, and its probe is
   the `ffmpeg` CLI, which the runtime libraries Basalt actually loads do not provide
   (`docs/platforms.md#ffmpeg-for-video:69-76`).
7. `basaltMacOS.ts:13` gives macOS the Linux build steps and CUDA dep list; the hardware
   constraint stops the launch, but the deps panel still offers CUDA and Git routes to a
   Mac.
8. `basalt.ts:221-229` caps `parallel` at 8 against upstream's 1..64
   (`serve/config.py:21,551-557`), and no per-model ceiling check exists for the models that
   refuse slots outright (`docs/models/index.md:22`).
9. The engine checkout's `bin/basalt` is a 2026-11-08 build, and the source now at
   `d7c2f0c9` refuses to run against a binary that predates `--list-flags`
   (`serve/config.py:32-43`). Any live launch, plugin or manual, fails until the engine is
   rebuilt; the plan forbids these tasks from building it.
10. `DefaultModel` (`packages/core/src/models.ts:14-20`) has no capability fields, so
    per-model `kv`, `vision`, context and `spec` truth has no home in the current data model;
    the per-model truth therefore sits in the Basalt-side facts table (`BASALT_MODEL_FACTS`), which `vram.ts` and the preset rows both read.

## 14. Fix roll-up by task, the 0.6.x capture pass

The task ids below belong to the earlier plan that wrote sections 1 through 13, and that plan
is gone from the tree. The rows say what that pass shipped. Its counts are the 0.6.x
figures, and `parallel` in the first row is the parameter the 0.7.x pass removed; section
15 is the current partition.

| Task | Fix rows owned |
| --- | --- |
| TASK-003 parameters surface | 13 existing specs refreshed (7 changed: `gpu`, `parallel`, `maxContext`, `kv`, `vram-reserve-mib`, `spec`, `vision`; 6 confirmed), 35 new Q2-group fields (A 3, B-core 3, H 3, J 9, L 9, N 4, O 4), `video` boolean, `customArgs` carrying the 60 deferred keys |
| TASK-004 adapter and video | the `video` boolean gate in `basaltConfigContent` (the spec renderer cannot express "absent when a sibling switch is off", `spec-render.ts:53-55,199`), `modelInput` video, `customArgFlags` appended to argv, the per-model `spec` default so no drafting window is pinned wrong |
| TASK-005 OS build profiles | `-DBASALT_MODELS`, the Windows developer-prompt path, the Arm64 architecture flag, build-tool floors, the stale-binary rebuild note |
| TASK-006 deps | `pypdf` in probe and install, the Python floor, the FFmpeg dep per OS with a runtime-library probe, the dep-plan config-independence decision |
| TASK-007 models and defaults | 8 new default-model rows, the per-model table in `basalt.ts`, 8 new VRAM rows with the published sizes, preset rows, the GLM README note |
| TASK-008 refactor pass | the stale comments named in sections 1.3, 2, 8, and the capability-table home in section 13 item 10 |

## 15. Coverage partition at `3548683`

Reproduce by parsing the first cell of every settings row of
`docs/configuration/index.md` at the baseline commit, expanding the bundled rows into
the keys each one names, then partitioning that set against the `deploy` targets of the
`BASALT_PARAMETERS` specs. The arithmetic below is that partition.

| Measure | Count |
| --- | --- |
| upstream settings keys | 143 |
| `BASALT_PARAMETERS` specs | 48 |
| specs with a config target | 47 |
| upstream keys the surface renders | 47 |
| keys deferred to Custom Arguments | 96 |
| rendered keys absent from the upstream tables | 0 |

The 48th spec is the plugin-side `video` switch: it gates `video-max-tokens` and writes
no key of its own. The last row is the one that was nonzero before this pass. `parallel`
was the only rendered key the current docs do not name, and it reached the file because
the spec declared a default rather than because anyone typed it.

The 96 deferred keys, by family. Each stays reachable as a Custom Arguments word, and
each earns a spec only when a future capture changes a value the card already renders.

- Server and access: `api-key`, `api-key-file`, `allowed-host`, `cors-origin`, `open`,
  `config`, `totals-file`, `totals-reset`, `request-lines`, `session-headers`,
  `health-loading`, `debug`, `mock-engine`, `script`, `script-filter`.
- Cost reporting: `cost-in`, `cost-out`, `cost-cache-write`, `cost-cache-hit`.
- Samplers: `tfs`, `typical`, `top-a`, `xtc-threshold`, `xtc-probability`,
  `dynatemp-min`, `dynatemp-max`, `dynatemp-exponent`, `smoothing-factor`,
  `smoothing-curve`, `gbnf-grammar`, `more-samplers`, `force-call-on-reopen`.
- Drafting: `drafter`, `draft-vocab`, `draft-experts`, `suffix-draft`, `mtp-max-t`,
  `mtp-window`, `relaxed-drafting`, `route-tail-skip`, `route-prior`.
- Pooling and peers: `peer-exclusive`, `pool-affinity`, `pool-workers`.
- Experts, resident weights, and Ple: `resident`, `resident-budget-gib`,
  `resident-cpu-experts`, `mmap-experts`, `shared-expert-arena`, `expert-profile`,
  `expert-profile-save`, `expert-profile-save-every`, `ple-io`, `ple-row-cache`,
  `ple-inflight`.
- Memory adaptation: `vram-elastic`, `vram-segment-mib`, `ram-reserve-mib`,
  `adapt-every`, `adapt-swaps`, `peer-adapt-swaps`, `adapt-decay`,
  `prefill-cpu-share`, `short-read`, `no-prompt-skip`.
- Rope internals, left to the pack: `rope-freq-base`, `rope-freq-scale`,
  `yarn-orig-ctx`, `yarn-ext-factor`, `yarn-attn-factor`, `yarn-beta-fast`,
  `yarn-beta-slow`.
- Conversation cache: `prompt-cache`, `prompt-cache-every`, `prompt-cache-root`,
  `checkpoint-pool-mib`, `turn-token`, `tail-role-token`, `conversation-cache-mib`,
  `conversation-cache-prefault-mib`, `conversation-cache-slots`,
  `conversation-cache-min-free-mib`, `conversation-cache-min-tokens`,
  `conversation-cache-eviction`, `conversation-cache-disk-mib`,
  `conversation-cache-disk-queue-mib`, `conversation-cache-disk-min-tokens`,
  `conversation-cache-dir`.
- Vision and control vectors: `vision-exe`, `control-vector`, `control-vector-scaled`,
  `control-vector-layer-range`, `cvec-mode`, `cvec-dir`, `tokenizer`.
- Thinking: `thinking-max-codeblocks`.

## 16. Open work on this file

Section 1.1 through section 13 carry the row-level verdicts behind these numbers and
were written against `d7c2f0c9`. Section 1.7, section 11, and section 15 are the
re-captured rows. A scripted sweep of this file's 199 line citations against the
baseline moved 93 of them, the Server table alone by two lines, and confirms 105.

94 citations remain, and they are open on purpose. Each either carries no setting key
for the sweep to anchor on, names a carrier the baseline no longer contains, or names a
key the cited file states on more than one line. Every one is a claim in prose that needs
a reader, and the rule this capture was built under is that a citation the sweep cannot
confirm stays put and gets read rather than nudged to green. A future pass should take
them section by section, and where the carrier is gone, fix or delete the claim.
