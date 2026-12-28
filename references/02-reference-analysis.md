# 02 — Reference Analysis & Silhouette Decomposition

## 1. When to Use This Guide
Use this guide whenever translating a real-world object, concept description, or user-provided reference image into parametric Three.js or Python geometry rules.

## 2. Why Reference Analysis Works
Human perception identifies objects first by **outer silhouette**, second by **internal proportional breaks (negative space)**, and third by **surface material response**. Translating reference anatomy into explicit cross-sections, curve control points, and material zones prevents generic approximations.

## 3. Mathematical Foundations
- **Aspect-Ratio Extraction**: From any front/side/top orthographic reference, normalize width $W$, height $H$, and depth $D$ against the dominant axis $L = \max(W, H, D)$:
  $$\hat{w} = \frac{W}{L}, \quad \hat{h} = \frac{H}{L}, \quad \hat{d} = \frac{D}{L}$$
- **Profile Sampling (2D Curves)**: Represent curved silhouettes (car fenders, chair backrests, fuselage chines, bottles) using cubic Bézier or Catmull-Rom splines sampled at $N$ points:
  $$P(t) = (1-t)^3 P_0 + 3(1-t)^2 t P_1 + 3(1-t)t^2 P_2 + t^3 P_3, \quad t \in [0, 1]$$
- **Negative Space & Clearance Ratios**: Measure gaps (wheel-well clearance, chair armrest clearance, gear backlash, window-to-wall ratio) explicitly as fractions of adjacent solids.

## 4. Implementation Details & Working Example
Encode orthographic profile measurements directly into reusable 2D `THREE.Shape` and 3D `THREE.CatmullRomCurve3` arrays:

```javascript
// Translating a side-profile silhouette of an ergonomic chair spine into a 3D sweep
const spinePoints = [
  new THREE.Vector3(0, 0.00,  0.02),  // under-seat attachment
  new THREE.Vector3(0, 0.06, -0.18),  // rear bend
  new THREE.Vector3(0, 0.24, -0.26),  // lumbar curve forward
  new THREE.Vector3(0, 0.48, -0.23),  // thoracic support
  new THREE.Vector3(0, 0.72, -0.27),  // headrest neck
];

const spineCurve = new THREE.CatmullRomCurve3(spinePoints, false, "catmullrom", 0.4);
const spineGeo = helpers.createCurveSweep(spineCurve, {
  radius: 0.022,
  tubularSegments: 48,
  radialSegments: 16,
  taper: (t) => 1.0 - 0.35 * t, // wider at base, sleeker at top
});
```

For rotational references (vases, chess pieces, rocket nozzles, wheels, lamp shades), trace the half-profile $(r_i, y_i)$ in the $+X/+Y$ plane and pass it to `helpers.createLathe(profilePoints, segments)`.

## 5. Parameter Selection
- **Spline Tension**: `0.3–0.5` for organic/ergonomic contours; `0.0–0.2` for taut automotive or aerospace lines.
- **Profile Resolution**: 24–48 curve samples for primary silhouettes; 12–16 for secondary tubes or cables.
- **Symmetry Exploitation**: Build left/right mirrored parts with a `for (const side of [-1, 1])` loop, inverting only the lateral coordinate `x * side` (avoid negative scale on meshes when possible, or recompute normals if mirrored).

## 6. Quality Improvement Methods
- **Multi-Angle Silhouette Check**: After rendering via `scripts/render.py`, inspect `front.png`, `side_right.png`, `top.png`, and `perspective.png`. If the silhouette looks blocky from `side_right.png` even when `front.png` looks good, add depth curvature (crown/camber) to flat panels.
- **Chamfer & Fillet Budget**: Real manufactured objects never have razor-sharp 90° edges; add `0.001–0.008 m` bevels so specular highlights catch every seam.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| "Cardboard cutout" profile | Extruding a 2D shape with flat caps and no side taper | Replace flat extrusion with `createLoft` across 3–5 scaled cross-sections |
| Pinched spline corners | Too few control points around tight bends | Insert flanking control points before and after sharp turns |
| Inverted winding on mirrored mesh | Setting `mesh.scale.x = -1` without flipping winding | Mirror vertex coordinates parametrically or duplicate with positive scale |

## 8. Acceptance Criteria
- Primary silhouette is immediately recognizable from front, side, top, and 3/4 perspective views.
- Proportions between major sub-assemblies match real-world reference ratios within $\pm 10\%$.
- Every flat surface exhibits deliberate thickness, edge beveling, or surface camber.
