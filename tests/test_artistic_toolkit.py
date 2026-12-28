"""Integration tests for v2.1 artistic geometry toolkit (SDF, superquadrics, Bezier/B-spline, quality modes, multi-scale PBR)."""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]


class TestArtisticToolkit(unittest.TestCase):
    @unittest.skipUnless(bool(shutil.which("node")), "Node.js not installed")
    def test_sdf_superquadric_bezier_and_quality_modes_in_node(self) -> None:
        script = """
import * as THREE from 'three';
import * as sdf from './scripts/js_toolkit/sdf.mjs';
import * as surfaces from './scripts/js_toolkit/surfaces.mjs';
import * as mats from './scripts/js_toolkit/materials.mjs';

const sdfGeom = sdf.extractSDFMesh(
  (x, y, z) => sdf.opSmoothUnion(
    sdf.sdSphere(x - 0.2, y, z, 0.32),
    sdf.sdSphere(x + 0.2, y, z, 0.32),
    0.12
  ),
  { min: [-0.7, -0.5, -0.5], max: [0.7, 0.5, 0.5] },
  24,
  { smoothIterations: 1 }
);

const sq = surfaces.createSuperquadric({ rx: 0.3, ry: 0.15, rz: 0.25, e1: 0.35, e2: 0.35, uSegs: 20, vSegs: 14 });

const grid = [
  [[-0.3, 0, -0.3], [-0.1, 0.08, -0.3], [0.1, 0.08, -0.3], [0.3, 0, -0.3]],
  [[-0.3, 0.05, -0.1], [-0.1, 0.14, -0.1], [0.1, 0.14, -0.1], [0.3, 0.05, -0.1]],
  [[-0.3, 0.05, 0.1], [-0.1, 0.14, 0.1], [0.1, 0.14, 0.1], [0.3, 0.05, 0.1]],
  [[-0.3, 0, 0.3], [-0.1, 0.08, 0.3], [0.1, 0.08, 0.3], [0.3, 0, 0.3]],
];
const bez = surfaces.createBezierSurface(grid, { uSegs: 12, vSegs: 12, thickness: 0.02 });
const bsp = surfaces.createBSplineSurface(grid, { uSegs: 12, vSegs: 12, thickness: 0.02 });
const shape = surfaces.createFilletedProfile([[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]], 0.04, 4, true);

const ring = (y, r) => Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
const loft = surfaces.createVariableLoft([ring(0, 0.2), ring(0.4, 0.32), ring(0.8, 0.15)], { subdivisionsPerSpan: 3 });

const mAniso = mats.createMaterial('anisotropic_metal', { texSize: 64 });
const mTwill = mats.createMaterial('twill_fabric', { texSize: 64 });
const mAnod = mats.createMaterial('anodized_micro', { texSize: 64 });
const mLeath = mats.createMaterial('leather_grain', { texSize: 64 });
const mCarbon = mats.createMaterial('carbon_fiber', { texSize: 64 });
const mKnurl = mats.createMaterial('knurled_metal', { texSize: 64 });
const mBrass = mats.createMaterial('brushed_brass', { texSize: 64 });
const mCeramic = mats.createMaterial('matte_ceramic', { texSize: 64 });
const mWood = mats.createMaterial('layered_wood', { texSize: 64 });
const mGlass = mats.createMaterial('frosted_glass', { texSize: 64 });

const qFast = surfaces.getQualityProfile('FAST');
const qUltra = surfaces.getQualityProfile('ULTRA');

console.log(JSON.stringify({
  sdfVerts: sdfGeom.attributes.position.count,
  sdfTris: sdfGeom.index ? sdfGeom.index.count / 3 : 0,
  sdfHasUV: !!sdfGeom.attributes.uv,
  sqVerts: sq.attributes.position.count,
  bezTris: bez.index ? bez.index.count / 3 : 0,
  bspTris: bsp.index ? bsp.index.count / 3 : 0,
  filletCurves: shape.curves.length,
  loftVerts: loft.attributes.position.count,
  anisoHasRough: !!mAniso.roughnessMap,
  twillHasMap: !!mTwill.map,
  anodHasNormal: !!mAnod.normalMap,
  leathHasMap: !!mLeath.map,
  carbonHasNormal: !!mCarbon.normalMap,
  knurlHasNormal: !!mKnurl.normalMap,
  brassHasRough: !!mBrass.roughnessMap,
  ceramicHasRough: !!mCeramic.roughnessMap,
  woodHasMap: !!mWood.map,
  glassHasTransmission: mGlass.transmission > 0.5,
  fastRes: qFast.sdfResolution,
  ultraRes: qUltra.sdfResolution,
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
        self.assertGreater(out["sdfVerts"], 100)
        self.assertGreater(out["sdfTris"], 100)
        self.assertTrue(out["sdfHasUV"])
        self.assertGreater(out["sqVerts"], 100)
        self.assertGreater(out["bezTris"], 200)
        self.assertGreater(out["bspTris"], 200)
        self.assertGreaterEqual(out["filletCurves"], 4)
        self.assertGreater(out["loftVerts"], 50)
        self.assertTrue(out["anisoHasRough"])
        self.assertTrue(out["twillHasMap"])
        self.assertTrue(out["anodHasNormal"])
        self.assertTrue(out["leathHasMap"])
        self.assertTrue(out["carbonHasNormal"])
        self.assertTrue(out["knurlHasNormal"])
        self.assertTrue(out["brassHasRough"])
        self.assertTrue(out["ceramicHasRough"])
        self.assertTrue(out["woodHasMap"])
        self.assertTrue(out["glassHasTransmission"])
        self.assertGreater(out["ultraRes"], out["fastRes"])

    def test_v22_art_direction_reference_and_skill_present(self) -> None:
        ref = REPO_ROOT / "references" / "22-art-direction-and-visual-refinement.md"
        self.assertTrue(ref.exists(), "Missing references/22-art-direction-and-visual-refinement.md")
        ref_text = ref.read_text(encoding="utf-8")
        self.assertIn("Eight-Point Artistic Self-Correction Checklist", ref_text)
        skill_text = (REPO_ROOT / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn("22-art-direction-and-visual-refinement.md", skill_text)


if __name__ == "__main__":
    unittest.main()
