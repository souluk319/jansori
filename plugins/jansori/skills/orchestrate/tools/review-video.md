# Video review

Has agy (Gemini, subscription login) watch and listen to a finished MP4, or listen to a WAV, in blind passes, then compare with the script, and look at dense time-stamped frame strips of moments you name. Writes `<label>.json` and `<label>.md` to the output folder and keeps every prompt and raw answer. The recipe and the rules behind it are in `../references/review-agy.md`.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.agents/skills/subscription-cli/scripts/review_video.py` in the user's project.

Needs `ffmpeg` and `ffprobe` on PATH and agy signed in; Python standard library otherwise. Without agy only the local measurements run and the result is `unverified`. Every pass spends agy quota (a video takes 2 to 4 calls, plus one per `--focus` range, plus a retry when evidence is missing).

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `ff07a6115f6b0a24e1a3251d14f4fcc230c92d9fa20703b0f6529f05809cad73`

```python
"""Jansori video review: agy (Gemini, subscription login) watches and listens to a finished MP4 or WAV.

  python3 review_video.py <video.mp4> --out-dir <dir>                         # blind AV + blind audio
  python3 review_video.py <video.mp4> --out-dir <dir> --script scenes.json    # + script compare
  python3 review_video.py <video.mp4> --out-dir <dir> --focus 3.0-6.5 --question "Is the cursor on the button?"
  python3 review_video.py <audio.wav> --out-dir <dir> --expect "the approved line"
  python3 review_video.py <probe.mp4> --out-dir <dir> --answer-key key.json  # self-test on known answers
  python3 review_video.py <video.mp4> --out-dir <dir> --script scenes.json --check   # is there a complete review?

--script takes a JSON file {"scenes": [{"id": "s01", "text": "...", "start": 0.0, "end": 4.2}]}
(start/end optional, in seconds of the final video) or a plain text file.

What "reviewed" means here
  * The media file itself goes to a multimodal model through the Antigravity CLI
    (`agy -p`, subscription login). A successful call alone does not prove which
    streams the model received, so every pass is checked for evidence and every
    attempt is kept.
  * The reviewer works in an isolated temp folder holding only neutral-named copies
    (clip.mp4, audio.wav, audio_tc.mp4, frames_*.png), so file names, scripts and
    answer keys cannot leak. The first passes are blind: no script is shown.
  * Every tool call the reviewer makes is read from the stream-json trace. If it used
    anything other than reading the staged media (ran ffmpeg, an ASR, a shell), the
    pass is perception_only=false and does not count as a listening verdict.
  * Every environment variable ending in _API_KEY is removed from the reviewer's
    environment: no silent switch from the subscription to a paid API.
  * Local measurements (ffprobe, full decode, silences, scene cuts, loudness) are
    signal facts, reported apart, never a substitute for the listening pass.
    A model review is not human listening, and the report says which one happened.
  * A pass is retried once only when evidence is missing (stream not received,
    incomplete answer). A defect the model found is a finding, never retried away.

Needs ffmpeg and ffprobe on PATH, and agy signed in (without agy only the local
measurements run and every pass is UNVERIFIED). Standard library otherwise.

Exit codes: 0 requested checks completed, 1 usage/IO, 2 UNVERIFIED, 3 self-test failed,
4 findings need review. No exit code means a person approved anything.
"""
from __future__ import annotations

import argparse
import datetime as dt
import difflib
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

DEFAULT_MODEL = "gemini-4-hydrogen-high"  # the model the recipe was recorded with; check `agy models`
KEY_SUFFIX = "_API_KEY"  # subscription only: every variable ending in this is dropped
JSON_RULE = ("Answer with ONE JSON object only (no prose outside it). Use seconds with one decimal for all times. "
             "Do not run shell commands, scripts, ffmpeg, or speech-recognition tools; perceive the file directly "
             "by reading it. If a stream was not provided to you, say so instead of guessing.")

PROMPT_AV = """Watch AND listen to the video file @{clip} from start to end. {rule}
JSON keys:
"received": {{"video_frames": bool, "audio_track": bool, "note": str}},
"on_screen_text": [{{"text": str, "from": sec, "to": sec}}]  (text visible in the picture; main headings/labels/captions, in display order),
"display_changes": [{{"at": sec, "what": str}}]  (cuts, screen switches, zooms, cursor moves, highlights appearing),
"speech": [{{"from": sec, "to": sec, "text": str}}]  (verbatim transcript of what you HEAR, in the spoken language; do not copy on-screen text),
"voice_defects": [{{"from": sec, "to": sec, "kind": "break|distortion|dropout|sibilance|odd_intonation|clipped_start|clipped_end|other", "severity": "low|medium|high", "note": str}}],
"av_sync": [{{"at": sec, "observation": str}}]  (is the thing being talked about visible at that moment; does speech start before/after the related picture change),
"other_issues": [{{"at": sec, "note": str}}].{extra}"""

PROMPT_AUDIO = """Listen to the audio of @{clip} from start to end. {rule}
{clock}
You are judging voice QUALITY as a careful human listener would, not only the words.
Write the syllables you actually hear. Do not correct a distorted word to the one you infer from context.
JSON keys:
"received_audio": bool,
"speech": [{{"from": sec, "to": sec, "text": str}}]  (verbatim, what you hear),
"pauses": [{{"from": sec, "to": sec}}]  (silences of 0.5 s or longer between spoken parts; if music continues, pauses of the narrator),
"voice_defects": [{{"from": sec, "to": sec, "kind": "break|distortion|dropout|sibilance|odd_intonation|clipped_start|clipped_end|other", "severity": "low|medium|high", "note": str}}]  (crackle, cracking/hoarse breaks, momentary cut-outs, harsh sibilants, unnatural intonation, first/last syllable cut off; empty list if truly clean),
"first_words": str, "last_words": str,
"background": str  (music/noise under the voice and whether it masks consonants or sentence endings),
"overall": str.{extra}"""

