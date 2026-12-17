#!/usr/bin/env bash
# Link every skill in <root>/.agents/skills into <root>/.claude/skills so Claude Code and Codex share one copy.
# Claude Code reads a symlinked skill folder in .claude/skills; Codex reads .agents/skills and follows symlinks.
set -euo pipefail
root="${1:?usage: link_skills.sh <project root> [--refresh]}"
refresh=0; [ "${2:-}" = "--refresh" ] && refresh=1
src="$root/.agents/skills"
dst="$root/.claude/skills"
[ -d "$src" ] || { echo "no $src"; exit 0; }
mkdir -p "$dst"
for d in "$src"/*/; do
  [ -f "$d/SKILL.md" ] || continue
  name="$(basename "$d")"
  link="$dst/$name"
  if [ -L "$link" ]; then echo "exists (link): $name"; continue; fi
  if [ -e "$link" ] && [ "$refresh" = 1 ] && [ -f "$link/.jansori-copy" ]; then rm -rf "$link"; fi
  if [ -e "$link" ]; then echo "SKIP: $link exists and is not a link"; continue; fi
  if ln -s "../../.agents/skills/$name" "$link" 2>/dev/null; then
    echo "linked: $name"
  else
    # Filesystem without symlinks (some Windows setups, network drives): copy instead.
    cp -R "$d" "$link" && touch "$link/.jansori-copy"
    echo "COPIED (no symlink support): $name  -- edit .agents/skills/$name, then re-run with --refresh"
  fi
done
