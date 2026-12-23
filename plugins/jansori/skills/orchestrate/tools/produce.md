# Production

Turns one plan into one finished piece: a film (`.mp4`, or silent `.gif`) or a page (`.html` with everything inside). It generates the images, clips and narration through the signed-in CLIs, joins them, and deletes the parts. For a single picture, clip or recording, use `generate.py` or `narrate_codex.py`. Prints one JSON object with `status` (`PASS`, `FAIL`, `QUOTA`, `NEEDS_APPROVAL`, `UNVERIFIED`); exits 0 only on `PASS`.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.agents/skills/subscription-cli/scripts/produce.py` in the user's project. Narration also needs `narrate_codex.py` (from `narrate-codex.md`) in the same folder.

Needs `ffmpeg` and `ffprobe` on PATH for a film. `--dry-run` checks the plan and counts the calls without spending quota.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `470ae695279f7cf1169f547171567b773adc4d35ac03dd8bedec14eaa0e6a372`

```python
"""Jansori production: one plan in, one finished film or page out. Usage:
  python3 produce.py plan.json --dry-run                  # check the plan, count the calls, spend nothing
  python3 produce.py plan.json --out intro.mp4            # film: every scene joined, with narration
  python3 produce.py plan.json --out intro.gif            # the same film, silent
  python3 produce.py plan.json --out launch.html          # page: title, copy and media in one HTML file
  python3 produce.py plan.json --discard                  # delete the parts kept after a failed run

The plan:
  {"title": "...", "size": "1280x720", "fit": "cover", "fps": 30, "voice": "haetsal",
   "scenes": [{"id": "s01", "visual": {"make": "image", "by": "grok", "prompt": "..."},
               "text": "spoken in a film, written on a page", "direction": "calm", "seconds": 4},
              {"id": "s02", "visual": {"file": "assets/screen.png"}, "text": "..."}]}
A visual is made ("image" or "video", by codex, agy or grok) or is the user's own "file". A film
needs at least two scenes, and a page needs a title and text in every scene: this makes a finished
piece, not single pictures, clips or recordings. "fit" is "contain" (whole picture, black bars where
it doesn't reach; the default) or "cover" (fills the frame, edges cut). "read_aloud": true also puts the narration in a page.

Generated parts live only in a private temporary folder. They are never listed or handed over, and
the folder is deleted once the piece is finished. After a failure the finished parts stay there for
up to a day, so a new run doesn't spend quota on them twice; --discard deletes them at once.

Runs CLIs the user is already signed in to (subscription, no API key). Never falls back to a paid
API or another provider, and never passes a flag that approves tools for the user. Prints one JSON
object with status PASS, FAIL, QUOTA, NEEDS_APPROVAL or UNVERIFIED; exits 0 only on PASS.
Needs ffmpeg and ffprobe; narration also needs narrate_codex.py beside this file."""
import argparse, base64, contextlib, hashlib, html, json, os, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

KEY_SUFFIX = "_API_KEY"  # subscription only: every variable ending in this is dropped
QUOTA = re.compile(r"usage_limit_exceeded|usage limit|RESOURCE_EXHAUSTED|quota reached", re.I)
APPROVAL = re.compile(r"soft[- ]?denied|permission denied|requires? (user )?approval|not approved|"
                      r"denied by (the )?permission|needs? (user )?approval|approval required", re.I)
EXT = {"image": {".png", ".jpg", ".jpeg", ".webp"}, "video": {".mp4", ".webm"}}
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
        ".mp4": "video/mp4", ".webm": "video/webm"}
NAMES = {"codex": ("codex.exe", "codex.cmd", "codex"), "agy": ("agy",), "grok": ("grok",)}
PREFIX = "jansori-produce-"
KEEP_SECONDS = 24 * 3600
IMAGE_SECONDS = 4.0  # a still with no "seconds" and no narration
SPEECH_PAD = 0.4     # breath after a line


class Stop(Exception):
    def __init__(self, status, reason, scene=None, log=""):
        super().__init__(reason)
        self.report = {"status": status, "reason": reason}
        if scene:
            self.report["scene"] = scene
        if log:
            self.report["log_tail"] = log[-3000:]


