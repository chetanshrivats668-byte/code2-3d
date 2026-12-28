# 03 — Geometry Planning & Engine Selection

## 1. When to Use This Guide
Consult this guide after creating `specification.json` to choose the optimal geometry engine (`Three.js` vs. Python `numpy`/`trimesh`/`manifold3d`) and map each component to a specific mathematical construction primitive.

## 2. Why Planning Geometry Before Coding Works
Different 3D forms demand different mathematical representations:
- **Scene-graph assemblies, PBR materials, textures, animations, and interactive web delivery** belong in **Three.js (Node.js)** via `scripts/js_toolkit/`.
- **Exact solid-modeling booleans, watertight 3D-printing meshes, and scientific/terrain grids** benefit from **Python (`scripts/toolkit/pymesh.py` + optional `manifold3d`/`trimesh`/`scipy`)**.
- **Three.js (Node.js)** is the primary 3D generation engine, with optional Python `numpy`/`trimesh`/`manifold3d` support and zero Blender dependency.

## 3. Technique Selection Matrix
| Geometric Feature | Primary Three.js Helper (`js_toolkit/geometry.mjs`) | Python Alternative (`toolkit/pymesh.py`) |
|---|---|---|
| Enclosures, cushions, furniture panels | `createRoundedBox(w, h, d, r, segs)` | Subdivided/rounded numpy grid |
| Custom 2D profiles with chamfers | `createBeveledExtrusion(shape, opts)` | Extruded polygon prism |
| Bodies of revolution (shafts, vases, rims) | `createLathe(points, segs)` | `build_lathe_mesh(profile, segs)` |
| Multi-section hulls, fuselages, backrests | `createLoft(rings, closed)` | `build_loft_mesh(rings)` |
| Tubes, hoses, frames, armrests, rails | `createCurveSweep(curve, opts)` | Frenet-frame sweep in numpy |
| Mathematical shells, wings, domes | `createParametricSurface(fn, uSegs, vSegs)` | Vectorized numpy $(u,v)$ meshgrid |
| Cutouts, keyways, recesses, windows | `booleanCSG(geoA, geoB, op)` | `manifold3d` exact CSG boolean |
| Mechanical involute gears | `createInvoluteGear(opts)` | Analytical involute profile extrusion |
| Organic trunks & canopies | `createBranchingTree(opts)` | Recursive L-system cylinders |
| Terrain, rocks, sculpted noise | `createProceduralTerrain`, `displaceWithNoise` | Perlin/fBm heightfield in numpy |
| Repeated fasteners, tiles, foliage | `createInstancedMeshes` or shared `BufferGeometry` | Batched vertex/face concatenation |

## 4. Implementation Details & Working Example
Plan each component's construction method, material slot, and triangle budget before coding:

```javascript
// Example: Mixing lofting, beveled extrusion, lathe, and CSG in one cohesive model
const fuselage = helpers.createLoft(hullCrossSections, { closedEnds: true });
const wingShape = new THREE.Shape()
  .moveTo(0, 0).lineTo(2.4, -0.8).lineTo(2.5, -1.2).lineTo(0, -1.5).closePath();
const wing = helpers.createBeveledExtrusion(wingShape, {
  depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3
});
const thrusterNozzle = helpers.createLathe([
  [0.22, 0.0], [0.26, 0.12], [0.18, 0.28], [0.24, 0.42], [0.20, 0.42], [0.15, 0.25]
], 32);
```

## 5. Parameter Selection & Triangle Budgeting
Allocate triangle counts intentionally across tiers so the model stays well within `poly_budget_tris`:
- **Hero curved surfaces** (hull, torso, backrest, wheel rims): 50–60% of budget (`radialSegments: 24–48`).
- **Secondary structural parts** (brackets, frames, legs): 25–35% (`radialSegments: 12–20`).
- **Small fasteners & micro-details** (bolts, rivets, pins): 10–15% (`radialSegments: 6–10`).

## 6. Quality Improvement Methods
- **Reuse Geometries & Materials**: Create one `BufferGeometry` and one `MeshStandardMaterial` per repeated fastener or slat and attach to multiple `THREE.Mesh` instances; `GLTFExporter` automatically deduplicates shared meshes/materials in the `.glb` buffer.
- **Pre-Bake UV Coordinates**: Call `helpers.generateBoxUVs(geometry, scale)` on custom lofted, CSG, or parametric geometries that lack explicit UVs so wood grain, brushed metal, and normal maps render without stretching.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Bloated `.glb` (>20 MB) | Excessive `segments: 128` on tiny cylinders or uncompressed huge textures | Cap small-part segments at 12–16; use `256x256` or `512x512` procedural textures |
| Z-fighting / flickering faces | Two coplanar surfaces sharing the exact same coordinate | Offset overlapping plates by `>= 0.001 m` or merge with `booleanCSG` |
| Missing faces on custom mesh | Inconsistent triangle winding order | Verify outward normals (`cross(v1-v0, v2-v0) · outward > 0`) and call `computeVertexNormals()` |

## 8. Acceptance Criteria
- Every major component uses an appropriate advanced geometry builder (not raw stacked boxes/cylinders).
- Triangle count is within `specification.json`'s `poly_budget_tris`.
- All custom meshes have valid `position`, `normal`, and `uv` attributes before export.
