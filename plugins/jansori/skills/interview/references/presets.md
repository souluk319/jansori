# Presets

| Preset | Use when | Generates | Verify strength |
| --- | --- | --- | --- |
| solo-fast | One person, new or small project, wants to start quickly | AGENTS.md, CLAUDE.md, context/, specs/, IMPLEMENTATION_PLAN.md, loop/verify.sh | tests (or the one "done" command) |
| existing-code | Bringing an existing codebase under an agent | everything in solo-fast + `.claude/rules/` path rules drafted from the code + a "project map" section in AGENTS.md | tests + lint/typecheck + a review against the spec (reviewer agent, or a separate pass where it isn't available) before marking a plan item done |

Planned for a later version (tell the user if they ask, do not generate yet):
- multi-agent: per-agent worktrees/branches, file ownership, PR template, CODEOWNERS, review-by-another-agent rule
- autonomous: Ralph-style loop (PROMPT_plan.md, PROMPT_build.md, loop.sh, stop conditions, safety limits)
