<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="256">

**A short conversation first. Then a project your coding agents can actually finish.**

An LLM harness setup kit for **Claude Code** and **Codex**. In one conversation Jansori sets up the project, picks the tools it needs without piling on duplicates, and teaches your agents to make images, video and narration with the CLIs you already pay for.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#install)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#install-in-codex)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

**English** · [한국어](README.ko.md)

[What it does](#what-it-does) · [Install](#install) · [How it works](#how-it-works) · [What you get](#what-you-get) · [Orchestration](#orchestration-mode) · [Commands](#commands) · [Roadmap](#roadmap)

</div>
---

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

The same habits run through all three:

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

If you pay for ChatGPT, Gemini or Grok, their CLIs can make images, videos and narration on that subscription, with no API key. Agents just don't know how. `/jansori:orchestrate` (or step 5 of the interview) writes it down once:

1. **Check.** Which of `codex`, `agy` and `grok` are installed and signed in. It only runs their version and sign-in status commands, so it spends no quota, and it never reads or prints tokens or auth files.
2. **Route.** Which job goes to which CLI, plus the narration voice, the output folder, and how many calls an agent may make before asking.
3. **Write.** A `subscription-cli` project skill (exact calls, a check script, a generation script, safety rules), a routing table in `context/orchestration.md`, and one rule in `AGENTS.md`.

What works today, from the maintainer's own runs (2026-12-17):

| Job | CLI | State |
| --- | --- | --- |
| Image | grok | Verified |
| Video | grok | Verified (not on free or X Basic tiers) |
| GIF | grok video + ffmpeg | Verified |
| Narration (GPT Live voice) | codex | Verified, but not a one-liner (below) |
| Video review (watch and listen) | agy | Verified |
| Image | codex, agy | Unverified: the call connects, but quota ran out before a saved file was seen |
| Video | agy | Not available |

Narration runs through the codex app-server protocol and a WebRTC audio connection, so it needs Python, `numpy` and Playwright with Chromium. Jansori ships the step-by-step recipe, not a finished script, and asks before installing anything.

Rules written into the project:

- Subscription only: no API key, and no silent switch to a paid API, another provider or another voice.
- A hit limit stops the job.
- Success means a valid file on disk, not an exit code.
- `grok --always-approve` runs only in a new, empty folder.
- A person picks the voice and approves the result. A model's review is not approval.

On Windows: run Python as `python` or `py -3`, find codex as `codex.exe` then `codex.cmd`, send prompts on stdin, and keep output in UTF-8 (the scripts do this). The scripts are written for Windows but have only been run on Linux.

## Commands

| Command | What it does |
| --- | --- |
| `/jansori:interview` | The whole conversation: setup interview, skill research, orchestration (optional), preview. |
| `/jansori:scaffold` | Writes or regenerates the skeleton from `.jansori/answers.md`. |
| `/jansori:orchestrate` | Orchestration on its own, in any project: checks sign-in, routes jobs, writes the calls and rules. |
| `/jansori:verify` | Runs `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |
| `jansori:reviewer` agent | Read-only: compares the diff with the spec and the plan item. |

### Presets

| Preset | For |
| --- | --- |
| `solo-fast` | One person, a new or small project, wants to start quickly. |
| `existing-code` | Bringing an existing codebase under an agent, with stricter verify and a reviewer pass. |

## Under the hood

The plugin contains only Markdown, JSON and images, no program files. Its tools (a skeleton check, a skill linker, the subscription CLI check and the generation call) are kept as code inside Markdown. The agent writes each one into your project (`.jansori/tools/`, or the `subscription-cli` skill's `scripts/`), checks the copy against a SHA-256 in the plugin, and runs it there, so you can read exactly what runs. They need Python 3 (`python3`, `python` or `py -3`). Without Python the agent goes through the same checks by hand from a written checklist and tells you so. `loop/verify.sh` is a bash script; on Windows, run it from Git Bash or WSL.

## Roadmap

- [x] Setup interview, scaffold, verify, reviewer
- [x] Claude Code and Codex marketplaces from one repo
- [x] Taste stage and honest reality check
- [x] Folder tree and pipeline preview before writing
- [x] Skill research: check what is installed, no duplicate installs
- [x] Orchestration: media jobs on your codex, agy and grok subscriptions
- [ ] `autonomous` preset: a Ralph-style loop that runs the plan to completion with stop conditions and safety limits
- [ ] `multi-agent` preset: worktrees, file ownership, PR template and review-by-another-agent rules for GitHub
- [ ] Swappable interview voice (today: replace `plugins/jansori/skills/interview/references/persona.md`)

## Try it without installing

```bash
claude --plugin-dir /path/to/jansori/plugins/jansori
```

## Contributing

Issues and pull requests are welcome. The plugin itself lives in `plugins/jansori/`; the repository root holds the two marketplace files, this README and the logo. Before a release, bump `version` in both `plugins/jansori/.claude-plugin/plugin.json` and `plugins/jansori/plugin.json` (keep them equal; installs only update when it changes) and run `claude plugin validate plugins/jansori` and `claude plugin validate .`. If you change a tool's code in `plugins/jansori/skills/*/tools/`, update the SHA-256 written above its code block.

## License

[MIT](LICENSE) © [Kugnus](https://kugnus.com)