# ---------------------------------------------------------------- plan
def load_plan(path, kind):
    try:
        plan = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise Stop("FAIL", f"could not read the plan: {e}")
    if not isinstance(plan, dict) or not isinstance(plan.get("scenes"), list) or not plan["scenes"]:
        raise Stop("FAIL", 'the plan needs a "scenes" list')
    size = re.fullmatch(r"(\d{2,4})x(\d{2,4})", str(plan.get("size", "1280x720")))
    if not size or int(size[1]) % 2 or int(size[2]) % 2:
        raise Stop("FAIL", '"size" must look like 1280x720, both numbers even')
    fps = plan.get("fps", 30)
    if type(fps) is not int or not 1 <= fps <= 60:
        raise Stop("FAIL", '"fps" must be a whole number from 1 to 60')
    if plan.get("fit", "contain") not in ("contain", "cover"):
        raise Stop("FAIL", '"fit" must be contain or cover')
    title = str(plan.get("title") or "").strip()
    scenes, seen = [], set()
    for i, s in enumerate(plan["scenes"], 1):
        sid = str(s.get("id") or f"s{i:02d}") if isinstance(s, dict) else ""
        if not re.fullmatch(r"[\w.-]+", sid) or sid in seen:
            raise Stop("FAIL", f"scene {i}: needs its own id (letters, digits, dot, dash)")
        seen.add(sid)
        v = s.get("visual")
        if not isinstance(v, dict) or ("file" in v) == ("make" in v):
            raise Stop("FAIL", 'the visual needs either "file" or "make"', sid)
        if "file" in v:
            src = (path.parent / str(v["file"])).resolve()
            what = next((k for k, e in EXT.items() if src.suffix.lower() in e), None)
            if not what or not src.is_file():
                raise Stop("FAIL", f"no usable image or video at {src}", sid)
            visual = {"kind": what, "file": src}
        else:
            what, by, prompt = v["make"], v.get("by"), str(v.get("prompt") or "").strip()
            if what not in EXT or by not in NAMES or not prompt:
                raise Stop("FAIL", '"make" is image or video, "by" is codex, agy or grok, and "prompt" is needed', sid)
            if what == "video" and by != "grok":
                raise Stop("FAIL", f"{by} has no known way to make video here; use grok", sid)
            visual = {"kind": what, "by": by, "prompt": prompt}
        seconds = s.get("seconds")
        if seconds is not None and (type(seconds) not in (int, float) or not 0.5 <= seconds <= 600):
            raise Stop("FAIL", '"seconds" must be from 0.5 to 600', sid)
        scenes.append({"id": sid, "visual": visual, "seconds": seconds, "text": str(s.get("text") or "").strip(),
                       "direction": str(s.get("direction") or "").strip()})
    if kind == "page":
        if not title or any(not s["text"] for s in scenes):
            raise Stop("FAIL", "a page needs a title and text in every scene")
    elif len(scenes) < 2:
        raise Stop("FAIL", "a film needs at least two scenes")
    spoken = kind == "film" or (kind == "page" and plan.get("read_aloud") is True)
    return {"title": title, "w": int(size[1]), "h": int(size[2]), "fps": fps, "cover": plan.get("fit") == "cover", "scenes": scenes,
            "voice": str(plan.get("voice") or "haetsal"), "spoken": spoken}


