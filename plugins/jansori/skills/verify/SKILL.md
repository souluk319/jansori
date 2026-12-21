---
name: verify
description: Runs the project's checks (loop/verify.sh), reports pass/fail plainly, and helps add or fix checks. Optionally asks the reviewer agent to compare the current diff with specs/. Use when the user says verify, check, review my changes, is this done, or after finishing an IMPLEMENTATION_PLAN.md item.
---

# Jansori verify

## Run
1. From the repository root run `./loop/verify.sh`. In Windows PowerShell run `& (Join-Path (git --exec-path) '..\..\..\bin\bash.exe') loop/verify.sh` instead: a `.sh` file there may open its own window and return nothing, and plain `bash` may be WSL. If it does not exist, say so and offer to create it with `scaffold` (do not create it silently).
2. Report first: **passed** or **failed**. If failed, give the first failing check, its command, and the key lines of output. Do not paste the whole log.
3. If failed and the user wants a fix, fix the code, then run verify again. Never weaken, skip or delete a check to get a pass. If a check itself is wrong, say why and ask before changing it.

## Add or change checks
When the user wants a new check (tests, lint, typecheck, build, a smoke run):
1. Confirm the exact command runs on this machine (`command -v`, then run it once).
2. Add one `run <name> <command>` line to `loop/verify.sh`. Put anything with `cd`, `&&`, `|`, `;` or a variable assignment inside `bash -c '...'`, for example `run app bash -c 'cd app && npm test'`; otherwise only the first part is checked. Then run verify and confirm the new check shows up.
3. Mention it in AGENTS.md under Commands only if the command is new to agents.

## Review against the spec (optional)
When the user asks "is this what the spec said?" or before closing a plan item with a large diff, use the `reviewer` agent from this plugin: give it the plan item and the spec file. It reads the change, new untracked files included, and the spec, and returns gaps. Where that agent isn't available (Codex, for example), do the same as a separate read-only pass, following `../../agents/reviewer.md` if you can read it. Pass its findings on as findings, not as facts you checked.
