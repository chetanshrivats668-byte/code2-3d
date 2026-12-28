#!/usr/bin/env python3
"""Inspect a 3D model file (GLB, glTF, OBJ, STL, PLY) without Blender."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.validation import inspect_mesh_file  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect 3D geometry statistics without Blender.")
    parser.add_argument("--model", required=True, type=Path, help="Path to .glb, .gltf, .obj, .stl, or .ply")
    parser.add_argument("--json", action="store_true", help="Print JSON output")
    args = parser.parse_args()

    if not args.model.exists():
        print(f"Error: file not found: {args.model}", file=sys.stderr)
        return 2

    info = inspect_mesh_file(args.model)
    if args.json:
        print(json.dumps(info, indent=2))
    else:
        print(f"Model:      {info['file']}")
        print(f"Format:     {info['format']} ({info['file_size_bytes']} bytes)")
        print(f"Meshes:     {info['mesh_count']} | Vertices: {info['vertex_count']} | Triangles: {info['triangle_count']}")
        print(f"Dimensions: {info['dimensions_m']} m")
        if "material_count" in info:
            print(f"Materials:  {info['material_count']} | Textures: {info.get('texture_count', 0)} | Animations: {info.get('animation_count', 0)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
