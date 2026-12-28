---
name: code23d
description: Turn any coding agent into a 3D artist. Construct extreme-fidelity, editable, reproducible, and exportable 3D models, objects, sculptures, environments, and animations via Three.js (default) and Python (numpy, trimesh, manifold3d, scipy) without installing Blender or desktop 3D software. Includes Dual Contouring (QEF), Marching Cubes, SDF, Catmull-Clark subdivision, NURBS, procedural digital sculpting, 2K/4K layered PBR materials with AO/metalness/normal maps, reference-based reconstruction, EXTREME quality mode, interactive studio viewer, and Blender-free validation.
license: MIT
compatibility: Works cross-platform on Windows, Linux, and macOS with Node.js 18+ (Three.js) and Python 3.10+ (numpy, Pillow, Playwright). No Blender, OpenSCAD, Unity, Unreal Engine, paid APIs, or generative 3D models required.
metadata:
  version: "3.1.0"
  primary_engine: "threejs"
  optional_engines: "python-pymesh,trimesh,manifold3d,scipy,blender-legacy"
---

# code23d — Turn Any Coding Agent Into a 3D Artist

`code23d` is a computational 3D artistry system that teaches coding agents how to think, plan, sculpt, model, texture, render, visually inspect, self-correct, validate, and export studio-grade 3D assets purely through clean, deterministic code — **100% Blender-free by default**.

## When to Use This Skill
- Creating hero 3D products, mechanical assemblies, vehicles, furniture, architecture, organic sculptures, stylized characters, or furnished environments.
- Building extreme-fidelity `.glb` (default), `.gltf`, `.obj`, `.stl`, or `.ply` assets with real curved geometry, procedural sculpting, and 2K/4K PBR textures.
- Reconstructing 3D models from reference images with honest disclosure of inferred vs. observed regions.

## When Not to Use This Skill
- Pure 2D illustrations, UI mockups, or charts (use SVG/Canvas/HTML instead).

## 1. Initialize & Check Environment
```bash
python scripts/doctor.py
```
Install lightweight local dependencies if needed (Node.js is the only required core runtime):
```bash
npm install
pip install -r requirements.txt
```

## 2. Computational Geometry, Sculpting & Quality Modes
1. **Three.js Core (`--engine threejs`, DEFAULT — Node.js only)**:
   - `scripts/js_toolkit/sdf.mjs`: Signed Distance Fields (`sdRoundBox`, `sdCone`, `sdRoundedCylinder`, `opSmoothUnion`, `opSmoothSubtract`, `opOnion`, `opTwist`, `opBend`), **Surface Nets** (`extractSDFMesh`), watertight **Marching Cubes / Tetrahedra** (`extractMarchingCubes`), and **QEF Sharp-Feature Dual Contouring** (`extractDualContouring`).
   - `scripts/js_toolkit/subdivision.mjs`: True topological **Catmull-Clark Subdivision** (`subdivideCatmullClark`), **Rational NURBS Surfaces** (`createNURBSSurface` with weights & shell thickness), and **Curvature-Aware Adaptive Tessellation** (`adaptiveSubdivideByCurvature`).
   - `scripts/js_toolkit/sculpt.mjs`: **Digital Sculpting Through Code** — Wendland $C^2$ brushes (`sculptBrush`: `inflate`, `pinch`, `crease`, `flatten`, `grab`), 3D `sculptCreasePath`, anatomical `sculptMuscleRidge`, `sculptFabricWrinkles`, true vertex `applyProceduralDisplacement`, and volume-preserving Taubin `sculptSmoothPass`.
   - `scripts/js_toolkit/closeup_geometry.mjs`: **Close-Up & Macro Geometry** — chordal-deviation tessellation (`computeChordalSegments`), `createVariableRadiusFillet`, `createRecessedPanel` (wall thickness + controlled panel gap + multi-segment bevels), area-weighted normals with crease splitting (`computeWeightedNormals`), orthonormal `vec4` tangents (`ensureConsistentTangents`), and outward winding verification (`verifyAndFixWinding`).
   - `scripts/js_toolkit/uv_and_texel.mjs`: **UV & Texel Density Intelligence** — `planTexelDensity` (1K/2K/4K/optional 8K from physical surface area, viewing distance, UV coverage, fidelity mode, and memory budget), `applyPlanarUVs`, seam-aware `applyCylindricalUVs` & `applySphericalUVs`, `applyBoxTriplanarUVs`, and `measureUVQuality`.
   - `scripts/js_toolkit/surfaces.mjs`: `createSuperquadric`, thickened `createBezierSurface` & `createBSplineSurface`, `createFilletedProfile`, `createVariableLoft`, and `QUALITY_MODES`.
   - `scripts/js_toolkit/geometry.mjs`: Beveled extrusions, lathe, curve sweeps, BSP CSG, FBM noise, terrain, branching trees, involute gears.
   - `scripts/js_toolkit/materials.mjs`: **2K/4K GLB-compatible PBR & Khronos PBR Next** (`anisotropy`, `clearcoat`, `iridescence`, `sheen`, `specular`, `transmission`, `ior`), mipmapped anisotropic textures, material-specific `createMicrostructureTextures` (`brushed_anisotropic_steel`, `molded_polymer_abs`, `woven_sheen_velvet`, `iridescent_optical_coating`, `end_grain_walnut`, `mineral_granite_stone`), and studio presets.
