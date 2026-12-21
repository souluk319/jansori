---
name: resystem
description: Reviews the agent setup of a project that is already under way (any project, not only one Jansori made) and redesigns it. Reads hand-written CLAUDE.md / AGENTS.md, .claude rules, skills, hooks and settings, Cursor, Copilot, Gemini and Codex files, and MCP server names (never keys), finds long or conflicting instructions, overlapping tools, weak verification and missing context, proposes keep / merge / delete / add per item, then applies only the approved items on a new git branch. Use when the user is unhappy with how agents work in an existing project, or asks to review, clean up, reorganize or "resystem" its agent setup.
---

# Jansori resystem

For a project that already has history and a setup the user doesn't like. Three phases, in order. Phases 1 and 2 change nothing.

References: `references/review.md` (what to read and how to judge it), `references/apply.md` (the branch and per-file rules). The audit script's code is in `tools/audit-harness.md`; install and run it as the scaffold skill's `references/tools.md` says. Reuse the scaffold skill's `templates/` for anything new, its `references/preview.md` for the pictures, and the interview skill's `references/skill-research.md` for tools.

## 1. Review (read-only)

1. Say in one line what you'll do: read the project's agent setup, change nothing, then show a plan.
2. Run the audit script (`.jansori/tools/audit_harness.py`, written and hash-checked first; the `.jansori/` folder is the only thing this phase creates, and you say so). Without Python, do the same reads by hand from `references/review.md`.
3. Read the instruction files yourself too. The script finds candidates (dead commands, missing paths, duplicates, wrong package manager), so open the line behind each one before you report it, and drop it if the text means something else; you find meaning (rules that contradict each other, vague rules, rules nobody can check). Follow `references/review.md`.
4. Take stock of user-level tools (installed plugins, personal skills, MCP server names) with step 1 of the interview skill's `references/skill-research.md`. Names only.
5. Ask at most 3 questions, only what the files can't tell you: usually which agents they use here (Claude Code, Codex, Cursor, Copilot, ...), what annoys them most, and the check that proves a change works if none exists.
6. Show the review: one line per area (instructions, tools, verification, context) with its worst problem, then the full list grouped by area. Save it to `.jansori/resystem.md`.

## 2. Redesign plan (read-only)

Give every item one decision: **keep**, **merge** (into which file), **delete**, **add**, or **suggest** (a change outside the project, such as uninstalling a plugin, which the user does). One table, a reason for each row in plain words:

| Item | Now | Decision | Becomes | Why |
| --- | --- | --- | --- | --- |

Aim at the Jansori shape unless the user wants otherwise: a short `AGENTS.md` (commands, rules, project map, known limits) that every agent reads, `CLAUDE.md` holding only `@AGENTS.md` plus Claude-only notes, progress moved into `IMPLEMENTATION_PLAN.md`, longer background in `context/`, one real skill folder (`.agents/skills/`) linked into `.claude/skills/`, one tool per job, and a `loop/verify.sh` that runs the real checks. Keep what already works; a working setup that only looks different is not a problem.

Then show the folder tree with each file marked `keep` / `merge` / `delete` / `new` / `extend`, and the pipeline diagram, as `references/preview.md` describes. Add the plan to `.jansori/resystem.md`. Ask: "Shall I apply this on a new branch? I'll ask before each file."

## 3. Apply (on a new branch, approved items only)

Follow `references/apply.md` exactly. In short: check it's a git repo and the tree is clean, make a new branch `jansori/resystem-<date>`, then per file show the change and wait for a yes, apply only that file, and commit only the approved files, by path, on that branch (never push). Work the user already had uncommitted never goes into that commit. Outside git, stop or back up each file first, as the user chooses. Plugins, personal skills, user-level MCP servers and secrets are never changed by you: give the command or the step and let the user run it.

Finish with the audit run again (before → after counts), the project's checks run once, and a report of at most 8 lines: what changed on the branch, what was skipped, what the user still has to do, and how to merge or throw the branch away.

## Never

- Change anything before phase 3, or on the branch the user was on.
- Delete, rewrite or move a file without a yes for that file.
- Push, rebase, reset, force anything, or delete a branch.
- Print or copy a secret. If a committed file holds one, say which file and that the value should be moved to an environment variable and rotated, without showing it.
- Uninstall or disable plugins, skills or MCP servers outside the project.
