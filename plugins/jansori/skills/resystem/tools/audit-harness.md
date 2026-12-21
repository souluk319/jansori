# Harness audit

Reads any project's agent setup (Claude Code, Codex, Cursor, Copilot, Gemini, Windsurf, Cline, Aider) and prints findings in four areas: instructions, tools, verification, context. Read-only: it writes nothing, and it reports MCP servers and hooks by name only, never their settings, env values, headers or commands.

How to install and run it: the scaffold skill's `references/tools.md` (same steps: write, check the hash, run). Write the code below, exactly, to `.jansori/tools/audit_harness.py` in the user's project, then run it with the project root as the argument (add `--json` for the raw result).

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `94b5ebc8aad44ecab25787190b3485ee432055aaf82babdc57fa11f9d455fb68`

```python
"""Jansori harness audit. Usage: python3 audit_harness.py [project_root] [--json]
Read-only. Finds the agent setup of any project (Claude Code, Codex, Cursor, Copilot,
Gemini, Windsurf, Cline, Aider) and reports findings in four areas:
instructions, tools, verification, context. It never prints the values of settings,
env blocks, headers or keys: MCP servers and hooks are reported by name only.
It writes nothing. Standard library only."""
import json, os, re, sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

SKIP = {".git", "node_modules", ".venv", "venv", "dist", "build", ".next", "target", "__pycache__", ".jansori"}
INSTR_NAMES = {"CLAUDE.md", "CLAUDE.local.md", "AGENTS.md", "AGENTS.override.md", "GEMINI.md",
               ".cursorrules", ".windsurfrules", ".clinerules", "CONVENTIONS.md", "copilot-instructions.md"}
INSTR_DIRS = (".claude/rules", ".cursor/rules", ".windsurf/rules", ".clinerules", ".github/instructions")
LONG_LINES = 200
LOCKS = {"package-lock.json": "npm", "pnpm-lock.yaml": "pnpm", "yarn.lock": "yarn",
         "bun.lockb": "bun", "bun.lock": "bun"}


def walk(root, max_depth=4):
    for d, dirs, files in os.walk(root):
        rel = Path(d).relative_to(root)
        dirs[:] = [x for x in dirs if x not in SKIP and not (len(rel.parts) >= max_depth)
                   and (rel / x).as_posix() != ".claude/worktrees"]
        for f in files:
            yield Path(d) / f


def read(p):
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def code_lines(text):
    """Lines inside code fences and `inline code`: only these name commands, prose does not."""
    out, fence = [], None
    for line in text.splitlines():
        m = re.match(r"\s*(`{3,}|~{3,})", line)
        if m and fence is None:
            fence = m.group(1)
        elif m and m.group(1).startswith(fence):
            fence = None
        elif fence is not None:
            out.append(re.sub(r"(^|\s)#.*", "", line))
        else:
            out += re.findall(r"`([^`]+)`", line)
    # a command run in another folder can't be checked against the root
    return [x for x in out if not re.search(r"\bcd\s|--prefix|--filter|--cwd|\s-C\s", x)]


def rel(root, p):
    return Path(p).relative_to(root).as_posix()


def find_instructions(root, files):
    out = []
    for p in files:
        r = rel(root, p)
        if p.name in INSTR_NAMES or any(r.startswith(d + "/") for d in INSTR_DIRS) or r == ".claude/CLAUDE.md":
            if p.is_file():
                out.append(p)
    return sorted(set(out))


def skills(root):
    found = {}
    for base in (".claude/skills", ".agents/skills"):
        d = root / base
        if not d.is_dir():
            continue
        for s in sorted(d.iterdir()):
            md = s / "SKILL.md"
            if md.is_file():
                text = read(md)
                m = re.search(r"^description:\s*(.+)", text, re.M)
                found.setdefault(s.name, []).append({
                    "where": base, "link": s.is_symlink(),
                    "copy": (s / ".jansori-copy").is_file(), "text": text,
                    "real": str(md.resolve()), "description": (m.group(1).strip() if m else "")})
    return found


