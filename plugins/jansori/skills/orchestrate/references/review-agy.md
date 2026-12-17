# Reviewing a video with agy (Gemini watches and listens)

`agy` signed in with a subscription can be given an MP4 file and asked to watch and listen to it. Use this to catch defects before a person reviews. It never replaces that person: a model review is not human approval.

Recorded in the user's own work. It needs agy quota, and was not run again for Jansori.

Jansori ships a script that does all of this: `tools/review-video.md` (installed as `review_video.py`). This file is the recipe behind it.

## Call

```text
agy -p "<prompt>" --model <model> --output-format stream-json --print-timeout 420s
```

Run with a 480 s timeout, from a temporary folder, with API keys removed. Keep the model as a setting and check names with `agy models`. Read the result as described in `recipes.md` (`event == "result"`, `result.status == "SUCCESS"`, `result.response`), and keep the list of tool steps.

## Prepare the media

- Measure locally first: `ffprobe`, a full decode, silence, scene cuts, loudness.
- Copy the file into a fresh temporary folder under a neutral name such as `clip.mp4`, and point to it in the prompt as `@clip.mp4`. Put nothing else there: no script, no answer key, no telling file names.

## Passes

| Pass | Input | Checks |
| --- | --- | --- |
| 1 Blind audio-visual | `clip.mp4` | On-screen text, screen changes, transcript, audio defects, whether speech matches the screen |
| 2 Blind audio | `audio_tc.mp4`: the audio over a running clock | Transcript with times, pauses, crackles or cuts, first and last words |
| 2b WAV | `audio.wav` | Only when passes 1 and 2 failed, or for audio-only work. Never for anything visual |
| 3 Script compare | MP4 and the final script | Missing, extra or misread words per scene, scene boundaries, product terms |
| 4 Frame strip | PNG strip of time-stamped frames | Cursor position, highlights, text legibility, captions covering things |

Burning a clock into the audio-only video fixed timestamps that drifted by seconds; after that, a test video with known answers scored 12 of 12.

## Prompt core

```text
Watch AND listen to the video file @clip.mp4 from start to end.
Answer with ONE JSON object only. Do not run shell commands, scripts, ffmpeg,
or speech-recognition tools; perceive the file directly by reading it.
If a stream was not provided to you, say so instead of guessing.
JSON keys: "received": {"video_frames": bool, "audio_track": bool}, ...
```

## Rules against false passes

- Record the tool steps. If the model used any tool other than reading the media, that pass doesn't count.
- A successful CLI call is not a passed review. The model must say it received the picture and the sound, and give evidence such as a timed transcript.
- Retry once only when the media wasn't received or the answer is incomplete. Never ask again to make a found defect go away.
- If both blind transcripts differ from the script at the same spot, flag it.
- Report each result as `complete`, `unverified`, `needs_review` or `probe_failed`. None of them means a person approved it.
- Look at fast clicks and cuts separately with a dense frame strip around those seconds.

## Known limits

- Sometimes the audio isn't received: in an earlier set of three videos, two final answers had picture only.
- It can mishear a word, and times wobble by about ±0.5 s.
- Don't trust its judgment of a voice's gender.
- If no person listened, the report says so.

Before relying on it in a project, test it on a short video whose answers you know (a word only on screen, a word only spoken, a deliberate audio cut).
