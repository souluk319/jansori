# Skeleton checklist

Go through this after writing the files. Check each item by reading the files in the user's project; report anything that fails as an error or a warning, then fix it.

## Errors (fix before reporting done)
- These files exist: `AGENTS.md`, `CLAUDE.md`, `IMPLEMENTATION_PLAN.md`, `loop/verify.sh`, `context/user-profile.md`, `context/toolchain.md`.
- `CLAUDE.md` contains the line `@AGENTS.md` (otherwise Claude Code misses the shared rules).
- `AGENTS.md` mentions `loop/verify.sh`.
- `loop/verify.sh` is executable (`ls -l` shows `x`); if not, `chmod +x loop/verify.sh`.
- `specs/` holds at least one `.md` spec.
- No Jansori `{{placeholder}}` is left in a file you wrote. Leave `{{...}}` in the user's own files alone.
- Every folder in `.agents/skills/` has a `SKILL.md` whose frontmatter has `name:` equal to the folder name and a `description:`.
- Every such skill is also readable at `.claude/skills/<name>/SKILL.md` (link or copy).

## Warnings (tell the user)
- `AGENTS.md` is over ~200 lines: move detail to `specs/` or rules.
- `TODO(ask)` is left anywhere: list where, so the user can answer later.
- No `context/taste.md`: taste from the interview is not recorded.
- `AGENTS.md` has no known-limits section (in any language; look for the `<!-- jansori:known-limits -->` marker): the reality check is not recorded.
- `loop/verify.sh` has no `run` line yet: it fails until a check is added.
- No `.agents/skills/`: no shared project skills.