2. **Quality Modes (`--quality FAST|BALANCED|ULTRA|EXTREME|EXTREME_FIDELITY`)**:
   - `FAST`: Rapid layout & silhouette verification (`128–256px` textures).
   - `BALANCED`: Default production balance (`256–512px` textures, SDF + Bézier).
   - `ULTRA`: High-detail showcase assets (`1024px` textures, SDF + NURBS + sculpting + AO).
   - `EXTREME`: Unrestricted high-poly fidelity (`2048–4096px` textures, QEF Dual Contouring, Catmull-Clark, NURBS, sculpting, 600s / 4096MB default).
   - **`EXTREME_FIDELITY` (Close-Up & Macro Inspection Mode)**: Sub-0.1 mm chordal tessellation (`chordalErrorMm: 0.08`), face-weighted normals, orthonormal tangents, `anisotropy: 16`, 2K/4K/optional 8K texel-density-planned maps, configurable `--max-memory-mb` (default `6144`) and `--timeout` (default `900s`), **zero silent downgrading**.
3. **Optional Backends**: `--engine python` (`scripts/toolkit/pymesh.py`, `trimesh`, `manifold3d`, `scipy`) and `--engine blender` (optional legacy `.blend` only).

## 3. Progressive Reference Routing (Load Only What You Need)
- **Close-Up Fidelity, Extreme Geometry & Sculpting (START HERE for Hero & Macro Assets)**:
  - `references/27-closeup-fidelity-uv-texel-and-shading.md` (Chordal deviation, edge bevels, face-weighted normals, tangents, UV projections, texel density, Khronos PBR Next, macro inspection)
  - `references/23-extreme-geometry-sdf-dc-nurbs-subdiv.md` (SDF, Marching Cubes, Dual Contouring QEF, Catmull-Clark, NURBS, adaptive tessellation)
  - `references/24-procedural-sculpting-and-four-level-detail.md` (Code sculpting, anatomy, fabric wrinkles, 4-level detail hierarchy)
  - `references/25-reference-reconstruction-and-extreme-pbr.md` (Reference-image reconstruction + 2K/4K layered PBR & GLB baking)
  - `references/26-competitive-benchmarking-meshy.md` (Honest blind A/B benchmarking vs. Meshy AI)
- **Art Direction & Craftsmanship**: `references/20-artistic-design-and-craftsmanship.md`, `references/21-advanced-surfaces-sdf-and-splines.md`, `references/22-art-direction-and-visual-refinement.md`
- **Core Modelling & Pipeline**: `references/01-object-understanding.md` through `references/19-troubleshooting.md`
- **Domain Guides (`knowledge/`)**: `furniture.md`, `architecture.md`, `vehicles.md`, `electronics.md`, `robots.md`, `plants.md`, `characters.md`, `mechanical-parts.md`, `game-assets.md`, `environments.md`.

