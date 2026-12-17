# Running Jansori's tools

The plugin ships its checks as Markdown, not as program files. Each tool's code sits in a fenced block in `tools/`. You write that code into the user's project and run it there, so the plugin folder itself never runs anything.

| Tool | Code in | Write it to |
| --- | --- | --- |
| Skeleton check | `tools/check-skeleton.md` | `.jansori/tools/check_skeleton.py` |
| Skill linker | `tools/link-skills.md` | `.jansori/tools/link_skills.py` |
| Subscription CLI check | the orchestrate skill's `tools/check-clis.md` | `.agents/skills/subscription-cli/scripts/check_clis.py` |
| Generation call | the orchestrate skill's `tools/generate.md` | `.agents/skills/subscription-cli/scripts/generate.py` |
| Finished film or page | the orchestrate skill's `tools/produce.md` | `.agents/skills/subscription-cli/scripts/produce.py` |
| Narration | the orchestrate skill's `tools/narrate-codex.md` | `.agents/skills/subscription-cli/scripts/narrate_codex.py` |
| Video review | the orchestrate skill's `tools/review-video.md` | `.agents/skills/subscription-cli/scripts/review_video.py` |
| Harness audit | the resystem skill's `tools/audit-harness.md` | `.jansori/tools/audit_harness.py` |

All are Python 3 and work on macOS, Linux and Windows. All but narration use the standard library only. Narration also needs `numpy` and Playwright with Chromium; films and video review need `ffmpeg` and `ffprobe`. Installing those is the user's call: name what is missing and ask first.

## 1. Find Python

Try these in order and use the first that prints `Python 3.x`:

```bash
python3 --version
python --version
py -3 --version
```

Call the one that works `PY` below (on Windows it is often `python` or `py -3`). If none works, skip to "No Python" at the end.

## 2. Write the tool

Copy the fenced code from the tool's Markdown file into the project file named in the table, character for character, with your file-writing tool. Do not retype it from memory and do not change it.

## 3. Check the copy

Run this from the project root (replace `PY` and the file name):

```bash
PY -c "import hashlib,sys;d=open(sys.argv[1],'rb').read().replace(b'\r\n',b'\n').rstrip()+b'\n';print(hashlib.sha256(d).hexdigest())" .jansori/tools/check_skeleton.py
```

It must print the SHA-256 given in the tool's Markdown file. If it does not, write the file again from the Markdown and check once more. If it still does not match, delete the file, do the manual fallback below, and tell the user the automatic check could not be installed.

You only need to write a tool once per project. Before running a tool on a later day, check its hash again; if it does not match (for example after a Jansori update), write it again.

## 4. Run it

From the project root:

```bash
PY .jansori/tools/link_skills.py .
PY .jansori/tools/check_skeleton.py .
```

The orchestrate and resystem tools run the same way; their arguments are in those skills.

Report what it printed. Fix every `error:` line, run it again, and list the `warn:` lines in your report. Do not edit the tool to make a check pass.

## No Python

Say so to the user in one line, then do the same work by hand: link skills with the commands in the scaffold skill's step 4, and check the skeleton against `checklist.md` (same checks, written out).

`.jansori/` holds the interview answers and these tools; the user may gitignore it.
