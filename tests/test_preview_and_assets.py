"""Unit tests for SKILL.md compliance, 19 v2.0.0 references, 11 knowledge guides, and contact sheet generation."""

from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT_DIR = REPO_ROOT / "scripts"
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))


class TestPreviewAndRepoAssets(unittest.TestCase):
    def test_skill_md_has_valid_agent_skills_frontmatter(self) -> None:
        text = (REPO_ROOT / "SKILL.md").read_text(encoding="utf-8")
        self.assertTrue(text.startswith("---\n"))
        parts = text.split("---", 2)
        self.assertGreaterEqual(len(parts), 3)
        fm = parts[1]
        self.assertIn("name: code23d", fm)
        self.assertIn("description:", fm)
        self.assertEqual(REPO_ROOT.name, "code23d")

    def test_all_references_exist_for_blender_independent_v2(self) -> None:
        refs = sorted((REPO_ROOT / "references").glob("*.md"))
        self.assertGreaterEqual(len(refs), 21)
        for r in refs:
            content = r.read_text(encoding="utf-8")
            self.assertGreater(len(content), 2000, f"{r.name} looks too short")
            if int(r.name.split("-")[0]) <= 19:
                self.assertIn("## 1. When to Use", content, f"{r.name} missing section 1")
                self.assertIn("Acceptance Criteria", content, f"{r.name} missing acceptance criteria")

    def test_all_11_knowledge_guides_exist_and_are_nonempty(self) -> None:
        knowledge = sorted((REPO_ROOT / "knowledge").glob("*.md"))
        self.assertGreaterEqual(len(knowledge), 11)
        for k in knowledge:
            self.assertGreater(k.stat().st_size, 1500, f"{k.name} looks too short")

    def test_curated_v31_showcase_models_have_glb_viewer_and_macro_pass(self) -> None:
        expected = [
            "detailed_robot",
            "detailed_wristwatch",
            "futuristic_motorcycle",
            "mechanical_gear",
            "modern_office_chair",
            "precision_fountain_pen",
            "smartphone",
        ]
        models_root = REPO_ROOT / "showcase" / "models"
        for slug in expected:
            mdir = models_root / slug
            self.assertTrue((mdir / "model.glb").is_file(), f"Missing GLB for {slug}")
            self.assertTrue((mdir / "viewer.html").is_file(), f"Missing viewer for {slug}")
            self.assertTrue((mdir / "source.mjs").is_file(), f"Missing source for {slug}")
            self.assertGreater((mdir / "model.glb").stat().st_size, 10000)
            rep = json.loads((mdir / "macro-validation-report.json").read_text(encoding="utf-8"))
            self.assertTrue(rep.get("passed_objective_macro_gates"), f"Macro gate failed for {slug}")

    @unittest.skipUnless(bool(importlib.util.find_spec("PIL")), "Pillow not installed")
    def test_showcase_preview_images_are_valid_png(self) -> None:
        from PIL import Image

        for p in sorted((REPO_ROOT / "showcase" / "models").glob("*/previews/perspective.png")):
            with Image.open(p) as img:
                self.assertGreater(img.width, 400)
                self.assertGreater(img.height, 400)


if __name__ == "__main__":
    unittest.main()
