import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from toolkit.macro_validation import inspect_glb_macro  # noqa: E402


class TestCloseUpFidelityV31(unittest.TestCase):
    def test_closeup_geometry_and_uv_toolkit_js(self):
        node_bin = shutil.which("node")
        self.assertIsNotNone(node_bin, "Node.js is required")
        code = """
import * as THREE from 'three';
import * as cg from './scripts/js_toolkit/closeup_geometry.mjs';
import * as uv from './scripts/js_toolkit/uv_and_texel.mjs';
import * as mats from './scripts/js_toolkit/materials.mjs';
import * as surfaces from './scripts/js_toolkit/surfaces.mjs';

const segs = cg.computeChordalSegments(0.05, { maxChordalError: 0.0001 });
if (segs < 40) throw new Error('Expected chordal segments >= 40, got ' + segs);

const filletShape = cg.createVariableRadiusFillet(
  [[0, 0], [0.1, 0], [0.1, 0.08], [0, 0.08]],
  [0.006, 0.012, 0.012, 0.006],
  { closed: true, segsPerCorner: 8 }
);
if (!filletShape || typeof filletShape.getPoints !== 'function' || filletShape.getPoints().length < 20) {
  throw new Error('Variable radius fillet failed');
}

const panel = cg.createRecessedPanel({ width: 0.12, height: 0.08, depth: 0.015, wallThickness: 0.008, panelGap: 0.0015 });
if (!panel.frameGeometry || !panel.insetGeometry) throw new Error('Recessed panel missing geometries');

let box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
box = cg.computeWeightedNormals(box, { creaseAngleDeg: 35 });
box = cg.ensureConsistentTangents(box);
if (!box.attributes.normal || !box.attributes.tangent) throw new Error('Weighted normals or tangents missing');

const bevSegs = cg.computeMacroBevelSegments();
if (bevSegs < 6) throw new Error('Expected macro bevel segments >= 6, got ' + bevSegs);
const radSegs = cg.computeMacroRadialSegments(0.0004);
if (radSegs < 24) throw new Error('Expected macro radial segments >= 24, got ' + radSegs);
const scaledSphere = cg.bakeNonUniformScale(new THREE.SphereGeometry(0.01, 24, 18), 1.5, 0.4, 1.0);
const sNorm = scaledSphere.attributes.normal;
for (let i = 0; i < sNorm.count; i++) {
  const len = Math.hypot(sNorm.getX(i), sNorm.getY(i), sNorm.getZ(i));
  if (Math.abs(len - 1.0) > 1e-3) throw new Error('Non-unit normal after bakeNonUniformScale: ' + len);
}

const cyl = uv.applyCylindricalUVs(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 32));
const uvStats = uv.measureUVQuality(cyl, 1024);
if (uvStats.degenerateUVTris > 0 || uvStats.medianTexelsPerMeter <= 0) {
  throw new Error('Cylindrical UV quality failed: ' + JSON.stringify(uvStats));
}

const tdPlan = uv.planTexelDensity({ surfaceAreaM2: 0.25, viewingDistanceM: 0.3, qualityMode: 'EXTREME_FIDELITY' });
if (![1024, 2048, 4096, 8192].includes(tdPlan.recommendedResolution)) {
  throw new Error('Invalid texel plan size: ' + tdPlan.recommendedResolution);
}

const ef = surfaces.getQualityProfile('EXTREME_FIDELITY');
if (ef.name !== 'EXTREME_FIDELITY' || ef.silentDowngrade !== false) {
  throw new Error('EXTREME_FIDELITY profile mismatch');
}

const presets = ['brushed_anisotropic_steel', 'molded_polymer_abs', 'woven_sheen_velvet', 'iridescent_optical_coating', 'end_grain_walnut', 'mineral_granite_stone'];
for (const p of presets) {
  const m = mats.createMaterial(p, { texSize: 64 });
  if (!m) throw new Error('Material preset failed: ' + p);
  if (m.map && m.map.colorSpace !== THREE.SRGBColorSpace) throw new Error('Albedo must be sRGB: ' + p);
  if (m.normalMap && m.normalMap.colorSpace !== THREE.NoColorSpace) throw new Error('Normal map must be NoColorSpace: ' + p);
  if (m.normalMap && m.normalMap.anisotropy < 8) throw new Error('Expected high anisotropy on procedural texture: ' + p);
}

console.log(JSON.stringify({ ok: true, segs, tdSize: tdPlan.recommendedResolution, uvMedian: uvStats.medianTexelsPerMeter }));
"""
        proc = subprocess.run([node_bin, "--input-type=module", "-e", code], cwd=str(REPO_ROOT), capture_output=True, text=True, check=True)
        out = json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertTrue(out["ok"])
        self.assertGreaterEqual(out["segs"], 40)

    def test_macro_validation_on_generated_glb(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "gear_closeup"
            script = REPO_ROOT / "examples" / "mechanical_gear" / "source.mjs"
            proc = subprocess.run(
                [sys.executable, str(REPO_ROOT / "scripts" / "generate.py"), "--script", str(script), "--output", str(out_dir), "--quality", "EXTREME_FIDELITY", "--tex-size", "256"],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                check=True,
            )
            glb = out_dir / "model.glb"
            self.assertTrue(glb.exists())
            report = inspect_glb_macro(glb)
            self.assertTrue(report["passed_objective_macro_gates"], f"Macro gates failed: {report['objective_findings']}")
            self.assertEqual(report["subjective_artistic_evaluation"]["status"], "manual_visual_inspection_required")
            self.assertIn("KHR_materials_anisotropy", report["materials_and_textures"]["gltf_extensions_used"])

    def test_reference_27_and_skill_v31(self):
        ref27 = REPO_ROOT / "references" / "27-closeup-fidelity-uv-texel-and-shading.md"
        self.assertTrue(ref27.exists())
        text = ref27.read_text(encoding="utf-8")
        self.assertIn("computeChordalSegments", text)
        self.assertIn("computeMacroBevelSegments", text)
        self.assertIn("computeMacroRadialSegments", text)
        self.assertIn("bakeNonUniformScale", text)
        self.assertIn("computeWeightedNormals", text)
        self.assertIn("planTexelDensity", text)

        skill = (REPO_ROOT / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn('version: "3.1.0"', skill)
        self.assertIn("EXTREME_FIDELITY", skill)
        self.assertIn("--macro", skill)


if __name__ == "__main__":
    unittest.main()
