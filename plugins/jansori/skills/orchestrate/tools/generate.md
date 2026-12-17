# Generation call

Runs one image or video generation through a signed-in CLI and judges the result by new, valid files on disk. Prints one JSON object with `status` (`PASS`, `FAIL`, `QUOTA`, `UNVERIFIED`), the files, the output folder, and `path_verified` (whether this provider and kind were seen working end to end). Exits 0 only on `PASS`.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.agents/skills/subscription-cli/scripts/generate.py` in the user's project.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `22972ad93dcfc93157952feeb621c9a1b83f61b73fb3d9918bb5d39a0e00e69c`

```python
"""Jansori generation call. Usage:
  python3 generate.py <codex|agy|grok> <image|video> "<prompt>" [--out DIR] [--timeout SECONDS]
Runs a CLI the user is already signed in to (subscription, no API key) and judges the
result by new files on disk, not by the CLI's answer. Prints one JSON object with
status PASS, FAIL, QUOTA or UNVERIFIED. Never falls back to a paid API or another
provider. Standard library only."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

KEYS = ("OPENAI_API_KEY", "CODEX_API_KEY", "GEMINI_API_KEY",
        "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY", "XAI_API_KEY")
QUOTA = re.compile(r"usage_limit_exceeded|usage limit|RESOURCE_EXHAUSTED|quota reached", re.I)
EXT = {"image": {".png", ".jpg", ".jpeg", ".webp"}, "video": {".mp4", ".webm"}}
NAMES = {"codex": ("codex.exe", "codex.cmd", "codex"), "agy": ("agy",), "grok": ("grok",)}
# Paths seen working end to end (file saved) as of 2026-12-17. Others may work but are unverified.
VERIFIED = {("grok", "image"), ("grok", "video")}


def looks_valid(path, kind):
    try:
        head = path.read_bytes()[:16]
    except OSError:
        return False
    if kind == "image":
        return (head.startswith(b"\x89PNG") or head.startswith(b"\xff\xd8\xff")
                or (head[:4] == b"RIFF" and head[8:12] == b"WEBP"))
    return head[4:8] == b"ftyp" or head.startswith(b"\x1a\x45\xdf\xa3")


def new_files(folder, before, kind):
    return sorted(p for p in folder.rglob("*")
                  if p.is_file() and p not in before and p.suffix.lower() in EXT[kind]
                  and p.stat().st_size > 0 and looks_valid(p, kind))


def copy_in(src, out_dir):
    """Copy without ever overwriting a good file: write to a temp file, then os.replace."""
    dest = out_dir / src.name
    n = 1
    while dest.exists():
        dest = out_dir / f"{src.stem}-{n}{src.suffix}"
        n += 1
    fd, tmp = tempfile.mkstemp(dir=out_dir, suffix=".part")
    os.close(fd)
    shutil.copyfile(src, tmp)
    os.replace(tmp, dest)
    return dest


def generate(provider, kind, prompt, out=None, timeout=900):
    if provider not in NAMES:
        return {"status": "FAIL", "reason": f"unknown provider {provider}"}
    if kind not in EXT:
        return {"status": "FAIL", "reason": f"unknown kind {kind}"}
    if provider == "agy" and kind == "video":
        return {"status": "FAIL", "reason": "agy has no video tool in non-interactive mode (checked 2026-12-17)"}
    if out:
        out_dir = Path(out).resolve()
    else:  # a new folder for every call, even two in the same second
        base = (Path("outputs") / provider / time.strftime("%Y%m%d-%H%M%S")).resolve()
        out_dir, n = base, 2
        while out_dir.exists():
            out_dir, n = base.with_name(f"{base.name}-{n}"), n + 1
    if provider == "grok" and out_dir.exists() and any(out_dir.iterdir()):
        return {"status": "FAIL", "reason": f"grok runs with --always-approve, so it needs an empty output folder; {out_dir} is not empty"}
    out_dir.mkdir(parents=True, exist_ok=True)
    exe = next((p for n in NAMES[provider] if (p := shutil.which(n))), None)
    if not exe:
        return {"status": "FAIL", "reason": f"{provider} CLI not found"}
    task = (f"Use your {kind} generation tool to make the following, and save the result file in {out_dir}. "
            f"Do not draw it with code instead. If you cannot use the tool, only say why.\n{prompt}")
    stdin = None
    if provider == "codex":  # prompt via stdin: avoids broken arguments through codex.cmd on Windows
        cmd = [exe, "exec", "--skip-git-repo-check", "-s", "workspace-write",
               "-C", str(out_dir), "--json", "-"]
        stdin = task
    elif provider == "grok":  # auto-approves every tool: only ever in an empty, dedicated folder
        cmd = [exe, "-p", task, "--cwd", str(out_dir), "--always-approve", "--output-format", "json"]
    else:
        cmd = [exe, "-p", task, "--add-dir", str(out_dir), "--mode", "accept-edits",
               "--output-format", "stream-json", "--print-timeout", f"{timeout}s"]
    env = {k: v for k, v in os.environ.items() if k not in KEYS}
    before = {p for p in out_dir.rglob("*") if p.is_file()}
    codex_images = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "generated_images"
    codex_before = set(codex_images.rglob("*")) if codex_images.is_dir() else set()
    try:
        r = subprocess.run(cmd, cwd=out_dir, env=env, input=stdin,
                           stdin=subprocess.DEVNULL if stdin is None else None,
                           capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=timeout + 60)
    except subprocess.TimeoutExpired:
        return {"status": "FAIL", "reason": "timeout", "out_dir": str(out_dir)}
    if provider == "codex" and kind == "image" and codex_images.is_dir():
        for src in new_files(codex_images, codex_before, kind):
            copy_in(src, out_dir)
    files = [str(p) for p in new_files(out_dir, before, kind)]
    log = r.stdout + r.stderr  # search the whole log: the cause may not be at the end
    if files:
        status = "PASS"
    elif QUOTA.search(log):
        status = "QUOTA"
    elif r.returncode == 0:
        status = "UNVERIFIED"  # the CLI says it finished, but no new file is on disk
    else:
        status = "FAIL"
    return {"status": status, "files": files, "out_dir": str(out_dir),
            "path_verified": (provider, kind) in VERIFIED,
            "exit_code": r.returncode, "log_tail": log[-3000:]}


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("provider")
    ap.add_argument("kind")
    ap.add_argument("prompt")
    ap.add_argument("--out")
    ap.add_argument("--timeout", type=int, default=900)
    a = ap.parse_args()
    result = generate(a.provider, a.kind, a.prompt, a.out, a.timeout)
    print(json.dumps(result, ensure_ascii=False, indent=1))
    sys.exit(0 if result["status"] == "PASS" else 1)
```
