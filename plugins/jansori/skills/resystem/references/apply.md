# Applying the plan

Every change happens on a new branch, one approved file at a time. The user's own branch is never touched.

## 1. Before anything

From the project root:

```bash
git rev-parse --is-inside-work-tree
git status --porcelain
git branch --show-current
```

- **Not a git repo:** say so and offer two choices, then wait: stop here (the plan in `.jansori/resystem.md` stays), or go on with a backup of every file before it changes, under `.jansori/backup/<YYYYMMDD-HHMMSS>/` at the same relative path. Don't run `git init` unless they ask.
- **Uncommitted changes** (ignore `.jansori/`, which phase 1 made): show the list and ask them to commit or stash it themselves first. Don't stash, reset or commit their work for them. Go on only once `git status --porcelain` shows nothing but `.jansori/`, or they say to carry the changes onto the new branch. Carried changes stay uncommitted: note the list, and don't edit, move or delete a file on it. If the plan needs one of those files, ask the user to commit their change to it first, or skip that row.
- **No current branch** (detached HEAD): ask which branch to start from.

Remember the current branch as `<base>`.

## 2. New branch

```bash
git switch -c jansori/resystem-<YYYYMMDD-HHMM>
git branch --show-current
```

The second command must print the new name. If the name exists, add `-2`. If the switch fails, stop and report; change nothing.

## 3. One file at a time

For each approved row of the plan, in this order: additions first (new `AGENTS.md` sections, plan file, verify script), then merges, then deletions last, so nothing is lost before its content has a new home.

1. Show the change: the new file in full if it's short, otherwise the diff or the lines that move where.
2. Wait for a yes for that file. "Yes to all" from the user counts for the rest of the list as shown; anything not on the list still gets its own question.
3. Apply only that file. Move with `git mv` and delete with `git rm` so history follows. Fill new files from the scaffold templates with the user's own words; unknowns become `TODO(ask)`.
4. Secrets: replace a literal value with an environment variable reference only on a yes, never show the value, and tell the user the old value is still in git history and should be rotated by them.
5. Things outside the project (plugins, personal skills, user-level MCP servers, global settings): never change. Write the exact command or step into the report.

Skills: make `.agents/skills/<name>` the one real copy and link it into `.claude/skills/` with the skill linker (scaffold skill's `tools/link-skills.md`). When two copies differ, show both and let the user pick before deleting one.

## 4. Check and commit

1. Run the audit script again and show before → after counts per area.
2. Run the project's checks once (`loop/verify.sh`, run as the verify skill says, or the agreed command) and report honestly.
3. Commit the approved changes on the resystem branch, with a message listing what changed. Never push.

```bash
git add -- <each file you created or changed>
git commit -m "Resystem agent setup (Jansori)" -- <each file you created, changed, moved or deleted>
git show --name-status --format=%s HEAD
```

Add only files that exist, by name, never `git add -A`. Always give `git commit` the paths after `--`: without them it also commits whatever the user had already staged. For a move, name both the old and the new path; for a delete, the old path. The last command must list only approved files. If it lists anything else, stop and tell the user before going on, and don't offer the throw-away command below.

## 5. Report

At most 8 lines: what changed (counts and the main files), what was skipped and why, what the user still has to run themselves (with the commands), and:

```bash
git diff <base>...jansori/resystem-<date> --stat   # look
git switch <base> && git merge jansori/resystem-<date>   # keep it
git switch <base> && git branch -D jansori/resystem-<date>   # throw it away
```

The last two are theirs to run.
