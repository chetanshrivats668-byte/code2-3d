#!/usr/bin/env python3
"""Environment diagnostic tool for code23d (Blender-free by default)."""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent


def _run_version(cmd: List[str]) -> Optional[str]:
    try:
        out = subprocess.check_output(cmd, stderr=subprocess.STDOUT, text=True, timeout=10)
        return out.strip().splitlines()[0] if out.strip() else "detected"
    except Exception:
        return None


def _has_py_pkg(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


def detect_browsers() -> Dict[str, Optional[str]]:
    candidates = {
        "chrome": [
            shutil.which("google-chrome"),
            shutil.which("chrome"),
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        ],
        "edge": [
            shutil.which("msedge"),
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ],
        "chromium": [
            shutil.which("chromium"),
            shutil.which("chromium-browser"),
        ],
    }
    found: Dict[str, Optional[str]] = {}
    for name, paths in candidates.items():
        match = next((p for p in paths if p and Path(p).exists()), None)
        found[name] = match
    return found


def run_doctor() -> Dict[str, object]:
    node_bin = shutil.which("node")
    npm_bin = shutil.which("npm")
    three_pkg = REPO_ROOT / "node_modules" / "three" / "package.json"
    three_version = None
    if three_pkg.exists():
        try:
            three_version = json.loads(three_pkg.read_text(encoding="utf-8")).get("version")
        except Exception:
            three_version = "installed"

    py_pkgs = {
        "numpy": _has_py_pkg("numpy"),
        "PIL": _has_py_pkg("PIL"),
        "playwright": _has_py_pkg("playwright"),
        "trimesh": _has_py_pkg("trimesh"),
        "manifold3d": _has_py_pkg("manifold3d"),
        "scipy": _has_py_pkg("scipy"),
    }
    browsers = detect_browsers()
    has_any_browser = any(browsers.values())

    threejs_ready = bool(node_bin and three_version)
    render_ready = bool(py_pkgs["playwright"] and has_any_browser)
    ready = threejs_ready or py_pkgs["numpy"]

    recommendations: List[str] = []
    if not node_bin:
        recommendations.append("Install Node.js 18+ to enable the primary Three.js generation engine.")
    elif not three_version:
        recommendations.append("Run 'npm install' in the code23d directory to install Three.js.")
    if not py_pkgs["playwright"]:
        recommendations.append("Run 'pip install playwright' to enable automated headless browser screenshots.")
    if not has_any_browser and py_pkgs["playwright"]:
        recommendations.append("Run 'playwright install chromium' or install Chrome/Edge for headless rendering.")
    if not py_pkgs["PIL"]:
        recommendations.append("Run 'pip install Pillow' to enable contact-sheet preview stitching.")

    return {
        "code23d_version": "3.1.0",
        "primary_engine": "threejs",
        "blender_required": False,
        "ready": ready,
        "threejs_ready": threejs_ready,
        "render_ready": render_ready,
        "platform": {
            "os": platform.system(),
            "release": platform.release(),
            "arch": platform.machine(),
            "cpu_count": os.cpu_count(),
            "python": sys.version.split()[0],
        },
        "runtimes": {
            "node": {"path": node_bin, "version": _run_version([node_bin, "--version"]) if node_bin else None},
            "npm": {"path": npm_bin, "version": _run_version([npm_bin, "--version"]) if npm_bin else None},
            "three_js": {"installed": bool(three_version), "version": three_version},
        },
        "python_packages": py_pkgs,
        "browsers": browsers,
        "recommendations": recommendations,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Check code23d environment readiness (Blender-free).")
    parser.add_argument("--json", action="store_true", help="Output machine-readable JSON")
    args = parser.parse_args()

    report = run_doctor()
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"code23d v{report['code23d_version']} Doctor (Primary Engine: Three.js | Blender-Free)")
        print(f"  Ready:          {report['ready']} (Three.js: {report['threejs_ready']}, Playwright Render: {report['render_ready']})")
        print(f"  Node.js:        {report['runtimes']['node']['version'] or 'MISSING'}")
        print(f"  Three.js:       {report['runtimes']['three_js']['version'] or 'MISSING (run npm install)'}")
        print(f"  Python:         {report['platform']['python']} | packages: {report['python_packages']}")
        print(f"  Browsers:       {report['browsers']}")
        if report["recommendations"]:
            print("  Recommendations:")
            for r in report["recommendations"]:
                print(f"    - {r}")
    return 0 if report["ready"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
