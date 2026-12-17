<div align="center">

<img src="assets/logo-stacked.png" alt="Jansori" width="320">

**A short conversation first. Then a project your coding agents can actually finish.**

An LLM harness setup kit for **Claude Code** and **Codex**. Jansori interviews you about how you work, what you want to build and how it should feel, checks the plan against your machine, then writes a starter skeleton both agents read.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsouluk319%2Fjansori%2Fmain%2Fplugins%2Fjansori%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=orange)](plugins/jansori/.claude-plugin/plugin.json)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#install)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-111111)](#install-in-codex)
[![Stars](https://img.shields.io/github/stars/souluk319/jansori?style=flat)](https://github.com/souluk319/jansori/stargazers)

**English** · [한국어](README.ko.md)

[Install](#install) · [How it works](#how-it-works) · [What you get](#what-you-get) · [Orchestration](#orchestration-mode) · [Commands](#commands) · [Roadmap](#roadmap)

</div>

---

## Why

Coding agents are only as good as the context you hand them. Most projects start with an empty folder and a one-line prompt, so the agent guesses your stack, your taste and what "done" means, and you spend the next hour correcting it.

Jansori ("잔소리", Korean for the nagging that keeps you on track) does the setup conversation first:

- **It asks, one question at a time.** Working style, goal, and taste. Web pages and games get a deeper taste round: references you like and hate, mood, look and feel, the first five seconds.
- **It isn't a yes-man.** It reads your machine (read-only), sizes the job, and tells you plainly what runs locally, where you'll need a GPU, the cloud or a paid API, whether to avoid parallel agents, and what will block you. Then it offers a smaller first version.
- **It doesn't pile on plugins.** New skills and plugins show up every day, many doing the same thing. Jansori checks what you already have before it recommends anything, and keeps one tool per job.
- **It knows how to call your subscription CLIs.** Agents usually don't know how to make an image with grok, narration with codex or a video review with Gemini, so you end up explaining it every time. Jansori carries the calls and writes them into your project once.
- **It shows before it writes.** You see the folder tree and the work pipeline, then decide.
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
    A["/jansori:interview"] --> B[Working style]
    B --> C[Goal → 1-5 topics]
    C --> D[Taste]
    D --> E[Reality check<br/>machine · scope · blockers]
    E --> F[Preset + tools]
    F --> S[Skill research<br/>installed · needed · no duplicates]
    S --> O[Subscription CLIs<br/>optional: codex · agy · grok]
    O --> G{Preview<br/>tree + pipeline}
    G -- yes --> H["scaffold<br/>writes the skeleton"]
    G -- change --> F
    H --> I["verify<br/>loop/verify.sh"]
```

1. **Look.** Detects the stack and existing files quietly, then confirms in one line instead of asking.
2. **Interview.** 12–18 short questions (18–25 for creative work). Answers are saved to `.jansori/answers.md`.
3. **Reality check.** Hardware and scope against the plan. Limits go into `AGENTS.md`, risks to the top of the plan, and a blocker becomes the first plan item.
4. **Skill research.** Takes stock of the skills, plugins and MCP servers you already have for Claude Code and Codex, then looks up only what this project still needs. One tool per job: no second plugin for a job that is already covered, duplicates flagged, at most three new items, each waiting for your yes.
5. **Subscription CLIs (optional).** If the project makes images, video, GIFs or narration, Jansori checks which of `codex`, `agy` and `grok` you have and are signed in to, and asks which job goes where. See [Orchestration mode](#orchestration-mode).
6. **Preview.** A folder tree with every file marked `new` / `extend` / `skip`, and a diagram of how one plan item flows through verify and review. Nothing is written until you say yes.
7. **Scaffold.** Fills the templates from your own words. Anything unknown becomes `TODO(ask)` instead of a guess.
8. **Verify.** Runs `loop/verify.sh` once and reports honestly, even when a brand-new project fails.

Jansori installs nothing without your yes for that item, and never disables or removes anything: it suggests, you run the command. The decisions, including what was skipped and why, go into `context/toolchain.md` so later agents don't suggest the same tools again.

## What you get

```text
your-project/
├── AGENTS.md                 rules + commands for every agent
├── CLAUDE.md                 @AGENTS.md
├── IMPLEMENTATION_PLAN.md    ordered work, risks first
├── context/
│   ├── user-profile.md       how you like to work
│   ├── toolchain.md          tools, versions, commands
│   └── taste.md              look, feel, references
├── specs/
│   └── <topic>.md            one file per topic
├── .agents/skills/verify/    shared project skill
├── .claude/skills/verify  →  same skill, linked for Claude Code
├── loop/verify.sh            the checks every change must pass
├── context/orchestration.md  which media job goes to which CLI (if chosen)
├── .agents/skills/subscription-cli/   calls, scripts, rules (if chosen)
├── .jansori/answers.md       the interview record
└── .jansori/tools/           Jansori's own checks, written here
```

The `existing-code` preset also drafts path rules in `.claude/rules/` and a project map in `AGENTS.md`.

### How Jansori runs its checks

The plugin contains only Markdown, JSON and images, no program files. Its tools (a skeleton check, a skill linker, and the subscription CLI check and generation call) are kept as code inside Markdown. When you scaffold, the agent writes them into your project (`.jansori/tools/`, or the `subscription-cli` skill's `scripts/`), checks each copy against a SHA-256 in the plugin, and runs them there, so you can read exactly what runs. They need Python 3 (macOS, Linux or Windows; `python3`, `python` or `py -3`). Without Python the agent goes through the same checks by hand from a written checklist and tells you so. `loop/verify.sh` is a bash script; on Windows, run it from Git Bash or WSL.

## Orchestration mode

If you pay for ChatGPT, Gemini or Grok, their CLIs can make images, videos and narration on that subscription, with no API key. `/jansori:orchestrate` (or interview step 5) sets this up in a project:

1. Checks which of `codex`, `agy` and `grok` are installed and signed in. It only runs their version and sign-in status commands, so it spends no quota, and it never reads or prints tokens or auth files.
2. Asks which job goes to which CLI, plus the narration voice, the output folder and how many calls an agent may make before asking.
3. Writes a `subscription-cli` project skill (exact calls, a check script, a generation script, safety rules) and a routing table in `context/orchestration.md`, and adds one rule to `AGENTS.md`.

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

Rules written into the project: subscription only (no API key, no silent switch to a paid API, another provider or another voice); a hit limit stops the job; success means a valid file on disk, not an exit code; `grok --always-approve` runs only in a new, empty folder; a person picks the voice and approves the result, because a model's review is not approval.

On Windows: run Python as `python` or `py -3`, find codex as `codex.exe` then `codex.cmd`, send prompts on stdin, and keep output in UTF-8 (the scripts do this). The scripts are written for Windows but were only run on Linux.

## Commands

| Command | What it does |
| --- | --- |
| `/jansori:interview` | The conversation: style, goal, taste, reality check, preset, tools, skill research, subscription CLIs (optional), preview. |
| `/jansori:scaffold` | Writes or regenerates the skeleton from `.jansori/answers.md`. |
| `/jansori:orchestrate` | Sets up media jobs on your codex / agy / grok subscription: checks sign-in, routes jobs, writes the calls and rules. |
| `/jansori:verify` | Runs `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |
| `jansori:reviewer` agent | Read-only: compares the diff with the spec and the plan item. |

### Presets

| Preset | For |
| --- | --- |
| `solo-fast` | One person, a new or small project, wants to start quickly. |
| `existing-code` | Bringing an existing codebase under an agent, with stricter verify and a reviewer pass. |

## Roadmap

- [x] Interview, scaffold, verify, reviewer
- [x] Claude Code and Codex marketplaces from one repo
- [x] Taste stage and honest reality check
- [x] Folder tree and pipeline preview before writing
- [x] Skill research: check what is installed, no duplicate installs
- [x] Orchestration mode: media jobs on your codex, agy and grok subscriptions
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

[MIT](LICENSE) © Kugnus
