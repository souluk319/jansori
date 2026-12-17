# What to read and how to judge it

## Where agent setup lives

Read whichever of these exist (the audit script finds them up to 4 folders deep):

| Agent | Files |
| --- | --- |
| Claude Code | `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md`, nested `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/commands/`, `.claude/settings.json` (hooks, permissions), `.mcp.json` |
| Codex | `AGENTS.md` (nested too), `AGENTS.override.md`, `.agents/skills/`, `.codex/config.toml` |
| Cursor | `.cursor/rules/`, `.cursorrules` (older), `.cursor/mcp.json`, `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, and `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` in many Copilot surfaces (GitHub docs, checked 2026-12-17) |
| Gemini CLI | `GEMINI.md`, `.gemini/settings.json` |
| Others | `.windsurfrules`, `.windsurf/rules/`, `.clinerules`, `CONVENTIONS.md` (Aider) |

Plus what tells you how the project really works: `README`, `package.json` scripts and lockfile, `Makefile`, `pyproject.toml`, CI workflows, test folders, plan or TODO files, `docs/`.

From settings and MCP files, read names only: server names, hook event names. Never print `env`, `headers`, hook commands that may carry tokens, or any value that looks like a key.

## The four areas

**1. Instructions: long, stale or conflicting**
- Length: an instruction file over ~200 lines, or a total the agent loads every session that is much more than that.
- Stale: commands, scripts, paths or tools that no longer exist (the script checks package.json scripts, Makefile targets, backticked paths and the package manager).
- Conflicts: two rules that can't both be followed, inside one file or across files (npm vs pnpm, "always write tests first" vs "skip tests for UI", two different branch rules). Quote both lines and where they are.
- Duplicates: the same rule copied into several files, which drift apart over time.
- Wrong place: progress logs, changelogs or long background in a file loaded every session.
- Vague: rules no one can check ("write clean code"). Suggest a concrete version or deletion.

**2. Tools: too many or overlapping**
- Skills with the same name in two places, or two skills doing one job (the script compares descriptions).
- MCP servers set up in several places, or several servers for one job.
- User-level plugins and skills that overlap the project's own (from the skill-research inventory).
- Heavy always-on tools the project doesn't use.
- A literal secret in a committed file.

**3. Verification: weak or missing**
- No command that proves a change works (test, lint, typecheck, build), or only a build.
- Instructions that never say which check to run before calling work done.
- No CI, or CI that runs different checks from the ones agents are told to run.
- Hooks that claim to check something but only echo.

**4. Context: re-explained every session**
- No project map (where things live, what each folder is for).
- No plan file, so what is done and what is next lives only in chat.
- No build/run commands in the instructions.
- Decisions and their reasons nowhere in the repo.

## Judging

- Say what you saw and where. "CLAUDE.md line 4 says yarn, the lockfile is pnpm" beats "inconsistent tooling".
- A finding the user disagrees with is dropped, not argued.
- Don't count style differences from the Jansori shape as problems; only what makes agents slower, wrong or forgetful.
