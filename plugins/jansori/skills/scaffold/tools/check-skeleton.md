# Skeleton check

Checks the skeleton scaffold wrote: required files, the `@AGENTS.md` import, placeholders left behind, skill frontmatter and links. Prints `warn:` and `error:` lines and exits 1 if there is any error.

How to install and run it: `../references/tools.md`. Write the code below, exactly, to `.jansori/tools/check_skeleton.py` in the user's project.

Expected SHA-256 (after line endings are made LF and trailing blank lines are trimmed to one newline): `d39422c6f8756c7a7f823c678cf1d89683d93db79d1e19905d8039063b00071f`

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

if os.path.isfile(p("loop/verify.sh")):
    script = read(p("loop/verify.sh"))
    if "run()" in script and not re.search(r"^\s*run\s+\S", script, re.M):
        warnings.append("loop/verify.sh has no check yet; it fails until one is added")

if not os.path.isfile(p("context", "taste.md")):
    warnings.append("no context/taste.md (taste from the interview is not recorded)")
# The marker stays the same when the heading is translated.
if os.path.isfile(p("AGENTS.md")) and not re.search(r"<!-- jansori:known-limits -->|Known limits", read(p("AGENTS.md"))):
    warnings.append("AGENTS.md has no Known limits section (reality check not recorded)")

specs = p("specs")
if not os.path.isdir(specs) or not [f for f in os.listdir(specs) if f.endswith(".md")]:
    errors.append("specs/ has no .md spec")

# Leftover template placeholders. Only files Jansori writes are read, and only its own
# placeholder names count, so the user's own {{templates}} are left alone.
PLACEHOLDERS = {
    "acceptance_checks", "area", "area_rules", "ask_vs_decide", "batch_limit", "check_lines",
    "cli_status_lines", "concrete_taste", "constraints", "date", "disliked_refs", "do_not_touch",
    "experience", "explanation_pref", "first_impression", "gitignored", "glob", "install_cmd",
    "known_limits", "later", "liked_refs", "mood_words", "must_have", "never_do",
    "one_sentence_goal", "output_root", "pain_points", "plan_items", "project_map_or_remove",
    "python", "report_pref", "review_step_or_remove", "risks", "routing_rows",
    "rules_from_interview", "run_cmd", "skill_rows", "tool_rows", "topic", "topic_goal", "voice",
    "voice_chosen_by", "who_uses_it", "working_style_summary",
}
written = ["AGENTS.md", "CLAUDE.md", "IMPLEMENTATION_PLAN.md", "loop/verify.sh"]
for folder in ("context", "specs", ".claude/rules", ".agents/skills"):
    for dirpath, dirnames, filenames in os.walk(p(folder)):
        written += [os.path.relpath(os.path.join(dirpath, fn), root) for fn in filenames if fn.endswith((".md", ".sh"))]
for rel in written:
    try:
        txt = read(p(rel))
    except (OSError, UnicodeDecodeError):
        continue
    for name in re.findall(r"\{\{([a-z_]+)\}\}", txt):
        if name in PLACEHOLDERS:
            errors.append(f"unfilled placeholder {{{{{name}}}}} in {rel}")
    n = txt.count("TODO(ask)")
    if n:
        warnings.append(f"{n} TODO(ask) left in {rel}")

# Skills: every .agents skill has frontmatter and a .claude link
src = p(".agents", "skills")
if os.path.isdir(src):
    for name in sorted(os.listdir(src)):
        if not os.path.isdir(os.path.join(src, name)):
            continue
        sk = os.path.join(src, name, "SKILL.md")
        if not os.path.isfile(sk):
            errors.append(f"missing .agents/skills/{name}/SKILL.md")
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
