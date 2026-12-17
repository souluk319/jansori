# Orchestration

Media jobs go to the subscription CLIs the user is signed in to. How to call them: the `subscription-cli` skill (`.agents/skills/subscription-cli/`). Checked on {{date}}:

{{cli_status_lines}}

| Job | CLI | Call | Output | Path state |
| --- | --- | --- | --- | --- |
{{routing_rows}}

Path state: **verified** means a file was made this way in the user's own work; **unverified** means the call connects but saving a file wasn't seen; re-check after a CLI update.

Results: `PASS` file made · `QUOTA` limit hit, stop · `NEEDS_APPROVAL` the CLI refused a tool it had to ask about, so ask the user · `UNVERIFIED` no file proves it · `FAIL` error. Only `PASS` counts as done, and a person still approves the result. Finished films and pages report the same states. Narration and review report by exit code; the `subscription-cli` skill lists them.

Narration voice: {{voice}} (chosen by {{voice_chosen_by}}). Output folder: `{{output_root}}` ({{gitignored}}).
