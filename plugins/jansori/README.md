# Jansori

An LLM harness setup kit for Claude Code and Codex. A short conversation learns how you work, what you want to build and how it should feel, checks the plan honestly against your machine, shows you the folder tree and work pipeline, then writes a starter skeleton both agents read: `AGENTS.md`, `CLAUDE.md`, `context/`, `specs/`, `IMPLEMENTATION_PLAN.md`, shared project skills and `loop/verify.sh`, and optionally a production line for finished films and pages on your codex, agy and grok subscriptions. For an existing project, `resystem` reviews and redesigns the agent setup on a new branch.

## Skills
| Skill | What it does |
| --- | --- |
| `interview` | One question at a time: working style, goal, taste, reality check, preset, tools, skill research (checks what is installed first, no duplicates), subscription CLIs (optional), preview. Saves to `.jansori/answers.md`. Installs nothing without a yes. |
| `scaffold` | Writes the skeleton from the answers after you see the preview and say yes. |
| `orchestrate` | Sets up one plan in, one finished film (MP4, GIF) or page (HTML) out, on the codex, agy and grok CLIs you are signed in to (subscription, no API key), plus video review. Generated images, clips and narration go inside the piece and are then deleted; they are never handed over as files of their own. Checks sign-in read-only, then writes the scripts and safety rules into the project. |
| `resystem` | For a project already under way: reviews its agent setup read-only (long or conflicting instructions, overlapping tools, weak checks, missing context), proposes keep / merge / delete / add per item, then applies approved items one file at a time on a new git branch. |
| `verify` | Runs the project's `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |

Agent: `reviewer`, a read-only check of the diff against the spec and plan item.

What it reads and sends: every tool that starts codex, agy or grok passes your environment with each variable whose name ends in `_API_KEY` removed, so those CLIs use your subscription sign-in. They never print, save or send a key. Your content leaves your machine only when you run a job, and only to that CLI's own service: a scene prompt, a narration line, or the video or audio being reviewed (copied first to a temporary folder under a neutral name). The one direct connection the plugin's code makes is the narration script's headless Chromium, which receives the voice over WebRTC from the address codex hands it; it loads no web page. The full privacy policy: https://github.com/souluk319/jansori/blob/directory/PRIVACY.md

## Install

Install Jansori from the Claude plugin directory, then start with `/jansori:interview` in Claude Code.

Source of this edition: https://github.com/souluk319/jansori/tree/directory (the `main` branch holds a separate edition with a different `orchestrate` skill)

License: MIT
