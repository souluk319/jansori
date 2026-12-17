---
name: subscription-cli
description: How to make images, videos, GIFs and narration, and review videos, with the codex, agy and grok CLIs the user is signed in to (subscription, no API key). Use before calling any of these CLIs or before any media job listed in context/orchestration.md.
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
| `UNVERIFIED` | The CLI said it finished but no file proves it | Read `log_tail`, report; don't claim it worked |
| `FAIL` | Error, timeout or bad file | Read `log_tail`, report |

GIF: make a video, then use the ffmpeg line in `references/recipes.md`.

## Narration and review

Follow `references/narration-codex.md` or `references/review-agy.md`. Narration voice: `{{voice}}`.

## Rules

- No API keys, no paid API, no other provider or voice without the user's word.
- `grok --always-approve` only in a new, empty folder made for that call.
- Never read, print or store tokens or auth files.
- A person decides a voice's gender and approves the result. A model's review is not approval.
