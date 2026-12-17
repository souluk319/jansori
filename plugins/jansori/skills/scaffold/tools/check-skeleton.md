# Skeleton check

Checks the skeleton scaffold wrote: required files, the `@AGENTS.md` import, placeholders left behind, skill frontmatter and links. Prints `warn:` and `error:` lines and exits 1 if there is any error.

How to install and run it: `../references/tools.md`. Write the code below, exactly, to `.jansori/tools/check_skeleton.py` in the user's project.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `2691f632ec467151b82efae0c8a1eae6bc722ea08d89272ca1206b472962eca2`

```python
"""Jansori skeleton check. Usage: python3 .jansori/tools/check_skeleton.py [project root]
Prints problems; exits 1 if any are errors. Standard library only."""
import os, re, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
errors, warnings = [], []

def p(*parts):
    return os.path.join(root, *parts)

def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()

required = ["AGENTS.md", "CLAUDE.md", "IMPLEMENTATION_PLAN.md", "loop/verify.sh",
            "context/user-profile.md", "context/toolchain.md"]
for rel in required:
    if not os.path.isfile(p(rel)):
        errors.append(f"missing {rel}")

if os.path.isfile(p("CLAUDE.md")) and "@AGENTS.md" not in read(p("CLAUDE.md")):
    errors.append("CLAUDE.md does not import @AGENTS.md (Claude Code would miss the shared rules)")

if os.path.isfile(p("AGENTS.md")):
    lines = read(p("AGENTS.md")).splitlines()
    if len(lines) > 200:
        warnings.append(f"AGENTS.md has {len(lines)} lines; keep it short (move detail to specs/ or rules)")
    if "verify.sh" not in "\n".join(lines):
        errors.append("AGENTS.md does not mention loop/verify.sh")

if os.path.isfile(p("loop/verify.sh")) and not os.access(p("loop/verify.sh"), os.X_OK):
    errors.append("loop/verify.sh is not executable (chmod +x)")

if not os.path.isfile(p("context", "taste.md")):
    warnings.append("no context/taste.md (taste from the interview is not recorded)")
if os.path.isfile(p("AGENTS.md")) and "Known limits" not in read(p("AGENTS.md")):
    warnings.append("AGENTS.md has no Known limits section (reality check not recorded)")

specs = p("specs")
if not os.path.isdir(specs) or not [f for f in os.listdir(specs) if f.endswith(".md")]:
    errors.append("specs/ has no .md spec")

# Leftover template placeholders
for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = [d for d in dirnames if d not in (".git", "node_modules", ".venv", ".jansori")]
    for fn in filenames:
        if not fn.endswith((".md", ".sh")):
            continue
        fp = os.path.join(dirpath, fn)
        try:
            txt = read(fp)
        except Exception:
            continue
        for m in re.findall(r"\{\{[a-z_]+\}\}", txt):
            errors.append(f"unfilled placeholder {m} in {os.path.relpath(fp, root)}")
        n = txt.count("TODO(ask)")
        if n:
            warnings.append(f"{n} TODO(ask) left in {os.path.relpath(fp, root)}")

# Skills: every .agents skill has frontmatter and a .claude link
src = p(".agents", "skills")
if os.path.isdir(src):
    for name in sorted(os.listdir(src)):
        sk = os.path.join(src, name, "SKILL.md")
        if not os.path.isfile(sk):
            continue
        head = read(sk).split("\n---", 1)[0]
        if not head.startswith("---") or f"name: {name}" not in head or "description:" not in head:
            errors.append(f".agents/skills/{name}/SKILL.md needs frontmatter with name: {name} and description:")
        link = p(".claude", "skills", name)
        if not os.path.exists(os.path.join(link, "SKILL.md")):
            errors.append(f".claude/skills/{name} missing or broken (run .jansori/tools/link_skills.py)")
else:
    warnings.append("no .agents/skills/ (no shared project skills)")

for w in warnings:
    print("warn: ", w)
for e in errors:
    print("error:", e)
print(f"check_skeleton: {len(errors)} error(s), {len(warnings)} warning(s)")
sys.exit(1 if errors else 0)
```
