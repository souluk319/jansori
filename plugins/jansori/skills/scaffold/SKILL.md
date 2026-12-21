---
name: scaffold
description: Writes the project's agent harness skeleton (AGENTS.md, CLAUDE.md, context/, specs/, IMPLEMENTATION_PLAN.md, project skills, rules, loop/verify.sh) from the answers in .jansori/answers.md. Use right after interview, or when the user asks to (re)generate the skeleton from existing answers. Requires .jansori/answers.md; if it is missing, run interview first.
---

# Jansori scaffold

Templates live in `templates/` next to this file, references in `references/`, and the code of Jansori's own checks in `tools/` (as Markdown; `references/tools.md` says how to install and run it). The template for the project's `AGENTS.md` is `templates/agents-file.md` and for `CLAUDE.md` it is `templates/claude-file.md`: write them to the project under their real names.

## Steps

1. **Read** `.jansori/answers.md`. If it is missing or has no `## Goal`, stop and run `interview` instead.
2. **Plan the file list** from the preset (see the table below), then show it as pictures, following `references/preview.md`: a folder tree with every file marked `new`, `extend` or `skip`, and a pipeline diagram of how one plan item flows through verify and review. Save the same to `.jansori/preview.md`. Wait for a yes. If the interview already showed the preview and nothing changed since, don't repeat it; ask once. Never overwrite an existing file without an explicit yes for that file.
3. **Write each file** from its template. Fill every `{{placeholder}}` from the answers. Rules:
   - Use the user's words for goals and rules. Do not invent requirements, commands or tools they did not agree to.
   - If a value is unknown, write `TODO(ask): <what is missing>` instead of guessing.
   - Write in the language chosen for instruction files. Keep file names, commands and `<!-- jansori:... -->` markers as they are.
   - `{{review_step_or_remove}}` in `AGENTS.md`: for `existing-code` (or if the user asked for reviews), write this line in the chosen language and renumber the list; otherwise remove it.
     `4. Have the change reviewed against its spec: the jansori reviewer agent if you have it, otherwise a separate read-only pass of your own over git status, git diff HEAD and new untracked files. Fix or report every gap before ticking the item.`
   - Put the reality check's limits in AGENTS.md "Known limits" and its risks at the top of `IMPLEMENTATION_PLAN.md`; if a risk is a blocker, make resolving it the first plan item.
   - Keep `AGENTS.md` under ~150 lines: commands, rules, map. Status and progress never go in it; they go in `IMPLEMENTATION_PLAN.md`.
4. **Project skills.** Create `.agents/skills/` as the one real location (Codex reads it), then make each skill readable at `.claude/skills/` so Claude Code reads the same files. Do it with the skill linker: follow `references/tools.md` (write `tools/link-skills.md` into the project as `.jansori/tools/link_skills.py`, check its hash, run it). It links each skill, skips anything already at `.claude/skills/<name>`, and where symlinks are not allowed (some Windows setups and network drives) copies the folder with a `.jansori-copy` marker. Tell the user about any skip or copy; a copied skill is edited in `.agents/skills/<name>` and refreshed with `--refresh`.
   Without Python, do the same by hand from the project root, once per skill:
   ```bash
   mkdir -p .claude/skills
   ln -s ../../.agents/skills/<name> .claude/skills/<name>
   ```
   If the link fails, copy the folder instead and add an empty `.jansori-copy` file inside the copy.
   Default skill to create: `verify` from `templates/skill-verify.md` (tells any agent how to run `loop/verify.sh`). Add others only if the interview named a repeated workflow.
5. **verify.sh.** Take the script from `templates/verify-script.md`, fill in the agreed checks, save it as `loop/verify.sh` in the project and `chmod +x` it. On Windows, Git does not record that bit: tell the user to stage it with `git add --chmod=+x loop/verify.sh`, or it won't run on a macOS or Linux clone. Then run it once (in PowerShell, with the Git Bash command from `templates/skill-verify.md`) and report the result honestly. A failing verify on a brand-new project is fine; say what fails and why.
6. **Orchestration.** If `.jansori/answers.md` has an `## Orchestration` section with at least one job, follow the `orchestrate` skill's step 4 with those answers (it writes the `subscription-cli` project skill, its scripts and `context/orchestration.md`, and adds one rule to `AGENTS.md`). Show these files in the step 2 preview too.
7. **Check the skeleton** with the skeleton check: follow `references/tools.md` (write `tools/check-skeleton.md` into the project as `.jansori/tools/check_skeleton.py`, check its hash, run it). Fix every error and run it again until it reports 0 errors; list the warnings in your report. Without Python, check by hand against `references/checklist.md` and say so.
8. **Report** in at most 6 lines: files written, what verify said, the first item in `IMPLEMENTATION_PLAN.md`, and how to start ("open Claude Code or Codex here and say: start the first plan item").

Do not commit, push, or install anything as part of scaffolding unless the user asks.

## Files by preset

| File | solo-fast | existing-code | Template |
| --- | --- | --- | --- |
| `AGENTS.md` | yes | yes (+ project map) | `agents-file.md` |
| `CLAUDE.md` | yes | yes | `claude-file.md` |
| `context/user-profile.md` | yes | yes | `user-profile.md` |
| `context/toolchain.md` | yes | yes | `toolchain.md` |
| `context/taste.md` | yes | yes | `taste.md` |
| `specs/<topic>.md` (one per topic) | yes | yes | `spec.md` |
| `IMPLEMENTATION_PLAN.md` | yes | yes | `IMPLEMENTATION_PLAN.md` |
| `.agents/skills/verify/SKILL.md` (+ link) | yes | yes | `skill-verify.md` |
| `loop/verify.sh` | yes | yes | `verify-script.md` |
| `.claude/rules/<area>.md` | no | yes, 1–3 from code areas | `rule.md` |
| `context/orchestration.md` + `.agents/skills/subscription-cli/` | if chosen | if chosen | `orchestrate` skill's `templates/` |

`.jansori/answers.md` stays in the repo as the record of the interview; the user may delete or gitignore it.
