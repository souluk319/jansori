import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path


TOOLS = Path(__file__).resolve().parents[1] / "plugins/jansori/skills/orchestrate/tools"


class MediaTest(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        for name in ("narrate-codex", "review-video", "produce"):
            text = (TOOLS / f"{name}.md").read_text()
            code = text.split("```python\n")[1].split("\n```")[0] + "\n"
            self.assertIn(hashlib.sha256(code.encode()).hexdigest(), text)
            (self.root / (name.replace("-", "_") + ".py")).write_text(code)

    def invoke(self, *args, path=""):
        env = dict(os.environ, PATH=path, PYTHONPATH="", PYTHONNOUSERSITE="1")
        return subprocess.run([sys.executable, "-S", *args], cwd=self.root, env=env,
                              capture_output=True, text=True, timeout=30)

    def test_missing_dependencies_without_codex(self):
        for args in [("--check-deps",), ("--text", "hello", "--out", "test.wav")]:
            result = self.invoke("narrate_codex.py", *args)
            self.assertEqual(result.returncode, 5, result.stderr)
            self.assertIn("numpy:", result.stderr)
            self.assertIn("Playwright:", result.stderr)
        self.assertFalse((self.root / "test.wav").exists())

    def test_voice_inventory_does_not_need_recording_dependencies(self):
        result = self.invoke("-c", """
from unittest.mock import Mock
import narrate_codex as n
n.AppServer = Mock()
server = n.AppServer.return_value
server.call.side_effect = [{}, {"account": {"type": "chatgpt"}}, {"voices": {"v3": ["demo"]}}]
raise SystemExit(n.main(["--list-voices"]))
""")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.splitlines()[-1], "demo")

    def test_chromium_launch_failure(self):
        module = self.root / "playwright"
        module.mkdir()
        (module / "sync_api.py").write_text(
            "def sync_playwright():\n    raise RuntimeError('browser unavailable')\n")
        result = self.invoke("narrate_codex.py", "--check-deps")
        self.assertEqual(result.returncode, 5)
        self.assertIn("numpy:", result.stderr)
        self.assertIn("Chromium launch: browser unavailable", result.stderr)

    def test_production_stops_before_visual_generation(self):
        (self.root / "numpy.py").write_text("raise ImportError('test: unavailable')\n")
        scenes = [{"id": str(i), "text": "hello", "visual": {
            "make": "image", "by": "grok", "prompt": str(i)}} for i in range(2)]
        args = ("produce.py", "plan.json", "--out", "page.html")
        # A read-aloud page needs narration but does not require ffmpeg.
        (self.root / "plan.json").write_text(json.dumps({
            "title": "Demo", "read_aloud": True, "scenes": scenes}))
        dry = self.invoke(*args, "--dry-run")
        self.assertGreater(json.loads(dry.stdout)["calls"]["narration"], 0)
        result = self.invoke(*args)
        self.assertEqual(result.returncode, 1)
        reason = json.loads(result.stdout)["reason"]
        self.assertIn("narration preflight failed", reason)
        self.assertIn("numpy: test: unavailable", reason)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "needs FFmpeg")
    def test_local_review(self):
        with wave.open(str(self.root / "sample.wav"), "wb") as audio:
            audio.setparams((1, 2, 48000, 0, "NONE", ""))
            audio.writeframes(bytes(96000))
        result = self.invoke("review_video.py", "sample.wav", "--out-dir", "report",
                             "--skip-model", path=os.environ["PATH"])
        self.assertEqual(result.returncode, 2, result.stderr)
        report = json.loads((self.root / "report/review.json").read_text())
        self.assertTrue(report["local_measurements"]["full_decode"]["ok"])
        self.assertEqual(report["verdict"], "unverified")
        self.assertFalse(report["passes"])
        filters = subprocess.check_output(["ffmpeg", "-hide_banner", "-filters"], text=True)
        expected = "2_blind_audio: reviewer not run" if " drawtext " in filters else "drawtext unavailable"
        self.assertIn(expected, " ".join(report["unverified"]))
