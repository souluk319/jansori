# Narration

Records narration with the codex subscription (GPT Live voice): one WAV per line, checked against the script and cut at a measured silence. Exit codes name each failure. The protocol and the rules behind it are in `../references/narration-codex.md`.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.agents/skills/subscription-cli/scripts/narrate_codex.py` in the user's project.

Needs Python 3, `numpy`, and Playwright with Chromium (`pip install numpy playwright`, then `playwright install chromium`). Installing them is the user's call: name them and ask first. `--list-voices` needs only codex. Every recorded line spends codex quota.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `a32a765654965981f31afc858dac76d65c2de31595245f9746a810cdacf15056`

```python
"""Jansori narration: codex subscription (GPT Live voice) -> one WAV per line, with no API key.

  python3 narrate_codex.py --check-deps  # local only, no Codex connection
  python3 narrate_codex.py --list-voices
  python3 narrate_codex.py --text "The line to read." --out narration/intro.wav [--direction "calm, slow"]
  python3 narrate_codex.py --scenes scenes.json --out-dir narration [--only s01,s03] [--voice haetsal]

--scenes takes {"voice": "haetsal", "scenes": [{"id": "s01", "text": "...", "direction": "..."}]}
(voice and direction optional; a bare list of scenes works too). Batch runs keep one voice
session and record one scene at a time, to <out-dir>/<id>.wav.

How it works: `codex app-server --stdio` (JSON-RPC, one object per line) opens a realtime v3
voice session; an isolated headless Chromium page receives it over WebRTC and records only the
remote audio track (AudioWorklet, 48 kHz mono float PCM, no pitch change, no lossy step).

Rules implemented here
  * Auth is the existing `codex login` with ChatGPT. account/read must say "chatgpt" or the run
    stops (exit 5). Every environment variable ending in _API_KEY is removed from the child
    environment, so there is no fallback to a paid audio API.
  * The voice must be in the runtime's v3 voice list; otherwise the real list is printed and the
    run stops (exit 4). No similar-name substitution, no other voice.
  * Before each line the session settles: audio and events are discarded until there is real
    silence, so the previous line cannot bleed into the next.
  * A line ends only when (1) speech started, (2) the assistant transcript equals the requested
    text including its ending (spaces and punctuation ignored), and (3) after that point the
    received PCM holds the required continuous silence, measured from real samples by RMS.
    Speech coming back resets the silence count.
  * A failed line is named: no speech (10), connection lost (11), mismatch or ending not reached
    (12), stopped early (13), extra words (14), another scene's line mixed in (15). Content
    failures are retried in the same voice session with a re-anchoring note; a paraphrase is
    never accepted.
  * Existing WAVs are kept unless --overwrite. A WAV is written to a temp file, read back and
    atomically replaced, so a failed retry never damages the previous good file.
  * The scenes file is fingerprinted at start; if it changes during the run, the run stops (exit 2).
  * A matching transcript means the words are right, not that the delivery is good: a person
    listens before it ships.

Needs Python 3, numpy, and Playwright with Chromium (`pip install numpy playwright` and
`playwright install chromium`; installing them is the user's call). --list-voices needs only codex.

Exit codes: 0 ok, 1 input unreadable, 2 usage or scenes file changed, 3 output locked by another run,
4 voice unsupported, 5 sign-in/startup, 10 no speech start, 11 disconnected, 12 transcript mismatch /
ending not reached, 13 early termination, 14 unrequested extra words, 15 neighbour-scene text mixed in,
16 save failure.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
import base64
import datetime as dt
import difflib
import hashlib
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unicodedata
import wave
from pathlib import Path

KEY_SUFFIX = "_API_KEY"
SR = 48000
FRAME = 960  # 20 ms analysis frame
SILENCE_RMS = 0.0035   # ~ -49 dBFS: below this a 20 ms frame is silence
SPEECH_RMS = 0.012     # ~ -38 dBFS: speech onset
# "ko" is the instruction the recipe was recorded with. "en" is a translation and is unverified.
DEV_INSTRUCTION = {
    "ko": (
        "당신은 한국어 내레이션 성우입니다. 낭독할 대사가 도착하면 그 대사만 글자 그대로 한 번 읽으세요. "
        "인사, 대답, 설명, 되묻기 같은 다른 말은 절대 덧붙이지 마세요. "
        "제품 사용법을 안내하는 실무자처럼 차분하고 또렷하게, 문장 끝은 자연스럽게 낮춰 읽으세요. "
        "문장과 문장 사이에서는 짧게 숨을 쉬고, 연출 지시가 따로 오면 그 지시대로 쉬세요. "
        "대사가 올 때까지는 아무 소리도 내지 말고 조용히 기다리세요."
    ),
    "en": (
        "You are a narration voice actor. When a line to read arrives, read only that line, word for word, once. "
        "Never add anything else: no greeting, reply, explanation or question. "
        "Read calmly and clearly, like a professional explaining how to use a product, letting sentence endings fall naturally. "
        "Take a short breath between sentences, and pause as directed when a direction note arrives. "
        "Until a line arrives, make no sound and wait quietly."
    ),
}
DIRECTION_PREFIX = {"ko": "다음 대사 연출 지시(읽지 말 것): ", "en": "Direction for the next line (do not read it aloud): "}


def reanchor_note(lang: str, first: str) -> str:
    if lang == "ko":
        return (f" 앞 녹음은 무효입니다. 첫 문장은 ‘{first}’입니다. "
                f"첫 소리는 반드시 ‘{first[0]}’입니다. 응답이나 머리말 없이 원고만 정확히 한 번 낭독하세요.")
    return (f" The previous take is void. The first sentence is '{first}'. "
            f"The first sound must be '{first[0]}'. Read only the script, exactly, once, with no reply or preamble.")


def detect_lang(texts) -> str:
    return "ko" if any(re.search(r"[\uac00-\ud7a3]", t) for t in texts) else "en"


def utf8_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except AttributeError:
            pass


RECEIVER_HTML = "<!doctype html><meta charset=utf-8><title>jansori-tts-receiver</title><body></body>"
RECEIVER_JS = r"""
async () => {
  const mv = window.mv = {chunks: [], events: [], frames: 0, track: false};
  const pc = window.pc = new RTCPeerConnection({bundlePolicy: 'max-bundle'});
  const ac = window.ac = new AudioContext({sampleRate: 48000});
  await ac.resume();
  const local = ac.createMediaStreamDestination(), osc = ac.createOscillator(), gain = ac.createGain();
  gain.gain.value = 0; osc.connect(gain).connect(local); osc.start();
  pc.addTrack(local.stream.getAudioTracks()[0], local.stream);
  const dc = window.dc = pc.createDataChannel('oai-events');
  dc.onmessage = ev => {
    try {
      const e = JSON.parse(ev.data);
      mv.events.push({type: String(e.type || ''), delta: typeof e.delta === 'string' ? e.delta : null,
                      transcript: typeof e.transcript === 'string' ? e.transcript : null, frames: mv.frames});
    } catch {}
  };
  const src = `class Cap extends AudioWorkletProcessor {
    constructor(){ super(); this.buf = new Float32Array(2400); this.n = 0; }
    process(inputs){ const ch = inputs[0] && inputs[0][0];
      const blk = ch || new Float32Array(128);
      for (let i = 0; i < blk.length; i++) { this.buf[this.n++] = blk[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; } }
      return true; } }
    registerProcessor('mv-cap', Cap);`;
  await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([src], {type: 'application/javascript'})));
  pc.ontrack = e => {
    if (mv.track) return; mv.track = true;
    const stream = new MediaStream([e.track]);
    const el = document.createElement('audio'); el.autoplay = true; el.srcObject = stream;
    document.body.append(el); el.play().catch(() => {});
    const source = ac.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ac, 'mv-cap', {numberOfInputs: 1, numberOfOutputs: 1});
    const mute = ac.createGain(); mute.gain.value = 0;
    node.port.onmessage = m => { mv.chunks.push(m.data); mv.frames += m.data.length; };
    source.connect(node); node.connect(mute).connect(ac.destination);
    window.cap = [el, source, node, mute];
  };
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise(r => { if (pc.iceGatheringState === 'complete') return r();
    const t = setTimeout(r, 2500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
  return pc.localDescription.sdp;
}
"""
DRAIN_JS = r"""
async () => {
  const mv = window.mv; const chunks = mv.chunks; mv.chunks = [];
  let n = 0; for (const c of chunks) n += c.length;
  const all = new Float32Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  const b = new Uint8Array(all.buffer); let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  const events = mv.events; mv.events = [];
  let st = null;
  for (const x of (await pc.getStats()).values()) if (x.type === 'inbound-rtp' && x.kind === 'audio')
    st = {packets: x.packetsReceived, lost: x.packetsLost, samples: x.totalSamplesReceived,
          concealed: x.concealedSamples, silentConcealed: x.silentConcealedSamples};
  return {b64: btoa(s), frames: n, state: pc.connectionState, dc: dc.readyState, track: mv.track, events, stats: st};
}
"""


class TtsError(RuntimeError):
    def __init__(self, code: int, reason: str, scene_id: str | None = None):
        super().__init__(reason)
        self.code, self.reason, self.scene_id = code, reason, scene_id


def norm_text(s: str) -> str:
    """Compare transcripts ignoring whitespace and punctuation only."""
    s = unicodedata.normalize("NFC", s)
    return "".join(c for c in s if not (c.isspace() or unicodedata.category(c)[0] in "PSZ")).lower()


def log(*a) -> None:
    print(dt.datetime.now().strftime("%H:%M:%S"), *a, flush=True)


# Every request the app server makes of this client is declined: narration needs no tool,
# file change or extra permission, and this script never approves anything for the user.
DECLINE = {
    "item/commandExecution/requestApproval": {"decision": "decline"},
    "item/fileChange/requestApproval": {"decision": "decline"},
    "item/permissions/requestApproval": {"permissions": {}},
    "mcpServer/elicitation/request": {"action": "decline", "content": None},
}


class AppServer:
    def __init__(self) -> None:
        exe = shutil.which("codex.exe") or shutil.which("codex.cmd") or shutil.which("codex")
        if not exe:
            raise TtsError(5, "codex CLI not found on PATH")
        self.exe = exe
        # subscription only: every variable ending in _API_KEY is dropped (names are logged, never values)
        env = {k: v for k, v in os.environ.items() if not k.upper().endswith(KEY_SUFFIX)}
        self.removed_keys = sorted(k for k in os.environ if k.upper().endswith(KEY_SUFFIX))
        self.version = subprocess.run([exe, "--version"], capture_output=True, text=True, env=env).stdout.strip()
        self.p = subprocess.Popen([exe, "app-server", "--stdio"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL, text=True, encoding="utf-8", env=env)
        self.q: "queue.Queue[dict]" = queue.Queue()
        self.pending: list[dict] = []
        self.declined: list[str] = []
        self._id = 0
        self._lock = threading.Lock()
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self) -> None:
        for line in self.p.stdout:  # type: ignore[union-attr]
            try:
                d = json.loads(line)
            except ValueError:
                continue
            if "method" in d and "id" in d and "result" not in d and "error" not in d:
                self.declined.append(str(d["method"]))
                res = DECLINE.get(d["method"])
                self.send({"id": d["id"], "result": res} if res is not None else
                          {"id": d["id"], "error": {"code": -32601, "message": "declined by jansori_narration"}})
                continue
            self.q.put(d)

    def send(self, d: dict) -> None:
        with self._lock:
            self.p.stdin.write(json.dumps(d, ensure_ascii=False) + "\n")  # type: ignore[union-attr]
            self.p.stdin.flush()  # type: ignore[union-attr]

    def call(self, method: str, params: dict, timeout: float = 20.0) -> dict:
        self._id += 1
        i = self._id
        self.send({"id": i, "method": method, "params": params})
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            try:
                d = self.q.get(timeout=max(0.05, end - time.monotonic()))
            except queue.Empty:
                break
            if d.get("id") == i and ("result" in d or "error" in d):
                if "error" in d:
                    raise TtsError(5, f"{method} failed: {str(d['error'])[:400]}")
                return d["result"]
            self.pending.append(d)
        raise TtsError(5, f"{method}: no response in {timeout}s")

    def notifications(self) -> list[dict]:
        out, self.pending = self.pending, []
        while True:
            try:
                out.append(self.q.get_nowait())
            except queue.Empty:
                return out

    def close(self) -> None:
        try:
            self.p.terminate()
        except Exception:
            pass


def recording_tools(stack):
    """Check every local prerequisite before contacting Codex. Reuse the browser for recording."""
    problems = []
    try:
        import numpy as np
    except (ImportError, OSError) as exc:
        problems.append(f"numpy: {exc}")
    try:
        from playwright.sync_api import sync_playwright
    except (ImportError, OSError) as exc:
        problems.append(f"Playwright: {exc}")
    else:
        try:
            pw = stack.enter_context(sync_playwright())
            browser = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
            stack.callback(browser.close)
        except Exception as exc:
            problems.append(f"Chromium launch: {exc}")
    if problems:
        raise TtsError(5, f"{sys.executable}: " + "; ".join(problems))
    return np, browser


class Session:
    """One realtime session; speak() records one scene at a time."""

    def __init__(self, voice: str, tail_silence: float, fallback_silence: float, lang: str = "ko",
                 instruction: str | None = None, verbose: bool = False):
        self.voice, self.tail_silence, self.fallback_silence, self.verbose = voice, tail_silence, fallback_silence, verbose
        self.lang = lang
        self.instruction = instruction or DEV_INSTRUCTION[lang]
        self.srv = AppServer()
        self.meta: dict = {"codex_cli": self.srv.version, "codex_path": self.srv.exe,
                           "api_keys_removed_from_env": self.srv.removed_keys, "voice": voice}
        self.np = self.browser = self.page = None
        self.tid = ""
        self.dc_event_types: dict[str, int] = {}
        self.playback_signal_seen = False
        self.debug: list[dict] = []   # every data-channel event + realtime notification, for --debug-dump
        self.t_start = time.monotonic()

    # ---- startup -----------------------------------------------------
    def start(self, list_only: bool = False) -> None:
        srv = self.srv
        init = srv.call("initialize", {"clientInfo": {"name": "jansori_narration", "version": "1.0"},
                                       "capabilities": {"experimentalApi": True}})
        srv.send({"method": "initialized"})
        self.meta["app_server_user_agent"] = init.get("userAgent")
        acct = (srv.call("account/read", {}).get("account") or {})
        self.meta["auth"] = {"type": acct.get("type"), "plan": acct.get("planType")}
        if acct.get("type") != "chatgpt":
            raise TtsError(5, f"Codex is not logged in with a ChatGPT subscription (account type: {acct.get('type')!r}). "
                              "Run `codex login`. This tool never falls back to an API key.")
        log(f"auth: codex login ({acct.get('type')}, plan={acct.get('planType')}); cli={srv.version}")
        voices = srv.call("thread/realtime/listVoices", {}).get("voices") or {}
        v3 = voices.get("v3") or []
        self.meta["voices_v3"] = v3
        if list_only:
            return
        if self.voice not in v3:
            print(f"UNSUPPORTED VOICE: '{self.voice}' is not in the runtime v3 voice list.", file=sys.stderr)
            print("supported v3 voices: " + ", ".join(v3), file=sys.stderr)
            raise TtsError(4, f"voice '{self.voice}' unsupported")
        t = srv.call("thread/start", {"ephemeral": True, "cwd": os.getcwd(), "approvalPolicy": "on-request",
                                      "sandbox": "read-only"})
        self.tid = t["thread"]["id"]
        if isinstance(t.get("model"), str):
            self.meta["thread_model_reported"] = t["model"]

        ctx = self.browser.new_context()  # fresh, isolated, non-persistent
        self.page = ctx.new_page()
        self.page.route("http://localhost/jansori-receiver", lambda r: r.fulfill(content_type="text/html", body=RECEIVER_HTML))
        self.page.goto("http://localhost/jansori-receiver")
        sdp = self.page.evaluate(RECEIVER_JS)
        srv._id += 1
        start_id = srv._id
        srv.send({"id": start_id, "method": "thread/realtime/start", "params": {
            "threadId": self.tid, "outputModality": "audio", "includeStartupContext": False, "version": "v3",
            "transport": {"type": "webrtc", "sdp": sdp}, "voice": self.voice,
            "initialItems": [{"role": "developer", "text": self.instruction}], "clientManagedHandoffs": True}})
        answer, end = None, time.monotonic() + 30
        while answer is None and time.monotonic() < end:
            try:
                d = srv.q.get(timeout=0.5)
            except queue.Empty:
                continue
            m, v = d.get("method", ""), d.get("params", {}) or {}
            if d.get("id") == start_id and "error" in d:
                raise TtsError(5, f"thread/realtime/start failed: {str(d['error'])[:400]}")
            if m == "thread/realtime/sdp":
                answer = v["sdp"]
            elif m == "thread/realtime/started":
                self.meta["realtime_version"] = v.get("version")
                self.meta["realtime_session_id"] = v.get("realtimeSessionId")
            elif m == "thread/realtime/error":
                raise TtsError(5, f"realtime error at startup: {str(v.get('message'))[:400]}")
        if answer is None:
            raise TtsError(5, "no SDP answer from thread/realtime/start within 30s")
        self.page.evaluate("(sdp) => pc.setRemoteDescription({type: 'answer', sdp})", answer)
        end = time.monotonic() + 25
        while time.monotonic() < end:
            d = self.page.evaluate("() => [pc.connectionState, dc.readyState, mv.track, mv.frames]")
            if d[0] == "connected" and d[1] == "open" and d[2] and d[3] > 0:
                break
            if d[0] == "failed":
                raise TtsError(11, "WebRTC connection failed during startup")
            time.sleep(0.2)
        else:
            raise TtsError(11, f"WebRTC not ready in 25s (state={d})")
        log("webrtc connected; receiver is capturing PCM before the first syllable")
        # let the session settle and verify the line is quiet before the first scene
        self._settle(1.5)

    def _drain(self) -> dict:
        d = self.page.evaluate(DRAIN_JS)
        np = self.np
        d["pcm"] = np.frombuffer(base64.b64decode(d["b64"]), dtype="<f4") if d["frames"] else np.zeros(0, dtype="<f4")
        for e in d["events"]:
            self.dc_event_types[e["type"]] = self.dc_event_types.get(e["type"], 0) + 1
            self.debug.append({"t": round(time.monotonic() - self.t_start, 3), "src": "dc", **e})
        return d

    def _notes(self) -> list[dict]:
        out = self.srv.notifications()
        for n in out:
            m = n.get("method", "")
            if "realtime" in m and "outputAudio" not in m:
                self.debug.append({"t": round(time.monotonic() - self.t_start, 3), "src": "rpc", "method": m,
                                   "params": {k: v for k, v in (n.get("params") or {}).items() if k != "threadId"}})
        return out

    def _settle(self, sec: float) -> None:
        """Close the previous boundary: discard audio/events until `sec` of continuous real silence."""
        np, quiet, end = self.np, 0, time.monotonic() + sec + 12
        while time.monotonic() < end:
            time.sleep(0.1)
            d = self._drain()
            self._notes()
            pcm = d["pcm"]
            for i in range(0, len(pcm) - FRAME + 1, FRAME):
                rms = float(np.sqrt(np.mean(pcm[i:i + FRAME] ** 2)))
                quiet = quiet + FRAME if rms < SILENCE_RMS else 0
            if quiet >= sec * SR:
                return
        raise TtsError(15, "line did not become quiet before the next scene (previous speech still playing)")

    # ---- one scene ---------------------------------------------------
    def speak(self, scene_id: str, text: str, direction: str | None = None,
              neighbours: list[str] | None = None) -> dict:
        np, srv = self.np, self.srv
        target = norm_text(text)
        if not target:
            raise TtsError(2, "empty narration", scene_id)
        self._settle(0.5)  # reset transcript + audio state for this scene
        if direction:
            srv.call("thread/realtime/appendText", {"threadId": self.tid, "role": "developer",
                                                    "text": DIRECTION_PREFIX[self.lang] + direction})
        t0 = time.monotonic()
        srv.call("thread/realtime/appendSpeech", {"threadId": self.tid, "text": text})
        pcm = np.zeros(0, dtype="<f4")
        done_parts: list[str] = []
        delta_buf = ""
        analysed = 0            # samples already framed
        speech_start = None     # sample index
        last_speech_end = 0     # sample index after last non-silent frame
        confirm_idx = None      # sample index when transcript match was confirmed
        quiet_after_confirm = 0
        stop_signal_idx = None  # playback-finished signal on the data channel (if the runtime gives one)
        transcript_log: list[dict] = []
        stats0 = stats = None
        max_wait = 45 + 0.45 * len(text)
        while True:
            time.sleep(0.1)
            d = self._drain()
            if stats0 is None:
                stats0 = d["stats"]
            stats = d["stats"] or stats
            if d["state"] in ("failed", "closed", "disconnected") or d["dc"] != "open":
                raise TtsError(11, f"connection lost mid-scene (pc={d['state']}, dc={d['dc']})", scene_id)
            pcm = np.concatenate([pcm, d["pcm"]])
            for e in d["events"]:
                if e["type"] in ("output_audio_buffer.stopped", "output_audio_buffer.cleared") and speech_start is not None:
                    stop_signal_idx = len(pcm)
                    self.playback_signal_seen = True
            for n in self._notes():
                m, v = n.get("method", ""), n.get("params", {}) or {}
                if m == "thread/realtime/transcript/delta" and v.get("role") == "assistant":
                    delta_buf += v.get("delta") or ""
                elif m == "thread/realtime/transcript/done" and v.get("role") == "assistant":
                    # done carries the complete part: use it instead of (not in addition to) the deltas
                    done_parts.append(v.get("text") or delta_buf)
                    delta_buf = ""
                    # installed runtime (codex-cli 0.167.x, realtime v3) emits turn.done / transcript/done when the
                    # response is complete; observed after the audio of the turn. Used as the completion signal.
                    stop_signal_idx = len(pcm)
                    self.playback_signal_seen = True
                    transcript_log.append({"t": round(time.monotonic() - t0, 3), "event": "done", "text": done_parts[-1],
                                           "pcm_sec": round(len(pcm) / SR, 3),
                                           "last_speech_end_sec": round(last_speech_end / SR, 3)})
                elif m == "thread/realtime/error":
                    raise TtsError(11, f"realtime error: {str(v.get('message'))[:300]}", scene_id)
                elif m == "thread/realtime/closed":
                    raise TtsError(11, f"realtime closed: {v.get('reason')}", scene_id)
            while analysed + FRAME <= len(pcm):
                rms = float(np.sqrt(np.mean(pcm[analysed:analysed + FRAME] ** 2)))
                if rms >= SPEECH_RMS and speech_start is None:
                    speech_start = analysed
                if rms >= SILENCE_RMS:
                    if speech_start is not None:
                        last_speech_end = analysed + FRAME
                    quiet_after_confirm = 0   # speech came back: restart the silence count
                elif confirm_idx is not None and analysed >= confirm_idx:
                    quiet_after_confirm += FRAME
                analysed += FRAME
            heard = norm_text("".join(done_parts) + delta_buf)
            if confirm_idx is None and speech_start is not None and heard == target:
                confirm_idx = len(pcm)
                quiet_after_confirm = 0
                transcript_log.append({"t": round(time.monotonic() - t0, 3), "event": "match_confirmed",
                                       "pcm_sec": round(len(pcm) / SR, 3)})
            elapsed = time.monotonic() - t0
            trailing_quiet = (len(pcm) - last_speech_end) / SR if speech_start is not None else 0.0
            if confirm_idx is not None:
                if len(heard) > len(target):
                    raise TtsError(14, f"unrequested extra words after the script: …{heard[len(target):][:60]}", scene_id)
                # Transcript events can arrive before playback. Without a playback-finished signal a long
                # in-script pause could look like the end, so require the longer fallback silence then.
                need = self.tail_silence if (stop_signal_idx is not None and stop_signal_idx >= confirm_idx) else self.fallback_silence
                if quiet_after_confirm >= need * SR:
                    break
            else:
                if speech_start is None and elapsed > 25:
                    raise TtsError(10, "no speech started within 25s of appendSpeech", scene_id)
                if speech_start is not None and trailing_quiet > max(6.0, self.fallback_silence + 3):
                    self._classify_mismatch(scene_id, target, heard, neighbours or [])
            if elapsed > max_wait:
                if confirm_idx is None:
                    self._classify_mismatch(scene_id, target, heard, neighbours or [])
                raise TtsError(12, "scene did not reach a verified silent boundary in time", scene_id)
        lead, tail = int(0.30 * SR), int(0.45 * SR)
        a, b = max(0, speech_start - lead), min(len(pcm), last_speech_end + tail)
        clip = pcm[a:b]
        ds = {k: (stats[k] - stats0[k]) for k in stats} if stats and stats0 else None
        return {"pcm": clip, "duration_sec": round(len(clip) / SR, 3),
                "transcript": "".join(done_parts) + delta_buf, "transcript_events": transcript_log,
                "speech_start_in_capture_sec": round(speech_start / SR, 3),
                "speech_end_in_capture_sec": round(last_speech_end / SR, 3),
                "boundary": {"rule": "turn_done_signal+%.2fs_silence" % self.tail_silence if stop_signal_idx is not None
                             else "no_playback_signal:fallback_%.2fs" % self.fallback_silence,
                             "measured_trailing_silence_sec": round(quiet_after_confirm / SR, 3)},
                "rtp_delta": ds, "peak": round(float(np.max(np.abs(clip))) if len(clip) else 0.0, 4)}

    def _classify_mismatch(self, scene_id: str, target: str, heard: str, neighbours: list[str]) -> None:
        for nb in neighbours:
            nbn = norm_text(nb)
            for k in range(0, max(1, len(nbn) - 7), 4):
                if nbn[k:k + 8] and nbn[k:k + 8] in heard and nbn[k:k + 8] not in target:
                    raise TtsError(15, f"another scene's line was mixed in: '{nbn[k:k + 8]}'", scene_id)
        if heard and target.startswith(heard):
            raise TtsError(13, f"early termination: stopped after '{heard[-20:]}' ({len(heard)}/{len(target)} chars)", scene_id)
        if heard.startswith(target):
            raise TtsError(14, f"unrequested extra words: …{heard[len(target):][:60]}", scene_id)
        ratio = difflib.SequenceMatcher(None, target, heard).ratio()
        if target[-6:] not in heard:
            raise TtsError(12, f"ending '{target[-6:]}' not reached (similarity {ratio:.2f}); heard='{heard[:120]}'", scene_id)
        raise TtsError(12, f"transcript differs from script (similarity {ratio:.2f}); heard='{heard[:120]}'", scene_id)

    def close(self) -> None:
        try:
            if self.tid:
                self.srv.send({"id": 99999, "method": "thread/realtime/stop", "params": {"threadId": self.tid}})
                time.sleep(0.3)
        except Exception:
            pass
        self.srv.close()


def save_wav(path: Path, pcm, np) -> None:
    """Write next to the target, verify, then atomically replace. Never leaves a damaged target."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.stem}.", suffix=".wav.tmp", dir=str(path.parent))
    os.close(fd)
    try:
        data = (np.clip(pcm, -1.0, 1.0) * 32767.0).round().astype("<i2").tobytes()
        with wave.open(tmp, "wb") as w:
            w.setparams((1, 2, SR, 0, "NONE", "not compressed"))
            w.writeframes(data)
        with wave.open(tmp, "rb") as w:
            if w.getnframes() != len(pcm) or w.getnframes() == 0:
                raise OSError("written WAV failed verification")
        os.replace(tmp, path)
    except Exception as e:
        raise TtsError(16, f"could not save {path}: {e}")
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


class OutputLock:
    """Stops two runs from writing the same WAV at once (exit 3)."""

    def __init__(self, target: Path):
        self.path = target.with_name(target.name + ".lock")
        self.held = False

    def __enter__(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        try:
            fd = os.open(str(self.path), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError:
            raise TtsError(3, f"{self.path} exists: another run is writing this file "
                              "(delete the .lock file only if no other run is going)")
        with os.fdopen(fd, "w") as f:
            f.write(str(os.getpid()))
        self.held = True
        return self

    def __exit__(self, *exc):
        if self.held:
            try:
                os.unlink(self.path)
            except OSError:
                pass


def load_scenes(path: Path) -> tuple[list[dict], str | None, str]:
    """Returns (scenes, voice from the file or None, fingerprint of the file)."""
    raw = path.read_bytes()
    data = json.loads(raw.decode("utf-8"))
    rows = data.get("scenes") if isinstance(data, dict) else data
    if not isinstance(rows, list) or not rows:
        raise ValueError("no scenes")
    scenes, seen = [], set()
    for i, s in enumerate(rows, 1):
        sid = str(s.get("id") or s.get("scene_id") or f"s{i:02d}")
        text = str(s.get("text") or s.get("narration_speech") or "").strip()
        if not text:
            raise ValueError(f"scene {sid}: no text")
        if sid in seen or not re.fullmatch(r"[\w.-]+", sid):
            raise ValueError(f"scene id {sid!r} is repeated or not usable as a file name")
        seen.add(sid)
        scenes.append({"scene_id": sid, "text": text, "direction": s.get("direction") or s.get("tts_direction")})
    voice = data.get("voice") if isinstance(data, dict) else None
    return scenes, voice, hashlib.sha256(raw).hexdigest()


def main(argv: list[str] | None = None) -> int:
    with ExitStack() as stack:
        return run(argv, stack)


def run(argv, stack):
    utf8_stdio()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--text", help="single line to read")
    ap.add_argument("--out", help="WAV path for --text")
    ap.add_argument("--direction", help="delivery note for --text (not read aloud)")
    ap.add_argument("--scenes", help="scenes JSON for a batch")
    ap.add_argument("--out-dir", help="folder for the batch WAVs")
    ap.add_argument("--only", help="comma-separated scene ids (default: all)")
    ap.add_argument("--voice", help="v3 voice (default: the scenes file's voice, else haetsal)")
    ap.add_argument("--lang", choices=("auto", "ko", "en"), default="auto",
                    help="language of the built-in narrator instruction (auto: ko if the text has Hangul)")
    ap.add_argument("--instruction-file", help="replace the built-in narrator instruction with this file's text")
    ap.add_argument("--overwrite", action="store_true")
    ap.add_argument("--tail-silence", type=float, default=0.7,
                    help="continuous silence after transcript match when a playback-finished signal exists")
    ap.add_argument("--fallback-silence", type=float, default=2.5,
                    help="continuous silence required when the runtime gives no playback-finished signal "
                         "(must exceed the longest intended in-line pause)")
    ap.add_argument("--retries", type=int, default=2,
                    help="extra attempts per line after a content failure (codes 10,12,13,14,15); the old WAV stays until one succeeds")
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--check-deps", action="store_true", help="check local recording dependencies without Codex")
    ap.add_argument("--debug-dump", help="write every realtime notification and data-channel event to this JSON file")
    a = ap.parse_args(argv)

    single = a.text is not None
    if a.check_deps and (single or a.scenes or a.list_voices):
        ap.error("--check-deps cannot be combined with recording or --list-voices")
    if a.list_voices and (single or a.scenes):
        ap.error("--list-voices cannot be combined with recording")
    if not (a.list_voices or a.check_deps):
        if single == bool(a.scenes):
            ap.error("give either --text with --out, or --scenes with --out-dir")
        if single and (not a.out or a.out_dir or a.only or Path(a.out).suffix.lower() != ".wav"):
            ap.error("use --out <file.wav> with --text")
        if not single and (not a.out_dir or a.out or a.direction is not None):
            ap.error("use --out-dir with --scenes; put directions in the scenes file")

    jobs: list[dict] = []
    all_texts: dict[str, str] = {}
    scenes_path = fingerprint = None
    file_voice = None
    if single:
        jobs.append({"scene_id": Path(a.out).stem, "text": a.text.strip(), "direction": a.direction,
                     "out": Path(a.out).resolve()})
    elif a.scenes:
        scenes_path = Path(a.scenes).resolve()
        try:
            scenes, file_voice, fingerprint = load_scenes(scenes_path)
        except (OSError, ValueError, AttributeError) as exc:
            print(f"could not read {scenes_path}: {exc}", file=sys.stderr)
            return 1
        want = set(a.only.split(",")) if a.only else None
        if want and want.difference(s["scene_id"] for s in scenes):
            ap.error("unknown scene id in --only")
        out_dir = Path(a.out_dir).resolve()
        for s in scenes:
            if want and s["scene_id"] not in want:
                continue
            jobs.append({**s, "out": out_dir / f"{s['scene_id']}.wav"})
        all_texts = {s["scene_id"]: s["text"] for s in scenes}
    voice = a.voice or file_voice or "haetsal"
    if single:
        all_texts = {jobs[0]["scene_id"]: jobs[0]["text"]}
    instruction = None
    if a.instruction_file:
        instruction = Path(a.instruction_file).read_text(encoding="utf-8").strip()
    lang = a.lang if a.lang != "auto" else detect_lang(j["text"] for j in jobs)

    def check_current(sid):
        """The scenes file must not change between the first and the last recording."""
        if not scenes_path:
            return
        try:
            now = hashlib.sha256(scenes_path.read_bytes()).hexdigest()
        except OSError as exc:
            raise TtsError(2, f"scenes file unreadable during the run: {exc}", sid) from exc
        if now != fingerprint:
            raise TtsError(2, "the scenes file changed during the run; start again with the current file", sid)

    todo = []
    for j in jobs:
        if j["out"].exists() and not a.overwrite:
            log(f"KEEP {j['scene_id']}: {j['out']} exists (use --overwrite to replace)")
        else:
            todo.append(j)
    if not todo and not (a.list_voices or a.check_deps):
        log("nothing to generate")
        return 0

    try:
        if not a.list_voices:
            np, browser = recording_tools(stack)
            if a.check_deps:
                print(f"PASS: {sys.executable}: numpy, Playwright and Chromium launch (local only)")
                return 0
        sess = Session(voice, a.tail_silence, a.fallback_silence, lang, instruction)
    except TtsError as e:
        print(f"TTS_FAILED code={e.code}: {e.reason}", file=sys.stderr, flush=True)
        return e.code
    if not a.list_voices:
        sess.np, sess.browser = np, browser
    results, rc = [], 0
    try:
        sess.meta["lang"] = lang
        sess.meta["instruction"] = "custom file" if instruction else f"built-in {lang}"
        if fingerprint:
            sess.meta["scenes_sha256"] = fingerprint
        sess.start(list_only=a.list_voices)
        if a.list_voices:
            print("\n".join(sess.meta["voices_v3"]))
            return 0
        for j in todo:
            sid = j["scene_id"]
            with OutputLock(j["out"]):
                attempt = 0
                direction = j.get("direction")
                while True:
                    check_current(sid)
                    attempt += 1
                    log(f"SCENE {sid}: sending {len(j['text'])} chars (attempt {attempt})")
                    try:
                        r = sess.speak(sid, j["text"], direction,
                                       [t for k, t in all_texts.items() if k != sid])
                        break
                    except TtsError as e:
                        if e.code not in (10, 12, 13, 14, 15) or attempt > a.retries:
                            raise
                        if e.code in (12, 13, 14, 15):
                            # re-anchor this take in the same voice session; never accept a paraphrase
                            first = re.split(r"(?<=[.?!。])\s+", j["text"], maxsplit=1)[0]
                            direction = (j.get("direction") or "") + reanchor_note(lang, first)
                        log(f"SCENE {sid}: attempt {attempt} rejected (code {e.code}: {e.reason}); retrying")
                        results.append({"scene_id": sid, "attempt": attempt, "rejected": True, "code": e.code, "reason": e.reason})
                r["attempts"] = attempt
                check_current(sid)
                save_wav(j["out"], r.pop("pcm"), sess.np)
                log(f"SCENE {sid}: saved {j['out']} ({r['duration_sec']}s, boundary={r['boundary']['rule']})")
                results.append({"scene_id": sid, "voice": voice, "out": str(j["out"]),
                                "generated_at": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
                                "raw_duration_sec": r["duration_sec"],
                                **{k: r[k] for k in ("transcript", "boundary", "rtp_delta", "peak", "attempts")},
                                "transcript_events": r["transcript_events"]})
    except TtsError as e:
        rc = e.code
        where = f" scene={e.scene_id}" if e.scene_id else ""
        print(f"TTS_FAILED code={e.code}{where}: {e.reason}", file=sys.stderr, flush=True)
        results.append({"scene_id": e.scene_id, "failed": True, "code": e.code, "reason": e.reason})
    finally:
        sess.meta["data_channel_event_types"] = sess.dc_event_types
        sess.meta["playback_finished_signal_seen"] = sess.playback_signal_seen
        sess.meta["app_server_requests_declined"] = sess.srv.declined
        sess.close()
        if a.debug_dump:
            Path(a.debug_dump).write_text(json.dumps(sess.debug, ensure_ascii=False, indent=1), encoding="utf-8")
        if not a.list_voices:
            log_dir = Path(a.out_dir) if a.out_dir else Path(a.out).resolve().parent
            log_path = log_dir / "tts_log.jsonl"
            try:
                log_dir.mkdir(parents=True, exist_ok=True)
                with open(log_path, "a", encoding="utf-8") as f:
                    f.write(json.dumps({"session": sess.meta, "results": results, "exit_code": rc}, ensure_ascii=False) + "\n")
                log(f"run log appended: {log_path}")
            except OSError:
                pass
    return rc


def record(argv: list[str]) -> int:
    """For produce.py: the same run, with the arguments given as a list."""
    return main(argv)


if __name__ == "__main__":
    sys.exit(main())
```
