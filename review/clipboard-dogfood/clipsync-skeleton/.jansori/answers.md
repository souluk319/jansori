# Jansori answers: clipsync

Interview run: 2026-12-18, dogfood run in a cloud session. Answers come from the owner's request message
(quoted), from things the owner said in earlier chats (marked "earlier"), or are guesses (marked "guess").
Anything only the owner can answer is TODO(ask).

## Detected
- Folder empty, not a git repo, no AGENTS.md / CLAUDE.md / .claude / .agents.
- Machine running the agent: Ubuntu 24.04 cloud container, 4 cores, 15 GB RAM, no GPU. NOT the target machine.
- Target machines (from the request): a Mac and a Windows PC.
- Node 22, Python 3, Rust (cargo) and Xvfb available here.

## Working style
- (Removed in the public copy: lines taken from the owner's earlier chats, marked "earlier" in the original.)
- Experience with this stack: TODO(ask)
- Instruction file language: guess: Korean, because the owner writes Korean.
- Push to main: TODO(ask).

## Goal
- One sentence (owner's words): "백그라운드에서 돌아가고 GUI가 존재하지만 심플한 클립보드앱". 같은 구글 아이디로 로그인된 클립보드끼리 "복사한 텍스트나 이미지를 서로 공유".
- Users: the owner, on Mac and Windows ("맥, 윈도우 같이 쓰기위해서").
- Done when:
  - core tests pass (`node --test`)
  - copying text on one machine shows up on the other within a few seconds (manual, needs both machines)
  - same for an image (manual)
  - app keeps only the newest N clips ("3개? 5개?")
- Must have: background run, simple GUI, Google login, text + image sharing, keep 3-5 clips, Mac + Windows.
- Later: guess: end-to-end encryption, more history, phone support.
- Constraints: login "구글같은 통합로그인"; open to a better idea ("더좋은아이디어가있으면 의견 줘도 돼").
- Topics: (1) sign-in, (2) cloud store of recent clips, (3) local clipboard watch + apply, (4) tray app + window.

## Taste
- Owner's words: "심플한", runs in the background.
- Mood: guess: quiet, minimal. TODO(ask): references they like/dislike (e.g. Paste, Maccy, Windows Win+V).
- Concrete: tray/menu-bar icon; small window with the recent clips; click a clip to copy it.
- First 5 seconds: TODO(ask).

## Reality check
Verdict: fits with changes.
- Machine: the agent ran on a Linux cloud box, so the machine read says nothing about the owner's Mac/Windows. Desktop GUI and real clipboard can't be tested here.
- Size: medium (two OSes, OAuth, sync).
- Blockers:
  1. Google Cloud project + OAuth client (type Desktop) in the owner's Google account. Owner step.
     While the consent screen is in Testing, refresh tokens expire after 7 days (Google doc) -> re-login weekly unless published.
  2. macOS pasteboard privacy: Apple's NSPasteboard.AccessBehavior (doc says macOS 15.4+) asks the user when an app reads the clipboard programmatically; the owner allows "Always" once in System Settings. Not tested here.
  3. Unsigned builds: macOS Gatekeeper and Windows SmartScreen warn on first open. Fine for personal use; signing costs money (Apple Developer Program).
- Parallel agents: not needed.

## Preset
solo-fast (one person, new project).

## Toolchain
- Node 22 + npm (installed here). Electron (dev dependency, install on yes). electron-builder later for dmg/exe.
- Verify: `node --test` (core tests), `node --check` on sources.

## Skills
### Installed
- Claude Code plugins: none (`claude plugin list --json` -> []).
- MCP servers: none ("No MCP servers configured").
- Skills: ~/.claude/skills/synced (one synced folder, not inspected).
### Decisions
| Job | Already have | Pick | Action | Why |
| --- | --- | --- | --- | --- |
| Write/run JS tests | built in | node:test | keep | no extra tool needed |
| Check the GUI in a real desktop | - | - | skip | needs the owner's Mac/Windows |

## Orchestration
none (no media jobs).
