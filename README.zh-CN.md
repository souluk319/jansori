<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="256">

**先简短聊一聊，再交给编码智能体一个它们真能做完的项目。**

一套面向 **Claude Code** 和 **Codex** 的 LLM harness 搭建工具。Jansori 在一次对话里把项目搭好，挑出需要的工具而不重复堆叠，并教会你的智能体用你已经付费的 CLI 生成图片、视频和旁白。对于已经在进行中的项目，它会审查智能体的配置并重新设计。

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#安装)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#在-codex-中安装)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · **简体中文**

[功能](#功能) · [安装](#安装) · [工作原理](#工作原理) · [生成的内容](#生成的内容) · [编排](#编排模式) · [重构](#重构现有项目) · [命令](#命令) · [路线图](#路线图)

<a href="docs/jansori_reel_en.mp4"><img src="docs/jansori_reel_en.gif" alt="Jansori in 15 seconds" width="800"></a>

</div>

## 为什么做它

编码智能体的表现取决于你给它的上下文。同样三个问题总是反复出现：

- **智能体靠猜。** 新项目从一个空文件夹和一行提示词开始，于是智能体去猜你的技术栈、你的喜好和“完成”是什么意思，而你接下来一个小时都在纠正它。
- **工具越堆越多。** 每天都有新的技能和插件出现，很多做的是同一件事。从社交媒体上装几个，智能体每次会话都要背着重复的工具和多余的上下文。
- **每次都要重新解释。** 智能体不知道怎么用你的订阅让 grok 出图、让 codex 生成旁白、让 Gemini 审片，所以每次会话你都得再教一遍。

Jansori（“잔소리”，韩语里指让你不跑偏的唠叨）在写任何代码之前，用一次对话解决这三个问题。

## 功能

| | 部分 | 你会得到 |
| --- | --- | --- |
| 1 | **搭建访谈** | 你的工作方式、目标和喜好，对照你的电脑做一次如实的现实检查，以及两个智能体都会读的项目骨架。 |
| 2 | **技能调研** | 你已经有什么，这个项目还缺什么，一件事只用一个工具，没有你的同意不装任何东西。 |
| 3 | **编排**（可选） | 把媒体任务分派给你已登录的 codex、agy 和 grok CLI，并把准确的调用方式写进项目。 |
| 4 | **重构**（现有项目） | 审查你现有的智能体配置，给出更干净的重新设计，只在新分支上应用你同意的改动。 |

四个部分贯穿着同样的习惯：

- **一次只问一个问题。** 网页和游戏会多问一轮喜好：你喜欢和讨厌的参考、氛围、视觉和手感、前五秒。
- **不当应声虫。** 它会（只读地）查看你的电脑，评估工作量，直说哪些能在本地跑、哪些需要 GPU、云端或付费 API、哪里会卡住你。然后提议一个更小的第一版。
- **写之前先给你看。** 你先看到文件夹树和工作流程，再做决定。
- **动你的环境之前先问。** 每一项都要你同意才安装，也从不禁用或删除任何东西：它提建议，命令由你来执行。
- **一套骨架，两个智能体。** 给 Codex 的 `AGENTS.md`，导入它的 Claude Code 用 `CLAUDE.md`，以及通过同一个真实文件夹共享的项目技能。

## 安装

```bash
claude plugin marketplace add souluk319/jansori
claude plugin install jansori@kugnus
```

> Jansori 在 Claude 官方插件市场的上架申请，因为编排功能里的多媒体生成和输出一直被驳回。为了上架而削减功能不在考虑范围内，所以请用上面两行命令，从这个个人插件市场（`kugnus`）单独安装。

在项目文件夹里打开 Claude Code，运行：

```text
/jansori:interview
```

### 在 Codex 中安装

```bash
codex plugin marketplace add souluk319/jansori
```

重启 ChatGPT 桌面应用，打开 Plugins Directory，选择 **Kugnus** 插件市场并安装 **Jansori**。

### 更新

```bash
claude plugin marketplace update kugnus
claude plugin update jansori@kugnus
```

之后重启 Claude Code。

### 잔소리쟁이 여자친구 模式（可选）

Jansori 附带一种可选的说话风格：一个关心你的女朋友，她的唠叨都是为你好：提交了吗？跑测试了吗？密钥放进 .env 了吗？备份了吗？她也会催你说话简短、把完成标准讲清楚、定好绝对不做的规则，你做完一件事时她会替你高兴。在你打开之前它是关闭的，而且只改变 Claude 说话的方式。编码工作、确认和安全检查都不变。说一句“正常说话”，这次会话剩下的部分就会恢复正常语气。仅限 Claude Code：Codex 插件无法附带说话风格。

打开（或在 `/config` 里选择 **Output style**）：

```text
/output-style jansori:gf
```

关闭：

```text
/output-style default
```

两者都会保存到这个项目的 `.claude/settings.local.json`。想在所有项目里使用，就在 `~/.claude/settings.json` 里设置 `"outputStyle": "jansori:gf"`。

## 工作原理

```mermaid
flowchart LR
    A["/jansori:interview"] --> B
    subgraph P1 [1 · 搭建访谈]
        B[工作方式] --> C[目标 → 1-5 个主题] --> D[喜好] --> E[现实检查<br/>电脑 · 规模 · 障碍] --> F[预设 + 工具]
    end
    subgraph P2 [2 · 技能调研]
        S[已安装 → 还需要<br/>一件事一个工具]
    end
    subgraph P3 [3 · 编排，可选]
        O[codex · agy · grok<br/>已登录？哪项任务给谁？]
    end
    F --> S --> O --> G{预览<br/>文件树 + 流程}
    G -- 是 --> H["scaffold<br/>写出骨架"] --> I["verify<br/>loop/verify.sh"]
    G -- 修改 --> F
```

**1. 搭建访谈**

1. **观察。** 悄悄识别技术栈和已有文件，然后用一行话确认，而不是一个个问。
2. **访谈。** 12–18 个简短问题（创意类工作 18–25 个）。回答保存在 `.jansori/answers.md`。
3. **现实检查。** 拿硬件和规模对照计划。限制写进 `AGENTS.md`，风险放到计划最前面，遇到障碍就把它作为计划的第一项。

**2. 技能调研**

4. 先盘点你在 Claude Code 和 Codex 里已有的技能、插件和 MCP 服务器，再只查找这个项目还缺的东西，优先看官方来源。已经有工具负责的事不再装第二个插件，标出重复项，新项目最多三个，每一个都等你同意。所有决定，包括跳过了什么、为什么跳过，都写进 `context/toolchain.md`，这样以后的智能体不会再推荐同样的工具。

**3. 编排（可选）**

5. 如果项目要做图片、视频、GIF 或旁白，或者要审片，Jansori 会检查你有 `codex`、`agy`、`grok` 中的哪些、登录了哪些，并问你每项任务交给谁。详见[编排模式](#编排模式)。

**然后开始写**

6. **预览。** 一棵把每个文件标为 `new` / `extend` / `skip` 的文件夹树，以及一张计划中的一项如何经过 verify 和审查的流程图。你同意之前什么都不写。
7. **Scaffold。** 用你自己的话填写模板。不确定的地方写成 `TODO(ask)`，而不是去猜。
8. **Verify。** 运行一次 `loop/verify.sh`，即使是全新项目没通过，也如实报告。

## 生成的内容

```text
your-project/
├── AGENTS.md                 给所有智能体的规则和命令
├── CLAUDE.md                 @AGENTS.md
├── IMPLEMENTATION_PLAN.md    排好顺序的工作，风险优先
├── context/
│   ├── user-profile.md       你喜欢的工作方式
│   ├── toolchain.md          工具、版本、命令、技能决定
│   ├── taste.md              视觉、手感、参考
│   └── orchestration.md      哪项媒体任务交给哪个 CLI（如选择）
├── specs/
│   └── <topic>.md            每个主题一个文件
├── .agents/skills/
│   ├── verify/               如何运行检查
│   └── subscription-cli/     调用方式、脚本、安全规则（如选择）
├── .claude/skills/        →  同样的技能，链接给 Claude Code
├── loop/verify.sh            每次改动都必须通过的检查
└── .jansori/                 访谈记录和 Jansori 自己的检查
```

`existing-code` 预设还会起草 `.claude/rules/` 里的路径规则，以及 `AGENTS.md` 里的项目地图。

## 编排模式

> Claude 官方插件市场因为这个功能一直驳回 Jansori 的上架申请，但这个功能会保持原样。请按[安装](#安装)里的方法，从个人插件市场（`kugnus`）单独安装。

如果你订阅了 ChatGPT、Gemini 或 Grok，它们的 CLI 就能用订阅额度生成图片、视频和旁白，不需要 API 密钥。只是智能体不知道怎么做。`/jansori:orchestrate`（或访谈的第 5 步）会把方法一次写下来：

1. **检查。** `codex`、`agy`、`grok` 中哪些已安装并已登录。它只运行版本和登录状态命令，所以不消耗额度，也从不读取或打印令牌和认证文件。
2. **分派。** 哪项任务交给哪个 CLI，以及旁白声音、输出文件夹、智能体在询问你之前最多可以调用几次。
3. **写入。** 一个 `subscription-cli` 项目技能（准确的调用方式、检查脚本、生成脚本，以及用到时的旁白、成片和审片脚本、安全规则），`context/orchestration.md` 里的分派表，以及 `AGENTS.md` 里的一条规则。

**一次做出完整的影片或页面。** `produce.py` 接收一份计划（场景、脚本、声音），生成各个部分，把它们拼起来，交给你一个完成的文件：

```mermaid
flowchart LR
  P["plan.json<br/>场景 + 脚本"] --> V["场景图片、片段<br/>grok · codex · agy，或你自己的文件"] --> J["拼接<br/>ffmpeg"]
  P --> N["旁白<br/>codex"] --> J --> F["一个完成品<br/>.mp4 · .gif · .html"] --> R["审查<br/>agy，然后是你"]
```

```bash
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4 --dry-run  # 只统计调用次数，不消耗任何额度
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4            # 也可以是 .gif，页面用 .html
```

作品完成后，各个部分会被删除。想保留某张图片、片段或录音，就单独生成它，再在计划里使用。如果额度上限中断了运行，已完成的部分会在一个私有临时文件夹里保留最多一天，下次运行只做剩下的部分。

目前可用的情况，来自维护者自己的运行（2026-12-17）：

| 任务 | CLI | 状态 |
| --- | --- | --- |
| 图片 | grok | 已验证，不用全部批准标志 |
| 视频 | grok | 已验证，不用全部批准标志（免费版和 X Basic 不可用） |
| GIF | grok 视频 + ffmpeg | 已在 grok 视频上验证 |
| 旁白（GPT Live 声音） | codex | 已验证（脚本见下） |
| 成片 | produce.py | 已在 macOS 上用真实的 grok 素材验证，不含旁白。含旁白的情况以及页面和 GIF：用替身 CLI 测试过 |
| 审片（看和听） | agy | 已验证 |
| 图片 | codex, agy | 未验证：调用能连上，但在看到保存的文件之前额度用完了 |
| 视频 | agy | 不可用 |

旁白通过 codex 的 app-server 协议和 WebRTC 音频连接运行，所以需要 Python、`numpy` 和带 Chromium 的 Playwright。Jansori 附带了现成的旁白脚本，以及一个审片脚本（先盲看盲听，再对照脚本，并带有防止误判通过的检查）。安装任何东西之前都会先问你。

写进项目的规则：

- 只用订阅：不用 API 密钥，也不会悄悄切换到付费 API、别的服务商或别的声音。
- 触到额度上限就停止任务。
- 成功指的是磁盘上有一个有效文件，而不是退出码。
- 不用替你批准工具的标志：如果 CLI 必须就某个工具征求同意，任务就停下，由你决定。
- 声音由人来选，结果由人来批准。模型的审查不等于批准。

在 Windows 上：用 `python` 或 `py -3` 运行 Python，先找 `codex.exe` 再找 `codex.cmd`，通过 stdin 发送提示词，输出保持 UTF-8（脚本会这样做）。脚本是按 Windows 写的，但只在 Linux 上运行过。

## 重构现有项目

项目做到一半，智能体配置变得一团乱？`/jansori:resystem` 会审查并重新设计它。它适用于任何项目，不只是用 Jansori 搭建的项目。

```mermaid
flowchart LR
  A["审查<br/>只读"] --> B["重新设计方案<br/>保留、合并、删除、新增"]
  B --> C{"你的同意<br/>逐个文件"}
  C --> D["新分支<br/>jansori/resystem-date"]
  D --> E["再次审计，<br/>运行检查，报告"]
```

1. **审查（只读）。** 它读取 `CLAUDE.md`、`AGENTS.md`、`.claude/` 的规则、技能、钩子和设置，Cursor、Copilot、Gemini 和 Codex 的文件，以及 MCP 服务器名称（从不读取密钥或设置），并检查四个方面：

   | 方面 | 能发现什么 |
   | --- | --- |
   | 指令 | 超过约 200 行的文件，已经不存在的命令和路径，用错的包管理器，互相矛盾的规则，被复制到多个文件里的同一条规则，写在每次会话都会加载的文件里的进度日志 |
   | 工具 | 两个地方的同一个技能，做同一件事的技能，重复配置的 MCP 服务器，写进已提交文件的密钥 |
   | 验证 | 没有测试、lint 或类型检查命令，指令里从没说要跑哪个检查，没有 CI |
   | 上下文 | 没有项目地图，没有计划文件，没有构建或运行命令 |

2. **重新设计方案。** 每一项都标上保留、合并、删除、新增或建议，并附上理由，以表格、文件夹树和流程图展示。此时还什么都没改。
3. **应用。** 在新分支上，一次一个文件，每个都要你同意。然后再跑一次审计，展示前后对比。

在一个混乱的示例项目上，审计会输出：

```text
error: [instructions] instructions: instructions say npm, yarn but the lockfile is pnpm
error: [instructions] instructions: names `make e2e` but the Makefile has no such target
warn: [tools] deploy: same skill name in .claude/skills and .agents/skills with different files; keep one and link the other
17 findings: instructions 9, tools 4, verification 2, context 2
```

安全规则：

- **从不在你的分支上改。** 改动放进 `jansori/resystem-<date>`，在本地提交，从不推送。想保留就 `git merge`，不要就 `git branch -D`。
- **未提交的工作仍归你。** 如果工作区不干净，它会请你先提交或 stash，不会替你做。
- **不是 git 仓库？** 它会告诉你，让你选择停下，或在修改每个文件前先备份。
- **项目之外只提建议。** 插件、个人技能和全局设置从不改动。你会拿到命令。
- **从不显示密钥。** 在已提交文件里发现的密钥只报告文件名，并提醒你把它移到环境变量里并轮换。

## 命令

| 命令 | 作用 |
| --- | --- |
| `/jansori:interview` | 完整的对话：搭建访谈、技能调研、编排（可选）、预览。 |
| `/jansori:scaffold` | 根据 `.jansori/answers.md` 写出或重新生成骨架。 |
| `/jansori:orchestrate` | 单独运行编排，可用于任何项目：检查登录、分派任务、写入调用方式和规则。 |
| `/jansori:resystem` | 用于进行中的项目：只读审查智能体配置，提出重新设计，在新分支上应用你同意的项目。 |
| `/jansori:verify` | 运行 `loop/verify.sh`，报告通过或失败，从不为了通过而放宽检查。 |
| `jansori:reviewer` 智能体 | 只读：把 diff 与规格说明和计划项对比。 |

### 预设

| 预设 | 适合 |
| --- | --- |
| `solo-fast` | 一个人，新项目或小项目，想快点开始。 |
| `existing-code` | 把现有代码库交给智能体，verify 更严格，并加一轮审查。 |

## 内部实现

插件里只有 Markdown、JSON 和图片，没有程序文件。它的工具（骨架检查、技能链接器、订阅 CLI 检查、生成调用、旁白、成片和审片脚本，以及只读的 harness 审计）以 Markdown 里的代码形式存放。智能体会把每个工具写进你的项目（`.jansori/tools/` 或 `subscription-cli` 技能的 `scripts/`），用插件里的 SHA-256 核对副本，然后在那里运行，所以你能读到实际运行的确切内容。它们需要 Python 3（`python3`、`python` 或 `py -3`）；旁白还需要 `numpy` 和带 Chromium 的 Playwright，成片和审片需要 `ffmpeg`。安装其中任何一个之前，智能体都会先问。没有 Python 的话，智能体会按照书面清单手动完成同样的检查，并告诉你。`loop/verify.sh` 是一个 bash 脚本；在 Windows 上请从 Git Bash 或 WSL 运行。

读取和发送什么：所有启动 codex、agy 或 grok 的工具在传递环境变量时，都会去掉名称以 `_API_KEY` 结尾的变量，所以这些 CLI 使用的是你的订阅登录。它们从不打印、保存或发送密钥。只有在你运行任务时，你的内容才会离开你的电脑，并且只发往该 CLI 自己的服务：一段提示词、一句旁白，或被审查的视频或音频（会先以中性的名称复制到临时文件夹）。插件代码唯一直接建立的连接，是旁白脚本里的无头 Chromium，它通过 WebRTC 从 codex 给出的地址接收声音；它不加载任何网页。完整的隐私政策见 [PRIVACY.md](PRIVACY.md)。

## 路线图

- [x] 搭建访谈、scaffold、verify、reviewer
- [x] 一个仓库同时提供 Claude Code 和 Codex 插件市场
- [x] 喜好阶段和如实的现实检查
- [x] 写入前预览文件夹树和流程
- [x] 技能调研：检查已安装内容，避免重复安装
- [x] 编排：用你的 codex、agy、grok 订阅完成媒体任务以及完整的影片或页面
- [x] 重构：在新分支上审查并重新设计现有项目的智能体配置
- [ ] `autonomous` 预设：Ralph 式循环，带停止条件和安全上限，把计划一路跑完
- [ ] `multi-agent` 预设：面向 GitHub 的 worktree、文件归属、PR 模板和由另一个智能体审查的规则
- [x] 可选说话风格：잔소리쟁이 여자친구 模式（output style）
- [ ] 可替换的访谈语气（目前：替换 `plugins/jansori/skills/interview/references/persona.md`）

## 免安装试用

```bash
claude --plugin-dir /path/to/jansori/plugins/jansori
```

## 参与贡献

欢迎提 Issue 和 Pull Request。开发在 `dev` 上进行，请向 `dev` 提交 Pull Request。`main` 是插件市场安装所用的发布分支，只有维护者会合并进去。插件本体在 `plugins/jansori/`；仓库根目录放着两个插件市场文件、README 和 logo。发布前，请同时提升 `plugins/jansori/.claude-plugin/plugin.json` 和 `plugins/jansori/plugin.json` 里的 `version`（两者保持一致；只有版本变化时安装才会更新），并运行 `claude plugin validate plugins/jansori` 和 `claude plugin validate .`。如果修改了 `plugins/jansori/skills/*/tools/` 里某个工具的代码，请更新写在其代码块上方的 SHA-256。

## 许可证

[MIT](LICENSE) © [Kugnus](https://kugnus.com)

<br>

<div align="center">
<img src="assets/logo-horizontal.png" alt="Jansori" width="320">
</div>
