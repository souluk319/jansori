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

## Try it
```
cd your-project
claude --plugin-dir /path/to/jansori
# then type:  /jansori:interview
```

## v0.1 scope
Presets: `solo-fast`, `existing-code`. Planned later: autonomous loop (Ralph-style), multi-agent GitHub rules.
The interview tone lives in `skills/interview/references/persona.md`; replace that file to change the voice.
