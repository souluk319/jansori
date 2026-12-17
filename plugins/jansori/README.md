# Jansori

An LLM harness setup kit for Claude Code and Codex. A short conversation learns how you work, what you want to build and how it should feel, checks the plan honestly against your machine, shows you the folder tree and work pipeline, then writes a starter skeleton both agents read: `AGENTS.md`, `CLAUDE.md`, `context/`, `specs/`, `IMPLEMENTATION_PLAN.md`, shared project skills and `loop/verify.sh`, and optionally the calls for media jobs on your codex, agy and grok subscriptions. For an existing project, `resystem` reviews and redesigns the agent setup on a new branch.

## Skills
| Skill | What it does |
| --- | --- |
| `interview` | One question at a time: working style, goal, taste, reality check, preset, tools, skill research (checks what is installed first, no duplicates), subscription CLIs (optional), preview. Saves to `.jansori/answers.md`. Installs nothing without a yes. |
| `scaffold` | Writes the skeleton from the answers after you see the preview and say yes. |
| `orchestrate` | Sets up image, video, narration and video-review jobs on the codex, agy and grok CLIs you are signed in to (subscription, no API key): checks sign-in read-only, routes jobs, writes the calls, scripts and safety rules into the project. |
| `resystem` | For a project already under way: reviews its agent setup read-only (long or conflicting instructions, overlapping tools, weak checks, missing context), proposes keep / merge / delete / add per item, then applies approved items one file at a time on a new git branch. |
| `verify` | Runs the project's `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |

Agent: `reviewer`, a read-only check of the diff against the spec and plan item.

What it reads and sends: the subscription CLI check and the generation call pass your environment to the codex, agy or grok process with every variable whose name ends in `_API_KEY` removed, so those CLIs use your subscription sign-in. They never print, save or send a key. None of the plugin's code opens a network connection itself. Your content leaves your machine only as a job's prompt, which the codex, agy or grok CLI sends to its own service when you run that job.

## Install

```text
/plugin install jansori --marketplace souluk319/jansori
```

Then start with `/jansori:interview` in Claude Code.

Source, install commands and roadmap: https://github.com/souluk319/jansori

License: MIT
