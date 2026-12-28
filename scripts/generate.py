#!/usr/bin/env python3
"""Generate 3D models via Three.js (default) or optional Python pymesh/trimesh (zero Blender dependency)."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.security import audit_file  # noqa: E402


def _snapshot_iteration(out_dir: Path, label: Optional[str] = None) -> Optional[Path]:
    model_glb = out_dir / "model.glb"
    if not model_glb.exists():
        return None
    iter_root = out_dir / "iterations"
    iter_root.mkdir(parents=True, exist_ok=True)
    existing = sorted([p for p in iter_root.iterdir() if p.is_dir() and p.name.startswith("iter_")])
    idx = len(existing) + 1
    snap_dir = iter_root / (f"iter_{idx:03d}_{label}" if label else f"iter_{idx:03d}")
    snap_dir.mkdir(parents=True, exist_ok=True)
    for fname in ("model.glb", "source.mjs", "source.js", "source.py", "generation-report.json", "validation-report.json"):
        src = out_dir / fname
        if src.exists():
            shutil.copy2(src, snap_dir / fname)
    previews = out_dir / "previews" / "contact_sheet.png"
    if previews.exists():
        shutil.copy2(previews, snap_dir / "contact_sheet.png")
    return snap_dir


def detect_engine(script_path: Path, requested: str) -> str:
    if requested != "auto":
        return requested
    ext = script_path.suffix.lower()
    if ext in (".mjs", ".js"):
        return "threejs"
    if ext == ".py":
        return "python"
    return "threejs"


def run_generate(
    script_path: Path,
    output_dir: Path,
    engine: str = "auto",
    spec_path: Optional[Path] = None,
    formats: str = "glb",
    seed: int = 42,
    quality: str = "BALANCED",
    timeout: Optional[int] = None,
    max_memory_mb: Optional[int] = None,
    tex_size: Optional[int] = None,
    skip_security_check: bool = False,
    snapshot_previous: bool = False,
) -> int:
    if not script_path.exists():
        print(f"Error: script not found: {script_path}", file=sys.stderr)
        return 2

    if not skip_security_check:
        audit = audit_file(script_path)
        if not audit["passed"]:
            print("Security pre-flight check FAILED (static check only, not an OS sandbox):", file=sys.stderr)
            print(json.dumps(audit, indent=2), file=sys.stderr)
            return 3

    output_dir.mkdir(parents=True, exist_ok=True)
    if snapshot_previous:
        snap = _snapshot_iteration(output_dir)
        if snap:
            print(f"Saved previous iteration snapshot to {snap}")

    quality_upper = str(quality).upper()
    default_timeout = 900 if quality_upper == "EXTREME_FIDELITY" else (600 if quality_upper == "EXTREME" else 180)
    effective_timeout = timeout if timeout is not None else default_timeout
    chosen = detect_engine(script_path, engine)
    t0 = time.time()

    if chosen == "threejs":
        node_bin = shutil.which("node")
        if not node_bin:
            print("Error: Node.js not found. Install Node.js 18+ and run 'npm install'.", file=sys.stderr)
            return 4
        runner = REPO_ROOT / "scripts" / "js_toolkit" / "run_scene.mjs"
        cmd = [node_bin]
        default_mem = 6144 if quality_upper == "EXTREME_FIDELITY" else (4096 if quality_upper == "EXTREME" else None)
        mem_mb = max_memory_mb if max_memory_mb is not None else default_mem
        if mem_mb and mem_mb > 0:
            cmd.append(f"--max-old-space-size={int(mem_mb)}")
        cmd.extend([
            str(runner),
            "--script", str(script_path.resolve()),
            "--output", str(output_dir.resolve()),
            "--formats", formats,
            "--seed", str(seed),
            "--quality", quality_upper,
        ])
        if tex_size and tex_size > 0:
            cmd.extend(["--tex-size", str(int(tex_size))])
        if spec_path and spec_path.exists():
            cmd.extend(["--spec", str(spec_path.resolve())])
        proc = subprocess.run(cmd, cwd=str(REPO_ROOT), timeout=effective_timeout, capture_output=True, text=True)
        if proc.stdout:
            print(proc.stdout.strip())
        if proc.returncode != 0:
            print(proc.stderr, file=sys.stderr)
            return proc.returncode
        return 0

    if chosen == "python":
        cmd = [sys.executable, str(script_path.resolve()), "--output", str(output_dir.resolve()), "--seed", str(seed)]
        if spec_path and spec_path.exists():
            cmd.extend(["--spec", str(spec_path.resolve())])
        proc = subprocess.run(cmd, cwd=str(REPO_ROOT), timeout=effective_timeout, capture_output=True, text=True)
        if proc.stdout:
            print(proc.stdout.strip())
        if proc.returncode != 0:
            print(proc.stderr, file=sys.stderr)
            return proc.returncode
        # Ensure source.py is copied
        dst_src = output_dir / "source.py"
        if script_path.resolve() != dst_src.resolve():
            shutil.copy2(script_path, dst_src)
        return 0

    print(f"Unsupported engine: {chosen}", file=sys.stderr)
    return 2


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate a 3D model using code23d (Three.js default).")
    parser.add_argument("--script", required=True, type=Path, help="Path to model source script (.mjs, .js, or .py)")
    parser.add_argument("--output", required=True, type=Path, help="Output directory")
    parser.add_argument("--engine", default="auto", choices=["auto", "threejs", "python"], help="Generation engine")
    parser.add_argument("--spec", type=Path, default=None, help="Optional specification.json path")
    parser.add_argument("--formats", default="glb", help="Comma-separated export formats: glb,gltf,obj,stl,ply")
    parser.add_argument("--seed", type=int, default=42, help="Deterministic RNG seed")
    parser.add_argument("--quality", default="BALANCED", choices=["FAST", "BALANCED", "ULTRA", "EXTREME", "EXTREME_FIDELITY", "fast", "balanced", "ultra", "extreme", "extreme_fidelity"], help="Generation quality mode")
    parser.add_argument("--timeout", type=int, default=None, help="Execution timeout in seconds (default: 180s, 600s in EXTREME, 900s in EXTREME_FIDELITY)")
    parser.add_argument("--max-memory-mb", type=int, default=None, help="Optional Node.js heap limit in MB (default: 4096 in EXTREME, 6144 in EXTREME_FIDELITY)")
    parser.add_argument("--tex-size", type=int, default=None, help="Optional procedural texture resolution override (e.g. 2048 or 4096)")
    parser.add_argument("--skip-security-check", action="store_true", help="Skip static pre-flight check")
    parser.add_argument("--snapshot", action="store_true", help="Snapshot existing output into iterations/ before overwriting")
    args = parser.parse_args()
    return run_generate(
        args.script,
        args.output,
        engine=args.engine,
        spec_path=args.spec,
        formats=args.formats,
        seed=args.seed,
        quality=args.quality,
        timeout=args.timeout,
        max_memory_mb=args.max_memory_mb,
        tex_size=args.tex_size,
        skip_security_check=args.skip_security_check,
        snapshot_previous=args.snapshot,
    )


if __name__ == "__main__":
    raise SystemExit(main())
