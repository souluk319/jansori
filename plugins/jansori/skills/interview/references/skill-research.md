# Skill research

New skills, plugins and MCP servers come out every day, and many do the same job. Every one you add costs context on every session and can clash with another. The goal of this stage is the smallest set that covers what this project needs: keep what already works, add only what is missing, and never add a second tool for a job that is already covered.

Everything up to step 5 is read-only. Install and remove nothing yourself.

## 1. Take inventory (read-only)

Look before you search. Check each place below that exists, for each agent the user works with (Stage 0 and Stage 1 tell you which: Claude Code, Codex, or both). On Windows, `~` is `%USERPROFILE%`.

| Agent | What | Where to look |
| --- | --- | --- |
| Claude Code | Plugins | `claude plugin list --json` (id, version, enabled, scope). For one plugin's skills, agents, hooks, MCP servers and token cost: `claude plugin details <id>` where that command exists |
| Claude Code | Skills | `~/.claude/skills/`, and `.claude/skills/` in the project and in each parent folder up to the repo root |
| Claude Code | MCP servers | `claude mcp list` (every scope: user, project, local and plugins), filtered to names and status as below, and the keys under `mcpServers` in the project's `.mcp.json` |
| Codex | Skills | `.agents/skills/` from the current folder up to the repo root, `~/.agents/skills/`, `/etc/codex/skills/` |
| Codex | Plugins | Folders under `~/.codex/plugins/cache/` (marketplace / plugin / version) |
| Codex | MCP servers | `codex mcp list`, or the `[mcp_servers.<name>]` and `[plugins.<plugin>.mcp_servers.<name>]` tables in `~/.codex/config.toml` and the project's `.codex/config.toml` |
| Both | Project notes | Skills, tools or MCP servers named in an existing `AGENTS.md`, `CLAUDE.md` or `.claude/settings.json` |

Rules for the inventory:
- Record names, versions, scope and what each one is for (from its own description). Never copy or print values from MCP or plugin settings: `env`, `headers` and similar fields often hold API keys.
- Claude Code's MCP servers come from `claude mcp list`, its own command, which covers every scope. Never open Claude Code's own config files for this: they hold far more than MCP settings.
- `claude mcp list` prints `name: command or URL - status`, and the command or URL can hold a token. Run it from the project root through this `awk` filter, which keeps only each server's name and state (`connected`, `failed`, `needs auth`, `pending`, `not checked`, `other`) and drops the rest. Names may hold spaces and colons (`claude.ai Google Drive`, `plugin:name:server`); the name ends at the first colon followed by a space. It needs no Python and nothing outside a standard shell:
  ```bash
  claude mcp list 2>&1 | awk '/^[^ \t].*: .* - /{n=$0; sub(/: .*/,"",n); s=tolower($0); sub(/.* - /,"",s); t="other"; if(s~/failed/)t="failed"; else if(s~/needs auth/)t="needs auth"; else if(s~/pending/)t="pending"; else if(s~/not checked/)t="not checked"; else if(s~/connected/)t="connected"; print n, t}'
  ```
  On Windows, run it in Git Bash, the shell Claude Code itself uses there; `awk` comes with it.
  It starts each server for a moment to check its health, as Claude Code does when a session opens, so it takes a few seconds. That check also shows servers that are installed but broken (`failed`): note them for the plan.
- If a place cannot be read, note it and move on; ask the user only if it decides a recommendation.

Write the result under `## Skills` → `### Installed` in `.jansori/answers.md`: one line each, `name — agent — scope — job it does`.

## 2. List the jobs

From the goal, topics, taste and toolchain, list the jobs where a skill, plugin or MCP server would help (for example "check the web page in a real browser", "read the Postgres schema", "write release notes"). Then mark each job:
- **covered**: something installed already does it, or the agent does it well without help (reading and editing files, running commands, web search where available). Name what covers it.
- **open**: nothing does it yet.

Show the list in a few lines. Only open jobs go to research.

## 3. Research the open jobs

Look things up now; never recommend from memory, because names, owners and install steps change. Search in this order and stop when a job has one good candidate:
1. The official marketplaces and catalogs of the user's agent (for Claude Code the Anthropic-run marketplace and Anthropic's skills repository; for Codex OpenAI's curated skills and plugin directory).
2. The vendor of the tool the job is about (for example a database or cloud provider's own MCP server or skill).
3. Well-known open-source repositories. Treat "awesome" lists, social posts and videos as leads only: open the real repository before you recommend anything from them.

For each candidate, read its own page and note:
- what it does, in one line, and which open job it covers
- who maintains it, and when it last changed
- how it installs: a marketplace install is fine; flag anything that pipes a downloaded script into a shell, asks for broad access (whole disk, all repos, production credentials), or adds hooks that run on every tool call
- the license, if the project is commercial

## 4. Remove overlap

- **One job, one pick.** When several candidates do the same job, pick one and say in one line why (fits the stack, official, maintained, smaller). Mention at most one runner-up.
- **Already covered wins.** If an installed tool does the job, keep it, even if a newer one is popular. Suggest a switch only for a concrete reason (the installed one is unmaintained, broken, or clearly worse for this stack) and say what the reason is.
- **Duplicates in what is installed.** Flag two installed tools that do the same job, and skills with the same name in two places: Claude Code runs only one of them (personal over project), and Codex lists both.
- **Heavy always-on cost.** Where `claude plugin details` shows a large always-on token cost for a plugin this project never uses, say so.
- Cap new installs at 3 for the first version. More can come later, when a real need shows up.

## 5. Show the decision

Show one short table and let the user decide each row:

| Job | Already have | Pick | Why | Action |
| --- | --- | --- | --- | --- |
| Browser checks | — | name (link) | official, maintained, one-line install | install |
| Write tests | built in | — | the agent does this well | keep |
| Docs search | tool A + tool B | tool A | both do the same job | suggest disabling B |

Actions: `keep`, `install`, `skip`, `suggest disabling`, `suggest removing`.

- **Install:** only after a yes for that row. Show the exact command first, prefer the narrowest scope (project over user) when the tool is only for this project, and install one item at a time.
- **Disable or remove:** never do it yourself. Give the user the command (for Claude Code, disabling with `claude plugin disable <id>` is reversible and comes before `claude plugin uninstall <id>`) and let them run it.
- **Skip:** record it with the reason, so no later session suggests it again.

## 6. Record it

Write the decisions under `## Skills` → `### Decisions` in `.jansori/answers.md`: each row with its action and reason, plus anything flagged as risky. Scaffold turns this into the "Skills and plugins" table in `context/toolchain.md`, so later agents can see what is in use, what was skipped and why, and don't suggest the same tools again.
