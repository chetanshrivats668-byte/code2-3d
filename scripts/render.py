#!/usr/bin/env python3
"""Headless browser-based multi-angle renderer for code23d using Three.js + Playwright."""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import shutil
import socketserver
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from doctor import detect_browsers  # noqa: E402

DEFAULT_VIEWS = ["perspective", "front", "back", "left", "right", "top", "wireframe", "closeup"]


class _DualRootHandler(http.server.SimpleHTTPRequestHandler):
    """Serves model output_dir at / and repo node_modules at /node_modules/."""

    def __init__(self, *args, output_dir: Path, repo_root: Path, **kwargs):
        self._output_dir = output_dir
        self._repo_root = repo_root
        super().__init__(*args, directory=str(output_dir), **kwargs)

    def translate_path(self, url_path: str) -> str:
        clean = url_path.split("?", 1)[0].split("#", 1)[0]
        if clean.startswith("/node_modules/"):
            rel = clean.lstrip("/")
            return str((self._repo_root / rel).resolve())
        return super().translate_path(url_path)

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return


def _start_local_server(output_dir: Path, repo_root: Path) -> Tuple[socketserver.TCPServer, int]:
    handler = functools.partial(_DualRootHandler, output_dir=output_dir, repo_root=repo_root)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def _ensure_viewer_html(output_dir: Path, model_name: str, force_refresh: bool = False) -> Path:
    viewer = output_dir / "viewer.html"
    builder = REPO_ROOT / "scripts" / "js_toolkit" / "viewer_builder.mjs"
    if viewer.exists() and not force_refresh:
        if not builder.exists() or viewer.stat().st_mtime >= builder.stat().st_mtime:
            return viewer
    node_bin = shutil.which("node")
    if node_bin:
        code = (
            "import { writeViewerHTML } from './scripts/js_toolkit/viewer_builder.mjs';"
            f"writeViewerHTML({json.dumps(str(viewer))}, {{ title: {json.dumps(output_dir.name)}, modelFile: {json.dumps('./' + model_name)} }});"
        )
        subprocess.run([node_bin, "--input-type=module", "-e", code], cwd=str(REPO_ROOT), check=True)
    return viewer


def render_previews(
    output_dir: Path,
    model_path: Optional[Path] = None,
    views: Optional[List[str]] = None,
    width: int = 1200,
    height: int = 900,
    lighting: str = "studio_dark",
    mode: str = "pbr",
    dpr: float = 1.0,
    software_gl: bool = True,
) -> Dict[str, object]:
    from playwright.sync_api import sync_playwright

    output_dir = output_dir.resolve()
    model_file = (model_path or (output_dir / "model.glb")).resolve()
    if not model_file.exists():
        raise FileNotFoundError(f"Model file not found: {model_file}")

    _ensure_viewer_html(output_dir, model_file.name)
    previews_dir = output_dir / "previews"
    previews_dir.mkdir(parents=True, exist_ok=True)
    views = views or DEFAULT_VIEWS

    browsers = detect_browsers()
    executable = browsers.get("chrome") or browsers.get("edge") or browsers.get("chromium")

    httpd, port = _start_local_server(output_dir, REPO_ROOT)
    proto = "http"
    host = "127.0.0.1"
    target_addr = f"{proto}://{host}:{port}/viewer.html?capture=1&dpr={dpr}&model=./{model_file.name}"

    launch_args = [
        "--disable-gpu-sandbox",
        "--ignore-gpu-blocklist",
    ]
    if software_gl:
        launch_args.extend([
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
        ])

    rendered: Dict[str, str] = {}
    t0 = time.time()
    try:
        with sync_playwright() as p:
            launch_kwargs = {"headless": True, "args": launch_args}
            if executable:
                launch_kwargs["executable_path"] = executable
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=dpr)
            page.goto(target_addr, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function("window.__CODE23D_READY__ === true || window.__CODE23D_ERROR__", timeout=60000)

            err_msg = page.evaluate("window.__CODE23D_ERROR__ || null")
            if err_msg:
                raise RuntimeError(f"Three.js viewer failed to load model: {err_msg}")

            page.evaluate(f"window.__CODE23D__.setLighting({json.dumps(lighting)})")
            if mode != "pbr":
                page.evaluate(f"window.__CODE23D__.setInspectMode({json.dumps(mode)})")

            for view in views:
                if view == "wireframe":
                    page.evaluate("window.__CODE23D__.setInspectMode('pbr'); window.__CODE23D__.setView('perspective'); window.__CODE23D__.setWireframe(true);")
                elif view == "normals":
                    page.evaluate("window.__CODE23D__.setWireframe(false); window.__CODE23D__.setInspectMode('normals'); window.__CODE23D__.setView('closeup_2x');")
                elif view == "uv_checker":
                    page.evaluate("window.__CODE23D__.setWireframe(false); window.__CODE23D__.setInspectMode('uv_checker'); window.__CODE23D__.setView('closeup_2x');")
                elif view == "grazing":
                    page.evaluate("window.__CODE23D__.setWireframe(false); window.__CODE23D__.setInspectMode('pbr'); window.__CODE23D__.setLighting('grazing'); window.__CODE23D__.setView('closeup_2x');")
                else:
                    page.evaluate(f"window.__CODE23D__.setWireframe(false); window.__CODE23D__.setInspectMode({json.dumps(mode)}); window.__CODE23D__.setLighting({json.dumps(lighting)}); window.__CODE23D__.setView({json.dumps(view)});")
                page.wait_for_timeout(120)
                out_png = previews_dir / f"{view}.png"
                page.screenshot(path=str(out_png), timeout=120000)
                rendered[view] = str(out_png)

            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    report = {
        "status": "ok",
        "renderer": "threejs_playwright",
        "browser_executable": executable or "playwright_chromium",
        "software_gl_fallback": software_gl,
        "resolution": [width, height],
        "dpr": dpr,
        "lighting": lighting,
        "mode": mode,
        "views_rendered": list(rendered.keys()),
        "files": rendered,
        "elapsed_s": round(time.time() - t0, 2),
    }
    (previews_dir / "render-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Render multi-angle previews of a 3D model via Three.js + Playwright.")
    parser.add_argument("--output", required=True, type=Path, help="Model output directory containing model.glb")
    parser.add_argument("--model", type=Path, default=None, help="Optional explicit path to .glb file")
    parser.add_argument("--views", default=",".join(DEFAULT_VIEWS), help="Comma-separated camera views (supports medium, closeup_2x, closeup_4x, macro_8x, wireframe, normals, uv_checker, grazing)")
    parser.add_argument("--width", type=int, default=1200)
    parser.add_argument("--height", type=int, default=900)
    parser.add_argument("--dpr", type=float, default=1.0, help="Device pixel ratio for high-DPI close-up screenshots (e.g. 2.0)")
    parser.add_argument("--lighting", default="studio_dark", choices=["studio", "studio_dark", "studio_light", "warm_gallery", "neutral", "grazing"])
    parser.add_argument("--mode", default="pbr", choices=["pbr", "clay", "normals", "uv_checker"], help="Surface inspection mode")
    parser.add_argument("--hardware-gl", action="store_true", help="Prefer hardware WebGL instead of SwiftShader fallback")
    args = parser.parse_args()

    views = [v.strip() for v in args.views.split(",") if v.strip()]
    report = render_previews(
        output_dir=args.output,
        model_path=args.model,
        views=views,
        width=args.width,
        height=args.height,
        lighting=args.lighting,
        mode=args.mode,
        dpr=args.dpr,
        software_gl=not args.hardware_gl,
    )
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