def json_names(path, key):
    try:
        data = json.loads(read(path))
    except ValueError:
        return None
    v = data.get(key) if isinstance(data, dict) else None
    return sorted(v) if isinstance(v, dict) else []


def words(s):
    return {w for w in re.findall(r"[a-z]{4,}", s.lower())} - {"this", "that", "when", "with", "from", "your", "use", "uses", "used", "file", "files", "project", "skill"}


def audit(root):
    root = Path(root).resolve()
    files = list(walk(root))
    F = []  # findings

    def add(area, level, where, msg):
        F.append({"area": area, "level": level, "where": where, "message": msg})

    instr = find_instructions(root, files)
    texts = {rel(root, p): read(p) for p in instr}
    inventory = {"instructions": {}, "skills": {}, "mcp": {}, "hooks": [], "verification": [], "context": []}

    # ---- instructions
    total = 0
    seen = {}
    for r, t in texts.items():
        n = t.count("\n") + 1
        total += n
        inventory["instructions"][r] = n
        if n > LONG_LINES:
            add("instructions", "warn", r, f"{n} lines; agents follow short files better (aim under {LONG_LINES})")
        for line in t.splitlines():
            k = re.sub(r"\W+", " ", line).strip().lower()
            if len(k) >= 25:
                seen.setdefault(k, set()).add(r)
        for m in re.finditer(r"`((?:\.{0,2}/)?[\w.-]+/[\w./-]+)`", t):
            ref = m.group(1).rstrip("/.")
            if "*" in ref or "<" in ref or ref.startswith(("http", "~")):
                continue
            if not (root / ref).exists() and not (Path(r).parent / ref).exists():
                add("instructions", "warn", r, f"names a path that does not exist: {ref}")
    dups = [(k, sorted(v)) for k, v in seen.items() if len(v) > 1]
    if dups:
        pairs = {}
        for _, v in dups:
            pairs[" + ".join(v)] = pairs.get(" + ".join(v), 0) + 1
        for files_, n in sorted(pairs.items()):
            add("instructions", "warn", files_, f"{n} identical lines in more than one file; keep one source and point to it")
    if not instr:
        add("context", "error", ".", "no agent instruction file (AGENTS.md, CLAUDE.md, ...)")
    if "CLAUDE.md" in texts and "AGENTS.md" in texts and "@AGENTS.md" not in texts["CLAUDE.md"]:
        add("instructions", "warn", "CLAUDE.md", "CLAUDE.md and AGENTS.md both exist but CLAUDE.md does not import @AGENTS.md; they can drift apart")
    legacy = [r for r in texts if r in (".cursorrules",)]
    for r in legacy:
        add("instructions", "info", r, "older Cursor rules file; current Cursor rules docs use .cursor/rules/ and AGENTS.md")

    # package manager and commands named in instructions
    pkg = root / "package.json"
    scripts = {}
    if pkg.is_file():
        try:
            scripts = json.loads(read(pkg)).get("scripts", {}) or {}
        except ValueError:
            add("verification", "warn", "package.json", "package.json does not parse")
    locks = sorted({LOCKS[f] for f in LOCKS if (root / f).exists()})
    alltext = "\n".join(texts.values())
    named_pm = sorted({m for m in re.findall(r"\b(npm|pnpm|yarn|bun)\s+(?:run|install|add|test|i)\b", alltext)})
    if locks and named_pm and set(named_pm) - set(locks):
        add("instructions", "error", "instructions", f"instructions say {', '.join(named_pm)} but the lockfile is {', '.join(locks)}")
    if len(locks) > 1:
        add("verification", "warn", ".", f"more than one lockfile: {', '.join(locks)}")
    commands = "\n".join(x for t in texts.values() for x in code_lines(t))
    for m in re.finditer(r"\b(?:npm run|pnpm(?: run)?|yarn(?: run)?|bun run)[ \t]+([\w:.-]+)", commands):
        name = m.group(1)
        if name.startswith("-") or name in {
                "install", "add", "i", "run", "exec", "dlx", "x", "create", "init", "remove", "rm", "update", "up",
                "upgrade", "why", "list", "ls", "outdated", "audit", "publish", "pack", "link", "unlink", "config",
                "store", "dedupe", "import", "patch", "rebuild", "global", "cache", "set", "workspace", "workspaces"}:
            continue
        if not pkg.is_file():
            add("instructions", "error", "instructions", f"names `{m.group(0)}` but there is no package.json")
        elif name not in scripts:
            add("instructions", "error", "instructions", f"names `{m.group(0)}` but package.json has no script `{name}`")
    mk = root / "Makefile"
    targets = set(re.findall(r"^([\w.-]+):", read(mk), re.M)) if mk.is_file() else set()
    for m in re.finditer(r"(?:^|[;&|]|\$)[ \t]*make[ \t]+([\w.-]+)(?![\w.=-])", commands, re.M):
        if not m.group(1).startswith("-") and m.group(1) not in targets:
            add("instructions", "error", "instructions", f"names `make {m.group(1)}` but the Makefile has no such target")

    # ---- tools
    sk = skills(root)
    for name, entries in sk.items():
        inventory["skills"][name] = [e["where"] + (" (link)" if e["link"] else "") for e in entries]
        reals = {e["real"] for e in entries}
        copies = [e for e in entries if e["copy"]]
        if len(reals) > 1 and copies:  # made by the skill linker where symlinks are not allowed
            if len({e["text"] for e in entries}) > 1:
                add("tools", "warn", name, "the copy in .claude/skills is out of date; run the skill linker with --refresh")
        elif len(entries) > 1 and len(reals) > 1:
            add("tools", "warn", name, "same skill name in .claude/skills and .agents/skills with different files; keep one and link the other")
    names = list(sk)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            wa, wb = words(sk[a][0]["description"]), words(sk[b][0]["description"])
            if wa and wb and len(wa & wb) / len(wa | wb) >= 0.5:
                add("tools", "warn", f"{a} + {b}", "skill descriptions overlap a lot; they may do the same job")
    mcp_sources = {".mcp.json": "mcpServers", ".cursor/mcp.json": "mcpServers", ".gemini/settings.json": "mcpServers"}
    servers = {}
    for f, key in mcp_sources.items():
        p = root / f
        if p.is_file():
            n = json_names(p, key)
            if n is None:
                add("tools", "warn", f, "does not parse as JSON")
                continue
            inventory["mcp"][f] = n
            for s in n:
                servers.setdefault(s, []).append(f)
    toml = root / ".codex" / "config.toml"
    if toml.is_file():
        n = sorted(set(re.findall(r"^\[mcp_servers\.([\w-]+)\]", read(toml), re.M)))
        inventory["mcp"][".codex/config.toml"] = n
        for s in n:
            servers.setdefault(s, []).append(".codex/config.toml")
    for s, where in servers.items():
        if len(where) > 1:
            add("tools", "info", s, f"MCP server set up in {len(where)} places ({', '.join(where)}); keep them in step")
    for f in (".mcp.json", ".cursor/mcp.json"):
        t = read(root / f) if (root / f).is_file() else ""
        if re.search(r'"(?:[A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD)[A-Z0-9_]*)"\s*:\s*"(?!\$\{)[^"]{8,}"', t):
            add("tools", "error", f, "looks like a literal secret in a committed MCP file; move it to an env variable (value not shown)")
    for f in (".claude/settings.json", ".claude/settings.local.json"):
        p = root / f
        if p.is_file():
            hooks = json_names(p, "hooks")
            if hooks:
                inventory["hooks"] += [f"{f}: {h}" for h in hooks]

    # ---- verification
    checks = []
    for s in ("test", "lint", "typecheck", "check", "build"):
        if s in scripts:
            checks.append(f"package.json script `{s}`")
    if targets & {"test", "check", "lint", "verify"}:
        checks.append("Makefile target " + ", ".join(sorted(targets & {"test", "check", "lint", "verify"})))
    for p in ("pytest.ini", "tox.ini", "noxfile.py", "Cargo.toml", "go.mod", "loop/verify.sh", "scripts/verify.sh", "justfile"):
        if (root / p).exists():
            checks.append(p)
    if "[tool.pytest" in read(root / "pyproject.toml"):
        checks.append("pyproject.toml pytest")
    ci = [rel(root, p) for p in files if rel(root, p).startswith((".github/workflows/", ".gitlab-ci", ".circleci/"))]
    tests = [p for p in files if re.search(r"(^|/)(tests?|__tests__|spec)/|[._-](test|spec)\.\w+\Z|(^|/)test_[^/]*\.py\Z", rel(root, p))]
    inventory["verification"] = checks + (["CI: " + ", ".join(ci)] if ci else []) + [f"{len(tests)} test files"]
    if not checks:
        add("verification", "error", ".", "no check command found (test, lint, typecheck or a verify script); agents can't prove a change works")
    if not tests:
        add("verification", "warn", ".", "no test files found")
    if not ci:
        add("verification", "info", ".", "no CI workflow; checks only run when someone remembers")
    if instr and not re.search(r"\b(test|verify|lint|typecheck|check)\b", alltext, re.I):
        add("verification", "warn", "instructions", "instructions never say which check to run before calling work done")

    # ---- context
    ctx = []
    for p in ("README.md", "IMPLEMENTATION_PLAN.md", "PLAN.md", "TODO.md", "ROADMAP.md", "specs", "docs", "context"):
        if (root / p).exists():
            ctx.append(p)
    inventory["context"] = ctx
    if instr and not re.search(r"^#+ .*(map|structure|layout|architecture|overview|구조|지도)", alltext, re.I | re.M):
        add("context", "warn", "instructions", "no project map (where things live); agents rediscover it every session")
    if not ({"IMPLEMENTATION_PLAN.md", "PLAN.md", "TODO.md", "ROADMAP.md"} & set(ctx)):
        add("context", "warn", ".", "no plan file; what is done and what is next lives only in chat history")
    if instr and not re.search(r"\b(npm|pnpm|yarn|bun|make|python|pytest|cargo|go|uv|poetry|gradle|mvn)\b", alltext):
        add("context", "warn", "instructions", "instructions give no build or run commands")
    status = re.findall(r"^.*\b(done|completed|in progress|wip|✅|☑)\b.*", "\n".join(t for r, t in texts.items() if r.endswith(("CLAUDE.md", "AGENTS.md"))), re.I | re.M)
    if len(status) >= 5:
        add("instructions", "warn", "CLAUDE.md/AGENTS.md", f"{len(status)} progress lines in an instruction file; progress belongs in a plan file")

    order = {"error": 0, "warn": 1, "info": 2}
    F.sort(key=lambda f: (order[f["level"]], f["area"], f["where"]))
    return {"root": str(root), "inventory": inventory, "findings": F,
            "counts": {a: sum(1 for f in F if f["area"] == a) for a in ("instructions", "tools", "verification", "context")},
            "instruction_lines_total": total}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    res = audit(args[0] if args else ".")
    if "--json" in sys.argv:
        print(json.dumps(res, ensure_ascii=False, indent=1))
        return
    inv = res["inventory"]
    print(f"Instruction files ({res['instruction_lines_total']} lines):")
    for r, n in inv["instructions"].items():
        print(f"  {r}: {n}")
    print("Skills: " + (", ".join(f"{k} [{'; '.join(v)}]" for k, v in inv["skills"].items()) or "none"))
    print("MCP (names only): " + (", ".join(f"{k}: {v}" for k, v in inv["mcp"].items()) or "none"))
    print("Hooks (events only): " + (", ".join(inv["hooks"]) or "none"))
    print("Checks: " + (", ".join(inv["verification"]) or "none"))
    print("Context: " + (", ".join(inv["context"]) or "none"))
    print()
    for f in res["findings"]:
        print(f"{f['level']}: [{f['area']}] {f['where']}: {f['message']}")
    c = res["counts"]
    print(f"\n{len(res['findings'])} findings: instructions {c['instructions']}, tools {c['tools']}, verification {c['verification']}, context {c['context']}")


if __name__ == "__main__":
    main()
```
