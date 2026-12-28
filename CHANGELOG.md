# Changelog

## [3.1.0] - 2026-12-28
### Added (Close-Up & Macro Fidelity Upgrade)
- Added `scripts/js_toolkit/closeup_geometry.mjs` with chordal-deviation tessellation (`computeChordalSegments`), macro bevel & radial smoothness helpers (`computeMacroBevelSegments`, `computeMacroRadialSegments`), non-uniform scale baking (`bakeNonUniformScale`), variable-radius fillets (`createVariableRadiusFillet`), recessed panels (`createRecessedPanel`), face-weighted vertex normals (`computeWeightedNormals`), consistent tangent-space frames (`ensureConsistentTangents`), and winding verification (`verifyAndFixWinding`).
- Added `scripts/js_toolkit/uv_and_texel.mjs` with seam-aware cylindrical/spherical UVs, planar/box-triplanar UVs, texel density planning (`planTexelDensity`), and UV quality auditing (`measureUVQuality`).
- Added Khronos PBR Next microstructure materials in `scripts/js_toolkit/materials.mjs` (`KHR_materials_anisotropy`, `KHR_materials_clearcoat`, `KHR_materials_sheen`, `KHR_materials_transmission`, `KHR_materials_iridescence`, `KHR_materials_specular`, `KHR_materials_ior`) with strict sRGB/NoColorSpace separation and anisotropic filtering.
- Added `scripts/toolkit/macro_validation.py` (`validate.py --macro`) for objective close-up auditing (curved-edge dihedral faceting, non-unit normals, UV stretch, texel density, glTF PBR extensions) with zero fabricated artistic scores.
- Added `references/27-closeup-fidelity-uv-texel-and-shading.md` and `EXTREME_FIDELITY` quality profile.
- Curated 7 macro-validated v3.1.0 models in `showcase/models/` with a streamlined interactive showcase (`showcase/index.html`) supporting `1x`/`2x`/`4x`/`8x` zoom and `Neutral PBR`, `Grazing`, `Clay`, `Normals`, `UV Checker`, and `Wireframe` inspection modes.

### Removed (Repository Cleanup)
- Removed all legacy Blender (`bpy`) scripts, templates, tests, and CLI backends — `code23d` is now 100% Blender-free.
- Removed superseded v1.0, v2.0, v2.2, and v3.0 output artifacts, duplicate loose texture dumps, and obsolete comparison runners; consolidated active examples under `examples/`.

## [3.0.0] - 2026-12-28
### Added (Extreme Fidelity Geometry & Sculpting)
- Added `sdf.mjs` (SDF primitives, smooth booleans, Marching Cubes, QEF Dual Contouring), `subdivision.mjs` (Catmull-Clark, rational NURBS, curvature-aware adaptive tessellation), `sculpt.mjs` (procedural brushes, creases, muscle ridges, fabric wrinkles, displacement), and `surfaces.mjs` (superquadrics, Bezier/B-spline patches, lofting).
- Added references `20` through `26` covering artistic craftsmanship, SDF/NURBS/subdivision, procedural sculpting, and competitive benchmarking.

## [2.0.0] - 2026-12-27
### Changed (Blender-Independent Architecture)
- Made **Three.js (Node.js)** the primary 3D generation engine (`scripts/js_toolkit/`), removing any requirement to install Blender or desktop 3D software.
- Added pure-JS procedural geometry toolkit (`geometry.mjs`) supporting custom meshes, beveled extrusions, lathe, curve sweeps, lofting, parametric surfaces, BSP CSG booleans, surface deformation, subdivision, FBM noise, terrain, recursive branching trees, and involute gears.
- Added programmatic PBR material & texture generator (`materials.mjs`) with pure-JS PNG encoding and Node.js `GLTFExporter` shims (`exporter.mjs`) for native `.glb`, `.gltf`, `.obj`, `.stl`, and `.ply` export.
- Added interactive browser `viewer.html` (`viewer_builder.mjs`) and automated headless Playwright multi-angle screenshot renderer (`scripts/render.py`) with automatic Chrome/Edge/Chromium detection and SwiftShader software WebGL fallback.
- Added Blender-free Python mesh toolkit (`scripts/toolkit/pymesh.py`) backed by `numpy` with automatic `trimesh`/`manifold3d`/`scipy` acceleration when installed.
- Updated `scripts/doctor.py`, `scripts/generate.py`, `scripts/validate.py`, `scripts/inspect_model.py`, `scripts/export.py`, `scripts/optimize.py`, `scripts/setup.py`, and `benchmarks/run_benchmarks.py` to operate completely without Blender.
- Kept Blender strictly as an optional legacy backend (`--engine blender`).
- Built, exported, validated, and rendered 8 complete real-world benchmark models without Blender.
- Rewrote all 19 technical references (`references/01-*.md` to `19-*.md`) for Three.js/JS and Python workflows.

## [1.0.0] - 2026-12-26
### Added
- Initial release of `code23d` skill architecture, 19 references, 11 category guides, CLI tools, and Blender-based baseline.
