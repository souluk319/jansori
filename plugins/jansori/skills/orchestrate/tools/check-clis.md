# Subscription CLI check

Finds `codex`, `agy` and `grok`, prints each one's version and sign-in state (`PASS`, `FAIL`, `PAY_PER_USE`, `NOT_INSTALLED`, `UNVERIFIED`). Read-only: it runs version and sign-in status commands only, never a prompt, so it uses no quota, and it never prints tokens or auth files.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.agents/skills/subscription-cli/scripts/check_clis.py` in the user's project.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `def996e8bcd2ff35662708663090b722bfde0bd0c62e804dc2892d1048d6e3f4`

```python
"""Jansori subscription CLI check. Usage: python3 check_clis.py
Finds codex, agy and grok, prints each one's version and whether it is signed in.
Read-only: it runs only version and sign-in status commands, never a prompt, so it
uses no quota. It never prints tokens, keys or the contents of auth files.
Standard library only."""
import json, os, shutil, subprocess, sys

KEY_SUFFIX = "_API_KEY"  # subscription only: every variable ending in this is dropped
NAMES = {"codex": ("codex.exe", "codex.cmd", "codex"), "agy": ("agy",), "grok": ("grok",)}


def find(provider):
    for name in NAMES[provider]:
        path = shutil.which(name)
        if path:
            return path
    return None


def run(cmd, timeout=30):
    env = {k: v for k, v in os.environ.items() if not k.upper().endswith(KEY_SUFFIX)}
    try:
        r = subprocess.run(cmd, env=env, stdin=subprocess.DEVNULL, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=timeout)
        return r.returncode, r.stdout + r.stderr
    except subprocess.TimeoutExpired:
        return None, "timeout"
    except OSError as e:
        return None, type(e).__name__


def check(provider):
    exe = find(provider)
    if not exe:
        return {"provider": provider, "found": False, "login": "NOT_INSTALLED"}
    code, out = run([exe, "--version"])
    version = out.strip().splitlines()[0][:80] if code == 0 and out.strip() else "unknown"
    result = {"provider": provider, "found": True, "path": exe, "version": version}
    if provider == "codex":
        code, out = run([exe, "login", "status"])
        low = out.lower()
        if code == 0 and "chatgpt" in low:
            result["login"] = "PASS"          # signed in with a ChatGPT subscription
        elif code == 0:
            result["login"] = "PAY_PER_USE"   # signed in with a key billed per use, not a subscription
        elif code == 1:
            result["login"] = "FAIL"          # not signed in: run `codex login`
        else:
            result["login"] = "UNVERIFIED"
    elif provider == "agy":
        code, _ = run([exe, "login", "--status"])
        result["login"] = {0: "PASS", 1: "FAIL"}.get(code, "UNVERIFIED")
    else:  # grok has no documented sign-in status command that skips a model call
        result["login"] = "UNVERIFIED"
    return result


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass
    results = [check(p) for p in ("codex", "agy", "grok")]
    for r in results:
        print(f"{r['provider']:6} {r['login']:13} {r.get('version', '')}")
    print(json.dumps(results, ensure_ascii=False, indent=1))
```
