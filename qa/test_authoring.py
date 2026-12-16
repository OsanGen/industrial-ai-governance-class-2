"""Regression tests for editing and rebuilding a clean presentation checkout."""

import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
INPUTS = ("lesson", "assets", "fonts", "authoring", "build.py", "factory-case.json",
          "player.template.html", "presenter.js", "spc-speaker-bridge.js", "factory-demo.js",
          "deck.css", "factory-demo.css", "story.css", "opening.css", "living.css", "living.js")


class AuthoringTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.index = self.root / "index.html"
        for name in INPUTS:
            source = ROOT / name
            if source.is_dir():
                shutil.copytree(source, self.root / name, ignore=shutil.ignore_patterns("__pycache__"))
            else:
                shutil.copyfile(source, self.root / name)

    def run_build(self, *args, expected=0):
        result = subprocess.run([sys.executable, "build.py", *args], cwd=self.root, text=True, capture_output=True)
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def test_clean_checkout_and_stale_check(self):
        self.run_build("--check", expected=1)
        self.assertFalse(self.index.exists())
        self.run_build()
        published = self.index.read_bytes()
        self.assertEqual(published, (ROOT / "index.html").read_bytes())
        stamp = self.index.stat().st_mtime_ns
        self.run_build("--check")
        self.run_build()
        self.assertEqual(self.index.stat().st_mtime_ns, stamp)
        with (self.root / "deck.css").open("a") as css:
            css.write("\n/* stylesheet version test */\n")
        self.run_build("--check", expected=1)
        self.assertEqual(published, self.index.read_bytes())
        self.run_build()
        versions = rb'(?:src|href)="([\w.-]+)\?v=([a-f0-9]+)"'
        before = dict(re.findall(versions, published))
        after = dict(re.findall(versions, self.index.read_bytes()))
        self.assertEqual(before.keys(), after.keys())
        self.assertEqual([name for name in before if before[name] != after[name]], [b"deck.css"])

    def test_opening_leads_directly_to_lesson_two(self):
        self.run_build()
        html = self.index.read_text()
        slides = re.findall(r'<article\b[^>]*?\bid="([^"]+)"', html)
        self.assertEqual(slides[:3], ["welcome", "agenda", "SLD-L02-01"])
        self.assertEqual(len(slides), 51)
        self.assertIn('id="position-count">1 / 53</span>', html)
        self.assertNotRegex(html, r'SPC-L01-CARRY|Stop the Line|stop-the-line-activity|osan-crossing')
        self.assertEqual(re.findall(r'class="agenda-index" aria-hidden="true">(.*?)</span>', html),
                         ["01", "02", "03"])
        self.assertIn('href="handouts/assignment.html"', html)
        self.assertIn('<span aria-disabled="true">Previous</span><a href="#agenda">Next</a>', html)
        self.assertIn('<a href="#welcome">Previous</a><a href="#SLD-L02-01">Next</a>', html)
        self.assertIn('<a href="#agenda">Previous</a><a href="#SLD-L02-01-p02">Next</a>', html)

    def test_factory_artwork_required_before_build(self):
        (self.root / "assets/meridian/layers.webp").unlink()
        self.assertIn("Missing factory artwork: assets/meridian/layers.webp", self.run_build(expected=1))
        self.assertFalse(self.index.exists())

    def test_slide_and_case_edits_reach_all_reading_modes(self):
        slide = self.root / "lesson/slides/SLD-L02-15.html"
        slide.write_text(slide.read_text().replace("What Leaves the Factory?", "An updated heading")
                         .replace("What stays local?", "An updated observation?"))
        diagram = self.root / "lesson/diagrams/SLD-L02-15.svg"
        diagram.write_text(diagram.read_text().replace("Visual demo: follow each stream", "An updated diagram"))
        case_file = self.root / "factory-case.json"
        case = json.loads(case_file.read_text())
        steps = case["steps"]
        steps[1], steps[2] = steps[2], steps[1]
        case["streams"]["camera"]["example"]["days"] = 11
        case_file.write_text(json.dumps(case))

        self.run_build()
        html = self.index.read_text()
        self.assertIn('<option value="SLD-L02-15">15 · 1/2 · An updated heading</option>', html)
        self.assertIn('<li>An updated observation?</li>', html)
        self.assertEqual(html.count("An updated diagram"), 2)
        routing = re.search(r'<article\b[^>]*\bid="VDM-L02-S03"[^>]*data-step="2"[^>]*data-view="routing"', html).start()
        exposure = re.search(r'<article\b[^>]*\bid="VDM-L02-S02"[^>]*data-step="3"[^>]*data-view="exposure"', html).start()
        self.assertLess(routing, exposure)
        self.assertIn('scope="col">Movement', html[routing:exposure])
        self.assertIn('<a href="#VDM-L02-S02">Next</a>', html[routing:exposure])
        self.assertIn('<td data-label="Modeled window">11 days</td>', html)
        self.run_build("--check")

    def test_incomplete_storyboard_keeps_the_published_page(self):
        self.run_build()
        published = self.index.read_bytes()
        path = self.root / "lesson/storyboard.json"
        storyboard = json.loads(path.read_text())
        storyboard["SLD-L02-01"][0]["blocks"].remove(2)
        path.write_text(json.dumps(storyboard))
        self.assertIn("coverage failed", self.run_build(expected=1))
        self.assertEqual(published, self.index.read_bytes())

    def test_broken_cue_is_reported_before_replacing_the_page(self):
        self.run_build()
        published = self.index.read_bytes()
        slide = self.root / "lesson/slides/SLD-L02-15.html"
        slide.write_text(slide.read_text().replace('id="SLD-L02-15__block_01"', 'id="renamed-block"'))
        self.assertIn("missing group", self.run_build(expected=1))
        self.assertEqual(published, self.index.read_bytes())

    def test_altered_learner_release_keeps_existing_outputs(self):
        self.run_build()
        published = self.index.read_bytes()
        handout = self.root / "handouts/assignment.html"
        exported = handout.read_bytes()
        self.assertIn(b'<h3>Carry the boundary forward</h3>', exported)
        source = self.root / "lesson/handouts/assignment.md"
        source.write_text(source.read_text() + "\nUnreviewed additional content.\n")
        self.assertIn("differs from its reviewed source", self.run_build(expected=1))
        self.assertEqual(published, self.index.read_bytes())
        self.assertEqual(exported, handout.read_bytes())


if __name__ == "__main__":
    unittest.main()
