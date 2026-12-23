---
name: subscription-cli
description: How to make images, videos, GIFs, narration and whole finished films or pages, and review videos, with the codex, agy and grok CLIs the user is signed in to (subscription, no API key). Use before calling any of these CLIs or before any media job listed in context/orchestration.md.
---

# Subscription CLIs

Which job goes to which CLI is in `context/orchestration.md`. Calls, rules and known gaps are in `references/recipes.md`; narration in `references/narration-codex.md`; video review in `references/review-agy.md`. Python here means `{{python}}`.

## Before a batch

Run `{{python}} .agents/skills/subscription-cli/scripts/check_clis.py`. Every call spends the user's subscription quota, so before more than {{batch_limit}} calls in a row, say how many and ask.

## Image or video

```bash
{{python}} .agents/skills/subscription-cli/scripts/generate.py <provider> <image|video> "<prompt>" [--out <dir>]
```

It removes API keys from the environment, makes a fresh output folder, and prints JSON. Act on `status`:

| Status | Meaning | Do |
| --- | --- | --- |
| `PASS` | A new, valid file is in the output folder | Use it. If `path_verified` is false, tell the user this path is new |
| `QUOTA` | The subscription limit was hit | Stop and report. Don't retry or switch |
| `NEEDS_APPROVAL` | The CLI refused a tool it had to ask about | Tell the user which tool (see `log_tail`). They choose: run the prompt in that CLI themselves, or allow that one tool for that folder in the CLI's own settings. Don't retry with an approve-all flag |
| `UNVERIFIED` | The CLI said it finished but no file proves it | Read `log_tail`, report; don't claim it worked |
| `FAIL` | Error, timeout or bad file | Read `log_tail`, report |

GIF: make a video, then use the ffmpeg line in `references/recipes.md`.

## Narration

```bash
{{python}} .agents/skills/subscription-cli/scripts/narrate_codex.py --check-deps
{{python}} .agents/skills/subscription-cli/scripts/narrate_codex.py --scenes <scenes.json> --out-dir <dir> --voice {{voice}}
{{python}} .agents/skills/subscription-cli/scripts/narrate_codex.py --text "<line>" --out <file.wav> --voice {{voice}}
```

The scenes file is `{"scenes": [{"id": "s01", "text": "...", "direction": "..."}]}`; each line is saved as `<dir>/<id>.wav`, and existing WAVs are kept unless `--overwrite`. `--check-deps` checks numpy, Playwright and Chromium launch locally without Codex. `--list-voices` only lists voices and cannot confirm recording readiness. Act on the exit code:

| Code | Meaning | Do |
| --- | --- | --- |
| 0 | Every line recorded and its transcript matched | A person listens before it ships |
| 4 | Voice not in the list | Report the printed list. Don't pick another voice |
| 5 | Not a ChatGPT login, or local recording dependencies failed | Report it. Installing is the user's call |
| 10 to 15 | The line failed after retries (no speech, disconnect, mismatch, stopped early, extra words, another line mixed in) | Report the line and code. Don't edit the text to make it pass |
| 2, 3, 16 | Scenes file changed, another run holds the file, save failed | Re-run once the cause is gone |

## A finished film or page

When the user wants the whole piece, not single files, write a plan, agree the script with them, then:

```bash
{{python}} .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out <name>.mp4 --dry-run   # counts the calls, spends nothing
{{python}} .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out <name>.mp4             # or .gif, or .html for a page
```

```json
{"title": "Meet Lumen", "size": "1280x720", "fit": "cover", "voice": "haetsal",
 "scenes": [
  {"id": "s01", "visual": {"make": "video", "by": "grok", "prompt": "..."}, "text": "The spoken line.", "direction": "calm, slow"},
  {"id": "s02", "visual": {"file": "assets/screen.png"}, "text": "The next line.", "seconds": 4}
 ]}
```

The fields are explained in `references/recipes.md`. It prints the same `status` values as above, with `scene` naming where it stopped, and `file` for the finished piece. After `QUOTA`, the same plan run within a day makes only what is missing. When narration stops, `reason` has its code from the table above.

## Video review

```bash
{{python}} .agents/skills/subscription-cli/scripts/review_video.py <video.mp4> --out-dir <dir> --script <scenes.json> [--focus 3.0-6.5 --question "..."]
{{python}} .agents/skills/subscription-cli/scripts/review_video.py <line.wav> --out-dir <dir> --expect "<line>"
```

For local measurements only use `--skip-model`. If FFmpeg lacks drawtext, timestamped audio and focus sheets are unavailable. Put a build with drawtext first on PATH before retrying.

It writes `<dir>/review.json` and `review.md`. Exit 0 means the requested checks completed, 4 means findings need a look (read `review.md`), 2 means unverified (the model didn't get the picture or sound, or agy isn't available), 3 means the self-test failed. None of these is approval: a person watches and listens. Run with `--check` before calling a video reviewed; it says whether a complete review exists for the current file.

## Rules

- No API keys, no paid API, no other provider or voice without the user's word.
- Never pass a flag or setting that approves tools for the user (no approve-all, skip-permissions or accept-edits mode). A refused tool goes back to the user.
- Never read, print or store tokens or auth files.
- A person decides a voice's gender and approves the result. A model's review is not approval.
