"""Integration & unit tests for code23d v3.0 Extreme Fidelity Upgrade."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.validation import validate_metrics  # noqa: E402


class TestExtremeFidelity(unittest.TestCase):
    def test_validation_allows_millions_of_polygons_by_default(self) -> None:
        high_poly_metrics = {
            "format": "glb",
            "vertex_count": 720_000,
            "triangle_count": 1_250_000,
            "mesh_count": 48,
            "material_count": 9,
            "dimensions_m": [0.45, 0.58, 0.30],
            "bbox_min": [-0.225, 0.0, -0.15],
            "bbox_max": [0.225, 0.58, 0.15],
        }
        res_unrestricted = validate_metrics(high_poly_metrics)
        self.assertTrue(res_unrestricted["passed"], msg=res_unrestricted)
        self.assertEqual(res_unrestricted["score"], 100.0)

        # Explicit user-requested triangle budget is still honored
        res_capped = validate_metrics(high_poly_metrics, max_triangles=250_000)
        self.assertFalse(res_capped["passed"])

    @unittest.skipUnless(bool(shutil.which("node")), "Node.js not installed")
    def test_v30_geometry_sculpting_and_layered_pbr_in_node(self) -> None:
        script = """
import * as THREE from 'three';
import * as sdf from './scripts/js_toolkit/sdf.mjs';
import * as surfaces from './scripts/js_toolkit/surfaces.mjs';
import * as sub from './scripts/js_toolkit/subdivision.mjs';
import * as sculpt from './scripts/js_toolkit/sculpt.mjs';
import * as mats from './scripts/js_toolkit/materials.mjs';

const qExtreme = surfaces.getQualityProfile('EXTREME');

// 1. Marching Cubes (watertight Marching Tetrahedra) & QEF Dual Contouring
const boxSDF = (x, y, z) => sdf.sdRoundBox(x, y, z, 0.25, 0.2, 0.25, 0.02);
const mc = sdf.extractMarchingCubes(boxSDF, { min: [-0.4, -0.4, -0.4], max: [0.4, 0.4, 0.4] }, 16);
const dc = sdf.extractDualContouring(boxSDF, { min: [-0.4, -0.4, -0.4], max: [0.4, 0.4, 0.4] }, 16);

// 2. Catmull-Clark Subdivision
const cubeCage = {
  vertices: [
    [-0.2, 0, -0.2], [0.2, 0, -0.2], [0.2, 0, 0.2], [-0.2, 0, 0.2],
    [-0.2, 0.4, -0.2], [0.2, 0.4, -0.2], [0.2, 0.4, 0.2], [-0.2, 0.4, 0.2],
  ],
  faces: [
    [0, 3, 2, 1], [4, 5, 6, 7],
    [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7],
  ],
};
const cc = sub.subdivideCatmullClark(cubeCage, { iterations: 2 });

// 3. Rational NURBS Surface with weights and thickness
const nurbsGrid = [
  [[-0.2, 0, -0.2, 1], [0, 0.05, -0.2, 1.5], [0.2, 0, -0.2, 1]],
  [[-0.2, 0.05, 0, 1.5], [0, 0.14, 0, 2.2], [0.2, 0.05, 0, 1.5]],
  [[-0.2, 0, 0.2, 1], [0, 0.05, 0.2, 1.5], [0.2, 0, 0.2, 1]],
];
const nurbs = sub.createNURBSSurface(nurbsGrid, { degreeU: 2, degreeV: 2, uSegs: 16, vSegs: 16, thickness: 0.01 });

// 4. Curvature-Aware Adaptive Tessellation
const coarseSphere = new THREE.SphereGeometry(0.25, 10, 8);
const baseTris = coarseSphere.index.count / 3;
const adapted = sub.adaptiveSubdivideByCurvature(coarseSphere, { angleThresholdDeg: 10, maxPasses: 1 });
const adaptedTris = adapted.index.count / 3;

