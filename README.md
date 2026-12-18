<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="256">

**A short conversation first. Then a project your coding agents can actually finish.**

An LLM harness setup kit for **Claude Code** and **Codex**. In one conversation Jansori sets up the project, picks the tools it needs without piling on duplicates, and teaches your agents to make images, video and narration with the CLIs you already pay for. For a project already under way, it reviews the agent setup and redesigns it.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#install)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#install-in-codex)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

**English** · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

[What it does](#what-it-does) · [Install](#install) · [How it works](#how-it-works) · [What you get](#what-you-get) · [Orchestration](#orchestration-mode) · [Resystem](#resystem-an-existing-project) · [Commands](#commands) · [Roadmap](#roadmap)

<a href="docs/jansori_reel_en.mp4"><img src="docs/jansori_reel_en.gif" alt="Jansori in 15 seconds" width="800"></a>

</div>

## Why

Coding agents are only as good as the context you hand them. Three things go wrong again and again:

- **The agent guesses.** A new project starts with an empty folder and a one-line prompt, so the agent guesses your stack, your taste and what "done" means, and you spend the next hour correcting it.
- **Tools pile up.** New skills and plugins appear every day, many doing the same job. Install a few from social posts and your agents carry duplicates and extra context in every session.
- **You explain the same thing every time.** Agents don't know how to make an image with grok, narration with codex or a video review with Gemini on your subscription, so you teach them again in every session.

Jansori ("잔소리", Korean for the nagging that keeps you on track) fixes all three in one conversation, before any code is written.

## What it does

| | Part | What you get |
| --- | --- | --- |
| 1 | **Setup interview** | Your working style, goal and taste, an honest reality check against your machine, and a skeleton both agents read. |
| 2 | **Skill research** | What you already have, what this project still needs, one tool per job, nothing installed without your yes. |
| 3 | **Orchestration** (optional) | Media jobs routed to the codex, agy and grok CLIs you are signed in to, with the exact calls written into the project. |
| 4 | **Resystem** (existing projects) | A review of the agent setup you already have, a cleaner redesign, and changes applied on a new branch only where you say yes. |

The same habits run through all four:

- **One question at a time.** Web pages and games get a deeper taste round: references you like and hate, mood, look and feel, the first five seconds.
- **Not a yes-man.** It reads your machine (read-only), sizes the job, and says plainly what runs locally, where you'll need a GPU, the cloud or a paid API, and what will block you. Then it offers a smaller first version.
- **Shows before it writes.** You see the folder tree and the work pipeline, then decide.
- **Asks before it touches your setup.** It installs nothing without your yes for that item and never disables or removes anything: it suggests, you run the command.
- **One skeleton, two agents.** `AGENTS.md` for Codex, `CLAUDE.md` that imports it for Claude Code, and project skills shared through one real folder.

## Install

```bash
claude plugin marketplace add souluk319/jansori
claude plugin install jansori@kugnus
```

> Claude's official marketplace keeps rejecting Jansori over the orchestration's multimedia generation and output. Cutting the feature to get listed isn't an option, so install Jansori separately from this personal marketplace (`kugnus`) with the two lines above.

Open Claude Code in your project folder and run:

```text
/jansori:interview
```

### Install in Codex

```bash
codex plugin marketplace add souluk319/jansori
```

Restart the ChatGPT desktop app, open the Plugins Directory, choose the **Kugnus** marketplace and install **Jansori**.

### Update

```bash
claude plugin marketplace update kugnus
claude plugin update jansori@kugnus
```

Restart Claude Code afterwards.

### 잔소리쟁이 여자친구 mode (optional)

Jansori comes with an optional voice: a caring girlfriend whose nagging looks out for you: did you commit, run the tests, keep the key in .env, make a backup? She also pushes for short talk, a clear done criterion and never-do rules, and is glad when you finish something. It's off until you turn it on, and it changes only how Claude talks. Coding work, confirmations and safety checks stay the same. Say "talk normally" and it drops the voice for the rest of the session. Claude Code only: Codex plugins can't ship a voice.

Turn it on (or pick **Output style** in `/config`):

```text
/output-style jansori:gf
```

Turn it off:

```text
/output-style default
```

Both save to this project's `.claude/settings.local.json`. To use it in every project, set `"outputStyle": "jansori:gf"` in `~/.claude/settings.json`.

## How it works

```mermaid
flowchart LR
    A["/jansori:interview"] --> B
    subgraph P1 [1 · Setup interview]
        B[Working style] --> C[Goal → 1-5 topics] --> D[Taste] --> E[Reality check<br/>machine · scope · blockers] --> F[Preset + tools]
    end
    subgraph P2 [2 · Skill research]
        S[Installed → needed<br/>one tool per job]
    end
    subgraph P3 [3 · Orchestration, optional]
        O[codex · agy · grok<br/>signed in? which job where?]
    end
    F --> S --> O --> G{Preview<br/>tree + pipeline}
    G -- yes --> H["scaffold<br/>writes the skeleton"] --> I["verify<br/>loop/verify.sh"]
    G -- change --> F
```

**1. Setup interview**

1. **Look.** Detects the stack and existing files quietly, then confirms in one line instead of asking.
2. **Interview.** 12–18 short questions (18–25 for creative work). Answers are saved to `.jansori/answers.md`.
3. **Reality check.** Hardware and scope against the plan. Limits go into `AGENTS.md`, risks to the top of the plan, and a blocker becomes the first plan item.

**2. Skill research**

4. Takes stock of the skills, plugins and MCP servers you already have for Claude Code and Codex, then looks up only what this project still needs, official sources first. No second plugin for a job that is already covered, duplicates flagged, at most three new items, each waiting for your yes. The decisions, including what was skipped and why, go into `context/toolchain.md` so later agents don't suggest the same tools again.

**3. Orchestration (optional)**

5. If the project makes images, video, GIFs or narration, or reviews videos, Jansori checks which of `codex`, `agy` and `grok` you have and are signed in to, and asks which job goes where. Details in [Orchestration mode](#orchestration-mode).

**Then it writes**

6. **Preview.** A folder tree with every file marked `new` / `extend` / `skip`, and a diagram of how one plan item flows through verify and review. Nothing is written until you say yes.
7. **Scaffold.** Fills the templates from your own words. Anything unknown becomes `TODO(ask)` instead of a guess.
8. **Verify.** Runs `loop/verify.sh` once and reports honestly, even when a brand-new project fails.

## What you get

```text
your-project/
├── AGENTS.md                 rules + commands for every agent
├── CLAUDE.md                 @AGENTS.md
├── IMPLEMENTATION_PLAN.md    ordered work, risks first
├── context/
│   ├── user-profile.md       how you like to work
│   ├── toolchain.md          tools, versions, commands, skill decisions
│   ├── taste.md              look, feel, references
│   └── orchestration.md      which media job goes to which CLI (if chosen)
├── specs/
│   └── <topic>.md            one file per topic
├── .agents/skills/
│   ├── verify/               how to run the checks
│   └── subscription-cli/     calls, scripts, safety rules (if chosen)
├── .claude/skills/        →  the same skills, linked for Claude Code
├── loop/verify.sh            the checks every change must pass
└── .jansori/                 the interview record and Jansori's own checks
```

The `existing-code` preset also drafts path rules in `.claude/rules/` and a project map in `AGENTS.md`.

## Orchestration mode

> Claude's official marketplace keeps rejecting Jansori over this feature, and the feature stays as it is. Install separately from the personal marketplace (`kugnus`), as in [Install](#install).

If you pay for ChatGPT, Gemini or Grok, their CLIs can make images, videos and narration on that subscription, with no API key. Agents just don't know how. `/jansori:orchestrate` (or step 5 of the interview) writes it down once:

1. **Check.** Which of `codex`, `agy` and `grok` are installed and signed in. It only runs their version and sign-in status commands, so it spends no quota, and it never reads or prints tokens or auth files.
2. **Route.** Which job goes to which CLI, plus the narration voice, the output folder, and how many calls an agent may make before asking.
3. **Write.** A `subscription-cli` project skill (exact calls, a check script, a generation script, narration, finished-film and video-review scripts if you use them, safety rules), a routing table in `context/orchestration.md`, and one rule in `AGENTS.md`.

**A whole film or page in one go.** `produce.py` takes one plan (scenes, script, voice), makes the parts, joins them and gives you one finished file:

```mermaid
flowchart LR
  P["plan.json<br/>scenes + script"] --> V["Scene images, clips<br/>grok · codex · agy, or your own files"] --> J["Join<br/>ffmpeg"]
  P --> N["Narration<br/>codex"] --> J --> F["One finished piece<br/>.mp4 · .gif · .html"] --> R["Review<br/>agy, then you"]
```

```bash
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4 --dry-run  # counts the calls, spends nothing
python3 .agents/skills/subscription-cli/scripts/produce.py plan.json --out intro.mp4            # or .gif, or .html for a page
```

Its parts are deleted once the piece is finished. To keep a picture, clip or recording, make it on its own and use it in the plan. If a limit stops a run, finished parts wait in a private temporary folder for up to a day, so the next run makes only the rest.

What works today, from the maintainer's own runs (2026-12-17):

| Job | CLI | State |
| --- | --- | --- |
| Image | grok | Verified, no approve-all flag |
| Video | grok | Verified, no approve-all flag (not on free or X Basic tiers) |
| GIF | grok video + ffmpeg | Verified on a grok video |
| Narration (GPT Live voice) | codex | Verified (script, below) |
| Finished film | produce.py | Verified on macOS with real grok parts, without narration. With narration, and for pages and GIFs: tested with stand-in CLIs |
| Video review (watch and listen) | agy | Verified |
| Image | codex, agy | Unverified: the call connects, but quota ran out before a saved file was seen |
| Video | agy | Not available |

Narration runs through the codex app-server protocol and a WebRTC audio connection, so it needs Python, `numpy` and Playwright with Chromium. Jansori ships a finished script for it, and one for video review (blind watch-and-listen passes, then a script compare, with checks against false passes). It asks before installing anything.

Rules written into the project:

- Subscription only: no API key, and no silent switch to a paid API, another provider or another voice.
- A hit limit stops the job.
- Success means a valid file on disk, not an exit code.
- No flag that approves tools for you: if a CLI must ask about a tool, the job stops and you decide.
- A person picks the voice and approves the result. A model's review is not approval.

On Windows: run Python as `python` or `py -3`, find codex as `codex.exe` then `codex.cmd`, send prompts on stdin, and keep output in UTF-8 (the scripts do this). The scripts are written for Windows but have only been run on Linux.

## Resystem an existing project

Deep into a project and the agent setup has turned messy? `/jansori:resystem` reviews it and redesigns it. It works on any project, not only one Jansori set up.

```mermaid
flowchart LR
  A["Review<br/>read-only"] --> B["Redesign plan<br/>keep, merge, delete, add"]
  B --> C{"Your yes,<br/>file by file"}
  C --> D["New branch<br/>jansori/resystem-date"]
  D --> E["Audit again,<br/>run checks, report"]
```

1. **Review (read-only).** It reads `CLAUDE.md`, `AGENTS.md`, `.claude/` rules, skills, hooks and settings, Cursor, Copilot, Gemini and Codex files, and MCP server names (never keys or settings), and looks at four areas:

   | Area | What it catches |
   | --- | --- |
   | Instructions | Files over ~200 lines, commands and paths that no longer exist, the wrong package manager, rules that contradict each other, one rule copied into several files, progress logs in files loaded every session |
   | Tools | The same skill in two places, skills doing the same job, MCP servers set up more than once, a key written into a committed file |
   | Verification | No test, lint or typecheck command, instructions that never say which check to run, no CI |
   | Context | No project map, no plan file, no build or run commands |

2. **Redesign plan.** Every item gets keep, merge, delete, add or suggest, with a reason, shown as a table, a folder tree and the pipeline. Nothing has changed yet.
3. **Apply.** On a new branch, one file at a time, each with your yes. Then it runs the audit again and shows before and after.

On a messy sample project, the audit prints:

```text
error: [instructions] instructions: instructions say npm, yarn but the lockfile is pnpm
error: [instructions] instructions: names `make e2e` but the Makefile has no such target
warn: [tools] deploy: same skill name in .claude/skills and .agents/skills with different files; keep one and link the other
17 findings: instructions 9, tools 4, verification 2, context 2
```

Safety rules:

- **Never on your branch.** Changes go to `jansori/resystem-<date>`, committed locally and never pushed. Keep it with `git merge`, throw it away with `git branch -D`.
- **Your uncommitted work stays yours.** If the tree isn't clean, it asks you to commit or stash first and doesn't do it for you.
- **Not a git repo?** It says so and lets you stop, or back up each file before it changes.
- **Outside the project, suggest only.** Plugins, personal skills and global settings are never changed. You get the command.
- **Keys are never shown.** A key found in a committed file is reported by file name only, with a note to move it to an environment variable and rotate it.

## Commands

| Command | What it does |
| --- | --- |
| `/jansori:interview` | The whole conversation: setup interview, skill research, orchestration (optional), preview. |
| `/jansori:scaffold` | Writes or regenerates the skeleton from `.jansori/answers.md`. |
| `/jansori:orchestrate` | Orchestration on its own, in any project: checks sign-in, routes jobs, writes the calls and rules. |
| `/jansori:resystem` | For a project already under way: reviews the agent setup read-only, proposes a redesign, applies approved items on a new branch. |
| `/jansori:verify` | Runs `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |
| `jansori:reviewer` agent | Read-only: compares the diff with the spec and the plan item. |

### Presets

| Preset | For |
| --- | --- |
| `solo-fast` | One person, a new or small project, wants to start quickly. |
| `existing-code` | Bringing an existing codebase under an agent, with stricter verify and a reviewer pass. |

## Under the hood

The plugin contains only Markdown, JSON and images, no program files. Its tools (a skeleton check, a skill linker, the subscription CLI check, the generation call, the narration, finished-film and video-review scripts, and the read-only harness audit) are kept as code inside Markdown. The agent writes each one into your project (`.jansori/tools/`, or the `subscription-cli` skill's `scripts/`), checks the copy against a SHA-256 in the plugin, and runs it there, so you can read exactly what runs. They need Python 3 (`python3`, `python` or `py -3`); narration also needs `numpy` and Playwright with Chromium, and finished films and video review need `ffmpeg`. The agent asks before installing any of them. Without Python the agent goes through the same checks by hand from a written checklist and tells you so. `loop/verify.sh` is a bash script; on Windows, run it from Git Bash or WSL.

What it reads and sends: every tool that starts codex, agy or grok passes your environment with each variable whose name ends in `_API_KEY` removed, so those CLIs use your subscription sign-in. They never print, save or send a key. Your content leaves your machine only when you run a job, and only to that CLI's own service: a prompt, a narration line, or the video or audio being reviewed (copied first to a temporary folder under a neutral name). The one direct connection the plugin's code makes is the narration script's headless Chromium, which receives the voice over WebRTC from the address codex hands it; it loads no web page. The full privacy policy is in [PRIVACY.md](PRIVACY.md).

## Roadmap

- [x] Setup interview, scaffold, verify, reviewer
- [x] Claude Code and Codex marketplaces from one repo
- [x] Taste stage and honest reality check
- [x] Folder tree and pipeline preview before writing
- [x] Skill research: check what is installed, no duplicate installs
- [x] Orchestration: media jobs, and whole films or pages, on your codex, agy and grok subscriptions
- [x] Resystem: review and redesign the agent setup of an existing project, on a new branch
- [ ] `autonomous` preset: a Ralph-style loop that runs the plan to completion with stop conditions and safety limits
- [ ] `multi-agent` preset: worktrees, file ownership, PR template and review-by-another-agent rules for GitHub
- [x] Optional voice: 잔소리쟁이 여자친구 mode (output style)
- [ ] Swappable interview voice (today: replace `plugins/jansori/skills/interview/references/persona.md`)

## Try it without installing

```bash
claude --plugin-dir /path/to/jansori/plugins/jansori
```

## Contributing

Issues and pull requests are welcome. Work happens on `dev`; open pull requests against `dev`. `main` is the release branch the marketplace installs from, and only the maintainer merges into it. The plugin itself lives in `plugins/jansori/`; the repository root holds the two marketplace files, this README and the logo. Before a release, bump `version` in both `plugins/jansori/.claude-plugin/plugin.json` and `plugins/jansori/plugin.json` (keep them equal; installs only update when it changes) and run `claude plugin validate plugins/jansori` and `claude plugin validate .`. If you change a tool's code in `plugins/jansori/skills/*/tools/`, update the SHA-256 written above its code block.

## License

[MIT](LICENSE) © [Kugnus](https://kugnus.com)

<br>

<div align="center">
<img src="assets/logo-horizontal.png" alt="Jansori" width="320">
</div>
