---
name: scaffold
description: Writes the project's agent harness skeleton (AGENTS.md, CLAUDE.md, context/, specs/, IMPLEMENTATION_PLAN.md, project skills, rules, loop/verify.sh) from the answers in .jansori/answers.md. Use right after interview, or when the user asks to (re)generate the skeleton from existing answers. Requires .jansori/answers.md; if it is missing, run interview first.
---

# Jansori scaffold

Templates live in `templates/` next to this file. Scripts live in `scripts/`.

## Steps

1. **Read** `.jansori/answers.md`. If it is missing or has no `## Goal`, stop and run `interview` instead.
2. **Plan the file list** from the preset (see the table below), then show it as pictures, following `references/preview.md`: a folder tree with every file marked `new`, `extend` or `skip`, and a pipeline diagram of how one plan item flows through verify and review. Save the same to `.jansori/preview.md`. Wait for a yes. If the interview already showed the preview and nothing changed since, don't repeat it; ask once. Never overwrite an existing file without an explicit yes for that file.
3. **Write each file** from its template. Fill every `{{placeholder}}` from the answers. Rules:
   - Use the user's words for goals and rules. Do not invent requirements, commands or tools they did not agree to.
   - If a value is unknown, write `TODO(ask): <what is missing>` instead of guessing.
   - Write in the language chosen for instruction files.
   - Put the reality check's limits in AGENTS.md "Known limits" and its risks at the top of `IMPLEMENTATION_PLAN.md`; if a risk is a blocker, make resolving it the first plan item.
   - Keep `AGENTS.md` under ~150 lines: commands, rules, map. Status and progress never go in it; they go in `IMPLEMENTATION_PLAN.md`.
4. **Project skills.** Create `.agents/skills/` as the one real location (Codex reads it). For each skill, link it into `.claude/skills/` so Claude Code reads the same files:
   `bash <this skill dir>/scripts/link_skills.sh <project root>`
   Default skill to create: `verify` from `templates/skill-verify.md` (tells any agent how to run `loop/verify.sh`). Add others only if the interview named a repeated workflow.
5. **verify.sh.** Fill `templates/verify.sh` with the agreed checks, save as `loop/verify.sh`, `chmod +x`. Then run it once and report the result honestly. A failing verify on a brand-new project is fine; say what fails and why.
6. **Check the skeleton:** `python3 <this skill dir>/scripts/check_skeleton.py <project root>`. Fix anything it reports.
7. **Report** in at most 6 lines: files written, what verify said, the first item in `IMPLEMENTATION_PLAN.md`, and how to start ("open Claude Code or Codex here and say: start the first plan item").

Do not commit, push, or install anything as part of scaffolding unless the user asks.

## Files by preset

| File | solo-fast | existing-code | Template |
| --- | --- | --- | --- |
| `AGENTS.md` | yes | yes (+ project map) | `AGENTS.md` |
| `CLAUDE.md` | yes | yes | `CLAUDE.md` |
| `context/user-profile.md` | yes | yes | `user-profile.md` |
| `context/toolchain.md` | yes | yes | `toolchain.md` |
| `context/taste.md` | yes | yes | `taste.md` |
| `specs/<topic>.md` (one per topic) | yes | yes | `spec.md` |
| `IMPLEMENTATION_PLAN.md` | yes | yes | `IMPLEMENTATION_PLAN.md` |
| `.agents/skills/verify/SKILL.md` (+ link) | yes | yes | `skill-verify.md` |
| `loop/verify.sh` | yes | yes | `verify.sh` |
| `.claude/rules/<area>.md` | no | yes, 1–3 from code areas | `rule.md` |

`.jansori/answers.md` stays in the repo as the record of the interview; the user may delete or gitignore it.
