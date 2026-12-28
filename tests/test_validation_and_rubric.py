"""Unit tests for Blender-free mesh inspection, world-space GLB bbox, critical score capping, and strict spec checks."""

from __future__ import annotations

import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT_DIR = REPO_ROOT / "scripts"
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from toolkit.validation import inspect_glb, inspect_mesh_file, validate_metrics  # noqa: E402


def _write_glb_with_transform(path: Path, translation=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0), materials=None) -> None:
    """Create a minimal valid GLB with node transform to test world-space AABB calculation."""
    gltf = {
        "asset": {"version": "2.0"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "translation": list(translation), "scale": list(scale)}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
        "accessors": [
            {"count": 36, "min": [-0.5, -0.5, -0.5], "max": [0.5, 0.5, 0.5]},
            {"count": 36},
        ],
        "materials": materials if materials is not None else [{"name": "MatA"}],
    }
    json_bytes = json.dumps(gltf).encode("utf-8")
    pad = (4 - (len(json_bytes) % 4)) % 4
    json_bytes += b" " * pad
    total_len = 12 + 8 + len(json_bytes)
    header = struct.pack("<4sII", b"glTF", 2, total_len)
    chunk_hdr = struct.pack("<I4s", len(json_bytes), b"JSON")
    path.write_bytes(header + chunk_hdr + json_bytes)


class TestValidationAndScoring(unittest.TestCase):
    def test_glb_world_space_bbox_applies_node_transform(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "transformed.glb"
            # Local [-0.5..0.5], scaled by (2, 1, 4), shifted y=+0.5 -> world y in [0.0, 1.0]
            _write_glb_with_transform(p, translation=(0.0, 0.5, 0.0), scale=(2.0, 1.0, 4.0))
            m = inspect_glb(p)
            self.assertEqual(m["dimensions_m"], [2.0, 1.0, 4.0])
            self.assertEqual(m["bbox_min"][1], 0.0)
            self.assertEqual(m["bbox_max"][1], 1.0)

    def test_critical_dimension_mismatch_caps_score_and_fails(self) -> None:
        metrics = {
            "format": "glb",
            "vertex_count": 200,
            "triangle_count": 100,
            "material_count": 2,
            "dimensions_m": [0.576, 0.375, 0.220],
            "bbox_min": [-0.288, 0.0, -0.110],
        }
        wrong_spec = {"dimensions_m": {"x": 0.576, "y": 0.104, "z": 0.220}}
        rep = validate_metrics(metrics, spec=wrong_spec)
        self.assertFalse(rep["passed"])
        self.assertIn("spec_axis_dimensions_match", rep["critical_failures"])
        self.assertLessEqual(rep["score"], 49.0)

    def test_floating_model_fails_critical_grounding_check(self) -> None:
        metrics = {
            "format": "glb",
            "vertex_count": 200,
            "triangle_count": 100,
            "material_count": 2,
            "dimensions_m": [1.0, 1.0, 1.0],
            "bbox_min": [-0.5, 0.25, -0.5],
        }
        rep = validate_metrics(metrics)
        self.assertFalse(rep["passed"])
        self.assertIn("grounded_at_zero", rep["critical_failures"])
        self.assertLessEqual(rep["score"], 49.0)

    def test_missing_materials_fails_critical_check(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "nomat.glb"
            _write_glb_with_transform(p, translation=(0.0, 0.5, 0.0), materials=[])
            m = inspect_mesh_file(p)
            rep = validate_metrics(m)
            self.assertFalse(rep["passed"])
            self.assertIn("materials_present", rep["critical_failures"])
            self.assertLessEqual(rep["score"], 49.0)

    def test_exact_matching_spec_passes_at_100(self) -> None:
        metrics = {
            "format": "glb",
            "vertex_count": 19988,
            "triangle_count": 7016,
            "material_count": 4,
            "dimensions_m": [0.576, 0.3749, 0.220],
            "bbox_min": [-0.288, 0.0, -0.110],
        }
        spec = {"dimensions_m": {"x": 0.576, "y": 0.375, "z": 0.220}}
        rep = validate_metrics(metrics, spec=spec)
        self.assertTrue(rep["passed"])
        self.assertEqual(rep["score"], 100.0)
        self.assertEqual(rep["critical_failures"], [])

    def test_obj_inspection_and_validation(self) -> None:
        obj = (
            "v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\n"
            "v 0 0 1\nv 1 0 1\nv 1 1 1\nv 0 1 1\n"
            "f 1 2 3 4\nf 5 8 7 6\nf 1 5 6 2\nf 2 6 7 3\nf 3 7 8 4\nf 4 8 5 1\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "cube.obj"
            p.write_text(obj, encoding="utf-8")
            m = inspect_mesh_file(p)
            self.assertEqual(m["format"], "obj")
            self.assertEqual(m["triangle_count"], 12)
            self.assertEqual(m["dimensions_m"], [1.0, 1.0, 1.0])
            rep = validate_metrics(m)
            self.assertTrue(rep["passed"])


if __name__ == "__main__":
    unittest.main()
