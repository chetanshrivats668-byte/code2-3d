#!/usr/bin/env python3
"""Before-and-After Close-Up & Macro Fidelity Benchmark Runner (code23d v3.1).

Preserves all existing Before models untouched in output/v2_2_ultra/, generates
upgraded close-up fidelity After models in benchmarks/closeup_benchmark/after/,
runs objective --macro validation on both, renders identical-camera Full / 2x / 4x /
8x Macro / Wireframe / Grazing / Normals / UV-Checker previews, and builds
benchmarks/closeup_benchmark/compare_closeup.html.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Dict, List

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from generate import run_generate  # noqa: E402
from render import render_previews  # noqa: E402
from toolkit.macro_validation import inspect_glb_macro  # noqa: E402

BENCH_DIR = REPO_ROOT / "benchmarks" / "closeup_benchmark"
BEFORE_PREVIEWS_ROOT = BENCH_DIR / "before_previews"
AFTER_ROOT = BENCH_DIR / "after"

COMPARE_ASSETS = [
    ("detailed_wristwatch", "Luxury Mechanical Wristwatch"),
    ("futuristic_motorcycle", "Futuristic Electric Superbike"),
    ("smartphone", "Flagship Titanium Smartphone"),
    ("modern_office_chair", "Ergonomic Executive Office Chair"),
    ("detailed_robot", "Articulated Humanoid Robot"),
    ("mechanical_gear", "Precision Industrial Spur Gear"),
]

UNSEEN_ASSETS = [
    ("precision_fountain_pen", "Precision Guilloche Fountain Pen (Unseen Macro Asset)"),
]

COMPARE_VIEWS = ["perspective", "closeup_2x", "closeup_4x", "macro_8x", "wireframe", "grazing", "normals", "uv_checker"]


def _build_html_gallery(results: List[Dict[str, Any]], unseen_results: List[Dict[str, Any]]) -> str:
    cards: List[str] = []
    for item in results:
        slug = item["slug"]
        title = item["title"]
        bm = item["before_macro"]
        am = item["after_macro"]
        b_tri = bm["geometry"]["total_triangles"]
        a_tri = am["geometry"]["total_triangles"]
        b_fac = bm["geometry"]["faceted_curved_ratio"] * 100.0
        a_fac = am["geometry"]["faceted_curved_ratio"] * 100.0
        b_ext = ", ".join(bm["materials_and_textures"]["gltf_extensions_used"]) or "Core PBR"
        a_ext = ", ".join(am["materials_and_textures"]["gltf_extensions_used"]) or "Core PBR"

        view_rows = []
        for v in ["perspective", "closeup_2x", "closeup_4x", "macro_8x", "wireframe", "grazing"]:
            b_img = f"./before_previews/{slug}/previews/{v}.png"
            a_img = f"./after/{slug}/previews/{v}.png"
            view_rows.append(
                f"""<div class="pair">
                  <div class="pair-label">{v}</div>
                  <div class="pair-grid">
                    <figure><img src="{b_img}" loading="lazy" alt="{slug} before {v}"><figcaption>Before (v2.2)</figcaption></figure>
                    <figure><img src="{a_img}" loading="lazy" alt="{slug} after {v}"><figcaption>After (v3.1 Close-Up)</figcaption></figure>
                  </div>
                </div>"""
            )

        cards.append(
            f"""<section class="asset-card">
              <div class="asset-header">
                <h2>{title}</h2>
                <div class="links">
                  <a href="../../output/v2_2_ultra/{slug}/viewer.html" target="_blank">Open Before 3D Viewer</a>
                  <a href="./after/{slug}/viewer.html" target="_blank">Open After 3D Viewer</a>
                </div>
              </div>
              <table class="metrics">
                <thead><tr><th>Objective Metric</th><th>Before (v2.2 Preserved)</th><th>After (v3.1 EXTREME_FIDELITY)</th></tr></thead>
                <tbody>
                  <tr><td>Triangles</td><td>{b_tri:,}</td><td>{a_tri:,}</td></tr>
                  <tr><td>Curved Faceted Edges (&gt;18&deg;)</td><td>{b_fac:.1f}%</td><td>{a_fac:.1f}%</td></tr>
                  <tr><td>Median Texel Density (px/m)</td><td>{bm["uv_and_texel"]["texel_density_median_px_per_m"]}</td><td>{am["uv_and_texel"]["texel_density_median_px_per_m"]}</td></tr>
                  <tr><td>Max Embedded Texture</td><td>{bm["materials_and_textures"]["max_image_dim"]} px</td><td>{am["materials_and_textures"]["max_image_dim"]} px</td></tr>
                  <tr><td>glTF Extensions</td><td>{b_ext}</td><td>{a_ext}</td></tr>
                  <tr><td>Objective Macro Gates</td><td>{"PASS" if bm["passed_objective_macro_gates"] else "FAIL"}</td><td>{"PASS" if am["passed_objective_macro_gates"] else "FAIL"}</td></tr>
                </tbody>
              </table>
              <div class="views-grid">{"".join(view_rows)}</div>
            </section>"""
        )

    unseen_cards: List[str] = []
    for item in unseen_results:
        slug = item["slug"]
        title = item["title"]
        am = item["after_macro"]
        imgs = []
        for v in COMPARE_VIEWS:
            imgs.append(
                f"""<figure><img src="./after/{slug}/previews/{v}.png" loading="lazy" alt="{slug} {v}"><figcaption>{v}</figcaption></figure>"""
            )
        unseen_cards.append(
            f"""<section class="asset-card">
              <div class="asset-header">
                <h2>{title}</h2>
                <div class="links"><a href="./after/{slug}/viewer.html" target="_blank">Open Interactive 3D Viewer</a></div>
              </div>
              <p class="note">Triangles: {am["geometry"]["total_triangles"]:,} | Curved Faceting: {am["geometry"]["faceted_curved_ratio"]*100:.1f}% | Extensions: {", ".join(am["materials_and_textures"]["gltf_extensions_used"]) or "Core PBR"} | Objective Macro Gates: {"PASS" if am["passed_objective_macro_gates"] else "FAIL"}</p>
              <div class="unseen-grid">{"".join(imgs)}</div>
            </section>"""
        )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>code23d v3.1 — Close-Up & Macro Fidelity Before-vs-After Benchmark</title>
  <style>
    body {{ margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f131a; color: #e2e8f0; padding: 24px; }}
    h1 {{ margin: 0 0 8px; font-size: 24px; }}
    .sub {{ color: #94a3b8; margin-bottom: 24px; font-size: 14px; line-height: 1.5; }}
    .asset-card {{ background: #161b24; border: 1px solid #263042; border-radius: 12px; padding: 20px; margin-bottom: 28px; }}
    .asset-header {{ display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; }}
    .asset-header h2 {{ margin: 0; font-size: 19px; }}
    .links a {{ color: #38bdf8; text-decoration: none; margin-left: 14px; font-size: 13px; border: 1px solid #2b3b52; padding: 6px 10px; border-radius: 6px; }}
    .links a:hover {{ background: #1e293b; }}
    .metrics {{ width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }}
    .metrics th, .metrics td {{ border: 1px solid #263042; padding: 7px 10px; text-align: left; }}
    .metrics th {{ background: #1d2432; color: #cbd5e1; }}
    .views-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 14px; }}
    .pair {{ background: #11151d; border: 1px solid #242d3d; border-radius: 8px; padding: 10px; }}
    .pair-label {{ font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #38bdf8; margin-bottom: 8px; font-weight: 600; }}
    .pair-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }}
    .unseen-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }}
    figure {{ margin: 0; }}
    img {{ width: 100%; border-radius: 6px; display: block; background: #0b0e14; }}
    figcaption {{ font-size: 11px; color: #94a3b8; margin-top: 4px; text-align: center; }}
    .note {{ font-size: 13px; color: #94a3b8; margin: 0 0 12px; }}
  </style>
</head>
<body>
  <h1>code23d v3.1 — Close-Up &amp; Macro Fidelity Comparison</h1>
  <p class="sub">
    Identical camera angles (perspective, 2x, 4x, 8x macro, wireframe, grazing) and identical Three.js lighting comparing preserved v2.2 assets against v3.1 EXTREME_FIDELITY close-up assets.
    Objective macro metrics verify geometry, normals, UVs, texel density, and glTF PBR compatibility only — artistic craftsmanship is left for direct human visual inspection (no fabricated artistic scores).
  </p>
  {"".join(cards)}
  <h1>Unseen Macro-Detail Showcase</h1>
  {"".join(unseen_cards)}
</body>
</html>
"""


