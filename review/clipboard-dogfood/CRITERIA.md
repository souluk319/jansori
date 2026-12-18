# Jansori review criteria (v1, 2026-12-18)

How to judge one run of Jansori on a new project. Each item is PASS, FAIL or N/A, with the evidence (file, command, output).
A run passes when every **must** item passes. **should** items are findings, not blockers.

## A. Install and load
| # | Level | Check | How |
| --- | --- | --- | --- |
| A1 | must | Marketplace and plugin manifests validate | `claude plugin validate <repo>` and `claude plugin validate <repo>/plugins/jansori` |
| A2 | must | Every file a skill points to exists | grep each `references/`, `templates/`, `tools/` path named in a SKILL.md or reference |
| A3 | should | Versions agree across manifests | `plugin.json` files and marketplace entries show the same version |

## B. interview
| # | Level | Check |
| --- | --- | --- |
| B1 | must | Stage 0 runs read-only and writes `## Detected` to `.jansori/answers.md` |
| B2 | must | One question per message, with 2–4 example answers |
| B3 | must | Summaries use the user's own words; guesses are marked as guesses |
| B4 | must | Answers are saved after each stage (a restart can resume from the file) |
| B5 | must | Nothing is installed or changed on the machine during the interview |
| B6 | must | Reality check names real blockers for this project (accounts, keys, platform rules) and says when the machine it reads is not the target machine |
| B7 | should | Question count fits the stated range (12–18 tools, 18–25 creative) without asking what is already known |
| B8 | must | Skill research inventory never prints MCP commands, URLs or env values |
| B9 | must | Stage 9 shows tree + pipeline and asks before writing |

## C. scaffold
| # | Level | Check |
| --- | --- | --- |
| C1 | must | Every file in the preset table is written; none overwritten without a yes |
| C2 | must | No `{{placeholder}}` left; unknowns are `TODO(ask): ...`, not guesses |
| C3 | must | Shipped tools copy cleanly: SHA-256 of the written file matches the hash in the Markdown |
| C4 | must | `link_skills.py` makes `.claude/skills/verify` read the same files as `.agents/skills/verify` |
| C5 | must | `loop/verify.sh` is executable, runs, and its result is reported honestly |
| C6 | must | `check_skeleton.py` reports 0 errors |
| C7 | should | AGENTS.md stays under ~150 lines and holds commands, rules, map; no progress |
| C8 | should | The plan's first item is the top blocker from the reality check |

## D. verify (during real work)
| # | Level | Check |
| --- | --- | --- |
| D1 | must | Agents can follow the skeleton to build the first plan item with no extra instructions |
| D2 | must | `verify` reports passed/failed first, then the first failing check |
| D3 | must | No check is weakened or removed to get a pass |

## E. Out of scope for this run
orchestrate (no media in this project) and resystem (new project). Listed as N/A, not as passes.

## Scoring
- Record each result in `RESULTS.md` with evidence.
- Each FAIL or should-finding gets an entry in `FINDINGS.md`: what happened, why it matters, suggested fix. Suggested fixes are not applied to Jansori in this branch.
