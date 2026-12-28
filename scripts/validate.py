#!/usr/bin/env python3
"""Validate exported 3D models (GLB, glTF, OBJ, STL, PLY) without Blender."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Optional

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.validation import inspect_mesh_file, validate_metrics  # noqa: E402
from toolkit.macro_validation import inspect_glb_macro  # noqa: E402


def run_validate(
    model_path: Path,
    spec_path: Optional[Path] = None,
    report_path: Optional[Path] = None,
    max_triangles: Optional[int] = None,
    scale_tolerance: float = 0.15,
    ground_tolerance_m: float = 0.01,
    macro: bool = False,
) -> int:
    if not model_path.exists():
        print(f"Error: model file not found: {model_path}", file=sys.stderr)
        return 2

    spec = None
    if spec_path and spec_path.exists():
        spec = json.loads(spec_path.read_text(encoding="utf-8"))

    metrics = inspect_mesh_file(model_path)
    result = validate_metrics(
        metrics,
        spec=spec,
        max_triangles=max_triangles if (max_triangles and max_triangles > 0) else None,
        scale_tolerance=scale_tolerance,
        ground_tolerance_m=ground_tolerance_m,
    )

    if macro and model_path.suffix.lower() == ".glb":
        macro_report = inspect_glb_macro(model_path)
        result["macro_validation"] = macro_report
        macro_out = model_path.parent / "macro-validation-report.json"
        macro_out.write_text(json.dumps(macro_report, indent=2), encoding="utf-8")

    out_report = report_path or (model_path.parent / "validation-report.json")
    out_report.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0 if result["passed"] else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate a 3D model without Blender.")
    parser.add_argument("--model", required=True, type=Path, help="Path to .glb, .gltf, .obj, .stl, or .ply")
    parser.add_argument("--spec", type=Path, default=None, help="Optional specification.json")
    parser.add_argument("--report", type=Path, default=None, help="Output validation-report.json path")
    parser.add_argument("--max-triangles", type=int, default=0, help="Optional max triangle budget (0 = unlimited for high-poly/EXTREME assets)")
    parser.add_argument("--scale-tolerance", type=float, default=0.15, help="Allowed fractional deviation from spec dimensions (default: 0.15)")
    parser.add_argument("--ground-tolerance", type=float, default=0.01, help="Allowed |bbox_min_y| grounding deviation in meters (default: 0.01)")
    parser.add_argument("--macro", action="store_true", help="Run objective close-up & macro geometry/shading/UV/texel validation (writes macro-validation-report.json)")
    args = parser.parse_args()
    return run_validate(args.model, args.spec, args.report, args.max_triangles, args.scale_tolerance, args.ground_tolerance, macro=args.macro)


if __name__ == "__main__":
    raise SystemExit(main())
