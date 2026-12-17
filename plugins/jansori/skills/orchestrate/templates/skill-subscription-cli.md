---
name: subscription-cli
description: How to produce a finished film (MP4 or GIF) or illustrated page (HTML) from a plan, and review videos, with the codex, agy and grok CLIs the user is signed in to (subscription, no API key). Use before calling any of these CLIs or before any job listed in context/orchestration.md.
---

# Subscription CLIs

Which job goes to which CLI is in `context/orchestration.md`. Calls, rules and known gaps are in `references/recipes.md`; narration in `references/narration-codex.md`; video review in `references/review-agy.md`. Python here means `{{python}}`.

## Before a batch

Run `{{python}} .agents/skills/subscription-cli/scripts/check_clis.py`. Every call spends the user's subscription quota. `produce.py` with `--dry-run` counts the calls a piece needs without spending any; before more than {{batch_limit}} calls, say how many and ask.

## A film or a page

Write a plan, agree the script with the user, then:

```bash
{{python}} .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out <name>.mp4 --dry-run
{{python}} .agents/skills/subscription-cli/scripts/produce.py <plan.json> --out <name>.mp4    # or .gif, or .html for a page
```

```json
{"title": "Meet Lumen", "size": "1280x720", "fit": "cover", "voice": "haetsal",
 "scenes": [
  {"id": "s01", "visual": {"make": "video", "by": "grok", "prompt": "..."}, "text": "The spoken line.", "direction": "calm, slow"},
  {"id": "s02", "visual": {"file": "assets/screen.png"}, "text": "The next line.", "seconds": 4}
 ]}
```

The fields are explained in `references/recipes.md`. It generates the parts, joins them, and leaves one finished file. Act on `status` (`scene` names the scene it stopped at):

| Status | Meaning | Do |
| --- | --- | --- |
| `PASS` | The finished piece is at `file` | Show it. A person watches and listens before it ships |
| `QUOTA` | The subscription limit was hit | Stop and report. Don't switch. Running the same plan later (within a day) makes only what is missing |
| `NEEDS_APPROVAL` | The CLI refused a tool it had to ask about | Tell the user which tool (see `log_tail`). They choose: allow it in the CLI's own settings, give the scene to another CLI, or use their own file for it. Don't retry with an approve-all flag |
| `UNVERIFIED` | The CLI said it finished but no file proves it | Read `log_tail`, report; don't claim it worked |
| `FAIL` | Error, timeout, bad plan or bad file | Read `reason` and `log_tail`, report |

To change one scene, edit the plan and make the piece again; after a finished run every generated part is made anew, so say how many calls that takes.

When narration stops, `reason` has its code: 4 voice not in the list (`narrate_codex.py --list-voices` shows them and spends nothing; don't pick another voice yourself), 5 not a ChatGPT login or numpy/Playwright missing, 10 to 15 the line failed after retries (don't edit the text to make it pass), 2, 3 or 16 run it again once the cause is gone.

## Video review

```bash
{{python}} .agents/skills/subscription-cli/scripts/review_video.py <video.mp4> --out-dir <dir> --script <scenes.json> [--focus 3.0-6.5 --question "..."]
```

`--script` takes the film's plan, if every scene has `text`. It writes `<dir>/review.json` and `review.md`. Exit 0 means the requested checks completed, 4 means findings need a look (read `review.md`), 2 means unverified (the model didn't get the picture or sound, or agy isn't available), 3 means the self-test failed. None of these is approval: a person watches and listens. Run with `--check` before calling a video reviewed; it says whether a complete review exists for the current file.

## Rules

- Parts stay inside the piece: don't copy them out of the work folder, run a one-off generation call, or cut a piece up to get a single picture, clip or recording.
- No API keys, no paid API, no other provider or voice without the user's word.
- Never pass a flag or setting that approves tools for the user (no approve-all, skip-permissions or accept-edits mode). A refused tool goes back to the user.
- Never read, print or store tokens or auth files.
- A person decides a voice's gender and approves the result. A model's review is not approval.
