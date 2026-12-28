#!/usr/bin/env python3
"""Run the Blender-free code23d benchmark & real-model verification suite."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, List

REPO_ROOT = Path(__file__).resolve().parent.parent

REAL_MODELS = [
    "modern_office_chair",
    "detailed_robot",
    "mechanical_gear",
    "procedural_tree",
    "futuristic_spaceship",
    "lowpoly_castle",
    "smartphone",
    "modern_bedroom",
]


def run_model(name: str, out_root: Path, render: bool = True, formats: str = "glb") -> Dict[str, object]:
    script_path = REPO_ROOT / "examples" / name / "source.mjs"
    spec_path = REPO_ROOT / "examples" / name / "specification.json"
    out_dir = out_root / name
    out_dir.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    gen_cmd = [
        sys.executable,
        str(REPO_ROOT / "scripts" / "generate.py"),
        "--script", str(script_path),
        "--output", str(out_dir),
        "--formats", formats,
    ]
    if spec_path.exists():
        gen_cmd.extend(["--spec", str(spec_path)])
    gen_proc = subprocess.run(gen_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
    if gen_proc.returncode != 0:
        return {"name": name, "status": "generate_failed", "error": gen_proc.stderr[-600:]}

    val_cmd = [
        sys.executable,
        str(REPO_ROOT / "scripts" / "validate.py"),
        "--model", str(out_dir / "model.glb"),
    ]
    if spec_path.exists():
        val_cmd.extend(["--spec", str(spec_path)])
    val_proc = subprocess.run(val_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
    val_data = json.loads(val_proc.stdout) if val_proc.stdout.strip().startswith("{") else {"passed": False}

    render_ok = False
    views_count = 0
    contact_sheet = None
    if render:
        ren_cmd = [
            sys.executable,
            str(REPO_ROOT / "scripts" / "render.py"),
            "--output", str(out_dir),
            "--width", "640",
            "--height", "480",
        ]
        ren_proc = subprocess.run(ren_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
        if ren_proc.returncode == 0:
            render_ok = True
            ren_data = json.loads(ren_proc.stdout)
            views_count = len(ren_data.get("views_rendered", []))
            # Build contact sheet via preview.py
            cs_path = out_dir / "previews" / "contact_sheet.png"
            prev_cmd = [
                sys.executable,
                str(REPO_ROOT / "scripts" / "preview.py"),
                "--input", str(out_dir / "previews"),
                "--output", str(cs_path),
                "--columns", "4",
            ]
            p_proc = subprocess.run(prev_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
            if p_proc.returncode == 0 and cs_path.exists():
                contact_sheet = str(cs_path)

    metrics = val_data.get("metrics", {})
    return {
        "name": name,
        "status": "ok" if (val_data.get("passed") and (render_ok or not render)) else "failed",
        "validated": bool(val_data.get("passed")),
        "validation_score": val_data.get("score"),
        "rendered": render_ok,
        "views_rendered": views_count,
        "contact_sheet": contact_sheet,
        "glb_bytes": metrics.get("file_size_bytes"),
        "meshes": metrics.get("mesh_count"),
        "vertices": metrics.get("vertex_count"),
        "triangles": metrics.get("triangle_count"),
        "materials": metrics.get("material_count"),
        "textures": metrics.get("texture_count"),
        "dimensions_m": metrics.get("dimensions_m"),
        "elapsed_s": round(time.time() - t0, 2),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run code23d Blender-free model generation, validation, and rendering.")
    parser.add_argument("--models", default=",".join(REAL_MODELS), help="Comma-separated model names")
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "output", help="Output root directory")
    parser.add_argument("--no-render", action="store_true", help="Skip Playwright rendering")
    parser.add_argument("--formats", default="glb", help="Comma-separated export formats")
    args = parser.parse_args()

    names = [m.strip() for m in args.models.split(",") if m.strip()]
    results: List[Dict[str, object]] = []
    for name in names:
        res = run_model(name, args.output, render=not args.no_render, formats=args.formats)
        results.append(res)
        print(f"[{res['status'].upper()}] {name}: tris={res.get('triangles')}, mats={res.get('materials')}, glb={res.get('glb_bytes')}B, views={res.get('views_rendered')}, time={res.get('elapsed_s')}s")

    summary = {
        "engine": "threejs",
        "blender_used": False,
        "total": len(results),
        "passed": sum(1 for r in results if r["status"] == "ok"),
        "results": results,
    }
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "benchmark-results.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return 0 if summary["passed"] == summary["total"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
