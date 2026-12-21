# Preview before "Shall I write it?"

Whenever Jansori asks for the go-ahead to write files (interview Stage 9, scaffold step 2), show the plan as pictures first, then ask. A list of file names is not enough: the user should see the shape of the project and how the agents will work in it.

Show three things, in this order, each in its own fenced `text` block so it lines up in any terminal (Claude Code, Codex CLI, IDE chat):

## 1. Folder tree

Only the files this run will create or touch. Mark each one, and keep every comment to a few words.

```text
my-game/
├── AGENTS.md                 new   rules + commands for every agent
├── CLAUDE.md                 new   imports AGENTS.md
├── IMPLEMENTATION_PLAN.md    new   ordered work, risks first
├── context/
│   ├── user-profile.md       new   how you like to work
│   ├── toolchain.md          new   tools, versions, commands
│   └── taste.md              new   look, feel, references
├── specs/
│   ├── core-loop.md          new   one file per topic
│   └── levels.md             new
├── .agents/skills/verify/    new   shared skill (real files)
├── .claude/skills/verify  →  link  same skill for Claude Code
├── loop/verify.sh            new   checks every change must pass
└── src/                      exists  untouched
```

Marks: `new`, `extend` (exists, will add to it), `skip` (exists, left alone), `exists` (shown for orientation only), `link`.

## 2. Pipeline

How one unit of work flows once the skeleton exists. Fill the boxes from the answers: the real verify checks, whether a reviewer runs, where the user is asked. Keep it to one screen.

```text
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
 (lint → typecheck → test)
        │ pass
        ▼
 review: compare diff with spec      (existing-code preset)
        │
        ▼
 you check the result ◄── human checkpoint
        │
        ▼
 tick the item in the plan, next item
```

Rules for the pipeline:
- Draw the review box when the preset is `existing-code` or the user asked for reviews; leave it out otherwise. It must match the review step in `AGENTS.md`.
- Name the actual checks agreed in the interview. If none were agreed, write `verify: TODO(ask)` in the box rather than inventing commands.
- Show every point where the user is asked as `◄── human checkpoint`.
- If the reality check said "no parallel agents", show one lane only and add the line `one agent at a time (machine limit)` under the diagram. Never draw parallel lanes the plan does not have.
- A blocker from the reality check appears as the first box, above the plan: `resolve blocker: <one line>`.

## 3. Ask

One line, in the user's language: what will be written and where, then the question. Example: "These 11 files go into `my-game/`, nothing existing is overwritten. Shall I write them?"

## Also save it

Write the same tree and pipeline to `.jansori/preview.md`, and add a Mermaid version of the pipeline below the text one there (`flowchart TD`). Terminals print Mermaid as raw text, so the chat always uses the text diagrams; the Mermaid copy is for GitHub and editor previews.

If the user changes anything (drops a file, adds a check, renames a topic), redraw both pictures before asking again.
