"""Blender-free end-to-end integration tests for code23d v2.0.0 (Three.js primary engine)."""

from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT_DIR = REPO_ROOT / "scripts"
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from toolkit.validation import inspect_glb, inspect_mesh_file, validate_metrics  # noqa: E402


ANIMATED_SCENE_JS = """
export function buildScene(THREE, toolkit) {
  const { createRoundedBox, createMaterial, groundObject } = toolkit;
  const root = new THREE.Group();
  root.name = 'AnimatedSpinnerRoot';

  const base = new THREE.Mesh(
    createRoundedBox(0.4, 0.04, 0.4, 0.008, 2),
    createMaterial('dark_steel', { name: 'spinner_base' })
  );
  base.position.y = 0.02;
  root.add(base);

  const rotor = new THREE.Group();
  rotor.name = 'RotorPivot';
  rotor.position.set(0, 0.14, 0);
  const arm = new THREE.Mesh(
    createRoundedBox(0.28, 0.04, 0.06, 0.008, 2),
    createMaterial('brass', { name: 'spinner_arm' })
  );
  rotor.add(arm);
  root.add(rotor);

  const times = [0, 0.5, 1.0, 1.5];
  const values = [];
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < times.length; i++) {
    q.setFromAxisAngle(axis, (i / (times.length - 1)) * Math.PI * 2);
    values.push(q.x, q.y, q.z, q.w);
  }
  const track = new THREE.QuaternionKeyframeTrack('RotorPivot.quaternion', times, values);
  const clip = new THREE.AnimationClip('SpinLoop', 1.5, [track]);

  groundObject(root, true);
  return { root, animations: [clip], meta: { name: 'animated_spinner' } };
}
"""


class TestThreeJSEndToEnd(unittest.TestCase):
    def test_multi_format_export_glb_gltf_obj_stl_ply(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "gear_multiformat"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT_DIR / "generate.py"),
                    "--script",
                    str(REPO_ROOT / "examples" / "mechanical_gear" / "source.mjs"),
                    "--output",
                    str(out_dir),
                    "--engine",
                    "threejs",
                    "--formats",
                    "glb,gltf,obj,stl,ply",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            for ext in ("glb", "gltf", "obj", "stl", "ply"):
                fpath = out_dir / f"model.{ext}"
                self.assertTrue(fpath.is_file(), f"Missing {fpath}")
                self.assertGreater(fpath.stat().st_size, 500, f"Empty {fpath}")
                metrics = inspect_mesh_file(fpath)
                self.assertGreater(metrics["triangle_count"], 100, f"No tris in {ext}")
            self.assertTrue((out_dir / "viewer.html").is_file())

    def test_material_and_procedural_texture_preservation_in_glb(self) -> None:
        glb = REPO_ROOT / "showcase" / "models" / "detailed_wristwatch" / "model.glb"
        self.assertTrue(glb.is_file())
        m = inspect_glb(glb)
        self.assertGreaterEqual(m["material_count"], 5)
        self.assertGreaterEqual(m["texture_count"], 4)
        self.assertGreaterEqual(m["image_count"], 4)
        rep = validate_metrics(m)
        self.assertTrue(rep["passed"])

    def test_animation_clip_export_in_glb(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "animated_spinner.mjs"
            src.write_text(ANIMATED_SCENE_JS.strip(), encoding="utf-8")
            out_dir = Path(tmp) / "anim_out"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT_DIR / "generate.py"),
                    "--script",
                    str(src),
                    "--output",
                    str(out_dir),
                    "--engine",
                    "threejs",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            m = inspect_glb(out_dir / "model.glb")
            self.assertGreaterEqual(m["animation_count"], 1)

    def test_failure_recovery_syntax_error_returns_nonzero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "broken.mjs"
            bad.write_text("export function buildScene( { syntax error", encoding="utf-8")
            out_dir = Path(tmp) / "broken_out"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT_DIR / "generate.py"),
                    "--script",
                    str(bad),
                    "--output",
                    str(out_dir),
                    "--engine",
                    "threejs",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertNotEqual(proc.returncode, 0)
            self.assertFalse((out_dir / "model.glb").exists())

    def test_security_preflight_blocks_unsafe_js_script(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "unsafe.mjs"
            bad.write_text("import { execSync } from 'child_process';\nexport function buildScene() {}\n", encoding="utf-8")
            out_dir = Path(tmp) / "unsafe_out"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT_DIR / "generate.py"),
                    "--script",
                    str(bad),
                    "--output",
                    str(out_dir),
                    "--engine",
                    "threejs",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertNotEqual(proc.returncode, 0)
            self.assertFalse((out_dir / "model.glb").exists())


if __name__ == "__main__":
    unittest.main()
