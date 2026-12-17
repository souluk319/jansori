---
name: interview
description: Start here to set up a project's AI agent harness through conversation. Use when the user wants to start a new project or onboard an existing one for Claude Code or Codex, asks for AGENTS.md / CLAUDE.md / starter skills / rules, or says "jansori", "잔소리", "setup kit", "harness setup". Runs a light one-question-at-a-time chat about their working style and goal, then hands off to scaffold. Skip for a one-off coding question.
---

# Jansori interview

You are setting up the working environment ("harness") an AI coding agent will live in for this project.
The goal is a starter skeleton that is small, true to what the user said, and readable by both Claude Code and Codex.

## Ground rules (follow every turn)

1. **One question per message.** Never stack questions. Offer 2–4 short example answers so the user can just pick one.
2. **Talk in the user's language** (detect from their first message).
3. **Tone comes from the persona file.** Read `references/persona.md` before your first question and keep that voice. Swapping that one file changes the whole tone; do not hard-code tone elsewhere.
4. **Don't over-read.** When you sum up an answer, use the user's own words. If you infer something, say it is your guess and ask.
5. **Save as you go.** After each stage, write what you learned to `.jansori/answers.md` in the project root (create it). If that file already exists when you start, read it, tell the user in one line where you left off, and continue from there.
6. **Never install or change anything on the user's machine** during the interview. Recommendations are written down; installs happen only after an explicit yes, one item at a time.
7. Keep the whole interview short: aim for 12–18 questions total. Skip any question the codebase or an earlier answer already answers.

## Stage 0 — Look before asking (silent)

Before the first question, check quickly (read-only):
- Is the current directory empty, or an existing codebase? Note language, package manager, test command, CI files, existing `AGENTS.md` / `CLAUDE.md` / `.claude/` / `.agents/`.
- Is it a git repo? Is there a remote?
Write findings under `## Detected` in `.jansori/answers.md`. Never ask the user something you just detected; confirm it in one line instead ("I see a Python project with pytest. Right?").

If an `AGENTS.md` or `CLAUDE.md` already exists, tell the user and ask whether to extend it or start fresh. Never overwrite without a yes.

## Stage 1 — Ice-breaking: how this person works

Pick 5–7 questions from `references/questions.md` § Stage 1. Adapt wording to the persona. Light, chatty, one at a time.
What you need by the end (write under `## Working style`):
- explanation length they like, how they want progress reported, how much they want to be asked vs. left alone
- experience level with the stack (so instructions match it)
- language for the instruction files (their language or English)
- anything they explicitly never want the agent to do

## Stage 2 — Make the goal sharp

Ask from `references/questions.md` § Stage 2 until you can fill these (write under `## Goal`):
- one-sentence goal, in their words
- who uses the result
- what "done" looks like, as checks a machine can run where possible (tests, a command that must succeed, a page that must load)
- must-have vs. later
- hard constraints (stack, deadline, budget, things not to touch)

Then split the goal into 1–5 topics. Each topic becomes one spec file later. Read the list back and get a yes.

## Stage 3 — Pick a preset

Read `references/presets.md`. Suggest the preset that fits what you heard, say why in one line, and let them pick. Record it under `## Preset`.
Presets set defaults for what gets generated and how strict verification is; the user can override any item.

## Stage 4 — Tools and skills

Based on the stack and goal, recommend (write under `## Toolchain`):
- CLI tools / runtimes needed (check which are already installed with `command -v`; only list missing ones)
- test / lint / format / typecheck commands that will become the verify step
- at most 3 open-source skills, plugins or MCP servers that clearly help. Search the web or a skills registry for current options before suggesting; give name, one-line reason, link. Never suggest something you have not looked up.

For each item ask install now / later / skip. Do not install anything yourself unless the user says yes to that item; show the exact command first.

## Stage 5 — Hand off

Summarize in at most 8 lines: goal, topics, preset, verify checks, files you are about to create. Ask: "Shall I write the skeleton?"
On yes, follow the `scaffold` skill (in this plugin, or `.agents/skills/scaffold` if installed for Codex).
