#!/usr/bin/env python3
"""Run the standardized 8-category code23d benchmark suite for honest Meshy AI comparison.

Generates code23d models in EXTREME (or specified) mode, validates every GLB without
arbitrary polygon caps, and writes objective machine-measured metrics to
benchmarks/meshy_comparison/code23d_results.json.

Never fabricates Meshy AI results or human visual scores. To run a blind comparison,
place externally generated Meshy AI GLBs into:
    benchmarks/meshy_comparison/external_meshy/<case_id>/model.glb
and open benchmarks/meshy_comparison/blind_eval_template.html.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BENCH_DIR = Path(__file__).resolve().parent
PROMPTS_FILE = BENCH_DIR / "prompts.json"


def main() -> int:
    parser = argparse.ArgumentParser(description="Run code23d 8-category competitive benchmark suite.")
    parser.add_argument("--quality", default="EXTREME", choices=["FAST", "BALANCED", "ULTRA", "EXTREME"])
    parser.add_argument("--tex-size", type=int, default=None, help="Optional texture resolution override (e.g. 1024, 2048)")
    parser.add_argument("--only", default=None, help="Optional comma-separated case IDs to run")
    parser.add_argument("--render", action="store_true", help="Also render neutral + studio_dark previews for blind eval")
    args = parser.parse_args()

    suite = json.loads(PROMPTS_FILE.read_text(encoding="utf-8"))
    cases = suite["cases"]
    if args.only:
        allowed = {x.strip() for x in args.only.split(",") if x.strip()}
        cases = [c for c in cases if c["id"] in allowed]

    out_root = BENCH_DIR / "code23d_outputs"
    out_root.mkdir(parents=True, exist_ok=True)
    results = []

    for case in cases:
        cid = case["id"]
        script = REPO_ROOT / case["code23d_script"]
        out_dir = out_root / cid
        t0 = time.time()
        print(f"[BENCH] {cid} ({case['category']}) quality={args.quality} ...", flush=True)

        gen_cmd = [
            sys.executable,
            str(REPO_ROOT / "scripts" / "generate.py"),
            "--script", str(script),
            "--output", str(out_dir),
            "--quality", args.quality,
            "--formats", "glb",
        ]
        if args.tex_size:
            gen_cmd.extend(["--tex-size", str(args.tex_size)])

        gen_proc = subprocess.run(gen_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
        if gen_proc.returncode != 0:
            print(f"  FAILED: {gen_proc.stderr[:400]}", file=sys.stderr)
            results.append({"id": cid, "category": case["category"], "status": "error", "error": gen_proc.stderr[:400]})
            continue

        val_cmd = [
            sys.executable,
            str(REPO_ROOT / "scripts" / "validate.py"),
            "--model", str(out_dir / "model.glb"),
            "--report", str(out_dir / "validation-report.json"),
        ]
        subprocess.run(val_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)
        val_data = json.loads((out_dir / "validation-report.json").read_text(encoding="utf-8"))
        metrics = val_data.get("metrics", {})

        if args.render:
            for lighting in ("studio_dark", "neutral"):
                render_cmd = [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "render.py"),
                    "--output", str(out_dir),
                    "--lighting", lighting,
                    "--views", "perspective,closeup,wireframe",
                ]
                subprocess.run(render_cmd, cwd=str(REPO_ROOT), capture_output=True, text=True)

        elapsed = round(time.time() - t0, 2)
        entry = {
            "id": cid,
            "category": case["category"],
            "title": case["title"],
            "quality": args.quality,
            "status": "ok",
            "elapsed_sec": elapsed,
            "validation_passed": val_data.get("passed", False),
            "validation_score": val_data.get("score", 0.0),
            "triangles": metrics.get("triangle_count", 0),
            "vertices": metrics.get("vertex_count", 0),
            "meshes": metrics.get("mesh_count", 0),
            "materials": metrics.get("material_count", 0),
            "textures": metrics.get("texture_count", 0),
            "dimensions_m": metrics.get("dimensions_m", []),
            "file_size_bytes": metrics.get("file_size_bytes", 0),
            "editable_source": case["code23d_script"],
            "glb_path": str((out_dir / "model.glb").relative_to(REPO_ROOT)),
        }
        results.append(entry)
        print(
            f"  -> OK in {elapsed}s | passed={entry['validation_passed']} "
            f"tris={entry['triangles']} mats={entry['materials']} tex={entry['textures']}",
            flush=True,
        )

    out_json = BENCH_DIR / "code23d_results.json"
    payload = {
        "engine": "code23d-v3.0",
        "quality": args.quality,
        "external_meshy_status": "not_evaluated_automatically (supply external Meshy AI GLBs and run blind_eval_template.html)",
        "cases": results,
    }
    out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Saved objective benchmark metrics to {out_json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
