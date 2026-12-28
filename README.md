# code23d v3.1.0

**Turn any coding agent into a close-up-fidelity 3D artist using Three.js and Node.js — zero Blender required.**

`code23d` is an Agent Skill (`SKILL.md`), reusable geometry/material/UV toolkit, objective macro-validation suite, and interactive WebGL showcase designed to generate production-grade, close-up-ready `.glb` 3D assets directly from code.

## Key Capabilities

- **100% Blender-Free**: Node.js + Three.js primary engine with optional Python (`numpy`, `Pillow`, `playwright`) for validation and headless multi-angle rendering.
- **Close-Up & Macro Geometry (`scripts/js_toolkit/`)**:
  - Chordal-deviation & angular-step tessellation (`computeChordalSegments`, `computeMacroBevelSegments`, `computeMacroRadialSegments`)
  - Signed distance fields (SDF), smooth booleans, Marching Cubes, and QEF Dual Contouring (`sdf.mjs`)
  - Catmull-Clark subdivision, rational NURBS, curvature-aware adaptive tessellation (`subdivision.mjs`)
  - Procedural sculpting brushes, creases, wrinkles, and displacement (`sculpt.mjs`)
  - Variable-radius fillets, recessed panels, baked non-uniform scaling, face-weighted normals, and consistent tangent frames (`closeup_geometry.mjs`)
- **UV, Texel Density & Khronos PBR Next (`uv_and_texel.mjs`, `materials.mjs`)**:
  - Seam-aware cylindrical/spherical UVs, box-triplanar UVs, texel-density planning, and UV distortion auditing
  - Procedural microstructure maps with `KHR_materials_anisotropy`, `clearcoat`, `sheen`, `transmission`, `iridescence`, `specular`, and `ior`
- **Objective Macro Validation (`scripts/validate.py --macro`)**:
  - Measures curved-edge dihedral faceting (`> 18°`), degenerate triangles, non-unit normals, UV stretch, texel density, and glTF extensions without fabricating artistic scores.
- **27 Technical References & 11 Domain Guides**: Complete modelling, shading, UV, sculpting, and close-up fidelity engineering knowledge in `references/` and `knowledge/`.

## Quick Start

```bash
# 1. Install Node.js dependency (Three.js)
npm install

# 2. (Optional) Install Python validation & headless rendering packages
pip install -r requirements.txt

# 3. Verify environment readiness
python scripts/doctor.py

# 4. Generate a macro-ready 3D model
python scripts/generate.py --script examples/mechanical_gear/source.mjs --output output/my_gear --quality EXTREME_FIDELITY

# 5. Run objective close-up validation
python scripts/validate.py --model output/my_gear/model.glb --macro

# 6. Render multi-distance previews (1x, 2x, 4x, 8x macro + diagnostics)
python scripts/render.py --output output/my_gear --views perspective,closeup_2x,closeup_4x,macro_8x,grazing,normals,uv_checker,wireframe
```

## Agent Skill Installation

Install `code23d` into Claude Code, Antigravity, Codex, Gemini CLI, Cline, or Cursor:

```bash
python scripts/setup.py --agent claude-code --scope project
```

## Interactive v3.1 Showcase

Serve the repository locally and open `showcase/index.html` on localhost port `8000`:

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Inspect all 7 curated v3.1.0 models with `1x`/`2x`/`4x`/`8x` zoom and `Neutral PBR`, `Grazing Raking`, `Clay`, `Normals`, `UV Checker`, and `Wireframe` modes.

## Repository Structure

```text
code23d/
├── SKILL.md                  # Agent Skill definition & v3.1.0 workflow
├── README.md
├── LICENSE
├── SECURITY.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── package.json
├── package-lock.json
├── requirements.txt
├── .gitignore
├── assets/                   # Format matrix, material presets, quality rubric
├── scripts/                  # CLI tools, js_toolkit/ (Three.js), toolkit/ (Python)
├── references/               # 27 technical modelling, shading & close-up guides
├── knowledge/                # 11 domain-specific 3D modelling guides
├── templates/                # Starter templates (Three.js, spec, plan, CAD)
├── examples/                 # 9 v3.1/v3.0 reference Three.js model scripts
├── tests/                    # Unit & integration test suite
├── benchmarks/               # Close-up & competitive benchmark suites
└── showcase/                 # Interactive v3.1.0 WebGL showcase & 7 curated GLBs
```

## Testing

```bash
python -m unittest discover -s tests -v
```
