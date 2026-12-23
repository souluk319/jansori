import subprocess
import tempfile
import unittest
from pathlib import Path


TEMPLATE = Path(__file__).resolve().parents[1] / "plugins/jansori/skills/scaffold/templates/verify-script.md"


class VerifyTest(unittest.TestCase):
    def test_generated_script(self):
        script = TEMPLATE.read_text().split("```bash\n")[1].split("\n```")[0]
        with tempfile.TemporaryDirectory() as project:
            path = Path(project) / "loop/verify.sh"
            path.parent.mkdir()
            for checks, expected in [
                ("run tests true", 0),
                ("", 1),
                ("run", 1),
                ("run tests", 1),
                ("run tests\nrun lint true", 1),
                ("run tests false\nrun lint true", 1),
                ("run tests bash -c 'cd . && false'", 1),
            ]:
                with self.subTest(checks=checks):
                    path.write_text(script.replace("{{check_lines}}", checks))
                    result = subprocess.run(["bash", path], capture_output=True, text=True)
                    self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
                    self.assertIn("verify: FAILED" if expected else "verify: passed", result.stdout)
