---
name: verify
description: Run this project's checks before calling any task done. Use after every code change and before ticking an item in IMPLEMENTATION_PLAN.md.
---

Run `./loop/verify.sh` from the repository root.
- Exit 0: checks passed. You may tick the plan item.
- Non-zero: read the first failure, fix it, run again. Do not tick the item. Do not weaken or skip a check to get a pass; if a check itself looks wrong, stop and ask the user.
