# 01 — Object Understanding & Structural Decomposition

## 1. When to Use This Guide
Apply this phase **before writing a single line of Three.js or Python geometry code**. Every 3D asset request—whether a single mechanical part, an ergonomic office chair, a branching tree, or a full architectural room—must first be decomposed into a machine-readable `specification.json` and a hierarchical part tree.

## 2. Why Structural Understanding Matters
Code-generated 3D models fail visually for one primary reason: **primitive stacking without functional anatomy**. When an agent writes `BoxGeometry` + `CylinderGeometry` without understanding how real objects transfer loads, connect across seams, or proportion sub-assemblies, the output reads as toy blocks.

In a Blender-independent workflow (`Three.js` primary, `numpy`/`trimesh`/`manifold3d` secondary), you are authoring a parametric CAD/procedural program. Every dimension must be expressed in **SI meters**, anchored to a **right-handed Y-up coordinate system** (the native glTF 2.0 and Three.js standard: `+X` right, `+Y` up, `+Z` front/toward viewer, ground plane at `y = 0.0`).

## 3. Mathematical Foundations of Proportion & Hierarchy
1. **Dimensional Anchoring**: Establish the primary bounding envelope $(W_x, H_y, D_z)$ in meters from real-world ergonomic, industrial, or architectural standards:
   - Human-scale reference: standing height $1.75\,\text{m}$, chair seat height $0.45\text{–}0.50\,\text{m}$, desk height $0.74\,\text{m}$, door height $2.05\text{–}2.10\,\text{m}$, room ceiling $2.60\text{–}2.80\,\text{m}$.
   - Handheld electronics: smartphone $0.075 \times 0.160 \times 0.0085\,\text{m}$.
2. **Relative Ratios**: Define sub-parts as fractions of parent dimensions so scaling one parameter keeps the whole object coherent:
   $$r_{\text{wheel}} = 0.12\,W_{\text{base}}, \quad h_{\text{backrest}} = 0.55\,H_{\text{total}}$$
3. **Scene Graph Transform Tree**: Group rigid sub-assemblies inside `THREE.Group` nodes positioned at their **functional pivot** (e.g., hinge axis, shoulder joint, wheel axle, gear shaft center), not at the world origin.

## 4. Implementation Details & Working Example
Express the structural blueprint in `specification.json` and mirror its hierarchy directly in `source.mjs`:

```javascript
// Parametric blueprint constants (SI meters, Y-up, +Z front)
const SPEC = {
  totalWidth: 0.66,
  totalHeight: 1.25,
  seatHeight: 0.48,
  seatDepth: 0.48,
  baseRadius: 0.33,
  armrestHeight: 0.22, // relative to seat top
  seed: 42,
};

export function buildScene(THREE, helpers) {
  const root = new THREE.Group();
  root.name = "OfficeChair_Root";

  // Hierarchical sub-assemblies positioned at functional pivots
  const baseGroup = new THREE.Group();
  baseGroup.name = "FiveStarBase_Assembly";
  const seatGroup = new THREE.Group();
  seatGroup.name = "SeatAndMechanism_Assembly";
  seatGroup.position.y = SPEC.seatHeight;

  const backGroup = new THREE.Group();
  backGroup.name = "Backrest_Assembly";
  backGroup.position.set(0, 0.02, -SPEC.seatDepth * 0.44);
  seatGroup.add(backGroup);

  root.add(baseGroup, seatGroup);
  // ... construct sub-parts using createLoft, createBeveledExtrusion, createCurveSweep ...
  helpers.groundObject(root, 0);
  return { root, meta: { name: "modern_office_chair", seed: SPEC.seed } };
}
```

## 5. Parameter Selection
- **Target Usage Profile**:
  - `realtime_game`: 500–15,000 tris, baked PBR textures, simplified secondary fasteners.
  - `hero_product` / `visualization`: 8,000–80,000 tris, beveled silhouettes, multi-layer PBR maps.
  - `mechanical_cad` / `3d_print`: watertight manifold geometry (`manifold3d` or verified closed meshes), exact tolerances, millimeter-accurate dimensions.
- **Deterministic Seeding**: Pass a fixed integer `seed` (default `42`) into `helpers.seededRandom(seed)` so repeated runs produce byte-consistent geometry.

## 6. Quality Improvement Methods
- **Three-Tier Detail Hierarchy**:
  1. *Primary silhouette* (70% of visual read): overall envelope, curved profiles, posture/stance.
  2. *Secondary forms* (25%): bevels, joints, flanges, armrests, bezels, brackets, ribs.
  3. *Tertiary accents* (5%): bolts, screws, seam grooves, vents, camera lenses, stitching.
- **Contact Verification**: Compute mating coordinates algebraically (`legTopY = seatBottomY - overlap`) rather than hardcoding magic floats.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Floating or detached parts | Independent hardcoded Y offsets | Derive child Y from parent height + explicit `0.002 m` overlap |
| Wrong scale (100x too large/small) | Mixing millimeters and meters | Standardize all constants to meters; run `scripts/validate.py --spec` |
| Backwards orientation | Confusing Blender Z-up (`-Y` front) with glTF Y-up (`+Z` front) | Face hero front toward `+Z`, up toward `+Y`, ground at `y = 0` |
| Flat, lifeless silhouette | Using unrounded `BoxGeometry` | Replace boxes with `createRoundedBox`, `createBeveledExtrusion`, or `createLoft` |

## 8. Acceptance Criteria
- `specification.json` defines target `dimensions_m`, `usage`, `mandatory_components`, `materials_required`, and `poly_budget_tris`.
- Every mandatory component exists as a named `THREE.Group` or `THREE.Mesh` in the scene graph.
- World-space bounding box matches `specification.json` within tolerance and rests cleanly on `y = 0.0` (`|bbox_min.y| <= 0.005 m`).
