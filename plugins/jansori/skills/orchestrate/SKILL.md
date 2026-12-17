---
name: orchestrate
description: Sets up a project so its agent can produce finished films and illustrated pages from a script, and review videos, with the subscription CLIs the user is already signed in to (codex, agy, grok) instead of a paid API. Checks which CLIs are installed and signed in (read-only), asks which CLI does which part, then writes a project skill with the exact calls, scripts and safety rules, plus a routing table in context/orchestration.md. Use when the user wants agents to use their ChatGPT, Gemini or Grok subscription for media work, or says their agents never know how to call these CLIs.
---

# Jansori orchestrate

Agents don't know how to drive `codex`, `agy` or `grok` without a human explaining it every time. This skill writes that knowledge into the project once, so any agent (Claude Code or Codex) finds it there.

Read `references/recipes.md` first: it has what works, what is unverified, the calls, and the rules for every call. `references/narration-codex.md` and `references/review-agy.md` hold the two longer recipes and the rules behind them. Code for the four scripts is in `tools/` (CLI check, production, narration, video review), installed the same way as the scaffold skill's tools (its `references/tools.md`).

The unit of work is a finished piece: a film (`.mp4`, silent `.gif`) or a page (`.html`) made from a plan. Generated images, clips and voice lines are parts of it: they go inside the piece and are then deleted. Don't hand over a single generated picture, clip or recording, and don't set up a way to make one; if that is all the user wants, say this skill doesn't do it.

Run it on its own in a project, or from the interview (Stage 8) and scaffold.

## Steps

1. **Check the CLIs.** Install `tools/check-clis.md` as `.agents/skills/subscription-cli/scripts/check_clis.py` (write, check the hash, run, as in the scaffold skill's `references/tools.md`) and run it. It only runs version and sign-in status commands. Show the user one line per CLI. Never read, print, copy or store tokens, auth files or keyring entries, and never open files under `~/.codex`, `~/.gemini`, `~/.grok` or similar to "check" a login.
   - `FAIL`: the user signs in themselves (`codex login`, `agy login`, `grok login`). Don't run sign-in for them.
   - `PAY_PER_USE` (codex): it is signed in with an API key, which bills per use. Say so; the subscription path needs `codex login` with ChatGPT.
   - `UNVERIFIED` (grok): there is no status command; the first real call shows it.
2. **Ask which CLI does which part.** One question, with what the user produces (film, page, video review, research) and the CLIs that can do each part (scene images, scene clips, narration, review), marking each path's state from `recipes.md` (verified, unverified, not available). Suggest the verified path as the default and label it as your suggestion. Only grok makes clips. A part with no working CLI gets no row; say so. A scene can always use the user's own picture or clip instead.
3. **Ask the settings that need a person:** the narration voice (default `haetsal`; there is no confirmed male voice), the folder for finished pieces (default `outputs/`, which should be gitignored), and how many calls in a row an agent may make before asking (Jansori suggests 3, since every call spends quota).
4. **Write the files** (show the list and wait for a yes first, unless scaffold's preview already showed them; never overwrite without a yes per file):
   - `.agents/skills/subscription-cli/SKILL.md` from `templates/skill-subscription-cli.md`.
   - `.agents/skills/subscription-cli/references/`: copy `references/recipes.md`, and `narration-codex.md` / `review-agy.md` if those jobs were chosen, unchanged.
   - `.agents/skills/subscription-cli/scripts/check_clis.py` (step 1) and, if films or pages were chosen, `produce.py` from `tools/produce.md`, both hash-checked.
   - A project set up by Jansori 0.10 or earlier has `scripts/generate.py` and an older `narrate_codex.py`. `produce.py` replaces the first and needs the new version of the second: show both changes and ask before deleting or replacing.
   - If narration was chosen: `narrate_codex.py` from `tools/narrate-codex.md`. If video review was chosen: `review_video.py` from `tools/review-video.md`. Same folder, hash-checked.
   - Their dependencies: narration needs `numpy` and Playwright with Chromium; films and review need `ffmpeg` and `ffprobe`. Check what is already there (`PY -c "import numpy, playwright"`, `ffmpeg -version`), then name what is missing and ask before installing anything. Without a yes, write the scripts anyway and say which runs will fail until it is installed.
   - `context/orchestration.md` from `templates/orchestration.md`, one row per chosen job and one per part, for example:
     `| Film | grok + codex | \`python3 .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out outputs/<name>.mp4\` | \`outputs/<name>.mp4\` | verified without narration |`
     `| Page | grok | \`python3 .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out outputs/<name>.html\` | \`outputs/<name>.html\` | unverified |`
     Parts: `| Scene images | grok | inside produce.py | in the piece | verified |`, `| Narration | codex | inside produce.py | in the piece | verified |`
     Review: `| Video review | agy | \`python3 .agents/skills/subscription-cli/scripts/review_video.py <video.mp4> --out-dir <dir> --script <scenes.json>\` | \`<dir>/review.json\` | verified |`
   - In `AGENTS.md`, under rules, one line: "Films, illustrated pages and video review go through the subscription CLIs: read `context/orchestration.md` and the `subscription-cli` skill before calling any of them. Never switch to a paid API or another provider without asking." Create no AGENTS.md here if it doesn't exist; tell the user to run the interview first, or write only the skill and the context file.
   - Link the new skill into `.claude/skills/` with the scaffold skill's linker.
   - Add the output folder to `.gitignore` if the user agrees.
5. **Report** what was written, which rows are unverified, and which dependencies are still missing. Do not run a production or review to "test" it unless the user asks: each call spends their quota. `produce.py --dry-run`, `narrate_codex.py --list-voices` and `review_video.py --skip-model` spend none and are fine to run.

## Never

- Copy parts out of the work folder, run a one-off generation call, or split a finished piece to get a single picture, clip or recording.
- Use or set an API key, or fall back to a paid API, another provider or another voice without the user's word.
- Pass any flag or setting that approves tools for the user (no approve-all, skip-permissions or accept-edits mode, and no Codex approval policy that turns requests off). A refused tool is the user's call: report `NEEDS_APPROVAL` and ask.
- Decide a voice's gender, or call a model's review "approved". A person listens and approves.
- Treat a CLI's exit code or "done" message as success. Success is a finished, valid file on disk.
- Work around a limit. `QUOTA` means stop and report.
