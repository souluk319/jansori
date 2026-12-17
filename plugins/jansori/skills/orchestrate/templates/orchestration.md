# Orchestration

Films, illustrated pages and video review run on the subscription CLIs the user is signed in to. One plan makes one finished piece; generated images, clips and voice lines are parts inside it and are never handed over on their own. How to call them: the `subscription-cli` skill (`.agents/skills/subscription-cli/`). Checked on {{date}}:

{{cli_status_lines}}

| Job | CLI | Call | Output | Path state |
| --- | --- | --- | --- | --- |
{{routing_rows}}

Path state: **verified** means a file was made this way in the user's own work; **unverified** means the call connects but saving a file wasn't seen; re-check after a CLI update.

Results: `PASS` piece finished · `QUOTA` limit hit, stop · `NEEDS_APPROVAL` the CLI refused a tool it had to ask about, so ask the user · `UNVERIFIED` no file proves it · `FAIL` error. Only `PASS` counts as done, and a person still approves the result. Review reports by exit code; the `subscription-cli` skill lists them.

Narration voice: {{voice}} (chosen by {{voice_chosen_by}}). Finished pieces: `{{output_root}}` ({{gitignored}}).