def main() -> int:
    BENCH_DIR.mkdir(parents=True, exist_ok=True)
    BEFORE_PREVIEWS_ROOT.mkdir(parents=True, exist_ok=True)
    AFTER_ROOT.mkdir(parents=True, exist_ok=True)

    results: List[Dict[str, Any]] = []
    for slug, title in COMPARE_ASSETS:
        print(f"\n=== Benchmarking {slug} ({title}) ===")
        before_glb = REPO_ROOT / "output" / "v2_2_ultra" / slug / "model.glb"
        after_script = REPO_ROOT / "examples" / slug / "source.mjs"
        after_dir = AFTER_ROOT / slug
        before_prev_dir = BEFORE_PREVIEWS_ROOT / slug

        rc = run_generate(
            script_path=after_script,
            output_dir=after_dir,
            quality="EXTREME_FIDELITY",
            tex_size=1024,
            formats="glb",
        )
        if rc != 0:
            raise RuntimeError(f"Generation failed for {slug} (rc={rc})")

        after_glb = after_dir / "model.glb"
        before_macro = inspect_glb_macro(before_glb)
        after_macro = inspect_glb_macro(after_glb)
        (after_dir / "macro-validation-report.json").write_text(json.dumps(after_macro, indent=2), encoding="utf-8")

        # Render identical views for preserved Before GLB (copied into before_prev_dir so v2_2_ultra stays untouched)
        before_prev_dir.mkdir(parents=True, exist_ok=True)
        before_copy = before_prev_dir / "model.glb"
        if not before_copy.exists() or before_copy.stat().st_size != before_glb.stat().st_size:
            import shutil
            shutil.copy2(before_glb, before_copy)
        render_previews(output_dir=before_prev_dir, model_path=before_copy, views=COMPARE_VIEWS, width=1024, height=768, lighting="studio_dark")
        render_previews(output_dir=after_dir, model_path=after_glb, views=COMPARE_VIEWS, width=1024, height=768, lighting="studio_dark")

        results.append({
            "slug": slug,
            "title": title,
            "before_glb": str(before_glb),
            "after_glb": str(after_glb),
            "before_macro": before_macro,
            "after_macro": after_macro,
        })

    unseen_results: List[Dict[str, Any]] = []
    for slug, title in UNSEEN_ASSETS:
        print(f"\n=== Generating Unseen Macro Asset: {slug} ===")
        after_script = REPO_ROOT / "examples" / slug / "source.mjs"
        after_dir = AFTER_ROOT / slug
        rc = run_generate(
            script_path=after_script,
            output_dir=after_dir,
            quality="EXTREME_FIDELITY",
            tex_size=1024,
            formats="glb",
        )
        if rc != 0:
            raise RuntimeError(f"Generation failed for unseen asset {slug} (rc={rc})")
        after_glb = after_dir / "model.glb"
        after_macro = inspect_glb_macro(after_glb)
        (after_dir / "macro-validation-report.json").write_text(json.dumps(after_macro, indent=2), encoding="utf-8")
        render_previews(output_dir=after_dir, model_path=after_glb, views=COMPARE_VIEWS, width=1024, height=768, lighting="studio_dark")
        unseen_results.append({
            "slug": slug,
            "title": title,
            "after_glb": str(after_glb),
            "after_macro": after_macro,
        })

    summary = {"compared_assets": results, "unseen_assets": unseen_results}
    (BENCH_DIR / "closeup_benchmark_report.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    (BENCH_DIR / "compare_closeup.html").write_text(_build_html_gallery(results, unseen_results), encoding="utf-8")
    print(f"\nBenchmark complete! Report: {BENCH_DIR / 'closeup_benchmark_report.json'}")
    print(f"Gallery: {BENCH_DIR / 'compare_closeup.html'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
