#!/usr/bin/env python3
"""Analyze and optimize 3D models (triangle budget audit + optional trimesh decimation) without Blender."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.validation import inspect_mesh_file  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect and optimize 3D mesh density without Blender.")
    parser.add_argument("--model", required=True, type=Path, help="Path to .glb, .obj, .stl, or .ply")
    parser.add_argument("--target-triangles", type=int, default=50000, help="Target max triangle count")
    parser.add_argument("--output", type=Path, default=None, help="Optional output path for decimated mesh")
    args = parser.parse_args()

    info = inspect_mesh_file(args.model)
    tris = int(info.get("triangle_count", 0))
    within_budget = tris <= args.target_triangles

    result = {
        "model": str(args.model),
        "triangle_count": tris,
        "target_triangles": args.target_triangles,
        "within_budget": within_budget,
        "action": "none_needed" if within_budget else "recommend_segment_reduction",
        "recommendations": [] if within_budget else [
            "Reduce radialSegments / tubularSegments / curveSegments in source.mjs.",
            "Lower subdivision iterations or noise terrain grid density.",
            "Or install 'trimesh' + 'fast-simplification' for automatic post-export decimation.",
        ],
    }

    if not within_budget and args.output:
        try:
            import trimesh

            scene_or_mesh = trimesh.load(str(args.model), force="mesh")
            ratio = max(0.05, min(0.95, args.target_triangles / max(1, tris)))
            decimated = scene_or_mesh.simplify_quadric_decimation(percent=1.0 - ratio)
            decimated.export(str(args.output))
            result["action"] = "decimated_via_trimesh"
            result["output"] = str(args.output)
            result["new_triangle_count"] = int(len(decimated.faces))
        except Exception as exc:
            result["decimation_note"] = f"Optional trimesh decimation unavailable ({exc}); adjust source parameters directly."

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
