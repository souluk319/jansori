# Jansori

An LLM harness setup kit for Claude Code and Codex. It talks with you briefly, then writes a starter skeleton both agents can read:

- `AGENTS.md` (shared rules and commands) + `CLAUDE.md` (`@AGENTS.md`)
- `context/` (how you like to work, your toolchain), `specs/`, `IMPLEMENTATION_PLAN.md`
- shared project skills in `.agents/skills/`, linked into `.claude/skills/`
- `loop/verify.sh` (the checks every agent must pass)

## Skills
| Skill | What it does |
| --- | --- |
| `interview` | Short chat: working style, goal, preset, tools. Saves to `.jansori/answers.md`. |
| `scaffold` | Writes the skeleton from the answers. Shows the file list and asks before writing. |
| `verify` | Runs `loop/verify.sh`, reports pass/fail, helps add checks, can call the `reviewer` agent. |

## Install (private repo: your machine needs GitHub access, e.g. `gh auth login` then `gh auth setup-git`)
```
claude plugin marketplace add souluk319/jansori
claude plugin install jansori@kugnus
```
Then in a project, start Claude Code and type `/jansori:interview`.

## Install in Codex
```
codex plugin marketplace add souluk319/jansori
```
Then restart the ChatGPT desktop app, open the Plugins Directory, choose the Kugnus marketplace and install Jansori.
Codex files: `plugin.json` (root) and `.agents/plugins/marketplace.json`. Claude files: `.claude-plugin/`. Skills in `skills/` are shared.

## Update
```
claude plugin marketplace update kugnus
claude plugin update jansori@kugnus
```
Restart Claude Code after updating.

## Releasing (maintainer)
Bump `version` in both `.claude-plugin/plugin.json` and the root `plugin.json` on every release (keep them equal). Installs only update when that string changes.
Keep `version` out of `marketplace.json`.

## Try without installing
```
claude --plugin-dir /path/to/jansori
```

## Scope (v0.2)
Presets: `solo-fast`, `existing-code`. v0.2 adds a taste stage (deeper for web pages and games) and an honest reality check of scope against your machine and known blockers. Planned later: autonomous loop (Ralph-style), multi-agent GitHub rules.
The interview tone lives in `skills/interview/references/persona.md`; replace that file to change the voice.
