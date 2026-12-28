# 07 — Parametric Modelling & Mechanical CAD

## 1. When to Use This Guide
Use parametric modelling when exact dimensional relationships, engineering tolerances, mechanical clearances, or user-configurable sizing are required: gears, brackets, enclosures, furniture systems, architectural modules, and 3D-printable parts.

## 2. Why Parametric Design Works
In parametric code, every coordinate is a **derived equation** of a compact `PARAMS` object rather than a hardcoded constant. Updating `PARAMS.teeth` or `PARAMS.width` automatically recalculates pitch diameters, shaft center distances, bolt-circle radii, and bearing clearances without breaking alignment.

## 3. Mathematical Foundations
- **Meshed Spur Gear Kinematics**:
  - Module $m$ (meters per tooth), tooth counts $Z_1, Z_2$:
  - Pitch radii: $r_{p1} = \frac{m Z_1}{2}, \quad r_{p2} = \frac{m Z_2}{2}$
  - Center distance: $C = r_{p1} + r_{p2} = \frac{m(Z_1 + Z_2)}{2}$
  - Addendum $a = m$, dedendum $d = 1.25 m$, tip radius $r_a = r_p + m$, root radius $r_f = r_p - 1.25 m$.
  - Anti-interference phase offset on gear 2: $\Delta\theta_2 = \frac{\pi}{Z_2}$ (plus half-tooth if $Z_1$ is even).
- **Bolt-Circle Pattern**: Place $N$ fasteners at radius $R_b$:
  $$x_i = R_b \cos\!\left(\frac{2\pi i}{N} + \phi_0\right), \quad z_i = R_b \sin\!\left(\frac{2\pi i}{N} + \phi_0\right)$$
- **Clearance Fits**: Add `0.0003–0.001 m` (0.3–1.0 mm) radial clearance between moving shafts and bores for mechanical realism and 3D printability.

## 4. Implementation Details & Working Example
Parametric Python + `manifold3d` / `pymesh.py` or Three.js `source.mjs`:

```javascript
const PARAMS = {
  module: 0.008,
  zDrive: 24,
  zPinion: 14,
  faceWidth: 0.032,
  shaftRadius: 0.018,
  baseHeight: 0.026,
  shaftCenterY: 0.168,
};

const rPitch1 = (PARAMS.module * PARAMS.zDrive) / 2;
const rPitch2 = (PARAMS.module * PARAMS.zPinion) / 2;
const centerDist = rPitch1 + rPitch2; // Exact meshing distance

const x1 = -centerDist * 0.42;
const x2 = x1 + centerDist;

const driveGear = new THREE.Mesh(
  helpers.createInvoluteGear({
    teeth: PARAMS.zDrive,
    module: PARAMS.module,
    thickness: PARAMS.faceWidth,
    boreRadius: PARAMS.shaftRadius,
  }),
  steelMat
);
driveGear.position.set(x1, PARAMS.shaftCenterY, 0);

const pinionGear = new THREE.Mesh(
  helpers.createInvoluteGear({
    teeth: PARAMS.zPinion,
    module: PARAMS.module,
    thickness: PARAMS.faceWidth,
    boreRadius: PARAMS.shaftRadius * 0.8,
  }),
  brassMat
);
pinionGear.position.set(x2, PARAMS.shaftCenterY, 0);
pinionGear.rotation.z = Math.PI / PARAMS.zPinion; // Exact mesh phase
```

When strict watertightness for 3D printing (`.stl`) is needed, use `scripts/toolkit/pymesh.py` with `manifold3d` (`Manifold.cylinder`, `Manifold.cube`, `-` / `+` / `^` exact booleans) and export binary STL directly.

## 5. Parameter Selection
- **Unit System**: Always meters in glTF/Three.js (`1 mm = 0.001 m`). For STL slicers expecting millimeters, scale by `1000` only at STL export time or document units explicitly.
- **Wall Thickness**: For 3D-printable parts, maintain minimum wall thickness `>= 0.002 m` (2 mm).

## 6. Quality Improvement Methods
- **Explicit Assertions**: Add runtime checks in `source.mjs` (`if (boreRadius >= rootRadius * 0.7) throw new Error(...)`) so invalid parameter combinations fail loudly rather than producing broken geometry.
- **Chamfered Bores & Keyways**: Add a small recessed keyway slot and shoulder collar around every shaft bore for authentic mechanical detail.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Interpenetrating gear teeth | Wrong center distance or missing phase rotation | Enforce $C = \frac{m(Z_1 + Z_2)}{2}$ and rotate pinion by $\frac{\pi}{Z_2}$ |
| Non-manifold STL rejected by slicer | Open caps or coplanar boolean seams | Use `manifold3d` in Python or verify closed watertight winding in `pymesh.py` |
| Unaligned bolt holes | Hardcoded coordinates instead of shared `PARAMS` | Derive all flange and fastener positions from one `boltCircleRadius` constant |

## 8. Acceptance Criteria
- Changing top-level `PARAMS` regenerates a valid, non-intersecting assembly.
- All mating parts align to within `<= 0.001 m` of their analytical contact coordinates.
- Exported `.glb` and `.stl` pass `scripts/validate.py` with zero geometry errors.
