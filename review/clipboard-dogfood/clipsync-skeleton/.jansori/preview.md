# Preview (written before scaffold)

```text
clipsync/
├── AGENTS.md                 new   rules + commands for every agent
├── CLAUDE.md                 new   imports AGENTS.md
├── IMPLEMENTATION_PLAN.md    new   ordered work, blocker first
├── context/
│   ├── user-profile.md       new   how you like to work
│   ├── toolchain.md          new   Node, Electron, skills table
│   └── taste.md              new   simple, tray app
├── specs/
│   ├── sign-in.md            new
│   ├── cloud-store.md        new
│   ├── clipboard-watch.md    new
│   └── tray-app.md           new
├── .agents/skills/verify/    new   shared skill (real files)
├── .claude/skills/verify  →  link  same skill for Claude Code (copy on this mount)
└── loop/verify.sh            new   node --check + node --test
```

```text
 resolve blocker: Google OAuth desktop client (owner)
        │
        ▼
 IMPLEMENTATION_PLAN.md
        │  agent picks the top unchecked item
        ▼
 read specs/<topic>.md + context/taste.md
        │
        ▼
 write code ──────────────┐
        │                 │ fail: fix and retry
        ▼                 │
 loop/verify.sh  ─────────┘
 (node --check → node --test)
        │ pass
        ▼
 you run it on Mac + Windows ◄── human checkpoint
        │
        ▼
 tick the item in the plan, next item
```
one agent at a time (not needed)

```mermaid
flowchart TD
  B[resolve blocker: Google OAuth client] --> P[IMPLEMENTATION_PLAN.md top item]
  P --> S[read spec + taste]
  S --> C[write code]
  C --> V[loop/verify.sh]
  V -- fail --> C
  V -- pass --> H[owner runs on Mac + Windows]
  H --> T[tick item]
```
