#!/usr/bin/env python3
"""Export a code23d model to GLB, glTF, OBJ, STL, and PLY without Blender."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.validation import inspect_mesh_file  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Export 3D assets to GLB, glTF, OBJ, STL, and PLY without Blender.")
    parser.add_argument("--script", required=True, type=Path, help="Model source script (.mjs/.js)")
    parser.add_argument("--output", required=True, type=Path, help="Output directory")
    parser.add_argument("--formats", default="glb,gltf,obj,stl,ply", help="Comma-separated formats")
    parser.add_argument("--spec", type=Path, default=None, help="Optional specification.json")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    node_bin = shutil.which("node")
    if not node_bin:
        print("Error: Node.js is required for Three.js multi-format export.", file=sys.stderr)
        return 2

    runner = REPO_ROOT / "scripts" / "js_toolkit" / "run_scene.mjs"
    cmd = [
        node_bin,
        str(runner),
        "--script", str(args.script.resolve()),
        "--output", str(args.output.resolve()),
        "--formats", args.formats,
        "--seed", str(args.seed),
    ]
    if args.spec and args.spec.exists():
        cmd.extend(["--spec", str(args.spec.resolve())])

    proc = subprocess.run(cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
    if proc.returncode != 0:
        print(proc.stderr, file=sys.stderr)
        return proc.returncode

    # Verify every exported file with Blender-free parser
    verified = {}
    for fmt in [f.strip().lower() for f in args.formats.split(",") if f.strip()]:
        f_path = args.output / f"model.{fmt}"
        if f_path.exists():
            verified[fmt] = inspect_mesh_file(f_path)

    print(json.dumps({"status": "ok", "verified_exports": verified}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