def key(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def visual_key(v):
    return "v" + key(v["kind"], v["by"], v["prompt"])


def voice_key(plan, s):
    return "n" + key(plan["voice"], s["text"], s["direction"])


# ---------------------------------------------------------------- private work folder
def private(folder):
    """True for a real folder of this user's own, not a link somebody else left."""
    if folder.is_symlink() or not folder.is_dir():
        return False
    return not hasattr(os, "getuid") or folder.stat().st_uid == os.getuid()


def work_folder(plan_path):
    # resolved: macOS calls the same folder /var and /private/var, and the write rule given to grok must match
    return Path(tempfile.gettempdir()).resolve() / (PREFIX + key(str(plan_path)))


def open_work(folder):
    for old in folder.parent.glob(PREFIX + "*"):  # parts of abandoned runs don't pile up
        try:
            if old != folder and private(old) and time.time() - old.stat().st_mtime > KEEP_SECONDS:
                shutil.rmtree(old, ignore_errors=True)
        except OSError:
            pass
    try:
        folder.mkdir(mode=0o700)
    except FileExistsError:
        if not private(folder):
            raise Stop("FAIL", f"{folder} is not this user's own folder")
    os.utime(folder)
    try:
        os.close(os.open(folder / ".lock", os.O_CREAT | os.O_EXCL))
    except FileExistsError:
        raise Stop("FAIL", "another run of this plan is going (if none is, run --discard first)")


def part(folder, name):
    return next((p for p in sorted(folder.glob(name + ".*"))
                 if p.suffix in {".wav"} | EXT["image"] | EXT["video"] and p.stat().st_size > 0), None)


# ---------------------------------------------------------------- generation
def looks_valid(path, kind):
    try:
        head = path.read_bytes()[:16] if path.stat().st_size < 64 else path.open("rb").read(16)
    except OSError:
        return False
    if kind == "image":
        return (head.startswith(b"\x89PNG") or head.startswith(b"\xff\xd8\xff")
                or (head[:4] == b"RIFF" and head[8:12] == b"WEBP"))
    return head[4:8] == b"ftyp" or head.startswith(b"\x1a\x45\xdf\xa3")


def new_files(folder, before, kind):
    if not folder.is_dir():
        return []
    return sorted(p for p in folder.rglob("*")
                  if p not in before and p.is_file() and p.suffix.lower() in EXT[kind] and looks_valid(p, kind))


def child_env():
    return {k: v for k, v in os.environ.items() if not k.upper().endswith(KEY_SUFFIX)}


def make_visual(v, work, name, sid, timeout):
    """One generation call. The result goes into the work folder and nowhere else."""
    by, kind = v["by"], v["kind"]
    exe = next((p for n in NAMES[by] if (p := shutil.which(n))), None)
    if not exe:
        raise Stop("FAIL", f"{by} CLI not found", sid)
    box = work / ("call-" + name)
    shutil.rmtree(box, ignore_errors=True)
    box.mkdir()
    task = (f"Use your {kind} generation tool to make the following, and save the result file in {box}. "
            f"Do not draw it with code instead. If you cannot use the tool, only say why.\n{v['prompt']}")
    stdin = None
    if by == "codex":  # prompt via stdin: avoids broken arguments through codex.cmd on Windows
        cmd = [exe, "exec", "--skip-git-repo-check", "-s", "workspace-write", "-C", str(box), "--json", "-"]
        stdin = task
    elif by == "grok":  # one named rule: write files inside this folder, nothing else
        cmd = [exe, "-p", task, "--cwd", str(box), "--allow", f"Write({box.as_posix()}/**)",
               "--output-format", "json"]
    else:  # the user's own agy mode and rules apply; nothing is approved for them here
        cmd = [exe, "-p", task, "--add-dir", str(box), "--output-format", "stream-json",
               "--print-timeout", f"{timeout}s"]
    # codex and grok save into folders of their own as well; only new files from there are read
    own = {"codex": Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "generated_images",
           "grok": Path.home() / ".grok" / "sessions"}.get(by)
    before = set(own.rglob("*")) if own and own.is_dir() else set()
    try:
        r = subprocess.run(cmd, cwd=box, env=child_env(), input=stdin,
                           stdin=subprocess.DEVNULL if stdin is None else None,
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout + 60)
    except subprocess.TimeoutExpired:
        raise Stop("FAIL", f"{by} timed out", sid)
    made = new_files(box, set(), kind) or (new_files(own, before, kind) if own else [])
    log = r.stdout + r.stderr  # search the whole log: the cause may not be at the end
    if made:
        tmp = work / (name + ".part")
        shutil.copyfile(made[0], tmp)
        os.replace(tmp, work / (name + made[0].suffix.lower()))
        shutil.rmtree(box, ignore_errors=True)
    elif QUOTA.search(log):
        raise Stop("QUOTA", f"{by} hit its subscription limit", sid, log)
    elif APPROVAL.search(log):
        raise Stop("NEEDS_APPROVAL", f"{by} refused a tool it had to ask about", sid, log)
    elif r.returncode == 0:
        raise Stop("UNVERIFIED", f"{by} says it finished, but there is no new {kind}", sid, log)
    else:
        raise Stop("FAIL", f"{by} exited with {r.returncode}", sid, log)


def narrate(plan, work):
    """Records the missing lines in one voice session, into the work folder."""
    rows = {}
    for s in plan["scenes"]:
        name = voice_key(plan, s)
        if s["text"] and not part(work, name):
            rows[name] = {"id": name, "text": s["text"], "direction": s["direction"] or None}
    if not rows:
        return
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    try:
        import narrate_codex
    except ImportError as e:
        raise Stop("FAIL", f"narration is not set up: {e}")
    sheet = work / "lines.json"
    sheet.write_text(json.dumps({"scenes": list(rows.values())}, ensure_ascii=False), encoding="utf-8")
    with contextlib.redirect_stdout(sys.stderr):
        code = narrate_codex.record(["--scenes", str(sheet), "--out-dir", str(work), "--voice", plan["voice"]])
    lost = [s["id"] for s in plan["scenes"] if s["text"] and not part(work, voice_key(plan, s))]
    if code or lost:
        raise Stop("FAIL", f"narration stopped with code {code} (the subscription-cli skill lists the codes; "
                           "the reason is printed above)", lost[0] if lost else None)


# ---------------------------------------------------------------- assembly
def ffmpeg(args, what):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-y", *args],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise Stop("FAIL", f"ffmpeg could not {what}", log=r.stderr)


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type",
                        "-of", "json", str(path)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    try:
        d = json.loads(r.stdout)
        return float(d.get("format", {}).get("duration") or 0), {s["codec_type"] for s in d.get("streams", [])}
    except (ValueError, KeyError):
        return 0.0, set()


def build_film(plan, parts, work, out, silent_gif):
    w, h, fps = plan["w"], plan["h"], plan["fps"]
    shape = (f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}" if plan["cover"] else
             f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2")
    segments, timeline, at = [], [], 0
    for i, (s, (visual, voice)) in enumerate(zip(plan["scenes"], parts)):
        still = s["visual"]["kind"] == "image"
        clip, streams = (0.0, set()) if still else probe(visual)
        if not still and ("video" not in streams or clip <= 0):
            raise Stop("FAIL", "the clip can't be read", s["id"])
        line = probe(voice)[0] + SPEECH_PAD if voice else 0.0
        length = max(s["seconds"] or (IMAGE_SECONDS if still and not voice else clip), line)
        frames = max(1, round(length * fps))
        length = frames / fps
        args = ["-loop", "1", "-framerate", str(fps), "-i", str(visual)] if still else ["-i", str(visual)]
        if voice:  # narration replaces the clip's own sound
            args += ["-i", str(voice)]
            sound = "1:a:0"
        elif "audio" in streams:
            sound = "0:a:0"
        else:
            args += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
            sound = "1:a:0"
        # 0:V skips the cover picture that grok puts in its MP4 files
        graph = (f"[0:V:0]fps={fps},{shape},setsar=1,format=yuv420p,"
                 f"tpad=stop_mode=clone:stop_duration={length:.6f}[v];"
                 f"[{sound}]aresample=48000,aformat=channel_layouts=stereo,apad[a]")
        seg = work / f"seg{i:03d}.mkv"
        ffmpeg([*args, "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-frames:v", str(frames),
                "-t", f"{length:.6f}", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                "-c:a", "pcm_s16le", str(seg)], f"build scene {s['id']}")
        segments.append(seg)
        timeline.append({"id": s["id"], "start": round(at / fps, 3), "end": round((at + frames) / fps, 3)})
        at += frames
    listing = work / "segments.txt"
    listing.write_text("".join(f"file '{p.name}'\n" for p in segments), encoding="utf-8")
    source = ["-f", "concat", "-safe", "0", "-i", str(listing)]
    if silent_gif:
        ffmpeg([*source, "-an", "-vf", "fps=12,scale='min(720,iw)':-1:flags=lanczos,split[a][b];[a]palettegen[p];"
                "[b][p]paletteuse", "-f", "gif", str(out)], "join the scenes")
    else:
        ffmpeg([*source, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-metadata", f"title={plan['title']}",
                "-movflags", "+faststart", "-f", "mp4", str(out)], "join the scenes")
    got, streams = probe(out)
    if "video" not in streams or abs(got - at / fps) > 0.5 or not (silent_gif or "audio" in streams):
        raise Stop("FAIL", f"the finished film is wrong: {got:.2f} s instead of {at / fps:.2f} s")
    return {"seconds": round(got, 2), "scenes": timeline}


PAGE = """<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
body {{ margin: 0 auto; max-width: 760px; padding: 48px 20px; font: 18px/1.65 system-ui, sans-serif; color: #1c1c1c; background: #fff }}
h1 {{ font-size: 2.2em; line-height: 1.2; margin: 0 0 1em }}
section {{ margin: 0 0 3em }}
img, video {{ display: block; width: 100%; height: auto; border-radius: 8px }}
audio {{ width: 100%; margin-top: .6em }}
p {{ white-space: pre-line }}
</style></head><body>
<h1>{title}</h1>
{body}
</body></html>
"""


def build_page(plan, parts, out):
    def data(path, mime):
        return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")
    body = []
    for s, (visual, voice) in zip(plan["scenes"], parts):
        src = data(visual, MIME[visual.suffix.lower()])
        media = (f'<img src="{src}" alt="">' if s["visual"]["kind"] == "image"
                 else f'<video src="{src}" controls playsinline></video>')
        sound = f'\n<audio src="{data(voice, "audio/wav")}" controls></audio>' if voice else ""
        body.append(f"<section>\n{media}\n<p>{html.escape(s['text'])}</p>{sound}\n</section>")
    out.write_text(PAGE.format(title=html.escape(plan["title"]), body="\n".join(body)), encoding="utf-8")
    return {"sections": len(body)}


# ---------------------------------------------------------------- run
def run(a):
    path = Path(a.plan).resolve()
    work = work_folder(path)
    if a.discard:
        if private(work):
            shutil.rmtree(work)
        return {"status": "PASS", "discarded": True}
    suffix = Path(a.out).suffix.lower() if a.out else ""
    if suffix not in {".mp4", ".gif", ".html"} and not (a.dry_run and not a.out):
        raise Stop("FAIL", "--out must end in .mp4, .gif or .html")
    plan = load_plan(path, "page" if suffix == ".html" else "film")
    if suffix == ".gif":
        plan["spoken"] = False
    ready = private(work)
    todo = {visual_key(s["visual"]): s["visual"] for s in plan["scenes"] if "by" in s["visual"]}
    lines = {voice_key(plan, s) for s in plan["scenes"] if s["text"]} if plan["spoken"] else set()
    calls = {"image": 0, "video": 0, "narration": sum(not (ready and part(work, n)) for n in lines)}
    for n, v in todo.items():
        calls[v["kind"]] += not (ready and part(work, n))
    if a.dry_run:
        return {"status": "PASS", "dry_run": True, "calls": calls}
    out = Path(a.out).resolve()
    if out.exists() and not a.overwrite:
        raise Stop("FAIL", f"{out} exists (use --overwrite to replace it)")
    missing = [] if suffix == ".html" else [t for t in ("ffmpeg", "ffprobe") if not shutil.which(t)]
    if missing:  # before any call, so no quota is spent on a piece that can't be joined
        raise Stop("FAIL", f"not installed: {', '.join(missing)}")
    if calls["narration"] and (calls["image"] or calls["video"]):
        # Fail before spending visual quota on a film that cannot be narrated.
        script = Path(__file__).with_name("narrate_codex.py")
        try:
            check = subprocess.run([sys.executable, str(script), "--check-deps"],
                                   capture_output=True, text=True, timeout=60)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise Stop("FAIL", f"narration preflight failed: {exc}")
        if check.returncode:
            raise Stop("FAIL", f"narration preflight failed: {check.stderr.strip()}")
    open_work(work)
    done = False
    tmp = None
    try:
        for s in plan["scenes"]:
            v = s["visual"]
            if "by" in v and not part(work, visual_key(v)):
                print(f"scene {s['id']}: {v['by']} {v['kind']}", file=sys.stderr, flush=True)
                make_visual(v, work, visual_key(v), s["id"], a.timeout)
        if plan["spoken"]:
            narrate(plan, work)
        parts = [(s["visual"].get("file") or part(work, visual_key(s["visual"])),
                  part(work, voice_key(plan, s)) if plan["spoken"] and s["text"] else None) for s in plan["scenes"]]
        out.parent.mkdir(parents=True, exist_ok=True)
        fd, name = tempfile.mkstemp(dir=out.parent, prefix="." + out.stem, suffix=".tmp")
        os.close(fd)
        tmp = Path(name)
        info = (build_page(plan, parts, tmp) if suffix == ".html"
                else build_film(plan, parts, work, tmp, suffix == ".gif"))
        os.chmod(tmp, 0o644)
        os.replace(tmp, out)
        done = True
        return {"status": "PASS", "file": str(out), "bytes": out.stat().st_size, "calls": calls, **info}
    finally:
        if tmp and tmp.exists():
            tmp.unlink()
        if done:
            shutil.rmtree(work, ignore_errors=True)
        else:
            (work / ".lock").unlink(missing_ok=True)


def main():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except AttributeError:
            pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("plan")
    ap.add_argument("--out", help="finished piece: .mp4, .gif or .html")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--discard", action="store_true")
    ap.add_argument("--overwrite", action="store_true")
    ap.add_argument("--timeout", type=int, default=900, help="seconds for one generation call")
    try:
        result = run(ap.parse_args())
    except Stop as e:
        result = e.report
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```
