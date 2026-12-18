"""Jansori skill linker. Usage: python3 .jansori/tools/link_skills.py [project root] [--refresh]
Makes every skill in .agents/skills readable at .claude/skills, so Claude Code and Codex share one copy.
Uses a symlink; where symlinks are not allowed (some Windows setups, network drives) it copies the
folder and leaves a .jansori-copy marker. --refresh replaces such copies with fresh ones.
Standard library only."""
import os, shutil, sys

args = [a for a in sys.argv[1:] if a != "--refresh"]
refresh = "--refresh" in sys.argv[1:]
root = os.path.abspath(args[0] if args else ".")
src = os.path.join(root, ".agents", "skills")
dst = os.path.join(root, ".claude", "skills")
if not os.path.isdir(src):
    print(f"no {src}")
    sys.exit(0)
os.makedirs(dst, exist_ok=True)
problems = 0
for name in sorted(os.listdir(src)):
    folder = os.path.join(src, name)
    if not os.path.isfile(os.path.join(folder, "SKILL.md")):
        continue
    link = os.path.join(dst, name)
    if os.path.islink(link):
        print(f"exists (link): {name}")
        continue
    if os.path.exists(link) and refresh and os.path.isfile(os.path.join(link, ".jansori-copy")):
        shutil.rmtree(link)
    if os.path.exists(link):
        print(f"SKIP: {link} exists and is not a link")
        problems += 1
        continue
    try:
        os.symlink(os.path.join("..", "..", ".agents", "skills", name), link, target_is_directory=True)
        print(f"linked: {name}")
    except (OSError, NotImplementedError):
        shutil.copytree(folder, link)
        open(os.path.join(link, ".jansori-copy"), "w").close()
        print(f"COPIED (no symlink support): {name} -- edit .agents/skills/{name}, then run again with --refresh")
sys.exit(1 if problems else 0)
