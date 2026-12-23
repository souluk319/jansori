---
name: orchestrate
description: Sets up a project so its agent can hand image, video, narration, finished-film and video-review jobs to the subscription CLIs the user is already signed in to (codex, agy, grok) instead of a paid API. Checks which CLIs are installed and signed in (read-only), asks which job goes to which CLI, then writes a project skill with the exact calls, scripts and safety rules, plus a routing table in context/orchestration.md. Use when the user wants agents to use their ChatGPT, Gemini or Grok subscription for media work, or says their agents never know how to call these CLIs.
---

# Jansori orchestrate

Agents don't know how to drive `codex`, `agy` or `grok` without a human explaining it every time. This skill writes that knowledge into the project once, so any agent (Claude Code or Codex) finds it there.

Read `references/recipes.md` first: it has what works, what is unverified, the calls, and the rules for every call. `references/narration-codex.md` and `references/review-agy.md` hold the two longer recipes and the rules behind them. Code for the five scripts is in `tools/` (CLI check, image/video call, narration, finished film or page, video review), installed the same way as the scaffold skill's tools (its `references/tools.md`).

Run it on its own in a project, or from the interview (Stage 8) and scaffold.

## Steps

1. **Check the CLIs.** Install `tools/check-clis.md` as `.agents/skills/subscription-cli/scripts/check_clis.py` (write, check the hash, run, as in the scaffold skill's `references/tools.md`) and run it. It only runs version and sign-in status commands. Show the user one line per CLI. Never read, print, copy or store tokens, auth files or keyring entries, and never open files under `~/.codex`, `~/.gemini`, `~/.grok` or similar to "check" a login.
   - `FAIL`: the user signs in themselves (`codex login`, `agy login`, `grok login`). Don't run sign-in for them.
   - `PAY_PER_USE` (codex): it is signed in with an API key, which bills per use. Say so; the subscription path needs `codex login` with ChatGPT.
   - `UNVERIFIED` (grok): there is no status command; the first real call shows it.
2. **Ask which job goes where.** One question, with the jobs the user does and the CLIs that can do them, marking each path's state from `recipes.md` (verified, unverified, not available). Suggest the verified path as the default and label it as your suggestion. Jobs: image, video, GIF, narration, finished film or page (these joined from one plan), video review, research. Never route video to agy. A job with no working CLI gets no row; say so.
3. **Ask the settings that need a person:** the narration voice (default `haetsal`; there is no confirmed male voice), the output folder (default `outputs/<provider>/<timestamp>/`, which should be gitignored), and how many calls in a row an agent may make before asking (Jansori suggests 3, since every call spends quota).
4. **Write the files** (show the list and wait for a yes first, unless scaffold's preview already showed them; never overwrite without a yes per file):
   - `.agents/skills/subscription-cli/SKILL.md` from `templates/skill-subscription-cli.md`.
   - `.agents/skills/subscription-cli/references/`: copy `references/recipes.md`, and `narration-codex.md` / `review-agy.md` if those jobs were chosen, unchanged.
   - `.agents/skills/subscription-cli/scripts/check_clis.py` (step 1) and `generate.py` from `tools/generate.md`, both hash-checked.
   - If narration was chosen: `narrate_codex.py` from `tools/narrate-codex.md`. If video review was chosen: `review_video.py` from `tools/review-video.md`. Same folder, hash-checked.
   - If finished films or pages were chosen: `produce.py` from `tools/produce.md`, hash-checked. With narration it also needs this version's `narrate_codex.py`; a project set up by Jansori 0.10 or earlier has an older one, so show the change and ask before replacing it.
   - Their dependencies: narration needs `numpy` and Playwright with Chromium; films and review need `ffmpeg` and `ffprobe`. Run `PY .agents/skills/subscription-cli/scripts/narrate_codex.py --check-deps` with the recording interpreter for narration. For film and review check `ffmpeg -version` and `ffprobe -version`. For review confirm `ffmpeg -hide_banner -filters` lists drawtext for audio timestamps and focus sheets. Report missing prerequisites and ask before installing anything. Without a yes, write the scripts anyway and say which runs will fail until it is installed.
   - `context/orchestration.md` from `templates/orchestration.md`, one row per chosen job, for example:
     `| Image | grok | \`python3 .agents/skills/subscription-cli/scripts/generate.py grok image "<prompt>"\` | \`outputs/grok/<time>/\` | unverified |`
     Narration: `| Narration | codex | \`python3 .agents/skills/subscription-cli/scripts/narrate_codex.py --scenes <scenes.json> --out-dir <dir>\` | \`<dir>/<id>.wav\` | verified |`
     Film: `| Film | grok + codex | \`python3 .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out outputs/<name>.mp4\` | \`outputs/<name>.mp4\` | verified without narration |` (a page is the same with `.html`)
     Review: `| Video review | agy | \`python3 .agents/skills/subscription-cli/scripts/review_video.py <video.mp4> --out-dir <dir> --script <scenes.json>\` | \`<dir>/review.json\` | verified |`
   - In `AGENTS.md`, under rules, one line: "Media jobs (image, video, narration, review) go through the subscription CLIs: read `context/orchestration.md` and the `subscription-cli` skill before calling any of them. Never switch to a paid API or another provider without asking." Create no AGENTS.md here if it doesn't exist; tell the user to run the interview first, or write only the skill and the context file.
   - Link the new skill into `.claude/skills/` with the scaffold skill's linker.
   - Add the output folder to `.gitignore` if the user agrees.
5. **Report** what was written, which rows are unverified, and which dependencies are still missing. Do not run a generation, narration or review call to "test" it unless the user asks: each call spends their quota. `produce.py --dry-run`, `narrate_codex.py --check-deps` (local only), `narrate_codex.py --list-voices` (Codex voice inventory only) and `review_video.py --skip-model` spend none and are fine to run.

## Never

- Use or set an API key, or fall back to a paid API, another provider or another voice without the user's word.
- Pass any flag or setting that approves tools for the user (no approve-all, skip-permissions or accept-edits mode, and no Codex approval policy that turns requests off). A refused tool is the user's call: report `NEEDS_APPROVAL` and ask.
- Decide a voice's gender, or call a model's review "approved". A person listens and approves.
- Treat a CLI's exit code or "done" message as success. Success is a valid file on disk.
- Work around a limit. `QUOTA` means stop and report.
