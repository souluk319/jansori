import hashlib
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


TOOL = Path(__file__).resolve().parents[1] / "plugins/jansori/skills/scaffold/tools/check-skeleton.md"


class SkeletonTest(unittest.TestCase):
    def test_missing_skill_file(self):
        markdown = TOOL.read_text()
        code = markdown.split("```python\n")[1].split("\n```")[0] + "\n"
        self.assertIn(hashlib.sha256(code.encode()).hexdigest(), markdown)
        with tempfile.TemporaryDirectory() as project:
            root = Path(project)
            for file in ("AGENTS.md", "CLAUDE.md", "IMPLEMENTATION_PLAN.md", "loop/verify.sh",
                         "context/user-profile.md", "context/toolchain.md", "specs/app.md"):
                path = root / file
                path.parent.mkdir(exist_ok=True)
                path.touch()
            (root / "CLAUDE.md").write_text("@AGENTS.md\n")
            (root / "AGENTS.md").write_text("./loop/verify.sh\n")
            (root / "loop/verify.sh").chmod(0o755)
            skills = root / ".agents/skills"
            skills.mkdir(parents=True)
            (skills / ".DS_Store").touch()
            command = [sys.executable, "-c", code, project]
            subprocess.run(command, check=True, capture_output=True)
            (skills / "incomplete").mkdir()
            result = subprocess.run(command, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1, result.stdout)
            self.assertIn("missing .agents/skills/incomplete/SKILL.md", result.stdout)
