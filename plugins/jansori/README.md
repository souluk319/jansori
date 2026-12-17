# Jansori

An LLM harness setup kit for Claude Code and Codex. A short conversation learns how you work, what you want to build and how it should feel, checks the plan honestly against your machine, shows you the folder tree and work pipeline, then writes a starter skeleton both agents read: `AGENTS.md`, `CLAUDE.md`, `context/`, `specs/`, `IMPLEMENTATION_PLAN.md`, shared project skills and `loop/verify.sh`.

## Skills
| Skill | What it does |
| --- | --- |
| `interview` | One question at a time: working style, goal, taste, reality check, preset, tools, skill research (checks what is installed first, no duplicates), preview. Saves to `.jansori/answers.md`. Installs nothing without a yes. |
| `scaffold` | Writes the skeleton from the answers after you see the preview and say yes. |
| `verify` | Runs the project's `loop/verify.sh`, reports pass/fail, never weakens a check to pass. |

Agent: `reviewer`, a read-only check of the diff against the spec and plan item.

## Install

```text
/plugin install jansori --marketplace souluk319/jansori
```

Then start with `/jansori:interview` in Claude Code.

Source, install commands and roadmap: https://github.com/souluk319/jansori

License: MIT
