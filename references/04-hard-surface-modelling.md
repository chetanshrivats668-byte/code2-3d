# 04 — Hard-Surface Modelling (Three.js & Python)

## 1. When to Use This Guide
Use this guide for manufactured, architectural, robotic, vehicular, electronic, and mechanical assets—anything with crisp bevels, machined chamfers, panel seams, cylindrical housings, extrusions, and precision cutouts.

## 2. Why Hard-Surface Techniques Work
Real manufactured parts catch light along **beveled edges** and **panel breaks**. A raw `BoxGeometry` has 90° mathematical corners that produce zero specular highlight transition; a `createRoundedBox` or `createBeveledExtrusion` distributes surface normals across a 2–5 segment fillet, immediately signaling machined aluminum, injection-molded polymer, or painted armor.

## 3. Mathematical Foundations
- **Superellipse / Rounded Box Fillet**: Replacing sharp corners with circular arcs of radius $r$ ensures $G^1$ tangent continuity across edge transitions while keeping flat interior faces strictly planar.
- **Involute Gear Tooth Profile**: A true spur gear tooth flank follows the involute of the base circle $r_b = r_p \cos\alpha$ (standard pressure angle $\alpha = 20^\circ$, pitch radius $r_p = \frac{m Z}{2}$):
  $$x(\theta) = r_b (\cos\theta + \theta\sin\theta), \quad y(\theta) = r_b (\sin\theta - \theta\cos\theta)$$
- **BSP Constructive Solid Geometry (CSG)**: Any polyhedron can be partitioned by splitting triangles against a Binary Space Partitioning tree; Boolean operations (`union`, `subtract`, `intersect`) combine half-space classifications (`FRONT`, `BACK`, `COPLANAR`).

## 4. Implementation Details & Working Example
Combining `createRoundedBox`, `createBeveledExtrusion`, `createLathe`, and `booleanCSG` in Three.js:

```javascript
// 1. Machined housing with recessed screen pocket via CSG subtraction
const bodyGeo = helpers.createRoundedBox(0.076, 0.160, 0.0082, 0.009, 4);
const cameraIsland = helpers.createRoundedBox(0.032, 0.034, 0.003, 0.005, 3);

// 2. Involute mechanical spur gear (exact tooth geometry)
const driveGearGeo = helpers.createInvoluteGear({
  teeth: 24,
  module: 0.008,       // pitch diameter = 0.192 m
  thickness: 0.028,
  pressureAngleDeg: 20,
  boreRadius: 0.020,
  bevel: 0.002,
});

// 3. CSG boolean subtraction for a slotted bracket
const blockA = new THREE.BoxGeometry(0.12, 0.06, 0.04);
const holeB = new THREE.CylinderGeometry(0.015, 0.015, 0.08, 24);
holeB.rotateX(Math.PI / 2);
const bracketGeo = helpers.booleanCSG(blockA, holeB, "subtract");
helpers.generateBoxUVs(bracketGeo, 4.0);
```

For CAD-grade watertight booleans in Python when `manifold3d` is installed, use `scripts/toolkit/pymesh.py` to execute exact manifold CSG and export directly to `.glb` or `.stl`.

## 5. Parameter Selection
- **Bevel Radius**: `1–3%` of the shortest part dimension (e.g., `0.002–0.005 m` on electronics/gears, `0.008–0.020 m` on furniture/robots).
- **Bevel Segments**: `2–3` for small parts; `4–5` for hero curved housings.
- **Cylinder / Lathe Radial Segments**: `24–36` for hero cylindrical housings; `12–16` for bolts and pipes; `6` for hex-head fasteners.

## 6. Quality Improvement Methods
- **Panel Seams & Recesses**: Break large flat surfaces with `0.002 m` recessed dark trim strips or slightly inset sub-panels.
- **Fastener Accents**: Place hexagonal bolts or socket cap screws symmetrically around flanges and bearing caps—they anchor visual scale instantly.
- **Crease Control**: Keep hard flat surfaces separated from curved fillets by using explicit beveled geometry rather than over-smoothing a low-poly box.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Bloated / bulbous shading on flat faces | Calling `computeVertexNormals()` across shared sharp 90° edges | Use `createRoundedBox` / `createBeveledExtrusion` or split vertices at hard creases (`toNonIndexed()` for flat-faceted parts) |
| CSG artifacts / missing triangles | Coplanar faces between `geoA` and `geoB` | Extend the cutting solid `geoB` by `0.002–0.005 m` past both sides of `geoA` |
| Overlapping gear teeth | Center distance not equal to $\frac{m(Z_1 + Z_2)}{2}$ | Compute exact center distance and phase-offset the pinion by $\frac{\pi}{Z_2}$ |

## 8. Acceptance Criteria
- All primary hard-surface silhouettes have visible edge bevels or fillets.
- No coplanar z-fighting between overlapping armor plates, bezels, or trims.
- Mechanical assemblies align mathematically on shared axes and center distances.
