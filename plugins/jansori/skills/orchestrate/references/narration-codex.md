# Narration with codex (GPT Live voice)

A ChatGPT subscription login lets `codex` open a GPT Live voice session and voice the scenes of a film or page, with no API key. This is **not** a one-line `codex exec` call: it is the codex app-server's JSON-RPC protocol plus a WebRTC audio connection. Jansori ships a script that does all of this: `tools/narrate-codex.md` (installed as `narrate_codex.py`), which `produce.py` calls. The lines are working parts: they are joined into the finished piece and then deleted. This file is the recipe behind it, for reading and for fixing things when the protocol changes.

Recorded in the user's own production work: first recording 2026-12-09, last success 2026-12-16 with codex-cli 0.177.4, on a ChatGPT Pro login. Other plans were not tested.

## Before you start

- Python 3, `numpy`, and Playwright with Chromium (`playwright install chromium`). Installing these is the user's call: name them and ask before installing.
- `codex login status` shows a ChatGPT login (see `recipes.md`).
- API keys removed from the environment, as for every call.

## Voices

| Use | `voice` | Notes |
| --- | --- | --- |
| Female (default) | `haetsal` | Used in production |
| Male | **none confirmed** | `hanul`, `cove` and `spruce` were tried and all sounded female to the user. Don't offer them as male |

A person listens and decides the voice. Never decide gender from the voice's name, from the service's description, or from a model's judgment (a review model once called the same file male and then female).

The voice model is GPT Live (realtime `v3`). The `thread_model_reported` value in logs is the thread's model, not the voice model.

## Protocol

1. Start `codex app-server --stdio`. Messages are one JSON object per line.
2. Send `initialize` with `capabilities.experimentalApi: true`, then the `initialized` notification.
3. `account/read`: stop unless `account.type == "chatgpt"`.
4. `thread/realtime/listVoices`: stop if the requested voice is not in `voices.v3`.
5. `thread/start` with `ephemeral: true`, `approvalPolicy: "on-request"`, `sandbox: "read-only"`. Narration needs no tool, so the client answers every approval request the server sends (`item/commandExecution/requestApproval`, `item/fileChange/requestApproval`: `decision: "decline"`; `item/permissions/requestApproval`: an empty `permissions`; `mcpServer/elicitation/request`: `action: "decline"`) and never approves one. Use no policy that turns approval requests off, and not `"untrusted"`, which current Codex no longer accepts.
6. In headless Chromium, make an `RTCPeerConnection` with a data channel named `oai-events`, a silent local audio track, and an SDP offer.
7. `thread/realtime/start` with `outputModality: "audio"`, `version: "v3"`, `transport: {type: "webrtc", sdp: <offer>}`, the `voice`, and a developer instruction that says to read the given text aloud exactly and nothing else. Apply the SDP answer from the `thread/realtime/sdp` notification.
8. Optional: `thread/realtime/appendText` with delivery notes. Then `thread/realtime/appendSpeech` with the line to read.
9. Record the remote track through an AudioWorklet as 48 kHz mono PCM.
10. A line is done when the transcript matches the script (ignoring spaces and punctuation) **and** 0.7 s of real silence follows the done signal (2.5 s if no signal comes).
11. Name the failure when it isn't done: never started speaking, stopped early, transcript mismatch, extra speech, or another scene's line mixed in. Retry at most twice in the same session with a note that re-anchors the exact text, then `thread/realtime/stop`.
12. Before each line, let the session settle: drop audio and events until there is real silence, so the previous line can't bleed into the next.

Each line is written to `produce.py`'s private work folder through a temp file and `os.replace`.

## Rules

- When the subscription path fails or hits its limit, stop and report it. Never switch to another TTS, a paid API or another voice without the user's word.
- A matching transcript means the words are right. It does not mean the delivery is good: the user listens to the finished piece before it ships.
