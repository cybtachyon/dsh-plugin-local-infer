# dsh-plugin-local-infer

<img src="https://raw.githubusercontent.com/cybtachyon/dsh-plugin-local-infer/refs/heads/main/icon.svg" alt="插件图标：四个模型提供商圆形裁切成一个整圆" width="72" height="72">

[English](../../README.md)

> 本中文翻译由 Qwen3.8-27B 生成。欢迎提交 Pull Request 改进翻译。

> 面向那些希望从特定硬件中获得比 Unsloth 开箱即用更高性能的用户。

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](https://github.com/cybtachyon/dsh-plugin-local-infer/blob/main/LICENSE)
[![DSH 0.4.0-rc.1](https://img.shields.io/badge/DSH-0.4.0--rc.1-blue)](https://www.npmjs.com/package/@deepseek-ai/dsh)
[![Type: DSH Plugin](https://img.shields.io/badge/Type-DSH%20Plugin-8A2BE2)](https://github.com/topics/dsh-plugin)

一个 DeepSeek Harness 插件，用于管理本地推理引擎：

- llama.cpp
- NInfer
- Hyper-Qwen (vLLM)
- Infernix
- Strata
- Basalt
- ...更多即将推出。

![插件截图](https://raw.githubusercontent.com/cybtachyon/dsh-plugin-local-infer/refs/heads/main/docs/screenshot-20261014.png)

选择一个模型和引擎，调节参数，实时观察 **VRAM 估算** 仪表，当某个值（或参数本身）对检测到的硬件不安全时立即看到 **硬件警告**，随后该插件会管理每个引擎的 **构建、部署和健康检查**，并在确认其正常工作后 **自动将其注册为 DSH 模型**。无需手动编辑易出错的 yaml 或启动器。

## 安装

命令行：

```bash
# 最新 NPM 包。
dsh plugin --profile web add dsh-plugin-local-infer
```

```bash
# 从源码。
dsh plugin --profile web add https://github.com/cybtachyon/dsh-plugin-local-infer
```

从本地检出安装时，请先运行 `pnpm build`：它会对工作区做类型检查（`tsc -b`），随后用 esbuild 产出 `dsh/client.js` 浏览器卡片产物（`node scripts/build-client.mjs`）。

Web UI：点击 **插件** → **添加插件** → 粘贴 `dsh-plugin-local-infer`。

或从 DSH 插件市场添加。

## 使用插件

**引擎设置** 卡片挂载在插件页面。

- **选择引擎和模型**，然后调节参数。每个字段根据其类型渲染：复选框、下拉框、滑块、文本、目录选择器，以及一个聊天模板组合框（已知模板加上自由文本）。
- **观察 VRAM 估算仪表。** 当你调整值时，它根据你的显卡对权重、KV 缓存、开销和工作区进行估算，并显示判定结果（`fits` / `tight` / `over`）以及能容纳的最大上下文。
- **阅读警告。** 当某个参数值，或某个参数的存在，对你的检测到的硬件不安全时，红色横幅和内联字段警告会触发。
- **满足系统依赖项。** 面板列出每个缺失的主机依赖项（docker、CUDA toolkit、ffmpeg、hf CLI、...），并附有其用途、针对你操作系统的复制粘贴安装字符串，以及可选的一键 **运行**（sudo）。**获取** 按钮在所有依赖项报告满足之前保持禁用状态。
- **获取。** 依赖项满足后，`获取` 会同步引擎源码：将引擎的 git 仓库（或你提供的 **引擎 Fork**）克隆到 **引擎目录** 覆盖项中；未覆盖时落在引擎默认检出目录 `~/.cache/dsh/infer/<engine>`（每个引擎一个检出，在运行时派生、从不持久保存，且绝不会位于模型目录内）。存在本地改动的已有检出会在 **日志** 中发出警告并中止；干净的检出会拉取所列的 fork（作为独立远程添加）并向上游分支 rebase。随后它会运行系统依赖项和引擎的构建步骤，每一行输出都会实时流入 **日志** 区。获取运行期间 `启动` 保持禁用，并在构建完成、出错或 2 分钟无输出时重新启用。
- **启动 / 停止。** `启动` 部署引擎（构建检出，或在 docker 模式下拉取镜像）、下载模型、启动它，并轮询其健康端点。`停止` 将其关闭。
- **注册 / 移除。** `注册` 通过设置服务将确认工作正常的引擎作为模型发布到 DSH（可选地作为代理默认模型），因此该变更可被修订跟踪并可撤销。`移除` 将该条目拉回。

当某个参数既可以作为 CLI 参数设置，又可以写入引擎配置文件时，插件优先使用 CLI 参数。CLI 参数仅在本次启动时生效，因此在可能的情况下，它不会改动磁盘上的配置文件（以及你在其中手动做的任何自定义）。

所有值都持久化到 `~/.dsh/local-infer/config.json`；浏览器永远不会看到它未存储的值。

若 **获取** 或 **启动** 需要先执行 `sudo`，插件会先检查 sudo 凭据是否已缓存。未缓存时，获取与启动两个按钮都显示 **Sudo needed**（以警告色绘制），同时 **日志** 区与该次运行的日志文件会出现这一行：`Check your CLI for a sudo prompt`。密码提示落在启动 harness 的那个终端，而不是浏览器里，请在该终端输入密码。60 秒内没有输入，该次运行会被终止并按常规错误路径失败，按钮切换为 **日志**。

## 编排器包

本地模型往往难以胜任 agentic 工作流，没有辅助就无法"一次成型"（one-shot）地完成提示词任务。内置的**编排器（Orchestrator）**包为你的模型提供一个默认提示词，使其具备这项能力。

- **启用：** 在 DeepSeek Harness 的**插件**页面打开本插件的条目，切换 **Orchestrator** 组件的开关（该组件随包默认禁用）。首次启用组件后，需重启主机以加载它。
- **编辑提示词：** 在随后出现的 **Orchestrator**（编排器）卡片上，修改**编排器提示词**字段并点击**保存**。默认文本随插件的 `prompt.md` 一并发布；清空该字段并保存即可恢复默认文本。
- **选择计划文件的存放位置。** 卡片上的 **Default for storing orchestration markdown artifacts**（编排 markdown 产物的默认存放位置）下拉框提供三个选项：**In Repo**（以可移植的 markdown 文件存放在仓库内，并随文档提交）、**In Temp**（存放在 `/tmp` 下、不会持久保存的文件），或 **In Override**（在 **Orchestration Directory Override**（编排目录覆盖项）字段中指定的专用目录）。In Repo 更易于移植和恢复；In Temp 更整洁，但难以移植或恢复。若选择了 Override 而字段为空，则改用临时目录。
- **为单个聊天选择模式。** 组件启用期间，每个聊天输入框都会在权限控件旁提供一个下拉框，选项为 **无**、**仓库内**、**临时目录** 和 **覆盖目录**；其无障碍名称以 `此聊天的编排器模式` 开头，触发按钮显示该聊天实际运行的模式。所选模式仅对该聊天生效，从其后提交的第一次请求起替代已配置的默认值，并按聊天分别保存，因此重启后每个聊天仍显示各自的模式。从未做过选择的聊天显示卡片上的设置，其工具提示把该值标注为 "(来自插件设置)"；任何聊天都不会继承其他聊天的选择。三个目录模式只改变该聊天的提示词所指向的目录，**无** 则该聊天完全不获得编排器指令（触发按钮变暗以示区分），工具提示会列出产物保存的目录。在较窄的输入框中，该控件收缩为仅显示图标与箭头，与权限控件一致。
- **启用期间注入。** 组件启用后，保存的提示词会作为顶层代理系统提示词的一部分用于新请求。子代理不会收到该提示词，某个聊天的选择也不会改变这一点：无论该聊天设置为何，子代理的提示词组装都不会获得编排器提示词。保存后即对下一个请求生效，保存后无需重启。
- **提示词跟随设置。** 注入提示词期间，包会展开两个令牌：`{{orchestration-dir}}`（下拉框解析出的目录）和 `{{orchestration-commit-rule}}`（所选模式对应的版本控制语句）。卡片在 `Supported tokens` 一行列出这两个令牌。其余 `{{...}}` 模板是代理自身的替换项，因此同一份提示词文本适用于所有模式。

保存的提示词与该目录设置一同持久化到 `~/.dsh/local-infer/orchestrator.json`，与引擎配置同目录。各聊天的选择保存在同目录的 `~/.dsh/local-infer/orchestrator-sessions.json`。

## 支持的平台

### 操作系统

| 操作系统                     | 状态     | 说明                                                                                                      |
| ---------------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| Linux (Debian/Ubuntu, `apt`) | 已支持   | 安装块镜像可用的 NInfer 启动器：CUDA keyring 序列加上编译工具链。                                         |
| Linux (Arch, `pacman`)       | 已支持   | `pacman` 块加上 `/opt/cuda` 导出行。                                                                      |
| Linux (Fedora, `dnf`)        | 未测试   | 命令集已存在，在实时主机上标记为未测试。                                                                  |
| macOS (`brew`)               | 部分支持 | CPU/docker 路径（llama.cpp）。macOS 上没有 NVIDIA Container Toolkit，因此 CUDA 引擎的 docker 路径不可用。 |
| Windows (WSL2)               | 未测试   | WSL2 被检测，dflash2 固定内存规则触发；命令集标记为未测试。                                               |
| Windows                      | 部分支持 | 代码路径仅部分编写；需要进一步开发。                                                                      |

### 引擎

| 引擎              | Docker       | 本地构建          | 状态                                               |
| ----------------- | ------------ | ----------------- | -------------------------------------------------- |
| NInfer            | 是           | 是 (cmake + CUDA) | 参考引擎。针对 Qwen 27B/35B 制品的实测 VRAM 模型。 |
| Hyper-Qwen (vLLM) | 是 (compose) | 否                | 由 `.env` 驱动的 docker-compose 配置。             |
| vLLM              | 否           | 否                | 进行中。                                           |
| llama.cpp         | 是           | 是                | 已指定，在二进制可用之前未验证。                   |
| Infernix          | 否           | 是 (cmake + CUDA)  | NInfer 的 C++/CUDA 分支，针对单张 RTX 50 系 GPU 的 Qwen 模型调优；仅本地构建。 |
| Strata            | 是           | 否                | 占位符引擎；在其标志集落地之前，其参数表面为空。   |
| Basalt            | 否           | 是 (cmake + CUDA)  | 仅限 Blackwell 的 C++/CUDA 引擎，服务于 `.basalt` 制品包（SM 120，Arm64 上的 SM 121）。参见 [Basalt](#basalt)。 |

运行时要求：DSH `^0.4.0-rc.1`（见 `engines.dsh`）、Node `^24.22.3 || >=26.13.1`、pnpm 12.11.2（由 `mise.toml` 固定），以及 `@deepseek-ai/cordis >= 4.3.0` 同级依赖。

### Basalt

[Basalt](https://github.com/jesdga95/basalt) 是一个服务于 `.basalt` 模型制品包的 C++/CUDA 引擎。一个制品包就是一个文件：权重、分词器、聊天模板、草稿模型（drafter）与视觉投影器全部包含在其中，插件为每个模型恰好下载一个文件。上游的平台是 Linux x64、Windows x64，以及配备集成 Blackwell GPU 的 Arm64 主机（DGX Spark 上的 Linux，RTX Spark 笔记本上的 Windows on Arm）；不存在 Apple 路径，因此 macOS 没有 Basalt 支持。该引擎仅限 Blackwell：它需要计算能力为 SM 120（x86-64 机器）或 SM 121（Arm64 集成 GPU，例如 DGX Spark 的那颗）的 NVIDIA GPU，任何其他 GPU 都会在引擎被要求启动之前就在硬件检查处报错。服务本身还需要 Python 3.12 或更新版本：低于该版本上游的服务器会在启动时停止，依赖面板中的 Basalt 行会探测这个下限。

**模型。** Model 下拉框提供 12 个已发布的 `.basalt` 制品包，每个都从其 Hugging Face 仓库下载：

| 模型               | 制品包仓库（Hugging Face）                    | 制品包文件 |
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

草稿模型是同一个 `.basalt` 文件内的一个区段（MTP、DSpark、DFlash、DFly2，或 Gemma 4 的 assistant drafter），因此不存在单独的草稿模型下载；卡片上的 **Speculation** 字段是唯一的草稿模型控制项，每个制品包自带其默认的推测窗口。

**GLM-5.3-Flash。** 引擎同样会编译 GLM-5.3-Flash 架构（`glm5next`），但上游没有为它发布 `.basalt` 制品包，所以它没有下拉行。可以用上游的 `tools/convert/convert.py` 从 Unsloth 的 GGUF 分片转换一个，然后把卡片上的 **Model path** 字段指向得到的文件；它以文件的基本名称对外服务。

**视频输入。** 卡片上的 **Video input** 开关允许在消息中指定视频。上游没有视频开关：视频依赖 vision 加上 FFmpeg；该开关允许卡片把 **Video token budget**（`video-max-tokens`）加入模型条目，而只有在设置了预算时该键才会写入文件，因此未作改动的卡片让制品包自身的视频预算生效（上游：模型自身的视频预算，Qwen4-35B-A3B 为 12,288 个图像 token，其余为 8192）。一次可用的视频运行需要 vision 开启、FFmpeg 运行时库（6 到 9 版；Basalt 自身既不链接也不打包任何 FFmpeg 代码），以及一个能读取视频的模型：Qwen3.8-Flash-Next、Qwen3.8-27B、Qwen4-35B-A3B、Qwen3.6-35B-A3B 与 Muse Glimmer 1.5。上游的 `running.md` 只点名前三个，并把 Qwen3.6-35B-A3B 从两份清单中都略去；插件遵循机器可读的 `docs/models/models.json`，依据 `docs/basalt-api-gap.md` 第 12 节的裁定。Muse Glimmer 1.5 依据其 `docs/models/museglimmer.md` 指南读取视频；它的 `docs/models/models.json` 行仍滞后，写作仅文本输入。在 Linux 上，依赖面板安装发行版的运行时包（apt 块锁定的是 Ubuntu 26.04 一代的包名；更旧的发行版需要把该行改成自己的包名）。在 Windows 上该行只做探测：没有能证明可把 DLL 放到引擎加载位置的 winget 包，因此需要把共享的 FFmpeg 构建（来自 gyan.dev 或 BtbN）解包到 `basalt.exe` 旁边，或 `PATH` 上的目录里。

**构建。** 构建步骤会传入上游必需的 configure 选项；不带它的 configure 会停止：

```
cmake -S <checkout> -B <checkout>/build -DCMAKE_BUILD_TYPE=Release -DBASALT_MODELS=all && cmake --build <checkout>/build -j
```

在 Windows 上，同一个 configure 在 MSVC 开发者 shell 内以 Ninja 生成器运行（随包的步骤调用 `vcvars64.bat`）。`all` 会构建全部模型架构，这是安全的默认值：漏掉某个模型的构建会在加载该制品包文件时拒绝它。它也是最慢的构建，而 DeepSeek-V4.1-Flash 占据其中大部分时间。当这台机器只会运行部分制品包时，编辑卡片上的构建命令以列出这些架构 id，并为分号分隔的列表加引号（例如 `-DBASALT_MODELS="qwen4exp;gemma4"`）。这些 id：`qwen4exp` Qwen3.8-Flash-Next 与 Qwen4-35B-A3B，`deepseek41` DeepSeek-V4.1-Flash，`qwen35` Qwen3.8-27B，`qwen35moe` Qwen3.6-35B-A3B，`hy4flash` Hy4-flash，`inkling2` Inkling-2-Mini，`ernie55` ERNIE-5.5-Flash，`gemma4` 全部三种 Gemma 4 尺寸，`museglimmer` Muse Glimmer 1.5，以及 `glm5next` GLM-5.3-Flash。

## 硬件指南

每台常见机器在实际中能为你带来什么。能力印象来源于 [r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/) 用户帖子。"共享" 指统一内存（模型和操作系统共享内存池）。

| 硬件                          | 内存        | 你能得到的                                                                                                                           |
| ----------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| NVIDIA RTX 5090               | 32 GB VRAM  | 可靠地容纳最多 23 GB 的模型权重，支持 240k+ 上下文和视觉。能处理复杂的编码和视觉任务，但需要特殊工具来处理非常长或复杂的任务。       |
| NVIDIA RTX 4090               | 24 GB VRAM  | 社区主力。Q4 量化下可容纳 30B 级模型并驱动编码代理；70B 需要缓慢的 CPU 卸载。性价比最高的单卡。                                      |
| NVIDIA RTX 3090               | 24 GB VRAM  | 二手卡的性价比之王。与 4090 相同的 24 GB，但属于较旧的世代：Q4 量化下 32B 及适度的上下文，不支持 FP8。单卡有限制；常见建议是配两张。 |
| NVIDIA RTX PRO 6000           | 96 GB VRAM  | 接近前沿的稠密模型（70B–80B）可完全装入内存并支持长上下文，32B 模型甚至可以进行微调（LoRA、全量 FT）。消费级上限。                   |
| NVIDIA RTX PRO 5500           | 84 GB VRAM  | 面向机架的 84 GB 级别：70B 级模型有余量，价格更低且接近 PRO 6000。                                                                   |
| NVIDIA Tesla V100             | 32 GB VRAM  | 便宜的二手 HBM2 服务器卡。Q4/Q8 量化下 30B 级模型，速度可观（带宽对推理而言才是关键）；不支持 FP8，功耗高。预算型家庭实验室之选。    |
| NVIDIA Tesla V100             | 16 GB VRAM  | 预算入门。Q8 量化下 13B–14B，或带卸载的 30B。NVLink 双卡翻倍容量。以现代标准来看较慢，但对推理而言出乎意料地扎实。                   |
| NVIDIA RTX 5090 Laptop        | 24 GB VRAM  | 移动端 4090。Q4 量化下 32B 勉强容纳；扣除上下文后现实上约为 Q4 的 ~17B。                                                             |
| NVIDIA RTX 4090 Laptop        | 16 GB VRAM  | GPU 对 LLM 而言过剩，而 VRAM 却不足：Q4/Q5 量化下 8B–14B，上下文较小。                                                               |
| NVIDIA GB10 (DGX Spark)       | 128 GB 共享 | 桌面 AI 开发机。35B MoE 以 ~100 tok/s 运行；120B+ MoE 可容纳但较慢。容量优先于速度。                                                 |
| NVIDIA GB10 (DGX Spark)       | 64 GB 共享  | 一半内存池：带上下文的 32B–35B MoE；70B 较为紧张。                                                                                   |
| NVIDIA RTX N1X                | 128 GB 共享 | 下一代 GB10 级笔记本：笔记本中的 DGX Spark 级容量。非常新，几乎没有真实世界数据。                                                    |
| NVIDIA RTX N1X                | 64 GB 共享  | 64 GB 级别：带上下文的 32B 级。                                                                                                      |
| Apple M4 Ultra                | 256 GB 共享 | 容量之王。200B+ MoE 和 128K 上下文的 70B 均可容纳；70B 预期 ~5 tok/s。单 token 较慢，容量无出其右。                                  |
| Apple M4 Ultra                | 128 GB 共享 | 70B–120B 级可容纳且有余量；~5 tok/s。容量出色，速度较慢。                                                                            |
| AMD Radeon AI PRO R9700       | 32 GB VRAM  | AMD 的 32 GB Vulkan 卡。Q8 量化下 32B 约 $1,300，性价比较高；`radv` 驱动并非符合规范的 Vulkan 实现。                                 |
| AMD Ryzen AI Max+ PRO 495     | 160 GB 共享 | UMA 怪兽。120B+ MoE 可容纳，编码代理运行良好（Qwen3-Coder 级模型针对 UMA 调优）；$7k+ 系统，速度慢于独立 GPU。                       |
| 2x NVIDIA RTX 3090            | 48 GB VRAM  | 社区的"可用作本地 LLM 的最低配置"：Q4/Q5 量化下的 70B。                                                                              |
| 2x NVIDIA RTX 4090            | 48 GB VRAM  | 带上下文的 Q4 量化 70B；exllama2 量化运行快速。                                                                                      |
| 2x NVIDIA RTX 5090            | 64 GB VRAM  | 带卸载的 ~10 tok/s，支持 128k 上下文的 120B MoE（GPT-OSS-120B）。                                                                    |
| 2x NVIDIA Tesla V100 (NVLink) | 64 GB VRAM  | 预算型 64 GB：NVLink 带宽下低量化的 70B；较旧的架构，不支持 FP8。                                                                    |
