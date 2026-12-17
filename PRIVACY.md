# Privacy

Jansori is a plugin made of Markdown instructions and small scripts that run on your own machine. It has no server. It collects nothing, sends nothing to its author, and keeps nothing outside your project except the temporary folder described below.

**What it reads, locally:** your project's files; the names of installed skills and plugins; MCP server names and status (`claude mcp list` filtered to name and state, `codex mcp list` or the server table names in Codex's config); and the sign-in status of the codex, agy and grok CLIs (their own status commands, never their token or auth files).

**What it writes:** files in your project (`AGENTS.md`, `CLAUDE.md`, `context/`, `specs/`, `.jansori/`, project skills and scripts). While a finished film or page is being made, its parts are in a private temporary folder. They are deleted when it is finished. After a failed run they stay so it can resume, until you run `--discard` or a run more than a day later clears them. codex and grok keep their own history of what they made. A skill or plugin install happens only after you say yes to that one item.

**What leaves your machine:** Jansori runs inside your coding agent (Claude Code or Codex), so your conversation is handled under that agent's own terms. If you use orchestration, prompts, narration lines and the video or audio being reviewed go only to the CLI you chose and are signed in to (codex to OpenAI, agy to Google, grok to xAI), under that service's own privacy policy. The narration script's headless Chromium receives the voice from the address codex gives it; it loads no web page.

**API keys:** when Jansori starts codex, agy or grok, it removes every environment variable whose name ends in `_API_KEY`, so those CLIs use your subscription sign-in. Other environment variables (for example `GITHUB_TOKEN`) are passed through unchanged. Jansori never prints, saves or sends a key.

**Contact:** open an issue at https://github.com/souluk319/jansori/issues.