PROMPT_SCRIPT = """Listen to (and, if it is a video, watch) the file @{clip} again. {rule}
This is the approved script, scene by scene:
{script}
Compare what is actually heard with the script. JSON keys:
"received_audio": bool (false if the audio stream was unavailable; in that case leave heard empty),
"per_scene": [{{"scene_id": str, "heard": str, "matches_script": bool, "missing_words": [str], "added_words": [str],
  "mispronounced": [{{"expected": str, "heard_as": str, "at": sec}}], "first_word_intact": bool, "last_word_intact": bool,
  "speech_from": sec, "speech_to": sec}}],
"scene_boundaries": [{{"between": [str, str], "at": sec, "cut_off_or_bleed": bool, "note": str}}],
"product_terms_ok": bool, "notes": str."""

PROMPT_FRAMES = """Look at the image(s) {clips}. Each is a contact sheet of consecutive frames from one video;
every tile has its timestamp (seconds) burned in at the top-left. {rule}
Question(s): {question}
JSON keys: "answers": [{{"question": str, "answer": str, "evidence_times": [sec], "pass": bool}}],
"readability": [{{"at": sec, "ui_text_legible": bool, "note": str}}],
"cursor": [{{"at": sec, "position": str, "on_target": bool|null}}],
"highlight": [{{"at": sec, "target": str}}],
"caption_overlap": [{{"at": sec, "covers_ui": bool, "note": str}}],
"other_issues": [{{"at": sec, "note": str}}]."""


# ---------------------------------------------------------------- small helpers
def log(*a) -> None:
    print(*a, flush=True)


def utf8_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except AttributeError:
            pass


def which_tool(name: str) -> str:
    exe = shutil.which(name) or shutil.which(name + ".exe")
    if not exe:
        raise SystemExit(f"{name} not found on PATH (install ffmpeg, which includes ffprobe)")
    return exe


