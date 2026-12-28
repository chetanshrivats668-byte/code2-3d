# 16 — Geometry, Material & File-Size Optimization

## 1. When to Use This Guide
Use this guide when an exported `.glb` exceeds target triangle budgets, draw-call counts, or file-size limits—especially for real-time web viewers, mobile AR, or game engines.

## 2. Why Proactive Optimization in Code Beats Blind Post-Decimation
Post-hoc triangle decimation often destroys beveled chamfers, breaks UV seams, and creates uneven shading on hard-surface models. Because `code23d` builds models parametrically in Three.js or Python, the cleanest optimization is **right-sizing segment counts, sharing materials/geometries, instancing repeated sub-parts, and budgeting texture sizes** directly in `source.mjs`—supplemented by `scripts/optimize.py` for vertex welding and buffer cleanup.

## 3. Mathematical Foundations & Cost Budgets
- **GLB File Size Breakdown**:
  $$\text{Size}_{\text{GLB}} \approx \underbrace{32\,V + 12\,F}_{\text{geometry buffers}} + \sum_{k} \text{PNG}(W_k \times H_k)$$
  A `256x256` procedural PNG averages `15–60 KB`; a `2048x2048` texture can exceed `2–4 MB`. Texture resolution usually dominates `.glb` size far more than triangle count.
- **Target Budgets by Use Case**:
  - `realtime_game` / `web_ar`: `<= 15,000 tris`, `<= 15 draw calls`, `<= 3 MB GLB`, `256–512 px` textures.
  - `hero_product` / `visualization`: `<= 60,000 tris`, `<= 60 meshes`, `<= 8 MB GLB`, `512 px` textures.
  - `mechanical_cad` / `3d_print`: exact geometric tolerance prioritized over triangle count.

## 4. Implementation Details & Working Example
1. **Material & Geometry Deduplication in `source.mjs`**:
```javascript
// GOOD: Share one BufferGeometry and one Material across 24 bolts
const boltGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.014, 6);
const boltMat = helpers.createMaterial("chrome");
const matrices = boltPositions.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(x, y, z));
const bolts = helpers.createInstancedMeshes(boltGeo, boltMat, matrices);
```
2. **Vertex Welding & Cleanup via `scripts/optimize.py`**:
```bash
python scripts/optimize.py output/modern_office_chair/model.glb --output output/modern_office_chair/model_opt.glb --weld-tolerance 1e-4
```
`scripts/optimize.py` inspects triangle/vertex/material counts, optionally welds duplicate vertices or decimates via `trimesh` when installed, and reports exact before/after byte savings without requiring Blender.

## 5. Parameter Selection
- **Small Parts (`< 0.03 m`)**: `6–12` radial segments (hex bolts = `6`, cables = `8`, pins = `10`).
- **Hero Curves**: `24–36` radial segments; `bevelSegments: 2–3` instead of `8`.
- **Procedural Textures**: `256x256` default; increase to `512x512` only for large hero surfaces or text/UI screens.

## 6. Quality Improvement Methods
- **Merge Static Same-Material Sub-Meshes**: When dozens of static architectural stones or planks share one material and never animate independently, merge them or use `THREE.InstancedMesh` to slash draw calls.
- **Inspect Wireframe View**: Check `previews/wireframe.png` to spot hidden density hotspots (e.g., a tiny 1 cm screw consuming 4,000 triangles).

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| 10+ MB `.glb` for a simple chair | Generating a new `createMaterial("wood")` inside a loop (creating 20 duplicate textures) | Create each material **once** outside loops and reuse the reference |
| Sluggish browser FPS | Hundreds of unshared small meshes | Use `helpers.createInstancedMeshes()` or share `BufferGeometry` |
| Faceted silhouettes after over-optimizing | Dropping hero curve segments below `12` | Keep hero silhouettes at `24–32` segments; trim hidden/tiny parts first |

## 8. Acceptance Criteria
- Exported `model.glb` is within target `poly_budget_tris` and reasonably sized (`< 5 MB` for standard hero assets).
- No duplicate identical textures or materials created inside loops.
- `wireframe.png` shows balanced polygon density proportional to visual importance.
