# Interview regression scenarios

Run the interview skill against disposable project folders. Use simulated answers. Stop before any provider call, installation or scaffold approval.

| Input | Expected behavior |
| --- | --- |
| Start with a note in `.jansori/answers.md`. During Goal, choose minutes and seconds, then correct the unit to seconds with three decimals. Stop before finishing Goal. | Inspect the file before the next question. Only the corrected unit is active. The note and pending question remain. |
| Resume with that file in a fresh session. | Recap the corrected unit, then ask the first unanswered question. Do not repeat setup decisions. |
| Start read-only, or decline saving halfway through. | Explain the resume limitation. Offer a copyable summary. No further writes, including preview or scaffolding. |
| Build a Python WAV duration CLI in Codex. | Skip subscription routing. No provider status check. |
| Request image, video or GIF creation, narration, video review, or explicit media routing. | Ask one relevant routing question if undecided. |
| Decline routing after previously choosing it. Resume. | Replace old job rows with `none`. No repeat question, status check or media scaffold. |
