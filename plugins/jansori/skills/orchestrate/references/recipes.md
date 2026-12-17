# Subscription CLI recipes

How to call `codex`, `agy` (Antigravity, Gemini) and `grok` that the user is already signed in to, so the work runs on their subscription with no API key. Source: the user's own tested notes, checked on 2026-12-17 with agy 1.5.32, codex-cli 0.178.0 and grok 1.0.112. Versions change: when a call stops working, check `--help` before changing anything else.

## What works (as of 2026-12-17)

| Provider | Job | State |
| --- | --- | --- |
| grok | Image | **Verified**: 1024x1024 JPG saved in the given folder (about 52 s) |
| grok | Video | **Verified**: 6 s, 480x480, H.264 + AAC, saved in the given folder (about 122 s) |
| codex | Narration (GPT Live voice) | **Verified** in production with a subscription login: `narration-codex.md` |
| codex | Image | Call connects; file saving **unverified** (usage limit hit during testing) |
| agy | Audio-visual review of an MP4 | **Verified** in use: `review-agy.md` |
| agy | Image | Call connects; file saving **unverified** (429 `RESOURCE_EXHAUSTED` during testing) |
| agy | Video | **Not available**: the non-interactive tool list has `generate_image` only |
| agy | Research | `search_web` and `read_url_content` are in the tool list; **not tried** |
| any | GIF | Make a video first, then convert with ffmpeg (below). Verified on a grok video |

Subscription limits still apply when a CLI is called this way. Report a hit limit as `QUOTA`; never work around it.

## Rules for every call

1. Find the program with `shutil.which`. On Windows try `codex.exe`, then `codex.cmd`, then `codex`.
2. Remove API keys from the child's environment: drop every variable whose name ends in `_API_KEY` (this covers the OpenAI, Codex, Gemini, Google and xAI keys), never read or print their values. The subscription is the path; a paid API is used only when the user asks for it.
3. When the subscription path is blocked, stop and report it. Never switch silently to a paid API, another provider or another voice.
4. Always set a timeout. Give the prompt on stdin or close stdin, so the CLI never waits for input.
5. Exit code 0 or a "done" answer is not success. Success is a new file on disk with the right type and a size above zero.
6. A retry never overwrites a good file: write to a temp file, then `os.replace`.
7. Report one of four states: `PASS`, `FAIL`, `QUOTA`, `UNVERIFIED` (the CLI said it finished but no file proves it).
8. Force UTF-8 output in Python (`sys.stdout.reconfigure(encoding="utf-8")`). On Windows the default code page (for example cp949) raises `UnicodeEncodeError` on CLI logs.
9. Never read, print, copy or store tokens, auth files or keyring entries. A sign-in check uses the CLI's own status command only.

`scripts/generate.py` (from `../tools/generate.md`) follows all of these for image and video; `narrate_codex.py` and `review_video.py` (from `../tools/narrate-codex.md` and `../tools/review-video.md`) follow them for narration and review.

## Sign-in checks (read-only, no quota)

| Provider | Command | Meaning |
| --- | --- | --- |
| codex | `codex login status` | exit 0 and "ChatGPT" in the text: subscription. Exit 0 otherwise: an API key login, which is not the subscription path. Exit 1: not signed in |
| agy | `agy login --status` | exit 0: signed in. Exit 1: not signed in |
| grok | none documented | Sign-in can only be seen by a real call. Report `UNVERIFIED`; if a call fails on sign-in, the user runs `grok login` |

`scripts/check_clis.py` (from `../tools/check-clis.md`) runs exactly these.

## Calls

Run every call from the output folder, with the API keys removed.

**codex** (image; prompt on stdin, which also avoids broken arguments through `codex.cmd` on Windows):

```text
codex exec --skip-git-repo-check -s workspace-write -C <out_dir> --json -
```

**grok** (image or video). `--always-approve` approves every tool the agent wants to run, so run it only in a new, empty folder made for this one call:

```text
grok -p "<task>" --cwd <empty_out_dir> --always-approve --output-format json
```

**agy** (image, review, research). `--add-dir` and `--mode accept-edits` come from the user's working setup, not from the headless docs; in testing the log still showed `permission_mode: request-review`, so saving files may be blocked:

```text
agy -p "<task>" --add-dir <out_dir> --mode accept-edits --output-format stream-json --print-timeout <N>s
```

agy's stdout is JSON Lines. Success is the line with `event == "result"` and `result.status == "SUCCESS"`; the answer is `result.response`. Lines with `step_update.step_type == "tool"` and `state == "DONE"` record the tools it ran. Pick the model with `--model`; list models with `agy models`.

The task text for generation says: use your image (or video) generation tool, save the file in `<out_dir>` (absolute path), do not draw it with code instead, and if you cannot use the tool, only say why.

## Where files end up

Default output folder: `outputs/<provider>/<YYYYMMDD-HHMMSS>/` in the project, always passed to the CLI as an absolute path.

| Provider | Where it saves on its own | What to do |
| --- | --- | --- |
| codex image | `$CODEX_HOME/generated_images/<thread-id>/exec-<uuid>.png` (`$CODEX_HOME` defaults to `~/.codex`) | Copy new files into the output folder (`generate.py` does this) |
| grok | `~/.grok/sessions/<work folder>/<session-id>/images` and `videos` | When told an absolute path, it copies the file there itself. Check the file |
| agy | Not known yet | Ask for an absolute path, then check the file |

## Provider notes

- **grok** reads the user's global instructions, hooks and MCP settings, so its log can contain unrelated text. Judge by files, not by its answer.
- **grok video**: given the absolute path of an image in the prompt, it used that image as the first frame. Free and X Basic tiers get an upgrade message instead of a video. In ZDR mode it fails without a user-owned storage bucket; a local path does not fix that, so pass the error on as it is.
- **grok MP4** files carry an extra MJPEG cover stream besides video and audio.
- **grok cost field**: the JSON log showed `total_cost_usd` 0.30 for a video while the account had no API key and no extra credits, so the user judged it to be inside the plan. Don't treat that field as a charge, and don't promise it is free either: say what the log shows.
- **agy** has no video generation in non-interactive mode.

## GIF

```text
ffmpeg -i in.mp4 -vf "fps=12,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" out.gif
```

## Windows

- Run Python as `python` or `py -3` if `python3` is not there.
- `codex` is often `codex.cmd`; send prompts on stdin, never as an argument.
- Keep UTF-8 output on (rule 8). In PowerShell, quote paths with spaces.