// 5. Procedural Sculpting Suite
const sculptGeo = new THREE.SphereGeometry(0.25, 24, 18);
const beforeY = sculptGeo.attributes.position.getY(0);
sculpt.sculptBrush(sculptGeo, { center: [0, 0.25, 0], radius: 0.12, strength: 0.03, mode: 'inflate' });
sculpt.sculptCreasePath(sculptGeo, [[-0.12, 0, 0.22], [0.12, 0, 0.22]], { radius: 0.05, depth: 0.01 });
sculpt.sculptMuscleRidge(sculptGeo, [-0.1, -0.1, 0.2], [0.1, 0.1, 0.2], { radius: 0.06, height: 0.015 });
sculpt.sculptFabricWrinkles(sculptGeo, { foldCount: 6, amplitude: 0.005 });
sculpt.applyProceduralDisplacement(sculptGeo, (x, y, z) => Math.sin(x * 20) * 0.5, { scale: 0.002 });
sculpt.sculptSmoothPass(sculptGeo, { iterations: 1 });
const afterY = sculptGeo.attributes.position.getY(0);

// 6. Layered PBR + AO + Metalness + Displacement + Extreme Presets
const layered = mats.createLayeredPBRMaterial({ pattern: 'brushed_wear', size: 64 });
const marble = mats.createMaterial('sculpted_marble', { texSize: 64 });
const bronze = mats.createMaterial('hammered_bronze', { texSize: 64 });
const carbon = mats.createMaterial('forged_carbon', { texSize: 64 });
const sapphire = mats.createMaterial('optical_sapphire_glass');

console.log(JSON.stringify({
  extremeTex: qExtreme.textureSize,
  extremeDC: qExtreme.useDualContouring,
  extremeNoSimplify: qExtreme.destructiveSimplify === false,
  mcTris: mc.index.count / 3,
  dcTris: dc.index.count / 3,
  ccTris: cc.index.count / 3,
  nurbsTris: nurbs.index.count / 3,
  baseTris,
  adaptedTris,
  sculptMoved: Math.abs(afterY - beforeY) > 1e-4,
  layeredHasAO: !!layered.aoMap,
  layeredHasMetal: !!layered.metalnessMap,
  marbleHasAO: !!marble.aoMap,
  bronzeHasNormal: !!bronze.normalMap,
  carbonHasClearcoat: carbon.clearcoat > 0.5,
  sapphireIOR: sapphire.ior,
}));
"""
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", script],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertEqual(proc.returncode, 0, msg=proc.stderr)
        out = json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertEqual(out["extremeTex"], 2048)
        self.assertTrue(out["extremeDC"])
        self.assertTrue(out["extremeNoSimplify"])
        self.assertGreater(out["mcTris"], 100)
        self.assertGreater(out["dcTris"], 100)
        self.assertGreater(out["ccTris"], 100)
        self.assertGreater(out["nurbsTris"], 400)
        self.assertGreater(out["adaptedTris"], out["baseTris"])
        self.assertTrue(out["sculptMoved"])
        self.assertTrue(out["layeredHasAO"])
        self.assertTrue(out["layeredHasMetal"])
        self.assertTrue(out["marbleHasAO"])
        self.assertTrue(out["bronzeHasNormal"])
        self.assertTrue(out["carbonHasClearcoat"])
        self.assertGreater(out["sapphireIOR"], 1.7)

    def test_v30_references_skill_and_benchmark_suite_present(self) -> None:
        for fname in (
            "23-extreme-geometry-sdf-dc-nurbs-subdiv.md",
            "24-procedural-sculpting-and-four-level-detail.md",
            "25-reference-reconstruction-and-extreme-pbr.md",
            "26-competitive-benchmarking-meshy.md",
        ):
            p = REPO_ROOT / "references" / fname
            self.assertTrue(p.exists(), f"Missing reference: {fname}")

        skill_text = (REPO_ROOT / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn('version: "3.', skill_text)
        self.assertIn("EXTREME", skill_text)
        self.assertIn("23-extreme-geometry-sdf-dc-nurbs-subdiv.md", skill_text)

        prompts = json.loads((REPO_ROOT / "benchmarks" / "meshy_comparison" / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(len(prompts["cases"]), 8)
        self.assertTrue((REPO_ROOT / "benchmarks" / "meshy_comparison" / "run_code23d_suite.py").exists())
        self.assertTrue((REPO_ROOT / "benchmarks" / "meshy_comparison" / "blind_eval_template.html").exists())


if __name__ == "__main__":
    unittest.main()
