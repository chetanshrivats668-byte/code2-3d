"""Unit tests for CLI doctor, setup paths, and honest static pre-flight security checks."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT_DIR = REPO_ROOT / "scripts"
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from doctor import run_doctor  # noqa: E402
from setup import AGENT_TARGETS  # noqa: E402
from toolkit.security import (  # noqa: E402
    audit_javascript_source,
    audit_python_source,
)


class TestSecurityAndCLI(unittest.TestCase):
    def test_python_ast_audit_allows_clean_modelling_script(self) -> None:
        src = "import math\nimport numpy as np\nx = math.sin(1.0)\n"
        res = audit_python_source(src)
        self.assertTrue(res["passed"])
        self.assertEqual(res["findings"], [])

    def test_python_ast_audit_blocks_dangerous_imports_and_calls(self) -> None:
        for bad in (
            "import subprocess\n",
            "import requests\n",
            "from urllib import request\n",
            "eval('1+1')\n",
            "import os\nos.system('dir')\n",
        ):
            res = audit_python_source(bad)
            self.assertFalse(res["passed"], f"Expected Python audit to block: {bad!r}")

    def test_js_static_audit_allows_clean_scene_and_blocks_node_builtins(self) -> None:
        clean = "export function buildScene(THREE, toolkit) { return new THREE.Group(); }\n"
        self.assertTrue(audit_javascript_source(clean)["passed"])

        for bad in (
            "import { exec } from 'child_process';\n",
            "import fs from 'fs';\n",
            "eval('1+1');\n",
            "fetch('http://example.com');\n",
        ):
            res = audit_javascript_source(bad)
            self.assertFalse(res["passed"], f"Expected JS audit to block: {bad!r}")

    def test_security_honestly_reports_static_preflight_not_os_sandbox(self) -> None:
        res_js = audit_javascript_source("export function buildScene(THREE) { return new THREE.Group(); }")
        res_py = audit_python_source("x = 1 + 1\n")
        self.assertEqual(res_js["sandbox_guarantee"], "static_preflight_only_not_os_sandbox")
        self.assertEqual(res_py["sandbox_guarantee"], "static_preflight_only_not_os_sandbox")

    def test_doctor_reports_threejs_primary_and_zero_blender_dependency(self) -> None:
        diag = run_doctor()
        self.assertTrue(diag["ready"])
        self.assertEqual(diag["code23d_version"], "3.1.0")
        self.assertEqual(diag["primary_engine"], "threejs")
        self.assertFalse(diag["blender_required"])
        self.assertNotIn("optional_legacy_backends", diag)

    def test_setup_agent_targets_cover_major_coding_agents(self) -> None:
        for agent in ("claude-code", "antigravity", "codex", "gemini-cli", "cline", "cursor"):
            self.assertIn(agent, AGENT_TARGETS)
            rel_proj, global_dir = AGENT_TARGETS[agent]
            self.assertTrue(rel_proj.endswith("code23d"))
            self.assertTrue(str(global_dir).endswith("code23d"))


if __name__ == "__main__":
    unittest.main()
