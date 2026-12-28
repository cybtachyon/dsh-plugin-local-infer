# dsh-plugin-local-infer

<img src="https://raw.githubusercontent.com/cybtachyon/dsh-plugin-local-infer/refs/heads/main/icon.svg" alt="Plugin icon: four provider circles cut into one circle" width="72" height="72">

[中文 (Chinese)](docs/zh/README.md)

> For those who want more performance out of their specific hardware than what Unsloth gives out of the box.

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](https://github.com/cybtachyon/dsh-plugin-local-infer/blob/main/LICENSE)
[![DSH 0.4.0-rc.1](https://img.shields.io/badge/DSH-0.4.0--rc.1-blue)](https://www.npmjs.com/package/@deepseek-ai/dsh)
[![Type: DSH Plugin](https://img.shields.io/badge/Type-DSH%20Plugin-8A2BE2)](https://github.com/topics/dsh-plugin)

A DeepSeek Harness plugin that manages local inference engines:

- llama.cpp
- NInfer
- Hyper-Qwen (vLLM)
- Infernix
- Strata
- Basalt
- ...with more coming soon.

![Plugin Screenshot](https://raw.githubusercontent.com/cybtachyon/dsh-plugin-local-infer/refs/heads/main/docs/screenshot-20261014.png)

Pick a model and an engine, tune the parameters, watch a live **VRAM Est.** meter, see **hardware warnings** the moment a value (or a parameter itself) is unsafe for the detected hardware, then the plugin manages **build, deploy, and health-check** for each engine and **automatically register it as a DSH model** once it is confirmed working. No hand-editing of finicky yaml or launchers.

## Install

Command line:

```bash
# Latest NPM package.
dsh plugin --profile web add dsh-plugin-local-infer
```

```bash
# From source.
dsh plugin --profile web add https://github.com/cybtachyon/dsh-plugin-local-infer
```

When installing from a local checkout, run `pnpm build` first: it type-checks
the workspace (`tsc -b`) and then produces the `dsh/client.js` browser card
artifact with esbuild (`node scripts/build-client.mjs`).

Web UI: click **Plugins** → **Add Plugin** → paste `dsh-plugin-local-infer`.

Or add from the DSH Plugin Marketplace.

## Using the plugin

The **Engine settings** card mounts on the Plugins page.

- **Pick an engine and model**, then tune the parameters. Each field renders by its type: checkboxes, dropdowns, sliders, text, directory pickers, and a chat-template combo (known templates plus free text).
- **Watch the VRAM Est. meter.** It prices weights, KV cache, overhead, and workspace against your card as you adjust values, and shows the verdict (`fits` / `tight` / `over`) and the largest context that fits.
- **Read the warnings.** Red banners and inline field warnings fire when a parameter value, or the presence of a parameter, is unsafe for your detected hardware.
- **Satisfy the system dependencies.** The panel lists each missing host dependency (docker, CUDA toolkit, ffmpeg, hf CLI, ...) with its purpose, a copy/paste install string for your OS, and an optional one-click **Run** (sudo). The **Get** button stays disabled until every dependency reports satisfied.
- **Get.** With the dependencies satisfied, `Get` syncs the engine's source: it clones the engine's git repo (or the **Engine Fork** you provided) into the **Engine Directory** override, or with no override into the engine default checkout home `~/.cache/dsh/infer/<engine>` (one checkout per engine, derived at run time and never persisted, never inside a model directory). An existing checkout with local changes aborts with an alert in **Logs**; a clean one fetches the listed fork (added as its own remote) and rebases onto the upstream branch. It then runs the system dependencies and the engine's build steps. Every line streams into the **Logs** section as it lands. `Launch` stays disabled while a Get runs and re-enables when the build finishes, errors, or falls silent for 2 minutes.
- **Launch / Stop.** `Launch` deploys the engine (builds the checkout, or pulls the image in docker mode), downloads the model, starts it, and polls its health endpoint. `Stop` shuts it down.
- **Register / Remove.** `Register` publishes the confirmed-working engine to DSH as a model (optionally as the agent default model) through the settings service, so the change is revision-tracked and undoable. `Remove` pulls the entry back.

When a parameter can be set both as a CLI argument and as a write to the engine's config file, the plugin prefers the CLI argument. The CLI arg is consumed for that launch only, so it leaves the on-disk config file (and any customization you made by hand in it) untouched where possible.

All values persist to `~/.dsh/local-infer/config.json`; the browser never sees a value it did not store.

A **Get** or **Launch** that must run `sudo` first checks whether sudo credentials are cached. When they are not, both Launch buttons read **Sudo needed** (painted as a warning) and the line `Check your CLI for a sudo prompt` appears in the **Logs** section and the run's log file: the password prompt lands on the terminal that launched the harness, not in the browser. Type the password there. Without one within 60 seconds the run is killed and fails through the normal error path, and the buttons switch to **Logs**.

## Orchestrator package

Local models often struggle with agentic workflows and can't "one-shot" prompts without assistance. The included **Orchestrator** package gives your model a default prompt that enables that capability.

- **Enable it** on the DeepSeek Harness **Plugins** page: open this plugin's entry and flip the **Orchestrator** component toggle (the component ships disabled). After first enabling the component, restart the host so it loads.
- **Edit the prompt** on the **Orchestrator** card that then appears: change the **Orchestrator Prompt** field and press **Save**. The default text ships in the plugin's `prompt.md`; clear the field and save to restore it.
- **Choose where plan files land.** The card's **Default for storing orchestration markdown artifacts** drop-down has three choices: **In Repo** (as portable markdown files with docs commits), **In Temp** (`/tmp` files that do not persist), or **In Override** (a dedicated directory you set in the **Orchestration Directory Override** field). In Repo is more portable and resumable; In Temp adds less clutter but is difficult to port or resume. If Override is selected while the field is empty, the temp directory is used instead.
- **Pick a mode for one chat.** While the component is enabled, each chat composer carries a drop-down beside the permission control with **None**, **In Repo**, **In Temp**, and **In Override**; its accessible name begins with `Orchestrator mode for this chat` and its trigger shows the mode that chat actually runs. A pick replaces the configured default for that chat alone, from the turn submitted after it onward, and is remembered per chat, so a restart leaves every chat showing its own pick. A chat that never picked shows the card's setting, and its tooltip marks the value as coming "from the plug-in settings"; no chat inherits another's pick. The three directory modes change only which directory that chat's prompt names, **None** leaves that chat with no Orchestrator instructions at all (the trigger dims to say so), and the tooltip names the directory the artifacts go to. In a narrow composer the control collapses to its glyph and caret, the way the permission control does.
- **It injects while enabled.** With the component enabled, the saved prompt is part of the primary (top-level) agent's system prompt for new requests. Sub-agents do not receive it, and one chat's pick never changes that: a sub-agent assembly gets no Orchestrator prompt whatever that chat is set to. A Save reaches the next request; no restart is needed after Save.
- **The prompt follows the setting.** While injecting the prompt, the package expands two tokens: `{{orchestration-dir}}` (the directory the drop-down resolves to) and `{{orchestration-commit-rule}}` (the version-control sentence for the chosen mode). The card lists them under `Supported tokens`. The other `{{...}}` templates are the agent's own substitutions, so one shipped prompt works in every mode.

The saved prompt and the directory setting persist together to `~/.dsh/local-infer/orchestrator.json`, beside the engine config. The per-chat picks persist beside that to `~/.dsh/local-infer/orchestrator-sessions.json`.

## Supported Platforms

### Operating systems

| OS                           | State     | Notes                                                                                                               |
|------------------------------|-----------|---------------------------------------------------------------------------------------------------------------------|
| Linux (Debian/Ubuntu, `apt`) | Supported | Install blocks mirror the working NInfer launcher: the CUDA keyring sequence plus the compile toolchain.            |
| Linux (Arch, `pacman`)       | Supported | `pacman` blocks plus the `/opt/cuda` export lines.                                                                  |
| Linux (Fedora, `dnf`)        | Untested  | Command set present, flagged untested on a live host.                                                               |
| macOS (`brew`)               | Partial   | CPU/docker path (llama.cpp). No NVIDIA Container Toolkit on macOS, so the CUDA engines' docker path is unavailable. |
| Windows (WSL2)               | Untested  | WSL2 is detected and the dflash2 pin-memory rule fires; the command set is flagged untested.                        |
| Windows                      | Partial   | Code paths are only partially written; further development needed.                                                  |

### Engines

| Engine            | Docker        | Local build        | State                                                                        |
|-------------------|---------------|--------------------|------------------------------------------------------------------------------|
| NInfer            | Yes           | Yes (cmake + CUDA) | The reference engine. Measured VRAM models for the Qwen 27B/35B artifacts.   |
| Hyper-Qwen (vLLM) | Yes (compose) | No                 | `.env`-driven docker-compose profiles.                                       |
| vLLM              | No            | No                 | Work-in-progress.                                                            |
| llama.cpp         | Yes           | Yes                | Specified, not verified until the binary is available.                       |
| Infernix          | No            | Yes (cmake + CUDA) | C++/CUDA fork of NInfer tuned for Qwen models on a single RTX 50-series GPU. Local build only. |
| Strata            | Yes           | No                 | Placeholder engine; its parameter surface is empty until the flag set lands. |
| Basalt            | No            | Yes (cmake + CUDA) | Blackwell-only C++/CUDA engine for the `.basalt` packs (SM 120, SM 121 on Arm64). See [Basalt](#basalt). |

Runtime requirements: DSH `^0.4.0-rc.1` (as shipped in `engines.dsh`), Node `^24.22.3 || >=26.13.1`, pnpm 12.11.2 (pinned by `mise.toml`), and the `@deepseek-ai/cordis >= 4.3.0` peer dependency.

### Basalt

[Basalt](https://github.com/jesdga95/basalt) is a C++/CUDA engine that serves `.basalt` model packs. One pack is one file: the weights, tokenizer, chat template, drafter, and vision projector all ride inside it, and the plugin downloads exactly one file per model. Upstream's platforms are Linux x64, Windows x64, and Arm64 hosts with the integrated Blackwell GPU (Linux on the DGX Spark, Windows on Arm on the RTX Spark laptops); there is no Apple route, so macOS gets no Basalt support. The engine is Blackwell-only: it needs an NVIDIA GPU with compute capability SM 120 (x86-64 machines) or SM 121 (the Arm64 integrated GPU, such as the DGX Spark's), and the card's hardware check errors on any other GPU before the engine is asked to start. Serving also needs Python 3.12 or newer: below that upstream's server stops at start, and the Basalt row in the dependencies panel probes for that floor.

**Models.** The Model dropdown offers the twelve published `.basalt` packs, each downloaded from its Hugging Face repo:

| Model              | Pack repo (Hugging Face)                      | Pack file |
| ------------------ | --------------------------------------------- | -------------------------------------------------- |
| Qwen3.8-Flash-Next | `jesdga/Qwen3.8-Flash-Next-Basalt`            | `Qwen3.8-FN-NVFP4-DQ6_K.basalt`                    |
| DeepSeek-V4.1-Flash| `jesdga/DeepSeek-V4.1-Flash-1017-Basalt`      | `DeepSeek-V4.1-Flash-1017-UD-IQ1_M.basalt`         |
| Qwen3.8-27B        | `jesdga/Qwen3.8-27B-Basalt`                   | `Qwen3.8-27B-QUASAR-NVFP4.basalt`                  |
| Qwen4-35B-A3B      | `jesdga/Qwen4-35B-A3B-Basalt`                 | `Qwen4-35B-A3B-NVFP4.basalt`                       |
| Qwen3.6-35B-A3B    | `jesdga/Qwen3.6-35B-A3B-Basalt`               | `Qwen3.6-35B-A3B-NVFP4.basalt`                     |
| Hy4-flash          | `jesdga/Hy4-flash-Basalt`                     | `Hy4-flash-NVFP4.basalt`                           |
| Inkling-2-Mini     | `jesdga/Inkling-2-Mini-Basalt`                | `Inkling-2-Mini-NVFP4-MX8.basalt`                  |
| ERNIE-5.5-Flash    | `florian862-art/ERNIE-5.5-Flash-Preview-Basalt` | `ERNIE-5.5-Flash-Preview-MXFP4.basalt`           |
| Gemma 4 26B A4B    | `jesdga/Gemma-4-Basalt`                       | `Gemma-4-26B-A4B-it-NVFP4-F8.basalt`              |
| Gemma 4 31B        | `jesdga/Gemma-4-Basalt`                       | `Gemma-4-31B-it-NVFP4-F8.basalt`                  |
| Gemma 4 12B        | `jesdga/Gemma-4-Basalt`                       | `Gemma-4-12B-it-F8.basalt`                        |
| Muse Glimmer 1.5   | `jesdga/Muse-Glimmer-1.5-Basalt`              | `Muse-Glimmer-1.5-30B-NVFP4.basalt`               |

The drafter is a section inside the same `.basalt` file (MTP, DSpark, DFlash, DFly2, or the Gemma 4 assistant drafter), so there is no separate drafter download; the card's **Speculation** field is the only drafter control, and each pack carries its own default window.

**GLM-5.3-Flash.** The engine also compiles the GLM-5.3-Flash architecture (`glm5next`), but upstream publishes no `.basalt` pack for it, so it has no dropdown row. Convert one from Unsloth's GGUF shards with upstream's `tools/convert/convert.py`, then point the card's **Model path** field at the resulting file; it serves under the file's basename.

**Video input.** The card's **Video input** toggle lets a message name a video. Upstream has no video switch: video rides vision plus FFmpeg, and the toggle lets the card add the **Video token budget** (`video-max-tokens`) to the model entry, and the key reaches the file only when you set a budget, so an untouched card leaves the pack's own video budget in force (upstream: the model's own budget, 12,288 image tokens for Qwen4-35B-A3B, else 8192). A working video run needs vision on, the FFmpeg runtime libraries (release 6 to 9; Basalt links and ships no FFmpeg code of its own), and a model that reads video: Qwen3.8-Flash-Next, Qwen3.8-27B, Qwen4-35B-A3B, Qwen3.6-35B-A3B, and Muse Glimmer 1.5. Upstream's `running.md` names the first three and leaves Qwen3.6-35B-A3B out of both its lists; the plugin follows the machine-readable `docs/models/models.json`, per the `docs/basalt-api-gap.md` section 12 ruling. Muse Glimmer 1.5 reads video per its `docs/models/museglimmer.md` guide; its `docs/models/models.json` row still lags with text-only input. On Linux the dependencies panel installs the distribution's runtime packages (the apt block pins the Ubuntu 26.04 generation; older releases need the line edited to their package names). On Windows the panel's row is probe-only: no winget package provably places the DLLs where the engine loads them, so you unpack a shared FFmpeg build (from gyan.dev or BtbN) beside `basalt.exe` or into a directory on `PATH`.

**Build.** The build steps pass upstream's required configure option; a configure without it stops:

```
cmake -S <checkout> -B <checkout>/build -DCMAKE_BUILD_TYPE=Release -DBASALT_MODELS=all && cmake --build <checkout>/build -j
```

On Windows the same configure runs inside the MSVC developer shell with the Ninja generator (the shipped step calls `vcvars64.bat`). `all` builds every model architecture, the safe default: a build that leaves a model out refuses that pack's file at load. It is also the slowest build, and DeepSeek-V4.1-Flash is most of its time. When the machine will only run some of the packs, edit the card's build command to name those architecture ids instead, quoting the semicolon list (for example `-DBASALT_MODELS="qwen4exp;gemma4"`). The ids: `qwen4exp` Qwen3.8-Flash-Next and Qwen4-35B-A3B, `deepseek41` DeepSeek-V4.1-Flash, `qwen35` Qwen3.8-27B, `qwen35moe` Qwen3.6-35B-A3B, `hy4flash` Hy4-flash, `inkling2` Inkling-2-Mini, `ernie55` ERNIE-5.5-Flash, `gemma4` all three Gemma 4 sizes, `museglimmer` Muse Glimmer 1.5, and `glm5next` GLM-5.3-Flash.

## Hardware guide

What each common machine gets you in practice. Capability impressions are sourced from [r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/) user threads. "Shared" means unified memory (the model and the OS share the pool).

| Hardware                        | Memory          | What you get                                                                                                                                                                  |
| ------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NVIDIA RTX 5090                 | 32 GB VRAM      | Reliably fits model weights up to 23 GB with 240k+ context and vision. Handles complex coding and vision tasks, but needs special tooling for very long or complex tasks.     |
| NVIDIA RTX 4090                 | 24 GB VRAM      | The community workhorse. 30B-class models fit at Q4 and drive coding agents; 70B needs slow CPU offload. Best speed-per-dollar single card.                                   |
| NVIDIA RTX 3090                 | 24 GB VRAM      | The used-card value king. Same 24 GB as a 4090 but an older generation: 32B at Q4 with modest context, no FP8. A single card is limiting; the common advice is to pair two.   |
| NVIDIA RTX PRO 6000             | 96 GB VRAM      | Near-frontier dense models (70B–80B) fit fully in memory with long context, and 32B models can even be fine-tuned (LoRA, full FT). The prosumer ceiling.                      |
| NVIDIA RTX PRO 5500             | 84 GB VRAM      | The rack-oriented 84 GB tier: 70B-class models with headroom, close to the PRO 6000 at a lower price point.                                                                   |
| NVIDIA Tesla V100               | 32 GB VRAM      | Cheap used HBM2 server card. 30B-class at Q4/Q8 at respectable speed (bandwidth is what matters for inference); no FP8, power-hungry. A budget homelab pick.                  |
| NVIDIA Tesla V100               | 16 GB VRAM      | The budget entry. 13B–14B at Q8, or 30B with offload. NVLink pairs double the capacity. Slow by modern standards, surprisingly solid for inference.                           |
| NVIDIA RTX 5090 Laptop          | 24 GB VRAM      | The mobile 4090. 32B at Q4 just fits; realistically ~17B at Q4 once you subtract context.                                                                                     |
| NVIDIA RTX 4090 Laptop          | 16 GB VRAM      | The GPU is overkill for LLMs and the VRAM is underkill: 8B–14B at Q4/Q5 with small context.                                                                                   |
| NVIDIA GB10 (DGX Spark)         | 128 GB shared   | The desktop AI dev box. A 35B MoE runs at ~100 tok/s; 120B+ MoE fits but is slow. Capacity over speed.                                                                        |
| NVIDIA GB10 (DGX Spark)         | 64 GB shared    | Half the pool: 32B–35B MoE with context; 70B is tight.                                                                                                                        |
| NVIDIA RTX N1X                  | 128 GB shared   | The next-generation GB10-class laptop: DGX Spark-class capacity in a laptop. Very new, little real-world data.                                                                |
| NVIDIA RTX N1X                  | 64 GB shared    | The 64 GB tier: 32B-class with context.                                                                                                                                       |
| Apple M4 Ultra                  | 256 GB shared   | The capacity king. 200B+ MoE and 70B at 128K context fit; expect ~5 tok/s on 70B. Slow per token, unmatched capacity.                                                         |
| Apple M4 Ultra                  | 128 GB shared   | 70B–120B-class fits with room; ~5 tok/s. Great for capacity, slow for speed.                                                                                                  |
| AMD Radeon AI PRO R9700         | 32 GB VRAM      | AMD's 32 GB Vulkan card. 32B at Q8 around $1,300, good value; the `radv` driver is not a conformant Vulkan implementation.                                                    |
| AMD Ryzen AI Max+ PRO 495       | 160 GB shared   | The UMA monster. 120B+ MoE fits and coding agents run well (Qwen3-Coder-class models are tuned for UMA); $7k+ systems, slower than a discrete GPU.                            |
| 2x NVIDIA RTX 3090              | 48 GB VRAM      | The community's "minimum for a usable local LLM": 70B at Q4/Q5.                                                                                                               |
| 2x NVIDIA RTX 4090              | 48 GB VRAM      | 70B at Q4 with context; exllama2 quantizations run fast.                                                                                                                      |
| 2x NVIDIA RTX 5090              | 64 GB VRAM      | 120B MoE (GPT-OSS-120B) with 128k context at ~10 tok/s with offload.                                                                                                          |
| 2x NVIDIA Tesla V100 (NVLink)   | 64 GB VRAM      | The budget 64 GB: 70B at lower quant with NVLink bandwidth; older arch, no FP8.                                                                                               |
