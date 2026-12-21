# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, others) working in this repository.
Status and progress live in `IMPLEMENTATION_PLAN.md`, not here.

## Project
{{one_sentence_goal}}
Users: {{who_uses_it}}
Specs: `specs/` (source of truth for what to build). Do not change specs without asking.

## Commands
- Install: `{{install_cmd}}`
- Run: `{{run_cmd}}`
- Verify (must pass before a task is done): `./loop/verify.sh`
  - Windows PowerShell: `& (Join-Path (git --exec-path) '..\..\..\bin\bash.exe') loop/verify.sh` (Git Bash; plain `bash` there may be WSL)

## How to work here
1. Read `IMPLEMENTATION_PLAN.md`, take the top unchecked item. One item at a time.
2. Read the related spec in `specs/` before changing code.
3. Make the change, run `./loop/verify.sh`. Not done until it passes.
{{review_step_or_remove}}
4. Tick the item in `IMPLEMENTATION_PLAN.md` and add one line on what changed. Add new findings as new items.

## Working with this user
{{working_style_summary}}
Taste and look: see `context/taste.md` before any user-facing change.

## Known limits (from the reality check)
<!-- jansori:known-limits -->
{{known_limits}}
- Do not start parallel agents or heavy jobs side by side unless this section allows it.

## Rules
{{rules_from_interview}}
- Never commit secrets. Never push to the default branch directly.
- Ask before adding a dependency, deleting files, or touching: {{do_not_touch}}
- Before installing a skill, plugin or MCP server, check the "Skills and plugins" table in `context/toolchain.md`. If one already does the job, use it; ask before adding another.

## Project map
{{project_map_or_remove}}