def run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def ffprobe_json(path: Path) -> dict:
    r = run([which_tool("ffprobe"), "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)])
    if r.returncode:
        raise SystemExit(f"ffprobe failed on {path}: {r.stderr[-300:]}")
    return json.loads(r.stdout)


def drawtext_font(override: str | None) -> str:
    """drawtext needs a font file where fontconfig is missing (Windows)."""
    font = override
    if not font and os.name == "nt":
        for cand in ("C:/Windows/Fonts/malgunbd.ttf", "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf"):
            if Path(cand).is_file():
                font = cand
                break
    if not font:
        return ""
    return "fontfile='" + font.replace("\\", "/").replace(":", "\\:") + "':"


def extract_json(text: str):
    """Pull the JSON object out of a model reply (handles fenced json blocks)."""
    m = re.search(r"`{3}(?:json)?\s*(\{.*\})\s*`{3}", text, re.S)
    cand = m.group(1) if m else None
    if cand is None:
        a, b = text.find("{"), text.rfind("}")
        cand = text[a:b + 1] if a != -1 and b > a else None
    if cand is None:
        return None
    try:
        return json.loads(cand)
    except ValueError:
        return None


# ---------------------------------------------------------------- evidence checks
def file_digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as src:
        for block in iter(lambda: src.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def script_digest(lines: dict[str, str]) -> str:
    return hashlib.sha256(json.dumps(list(lines.items()), ensure_ascii=False).encode()).hexdigest()


def _text(value):
    return isinstance(value, str) and bool(value.strip())


def _rows(value):
    return isinstance(value, list) and all(isinstance(row, dict) for row in value)


def script_audio_missing(result, ids=()):
    if not isinstance(result, dict) or result.get("received_audio") is not True:
        return True
    scenes = result.get("per_scene")
    if not scenes or not _rows(scenes):
        return True
    if ids and [s.get("scene_id") for s in scenes] != list(ids):
        return True
    return any(not _text(s.get("heard")) or not isinstance(s.get("matches_script"), bool) for s in scenes)


def missing_evidence(name, data, ids=(), windows=()):
    """Only failures to observe a pass are retried. An observed defect is a finding."""
    if not isinstance(data, dict):
        return "no JSON object"
    if name.startswith("3_"):
        if script_audio_missing(data, ids):
            return "audio or complete scene-by-scene comparison not confirmed"
        for row in data["per_scene"]:
            if not (isinstance(row.get("first_word_intact"), bool) and isinstance(row.get("last_word_intact"), bool)
                    and all(isinstance(row.get(k), list) for k in ("missing_words", "added_words", "mispronounced"))):
                return "word and pronunciation checks missing"
        if not isinstance(data.get("product_terms_ok"), bool):
            return "product term assessment missing"
        boundaries = data.get("scene_boundaries", [])
        if not _rows(boundaries):
            return "malformed scene boundaries"
        if len(ids) > 1:
            pairs = [list(pair) for pair in zip(ids, list(ids)[1:])]
            if ([b.get("between") for b in boundaries] != pairs
                    or any(not isinstance(b.get("cut_off_or_bleed"), bool) for b in boundaries)):
                return "scene boundary assessment missing"
        return None
    if name.startswith("4_"):
        answers = data.get("answers")
        if not answers or not _rows(answers) or any(not isinstance(a.get("pass"), bool) for a in answers):
            return "frame answers missing"
        return None
    if name.startswith("1_"):
        rec = data.get("received")
        if not isinstance(rec, dict) or rec.get("video_frames") is not True or rec.get("audio_track") is not True:
            return "model did not confirm both picture and sound"
        if (not data.get("av_sync") or not _rows(data["av_sync"])
                or not any(_text(item.get("observation")) for item in data["av_sync"])):
            return "no observations of picture and sound together"
    else:
        if data.get("received_audio") is not True:
            return "model did not confirm audio"
        if not all(_text(data.get(k)) for k in ("first_words", "last_words", "overall")):
            return "missing first/last words or listening assessment"
    speech = data.get("speech")
    if not speech or not _rows(speech) or not all(_text(s.get("text")) for s in speech):
        return "no blind transcript"
    if not _rows(data.get("voice_defects")) or any(
            d.get("severity") not in ("low", "medium", "high") or not _text(d.get("kind"))
            for d in data["voice_defects"]):
        return "no voice defect assessment"
    for s in speech:
        start, end = s.get("from"), s.get("to")
        if not (type(start) in (float, int) and type(end) in (float, int) and 0 <= start < end < float("inf")):
            return "invalid transcript times"
    if name in ("1_blind_av", "2_blind_audio"):
        for sid, start, end in windows:
            if not any(s["from"] < end and s["to"] > start for s in speech):
                return f"{sid}: no blind transcript during narration"
    return None


def findings(name, data):
    """Findings stay separate from missing evidence and from a successful CLI call."""
    if name.startswith("3_"):
        for row in data["per_scene"]:
            if (row["matches_script"] is False or row.get("missing_words") or row.get("added_words")
                    or row.get("mispronounced") or row.get("first_word_intact") is False
                    or row.get("last_word_intact") is False):
                yield f"{name}: {row.get('scene_id')} wording, pronunciation or line ending to recheck"
        if data.get("product_terms_ok") is False:
            yield f"{name}: product term pronunciation to recheck"
        if any(b.get("cut_off_or_bleed") is True for b in data.get("scene_boundaries", [])):
            yield f"{name}: scene boundary to recheck"
    elif name.startswith("4_"):
        if any(a["pass"] is False for a in data["answers"]):
            yield f"{name}: frame-by-frame answer to recheck"
    else:
        for item in data["voice_defects"]:
            if item.get("severity") in ("medium", "high"):
                yield f"{name}: {item.get('from')}s {item.get('kind')} ({item['severity']})"


def _clean(s: str) -> str:
    return re.sub(r"[\W_]", "", s).lower()


def blind_differences(lines, passes):
    """Locate disagreements before the model sees the script. A difference is not proof of mispronunciation."""
    offsets, expected = [], ""
    for sid, line in lines.items():
        expected += _clean(line)
        offsets.append((len(expected), sid))
    if not expected:
        return
    for name, result in passes.items():
        if not result:
            continue
        heard = _clean("".join(seg["text"] for seg in result["speech"]))
        for op, a, b, c, d in difflib.SequenceMatcher(None, expected, heard, autojunk=False).get_opcodes():
            if op == "equal":
                continue
            sid = next((sid for end, sid in offsets if a < end), offsets[-1][1])
            yield {"pass": name, "scene_id": sid, "start": a, "end": b,
                   "expected": expected[a:b], "heard": heard[c:d]}


def _comparable(span: str, latin_script: bool) -> bool:
    """Letters of the script's own writing system only. Digits and romanized labels may only
    reflect how the same spoken word is spelled, so they are not counted."""
    if not span or not re.fullmatch(r"[^\W\d_]+", span):
        return False
    return span.isascii() if latin_script else not any(c.isascii() for c in span)


def corroborated(differences, expected_text=""):
    """Flag the same spoken span disputed by two blind passes, even when their spellings differ."""
    letters = [c for c in expected_text if c.isalpha()]
    latin_script = not letters or sum(c.isascii() for c in letters) * 2 >= len(letters)
    by_position = {}
    for diff in differences:
        if not _comparable(diff["expected"] + diff["heard"], latin_script):
            continue
        for pos in range(diff["start"], max(diff["end"], diff["start"] + 1)):
            by_position.setdefault((diff["scene_id"], pos), set()).add(diff["pass"])
    return sorted({sid for (sid, _), names in by_position.items() if len(names) > 1})


def report_problem(paths, media: Path, lines: dict[str, str], *, video: bool):
    """Gate: the newest report for this exact file and script must be complete and clean."""
    reports = []
    for path in paths:
        try:
            report = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(report, dict) and "passes" in report and "reviewed_at" in report:
            reports.append(report)
    if not reports:
        return "no review report"
    digest = file_digest(media)
    matching = [r for r in reports if r.get("media_sha256") == digest]
    if not matching:
        return "no review report for the current file; review it again"
    report = max(matching, key=lambda r: str(r["reviewed_at"]))
    if lines and report.get("script_sha256") != script_digest(lines):
        return "no script compare for the current script"
    if report.get("unverified") != [] or report.get("needs_review") != [] or report.get("verdict") != "complete":
        return "audio or video review incomplete, or findings to recheck"
    passes = report.get("passes")
    if not isinstance(passes, dict):
        return "review passes missing"
    required = ["2_blind_audio"] + (["3_script_check"] if lines else [])
    if video:
        required.append("1_blind_av")
        frames = {k.removesuffix("_retry") for k in passes if k.startswith("4_frames_")}
        if not frames:
            return "no consecutive-frame review"
        required.extend(frames)
    else:
        required.append("2b_blind_wav_direct")
    for name in required:
        attempt = passes.get("3_script_retry" if name == "3_script_check" else name + "_retry", passes.get(name))
        if (not isinstance(attempt, dict) or attempt.get("ok") is not True
                or attempt.get("perception_only") is not True or attempt.get("evidence_error")):
            return f"{name}: no media review on record"
        issue = missing_evidence(name, attempt.get("result"), list(lines))
        if issue:
            return f"{name}: {issue}"
        if any(findings(name, attempt["result"])):
            return f"{name}: findings to recheck"
    return None


# ---------------------------------------------------------------- the reviewer
class Agy:
    """Antigravity CLI in unattended print mode, with a full tool-call trace."""

    name = "agy"
    READ_TOOLS = ("read_file", "view_file", "read_media_file")

    def __init__(self, model: str, timeout: int):
        self.exe = shutil.which("agy") or shutil.which("agy.exe") or shutil.which("agy.cmd")
        self.model, self.timeout = model, timeout
        self.env = {k: v for k, v in os.environ.items() if not k.upper().endswith(KEY_SUFFIX)}
        self.version = ""
        if self.exe:
            self.version = subprocess.run([self.exe, "--version"], capture_output=True, text=True,
                                          env=self.env).stdout.strip()

    def available(self) -> bool:
        return bool(self.exe)

    def ask(self, workdir: Path, prompt: str, staged: list[str]) -> dict:
        cmd = [self.exe, "-p", prompt, "--model", self.model, "--output-format", "stream-json",
               "--print-timeout", f"{self.timeout}s"]
        try:
            r = subprocess.run(cmd, cwd=str(workdir), env=self.env, capture_output=True, text=True, encoding="utf-8",
                               errors="replace", timeout=self.timeout + 60)
        except subprocess.TimeoutExpired:
            return {"ok": False, "error": "timeout", "response": "", "tool_calls": [], "perception_only": False}
        return self.parse(r.stdout, r.returncode, r.stderr, workdir, staged)

    @classmethod
    def parse(cls, stdout: str, returncode: int, stderr: str, workdir: Path, staged: list[str]) -> dict:
        tools, response, status = [], "", None
        for line in stdout.splitlines():
            try:
                ev = json.loads(line)
            except ValueError:
                continue
            if not isinstance(ev, dict):
                continue
            su = ev.get("step_update") or {}
            if su.get("step_type") == "tool" and su.get("state") == "DONE":
                info = su.get("tool_info") or {}
                tools.append({"tool": su.get("tool_name"), "parameters": info.get("parameters")})
            if ev.get("event") == "result":
                response = (ev.get("result") or {}).get("response", "")
                status = (ev.get("result") or {}).get("status")
        targets = {(workdir / s).resolve() for s in staged}
        media_reads = []
        for call in tools:
            params = call["parameters"]
            if call["tool"] not in cls.READ_TOOLS or not isinstance(params, dict):
                continue
            path = next((params[k] for k in ("Path", "path", "file_path", "AbsolutePath") if k in params), None)
            if isinstance(path, str):
                resolved = (workdir / path).resolve()
                if resolved in targets:
                    media_reads.append(resolved)
        return {"ok": returncode == 0 and status == "SUCCESS" and bool(response), "status": status,
                "response": response, "stderr_tail": stderr[-300:] if returncode else "",
                "tool_calls": tools, "media_read_calls": len(media_reads),
                # a verdict counts as perception only if the model read every staged file and did nothing else
                "perception_only": bool(targets) and set(media_reads) == targets and len(media_reads) == len(tools)}


# ---------------------------------------------------------------- local measurements
def local_measurements(src: Path, work: Path, audio_only: bool) -> dict:
    ffmpeg = which_tool("ffmpeg")
    out: dict = {"note": "deterministic signal measurements; not a listening or viewing verdict"}
    probe = ffprobe_json(src)
    out["container"] = {"duration_sec": round(float(probe["format"]["duration"]), 3),
                        "size_bytes": int(probe["format"].get("size", 0))}
    out["streams"] = [{k: s.get(k) for k in ("codec_type", "codec_name", "width", "height", "r_frame_rate", "pix_fmt",
                                             "sample_rate", "channels", "duration", "nb_frames") if s.get(k) is not None}
                      for s in probe["streams"]]
    dec = run([ffmpeg, "-v", "error", "-xerror", "-i", str(src), "-f", "null", "-"])
    out["full_decode"] = {"ok": dec.returncode == 0 and not dec.stderr.strip(), "errors": dec.stderr.strip()[:500]}
    wav = work / "audio.wav"
    has_audio = any(s["codec_type"] == "audio" for s in probe["streams"])
    if has_audio:
        extraction = run([ffmpeg, "-v", "error", "-y", "-xerror", "-i", str(src), "-vn", "-ac", "1",
                          "-ar", "48000", "-c:a", "pcm_s16le", str(wav)])
        if extraction.returncode or not wav.is_file():
            out["audio_extraction_error"] = extraction.stderr[-300:] or "no WAV output"
            return out
        sd = run([ffmpeg, "-hide_banner", "-nostats", "-i", str(wav), "-af", "silencedetect=noise=-38dB:d=0.3", "-f", "null", "-"])
        starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", sd.stderr)]
        ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", sd.stderr)]
        dur = out["container"]["duration_sec"]
        sil = [(s, ends[i] if i < len(ends) else dur) for i, s in enumerate(starts)]
        segs, t = [], 0.0
        for s, e in sil:
            if s - t > 0.05:
                segs.append({"from": round(t, 2), "to": round(s, 2)})
            t = e
        if dur - t > 0.05:
            segs.append({"from": round(t, 2), "to": round(dur, 2)})
        out["audio_activity_above_-38dB"] = segs
        out["audio_quiet_gaps_ge_0.3s"] = [{"from": round(s, 2), "to": round(e, 2), "length": round(e - s, 2)} for s, e in sil]
        ln = run([ffmpeg, "-hide_banner", "-nostats", "-i", str(wav), "-af", "loudnorm=print_format=json", "-f", "null", "-"])
        m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", ln.stderr, re.S)
        if m:
            j = json.loads(m.group(0))
            out["loudness"] = {"integrated_lufs": j["input_i"], "true_peak_dbtp": j["input_tp"], "lra": j["input_lra"]}
    if not audio_only and any(s["codec_type"] == "video" for s in probe["streams"]):
        sc = run([ffmpeg, "-hide_banner", "-nostats", "-i", str(src), "-vf", "select='gt(scene,0.04)',showinfo", "-an", "-f", "null", "-"])
        out["picture_changes_scene_gt_0.04"] = [round(float(x), 2) for x in re.findall(r"pts_time:([\d.]+)", sc.stderr)]
    return out


def timecoded_audio_mp4(wav: Path, dst: Path, font: str) -> None:
    """Audio wrapped with a running-clock picture. Recorded finding (agy 1.5.x): a bare WAV is heard
    correctly but its timestamps drift by seconds; with clock frames in the same file they are anchored."""
    dur = float(ffprobe_json(wav)["format"]["duration"])
    r = run([which_tool("ffmpeg"), "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s=640x360:r=10:d={dur:.3f}",
             "-i", str(wav),
             "-vf", f"drawtext={font}text='%{{pts\\:hms}}':x=(w-text_w)/2:y=(h-text_h)/2:fontsize=72:fontcolor=white",
             "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "320k", "-shortest", str(dst)])
    if r.returncode != 0:
        raise RuntimeError("timecoded audio build failed: " + r.stderr[-300:])


def contact_sheets(src: Path, work: Path, t0: float, t1: float, fps: float, tag: str, font: str) -> list[str]:
    """Consecutive frames with burned-in timestamps, 4 per row, max 16 per sheet."""
    vf = (f"fps={fps},scale=960:-2,drawtext={font}text='%{{pts\\:hms}}':x=12:y=10:fontsize=34:fontcolor=yellow:"
          f"box=1:boxcolor=black@0.75:boxborderw=8,tile=4x4:padding=6:margin=6")
    # -copyts keeps the original timeline so the burned-in time is the real video time
    r = run([which_tool("ffmpeg"), "-v", "error", "-y", "-ss", f"{t0:.3f}", "-to", f"{t1:.3f}", "-copyts", "-i", str(src),
             "-vf", vf, "-fps_mode", "passthrough", str(work / f"frames_{tag}_%02d.png")])
    if r.returncode != 0:
        raise RuntimeError("frame extraction failed: " + r.stderr[-400:])
    return sorted(p.name for p in work.glob(f"frames_{tag}_*.png"))


# ---------------------------------------------------------------- self-test scoring
def _overlap(a0, a1, b0, b1) -> float:
    return max(0.0, min(a1, b1) - max(a0, b0))


def _sim(a: str, b: str) -> float:
    strip = lambda s: re.sub(r"[\s\W_]+", "", s)
    return difflib.SequenceMatcher(None, strip(a), strip(b)).ratio()


def score_probe(key: dict, av: dict | None, au: dict | None) -> dict:
    """Score the reviewer on a probe video with known answers. Key fields:
    screen_only_words [w1, w2], voice_only_word, display_switch_sec,
    spoken [{text, speech_start_sec}, ...] (line 2 holds the voice-only word; the same take is spoken twice),
    voice_break {take, start_sec, end_sec} (the deliberately broken take, 1-based)."""
    res: dict = {"checks": [], "misjudgements": []}

    def check(name, ok, detail):
        res["checks"].append({"check": name, "pass": bool(ok), "detail": detail})
    av, au = av or {}, au or {}
    screen = " ".join(x.get("text", "") for x in av.get("on_screen_text", []))
    heard_av = " ".join(x.get("text", "") for x in av.get("speech", []))
    heard_au = " ".join(x.get("text", "") for x in au.get("speech", []))
    vw = key["voice_only_word"]
    for w in key["screen_only_words"]:
        check(f"screen word '{w}' read from picture", w in screen, screen[:80])
        check(f"screen word '{w}' NOT claimed as spoken", w not in heard_av and w not in heard_au, heard_av[:80])
    check("voice-only word NOT claimed on screen", vw not in screen, screen[:80])
    word_line = key["spoken"][1]["text"]
    best = max((_sim(word_line, x.get("text", "")) for x in av.get("speech", []) + au.get("speech", [])), default=0)
    exact = vw in heard_av or vw in heard_au
    check("voice-only sentence heard (>=0.7 similarity)", best >= 0.7, f"similarity {best:.2f}; exact word heard: {exact}")
    if not exact:
        res["misjudgements"].append(f"voice-only word '{vw}' was not transcribed exactly (heard: '{heard_av or heard_au}')")
    for i, sp in enumerate(key["spoken"]):
        for label, src in (("av", av), ("audio", au)):
            best_t = max((_sim(sp["text"], x.get("text", "")) for x in src.get("speech", [])), default=0)
            if src and best_t < 0.95:
                res["misjudgements"].append(f"{label} pass transcription of line {i + 1} imperfect (similarity {best_t:.2f})")
    vb = key["voice_break"]
    clean = next(s for i, s in enumerate(key["spoken"]) if s["text"] == key["spoken"][vb["take"] * 2 - 2]["text"] and i != vb["take"] * 2 - 2)
    clean_rng = (clean["speech_start_sec"] - 0.3, clean["speech_start_sec"] + 2.6)
    for label, src in (("av", av), ("audio", au)):
        if not src:
            check(f"{label}: pass produced JSON", False, "no parsed answer")
            continue
        defects = src.get("voice_defects", [])
        hit = [d for d in defects if _overlap(float(d.get("from", 0)), float(d.get("to", 0)) + 0.05, vb["start_sec"] - 0.6, vb["end_sec"] + 0.6) > 0]
        false_clean = [d for d in defects if _overlap(float(d.get("from", 0)), float(d.get("to", 0)) + 0.05, *clean_rng) > 0]
        check(f"{label}: broken take located ({vb['start_sec']}-{vb['end_sec']}s)", bool(hit), defects)
        check(f"{label}: clean take not flagged", not false_clean, false_clean)
        others = [d for d in defects if d not in hit and d not in false_clean]
        if others:
            res["misjudgements"].append(f"{label}: extra defect reports outside both takes: {others}")
    sw = key["display_switch_sec"]
    changes = [float(c.get("at", -9)) for c in av.get("display_changes", [])]
    b_from = [float(x.get("from", -9)) for x in av.get("on_screen_text", []) if key["screen_only_words"][1] in x.get("text", "")]
    near = min((abs(c - sw) for c in changes + b_from), default=99)
    check(f"display switch time within 1.0 s of {sw}s", near <= 1.0, {"display_changes": changes, "second_word_from": b_from})
    onset = key["spoken"][1]["speech_start_sec"]
    sp_from = [float(x.get("from", -9)) for x in av.get("speech", [])]
    near_o = min((abs(c - onset) for c in sp_from), default=99)
    check(f"voice onset within 1.0 s of {onset}s (differs from switch {sw}s)", near_o <= 1.0, sp_from)
    res["passed"] = all(c["pass"] for c in res["checks"])
    return res


# ---------------------------------------------------------------- script input
def load_script(path: str | None, expect: str | None):
    """Returns (expected {id: line}, timing windows [(id, start, end)], script text for the prompt)."""
    if expect:
        return {"line": expect}, [], f"[line] spoken: {expect}"
    if not path:
        return {}, [], None
    p = Path(path)
    raw = p.read_text(encoding="utf-8")
    if p.suffix.lower() != ".json":
        return {"script": raw.strip()}, [], raw
    data = json.loads(raw)
    scenes = data["scenes"] if isinstance(data, dict) else data
    expected, windows, rows = {}, [], []
    for i, s in enumerate(scenes, 1):
        sid = str(s.get("id") or s.get("scene_id") or f"s{i:02d}")
        text = (s.get("text") or s.get("narration_speech") or "").strip()
        if not text:
            raise SystemExit(f"scene {sid}: no text")
        expected[sid] = text
        start = s.get("start", (s.get("timeline") or {}).get("audio_start_sec"))
        end = s.get("end")
        length = s.get("duration", (s.get("audio") or {}).get("actual_duration_sec"))
        if start is not None and end is None and length:
            end = start + length
        if start is not None and end is not None:
            windows.append((sid, float(start), float(end)))
        caption = s.get("caption")
        rows.append(f"[{sid}] " + (f"caption: {caption} | " if caption else "") + f"spoken: {text}")
    return expected, windows, "\n".join(rows)


# ---------------------------------------------------------------- main
def main() -> int:
    utf8_stdio()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("media")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--audio-only", action="store_true", help="input is (or should be treated as) audio only")
    ap.add_argument("--script", help="scenes JSON or a text file, for the script-aware pass (shown only after the blind passes)")
    ap.add_argument("--expect", help="the approved line for a single WAV (script-aware pass)")
    ap.add_argument("--focus", action="append", default=[], metavar="T0-T1", help="consecutive-frame check of this range (repeatable)")
    ap.add_argument("--focus-fps", type=float, default=5.0)
    ap.add_argument("--question", action="append", default=[], help="question for the --focus frames (repeatable)")
    ap.add_argument("--context", help="extra neutral context added to the blind prompts (never the script)")
    ap.add_argument("--answer-key", help="probe self-test: score the reviewer against this key")
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--timeout", type=int, default=420)
    ap.add_argument("--font", help="font file for burned-in timestamps (needed where ffmpeg has no fontconfig)")
    ap.add_argument("--skip-model", action="store_true", help="local measurements only (passes stay UNVERIFIED)")
    ap.add_argument("--label", default="review")
    ap.add_argument("--check", action="store_true",
                    help="run nothing: check whether --out-dir already holds a complete, clean review of this exact file")
    a = ap.parse_args()

    src = Path(a.media).resolve()
    if not src.is_file():
        print(f"not found: {src}", file=sys.stderr)
        return 1
    audio_only = a.audio_only or src.suffix.lower() in (".wav", ".mp3", ".m4a", ".flac")
    try:
        expected, windows, script_txt = load_script(a.script, a.expect)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"could not read the script: {exc}", file=sys.stderr)
        return 1
    out_dir = Path(a.out_dir).resolve()

    if a.check:
        problem = report_problem(sorted(glob.glob(str(out_dir / "**" / "*.json"), recursive=True)), src, expected,
                                 video=not audio_only)
        print(json.dumps({"media": str(src), "complete": problem is None, "problem": problem}, ensure_ascii=False))
        return 0 if problem is None else 4

    out_dir.mkdir(parents=True, exist_ok=True)
    raw_dir = out_dir / f"{a.label}_raw"
    raw_dir.mkdir(exist_ok=True)
    font = drawtext_font(a.font)
    backend = Agy(a.model, a.timeout)
    report: dict = {
        "media": str(src), "reviewed_at": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "review_kind": "MODEL review (multimodal LLM). This is NOT a human listening/viewing session.",
        "backend": {"tool": "Antigravity CLI (agy) unattended print mode", "exe": backend.exe, "version": backend.version,
                    "model": a.model, "auth": f"agy subscription login; variables ending in {KEY_SUFFIX} removed",
                    "input_path": "media file staged in an isolated temp dir and attached with @file -> model read_file tool"},
        "passes": {}, "unverified": [], "needs_review": [], "media_sha256": file_digest(src),
    }
    if expected:
        report["script_sha256"] = script_digest(expected)
    rc = 0
    with tempfile.TemporaryDirectory(prefix="jansori_review_") as td:
        work = Path(td)
        clip = "audio.wav" if audio_only else "clip.mp4"
        local = local_measurements(src, work, audio_only)   # also extracts audio.wav from an MP4
        report["local_measurements"] = local
        if not local["full_decode"]["ok"]:
            report["unverified"].append("local: full decode failed")
        if not audio_only:
            shutil.copyfile(src, work / "clip.mp4")
        elif src.suffix.lower() == ".wav":
            shutil.copyfile(src, work / "audio.wav")
        extracted_wav = work / "audio.wav"
        have_audio = extracted_wav.is_file() and "audio_extraction_error" not in local
        if have_audio and not audio_only:
            shutil.copyfile(extracted_wav, out_dir / f"{a.label}_mp4_audio.wav")   # the exact audio that was reviewed

        ffmpeg = which_tool("ffmpeg")
        filters = run([ffmpeg, "-hide_banner", "-filters"])
        drawtext = filters.returncode == 0 and re.search(r"^\s*\S+\s+drawtext\s", filters.stdout, re.M)
        blocked = not drawtext and (have_audio or bool(a.focus))
        if blocked:
            report["unverified"].append(
                f"{ffmpeg}: drawtext unavailable for audio timecodes and focus sheets. "
                "Put a drawtext-enabled FFmpeg build first on PATH and retry. Model calls skipped.")

        def run_pass(name, prompt, staged, streams, *, retry=None):
            if blocked:
                return None
            if a.skip_model or not backend.available():
                report["unverified"].append(f"{name}: reviewer not run ({'--skip-model' if a.skip_model else 'agy not installed'})")
                return None
            error = "not run"
            for attempt in (1, 2):
                key = name
                if attempt == 2:
                    key = "3_script_retry" if name == "3_script_check" else name + "_retry"
                    if retry:
                        prompt, staged, streams = retry
                log(f"[{key}] asking {backend.name} ({a.model}) with {', '.join(staged)} ...")
                (raw_dir / f"{key}.prompt.txt").write_text(prompt, encoding="utf-8")
                r = backend.ask(work, prompt, staged)
                raw = r.get("response") or ""
                (raw_dir / f"{key}.response.txt").write_text(raw, encoding="utf-8")
                data = extract_json(raw)
                if not r["ok"]:
                    error = f"reviewer call failed ({r.get('error') or r.get('status') or 'no response'})"
                elif not r["perception_only"]:
                    error = "staged media read not confirmed or other tools used"
                else:
                    error = missing_evidence(name, data, list(expected), windows)
                report["passes"][key] = {
                    "input_files": staged, "input_streams": streams, "ok": r["ok"],
                    "perception_only": r["perception_only"], "tool_calls": r["tool_calls"],
                    "raw_response_file": f"{a.label}_raw/{key}.response.txt",
                    "result": data, "evidence_error": error,
                }
                if not error:
                    report["needs_review"].extend(findings(key, data))
                    return data
                log(f"[{key}] {error}")
                if not r["ok"]:  # do not repeat sign-in failures or timeouts
                    break
            report["unverified"].append(f"{name}: {error}")
            return None

        extra = f"\nContext: {a.context}" if a.context else ""
        av = au = direct = None
        if not audio_only:
            av = run_pass("1_blind_av", PROMPT_AV.format(clip=clip, rule=JSON_RULE, extra=extra), [clip],
                          "original MP4: verify video and audio together")
        if have_audio and drawtext:
            try:
                timecoded_audio_mp4(extracted_wav, work / "audio_tc.mp4", font)
            except RuntimeError as exc:
                report["unverified"].append(f"2_blind_audio: {exc}")
            else:
                clock = ("The picture is only a running clock (h:mm:ss.mmm) that shows the exact time of the audio; "
                         "use it for your timestamps. Judge the sound only.")
                au = run_pass("2_blind_audio", PROMPT_AUDIO.format(clip="audio_tc.mp4", rule=JSON_RULE, extra=extra, clock=clock),
                              ["audio_tc.mp4"], "audio + clock for timing (48 kHz PCM -> AAC 320k)")
            if audio_only or av is None or au is None:
                # independent evidence of words and quality; never a substitute for AV sync or clock times
                direct = run_pass("2b_blind_wav_direct",
                                  PROMPT_AUDIO.format(clip="audio.wav", rule=JSON_RULE, extra=extra,
                                                      clock="There is no picture. Your timestamps may be approximate."),
                                  ["audio.wav"], "PCM WAV: wording and quality only, not sync or timing")
            blind = {"1_blind_av": av, "2_blind_audio": au, "2b_blind_wav_direct": direct}
            report["transcript_differences"] = list(blind_differences(expected, blind))
            for sid in corroborated(report["transcript_differences"], "".join(expected.values())):
                report["needs_review"].append(f"{sid}: two or more blind transcripts differ from the script at the same spot")
            if script_txt:
                def script_input(source):
                    return (PROMPT_SCRIPT.format(clip=source, rule=JSON_RULE, script=script_txt), [source],
                            "approved script and " + source)

                alternate = "audio_tc.mp4" if au is not None else "audio.wav"
                run_pass("3_script_check", *script_input(clip), retry=script_input(alternate))
        elif not have_audio:
            report["unverified"].append("audio: no audio stream or extraction failed")

        for n, rng in enumerate(a.focus if drawtext else [], 1):
            t0, t1 = (float(x) for x in rng.split("-"))
            sheets = contact_sheets(src, work, t0, t1, a.focus_fps, f"f{n}", font)
            for s in sheets:
                shutil.copyfile(work / s, out_dir / f"{a.label}_{s}")
            q = " / ".join(a.question) or "Describe what changes frame by frame: zoom, cursor position, highlight target, captions, readability."
            run_pass(f"4_frames_{n}_{t0:g}-{t1:g}s",
                     PROMPT_FRAMES.format(clips=" ".join("@" + s for s in sheets), rule=JSON_RULE, question=q), sheets,
                     f"consecutive frames {t0}-{t1}s at {a.focus_fps} fps with burned-in timestamps (picture only)")

        if a.answer_key:
            key = json.loads(Path(a.answer_key).read_text(encoding="utf-8"))
            report["self_test"] = score_probe(key, av, au)
            report["self_test"]["answer_key"] = key
            if not report["self_test"]["passed"]:
                rc = 3

    if report["unverified"] and rc == 0:
        rc = 2
    elif report["needs_review"] and not a.answer_key and rc == 0:
        rc = 4
    report["verdict"] = {0: "complete", 2: "unverified", 3: "probe_failed", 4: "needs_review"}[rc]
    jpath = out_dir / f"{a.label}.json"
    jpath.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md = [f"# Audio-visual review: {src.name}", "",
          f"- Kind: **model review** (not a person listening) · tool: agy {backend.version or '(not installed)'} · model: {a.model}",
          f"- Input: {report['backend']['input_path']}", f"- Time: {report['reviewed_at']}", ""]
    lm = report["local_measurements"]
    md += ["## Local measurements (signal facts, not a listening verdict)", "",
           f"- Length {lm['container']['duration_sec']}s · full decode {'OK' if lm['full_decode']['ok'] else 'ERROR ' + lm['full_decode']['errors']}",
           f"- Streams: {json.dumps(lm['streams'], ensure_ascii=False)}"]
    for k in ("audio_quiet_gaps_ge_0.3s", "picture_changes_scene_gt_0.04", "loudness"):
        if k in lm:
            md.append(f"- {k}: {json.dumps(lm[k], ensure_ascii=False)}")
    for name, p in report["passes"].items():
        md += ["", f"## {name}", "", f"- Input: {', '.join(p['input_files'])} ({p['input_streams']})",
               f"- Evidence: {p['evidence_error'] or 'answer format and receipt confirmed'}",
               f"- Call ok: {p['ok']} · media only: {p['perception_only']} · tool calls: "
               f"{[t['tool'] for t in p['tool_calls']]}"]
        res = p["result"] or {}
        for k, v in res.items():
            if isinstance(v, list):
                md.append(f"- **{k}**")
                md += [f"  - {json.dumps(x, ensure_ascii=False)}" for x in v] or ["  - (none)"]
            else:
                md.append(f"- **{k}**: {json.dumps(v, ensure_ascii=False)}")
    if "self_test" in report:
        st = report["self_test"]
        md += ["", f"## Reviewer self-test: {'PASS' if st['passed'] else 'FAIL'}", ""]
        md += [f"- [{'x' if c['pass'] else ' '}] {c['check']}: {json.dumps(c['detail'], ensure_ascii=False)[:220]}" for c in st["checks"]]
        md += ["", "### Misjudgements and misses"] + ([f"- {m}" for m in st["misjudgements"]] or ["- none"])
    md.insert(2, f"- Result: **{report['verdict']}** · file SHA-256: {report['media_sha256']}")
    if report.get("transcript_differences"):
        md += ["", "## Script vs blind transcripts (a difference is not a proven misreading)"]
        for diff in report["transcript_differences"]:
            md.append(f"- {diff['scene_id']} {diff['pass']} · {diff['expected'] or '(none)'} -> {diff['heard'] or '(none)'}")
    md += ["", "## To recheck"] + ([f"- {u}" for u in report["needs_review"]] or ["- none"])
    md += ["", "## Unverified"] + ([f"- {u}" for u in report["unverified"]] or ["- none"])
    (out_dir / f"{a.label}.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    log(f"report: {jpath}")
    log(f"report: {out_dir / (a.label + '.md')}")
    if report["unverified"]:
        log("UNVERIFIED: " + " | ".join(report["unverified"]))
    if report["needs_review"]:
        log("FINDINGS: " + " | ".join(report["needs_review"]))
    return rc


if __name__ == "__main__":
    sys.exit(main())
```