## 4. Four-Level Detail & Extreme Fidelity Workflow
1. **Plan & Decompose (Four-Level Detail)**:
   - **Primary**: Accurate silhouette, proportions, real-world dimensions (`specification.json`), grounding at `y = 0`.
   - **Secondary**: Major functional & structural sub-assemblies via Dual Contouring, Catmull-Clark, NURBS, variable lofts, and real joints/collars.
   - **Tertiary**: Fine geometric details (fasteners, seams, knurling, gears, anatomical ridges, fabric folds) via `sculptCreasePath`, `sculptMuscleRidge`, `sculptFabricWrinkles`, and precision machined sub-meshes.
   - **Micro**: 2K/4K layered PBR (`map`, `roughnessMap`, `metalnessMap`, `normalMap`, `aoMap`) and subtle `applyProceduralDisplacement`.
   - When reference images are provided, follow `references/25-reference-reconstruction-and-extreme-pbr.md` and **never pretend unseen geometry is known**.
2. **Generate**:
   ```bash
   python scripts/generate.py --script source.mjs --output output/<asset> --spec specification.json --quality EXTREME --formats glb
   ```
   Use `--snapshot` on every refinement pass to preserve prior iterations in `output/<asset>/iterations/`.
3. **Render Multi-Angle + 2x/4x/8x Macro + Diagnostic Inspection Previews**:
   ```bash
   python scripts/render.py --output output/<asset> --lighting studio_dark --views perspective,medium,closeup_2x,closeup_4x,macro_8x,wireframe
   python scripts/render.py --output output/<asset> --lighting neutral --views closeup_2x,grazing,normals,uv_checker --dpr 2
   python scripts/preview.py --input output/<asset>/previews --output output/<asset>/previews/contact_sheet.png --columns 4
   ```
4. **Validate Exported File + Objective Macro Quality Gates (Blender-Free)**:
   ```bash
   python scripts/validate.py --model output/<asset>/model.glb --spec output/<asset>/specification.json --macro
   ```
   Writes both `validation-report.json` and `macro-validation-report.json` (faceting, normal continuity, UV distortion, texel density, degenerate geometry, glTF extensions — strictly separated from manual artistic evaluation). Pass `--max-triangles N` only when the user explicitly requests a strict game/mobile polygon cap.
5. **9-Point Visual Self-Correction**:
   A passing validation score does **not** prove artistic quality. When multimodal vision is available, inspect `perspective`, `front`, `side`, `closeup`, `wireframe`, and **`Neutral Inspect`** renders against all 9 criteria:
   1. Silhouette accuracy
   2. Proportional accuracy & grounding
   3. Surface smoothness & curvature continuity
   4. Structural plausibility & real connections
   5. Material realism under neutral & studio lighting
   6. Fine tertiary & micro detail quality
   7. Zero unnatural intersections or floating parts
   8. Zero visible geometric artifacts (pinching, faceting, flipped normals)
   9. Overall artistic craftsmanship
   Identify specific defects, fix their root causes in `source.mjs`, re-run with `--snapshot`, and verify. **Never fabricate visual inspection findings or quality scores when image inspection is unavailable.**

## 5. Standard Output Structure
```text
output/<asset>/
├── model.glb
├── source.mjs (or source.js / source.py)
├── viewer.html
├── specification.json
├── validation-report.json
├── generation-report.json
├── textures/
├── previews/
│   ├── perspective.png, front.png, back.png, left.png, right.png, top.png, wireframe.png, closeup.png
│   ├── contact_sheet.png
│   └── render-report.json
└── iterations/
```

## 6. Security Honesty
`scripts/generate.py` runs static pre-flight checks (`scripts/toolkit/security.py`) and configurable subprocess timeouts/memory limits. Static checks are **not** an OS-level sandbox; run untrusted scripts inside an isolated container (`SECURITY.md`).
