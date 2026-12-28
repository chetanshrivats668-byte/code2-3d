"""Starter template for parametric CadQuery (B-Rep CAD) scripts with STEP + STL export.

Run via:
  python scripts/generate.py --engine cadquery --script templates/cadquery_template.py --output output/
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cadquery as cq  # type: ignore

PARAMS_MM = {
    "length": 100.0,
    "width": 60.0,
    "height": 35.0,
    "wall": 2.4,
    "fillet_r": 4.0,
    "clearance": 0.3,
}


def build_part() -> cq.Workplane:
    p = PARAMS_MM
    outer = cq.Workplane("XY").box(p["length"], p["width"], p["height"]).edges("|Z").fillet(p["fillet_r"])
    cavity = (
        cq.Workplane("XY")
        .workplane(offset=p["wall"])
        .box(p["length"] - 2 * p["wall"], p["width"] - 2 * p["wall"], p["height"])
        .edges("|Z")
        .fillet(max(1.0, p["fillet_r"] - p["wall"]))
    )
    return outer.cut(cavity)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("output"))
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)

    part = build_part()
    cq.exporters.export(part, str(args.output / "model.step"))
    cq.exporters.export(part, str(args.output / "model.stl"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
