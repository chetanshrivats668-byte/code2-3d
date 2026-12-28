# 17 — Usage-Aware Geometry Validation (Blender-Free)

## 1. When to Use This Guide
Run `scripts/validate.py` and `scripts/inspect_model.py` on **every exported 3D file** (`.glb`, `.gltf`, `.obj`, `.stl`, `.ply`) before marking a generation task complete.

## 2. Why Pure-Python Binary Validation Beats App-Dependent Checks
Waiting for a desktop 3D application to open a file just to check triangle counts or bounding boxes is slow and brittle. `scripts/toolkit/validation.py` parses glTF 2.0 binary `.glb` headers, JSON chunks, node transform hierarchies, accessors, materials, textures, images, and animations—plus `.gltf`, `.obj`, binary/ASCII `.stl`, and `.ply`—directly in pure Python in milliseconds.

## 3. Mathematical Foundations of World-Space glTF Validation
A common validation bug is reading raw local `accessor.min`/`accessor.max` without applying the glTF scene node hierarchy. `code23d`'s `inspect_glb()` traverses every scene root node recursively:
$$\mathbf{M}_{\text{world}}(n) = \mathbf{M}_{\text{world}}(\text{parent}) \cdot \mathbf{T}(t_x, t_y, t_z)\,\mathbf{R}(q_x, q_y, q_z, q_w)\,\mathbf{S}(s_x, s_y, s_z)$$
Transforming all 8 local AABB corners of each mesh by $\mathbf{M}_{\text{world}}$ produces the exact **world-space bounding box** `[bbox_min, bbox_max]` and true metric `dimensions_m`, catching grounding drift (`|bbox_min[1]| > 0.01 m`) and scale mismatches accurately.

## 4. Standard Validation Checks (`validate_metrics`)
1. **`non_empty_geometry`**: `triangle_count >= min_triangles` and `vertex_count >= 4`.
2. **`triangle_budget`**: `triangle_count <= poly_budget_tris` (from `specification.json` or default `250,000`).
3. **`nonzero_dimensions`**: All 3 axes have finite positive extent (no collapsed 2D pancakes or zero-scale nodes).
4. **`reasonable_scale`**: Max dimension falls within realistic meter bounds (`0.005 m` to `500 m`).
5. **`grounded_at_zero`**: World-space `bbox_min[1]` sits cleanly near `y = 0.0` (Y-up glTF convention).
6. **`has_materials`**: For `.glb`/`.gltf`, `material_count >= 1`.
7. **`spec_scale_match`**: When `--spec specification.json` is supplied, compares actual `max(dimensions_m)` against target spec envelope within tolerance.

## 5. Implementation Details & Working Example
```bash
# Inspect any GLB, glTF, OBJ, STL, or PLY file (zero Blender required)
python scripts/inspect_model.py output/mechanical_gear/model.glb

# Validate against specification.json and write validation-report.json
python scripts/validate.py output/mechanical_gear/model.glb \
  --spec examples/mechanical_gear/specification.json \
  --output output/mechanical_gear/validation-report.json
```

For `mechanical_cad` / `3d_print` usage profiles where strict watertightness is required, optional `trimesh` (`mesh.is_watertight`, `mesh.is_winding_consistent`) or `manifold3d` checks can be layered on top of `validation.py`.

## 6. Parameter Selection
- **Spec Scale Tolerance**: Default ratio bounds allow minor styling variation while catching 2x–10x unit errors (e.g., cm vs. m) or mismatched specifications.
- **Usage-Aware Budgets**: Pass `--max-triangles 15000` for `realtime_game` assets or `--max-triangles 100000` for detailed hero assemblies.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| `spec_scale_match` fails | Model dimensions diverged from `specification.json` | Rescale `PARAMS` in `source.mjs` or update `specification.json` to match intended assembly |
| `grounded_at_zero` fails | Forgot `helpers.groundObject(root, 0)` | Add `helpers.groundObject(root, 0)` after assembling all sub-parts |
| `has_materials` fails | Exporting raw geometry without `MeshStandardMaterial` | Assign `helpers.createMaterial(...)` to every mesh |

## 8. Acceptance Criteria
- `validation-report.json` reports `"passed": true` and `"score": 100.0`.
- World-space `bbox_min[1]` is `0.0000` (within `±0.005 m`) for all grounded assets.
- All checks execute without Blender in `< 0.5 s`.
