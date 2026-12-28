# 21 — Advanced Surfaces: SDFs, Superquadrics & Spline Patches

## 1. When to Use This Guide
Use this guide when standard extrusions, lathes, and rounded boxes are insufficient to achieve continuous curved silhouettes, seamless organic-industrial blends, or Class-A-style fairings. **Do not force complex implicit or spline math onto simple parts** (a hex bolt or flat bracket is cleaner and crisper as a cylinder or filleted extrusion).

## 2. Technique Selection: Right Tool for the Right Form

| Surface Method (`js_toolkit/`) | Best Visual Use Cases | Avoid Using On |
|---|---|---|
| **SDF + `opSmoothUnion` / `opSmoothSubtract` + `extractSDFMesh`** (`sdf.mjs`) | Seamless cast housings, sculpted robot collarbones/torsos, blended intakes/nacelles, organic-to-mechanical transitions | Razor-sharp mechanical gears, thin sheet metal, tiny fasteners |
| **Superquadrics (`createSuperquadric`)** (`surfaces.mjs`) | Ergonomic chair cushions, headrests, sculpted armor plates, rounded electronics, curved helmets, pillows | Flat architectural walls or angular brackets |
| **Bézier / B-Spline Patches (`createBezierSurface`, `createBSplineSurface`)** (`surfaces.mjs`) | Motorcycle fairings, spacecraft fuselage cowls, sculpted chair backrests, curved fenders, aerodynamic canopies | Closed solid blocks that are simpler as `createRoundedBox` |
| **Variable Cross-Section Loft (`createVariableLoft`)** (`surfaces.mjs`) | Fuselages transitioning from nose cone to cockpit to twin-engine tail, tapered sculpted limbs, ergonomic handles | Constant-section pipes (use `createCurveSweep`) |
| **Filleted 2D Profiles (`createFilletedProfile`)** (`surfaces.mjs`) | Custom structural ribs, swingarms, brackets, armrests, window frames with tangent-continuous corners | Freeform 3D doubly-curved shells |

## 3. Mathematical Foundations & Working Examples

### A. Signed Distance Fields & Smooth Blending (`scripts/js_toolkit/sdf.mjs`)
Polynomial smooth union blends two implicit solids $d_1, d_2$ with blend radius $k$:
$$h = \frac{\max(k - |d_1 - d_2|,\, 0)}{k}, \qquad d_1 \cup_k d_2 = \min(d_1, d_2) - \frac{1}{4} h^2 k$$
`extractSDFMesh` uses **Surface Nets** dual-grid extraction + one Newton projection step back onto $f(\mathbf{p}) = 0$ + analytical central-difference gradient normals $\nabla f(\mathbf{p})$ for silky, artifact-free shading:

```javascript
const { sdRoundBox, sdCapsule, sdEllipsoid, opSmoothUnion, opSmoothSubtract, extractSDFMesh } = toolkit;

// Seamless sculpted torso shell with smooth chest-to-shoulder transition and carved neck socket
const torsoGeom = extractSDFMesh(
  (x, y, z) => {
    const chest = sdEllipsoid(x, y - 0.14, z - 0.01, 0.22, 0.18, 0.14);
    const waist = sdRoundBox(x, y - 0.02, z, 0.14, 0.12, 0.10, 0.04);
    const collarL = sdCapsule(x, y, z, -0.08, 0.22, 0.0, -0.22, 0.20, -0.02, 0.065);
    const collarR = sdCapsule(x, y, z,  0.08, 0.22, 0.0,  0.22, 0.20, -0.02, 0.065);
    const body = opSmoothUnion(opSmoothUnion(chest, waist, 0.06), Math.min(collarL, collarR), 0.05);
    const neckSocket = sdEllipsoid(x, y - 0.30, z + 0.01, 0.075, 0.06, 0.075);
    return opSmoothSubtract(neckSocket, body, 0.025);
  },
  { min: [-0.32, -0.14, -0.20], max: [0.32, 0.34, 0.22] },
  toolkit.quality.sdfResolution,
  { smoothIterations: 1, uvScale: 2.0 }
);
```

### B. Superquadrics / Superellipsoids (`createSuperquadric`)
Controlled by two shape exponents $(e_1, e_2)$:
$$\mathbf{p}(\eta, \omega) = \begin{pmatrix} r_x \cos^{e_1}\!\eta \cos^{e_2}\!\omega \\ r_y \sin^{e_1}\!\eta \\ r_z \cos^{e_1}\!\eta \sin^{e_2}\!\omega \end{pmatrix}$$
- `e1 = 0.35, e2 = 0.35`: plush, taut ergonomic cushion or modern appliance body.
- `e1 = 0.55, e2 = 0.85`: rounded helmet or sculpted robot pauldron.

### C. Thickened Bézier & B-Spline Fairing Panels (`createBezierSurface`, `createBSplineSurface`)
Pass a $4 \times 4$ control point grid and `thickness > 0` to generate a solid, closed, doubly-curved panel with stitched rim walls:
```javascript
const fairingGeom = toolkit.createBSplineSurface(controlGrid4x4, {
  uSegs: toolkit.quality.surfaceSegments,
  vSegs: toolkit.quality.surfaceSegments,
  thickness: 0.014,
});
```

## 4. Quality Modes (`FAST`, `BALANCED`, `ULTRA`)
Pass `--quality FAST|BALANCED|ULTRA` to `run_scene.mjs` (or read `toolkit.quality` inside `source.mjs`):
- **`FAST`**: Disables heavy SDF/Bézier passes (`useSDF: false`, `useTertiaryDetails: false`, `textureSize: 128`, `1` pass) for rapid silhouette blockouts.
- **`BALANCED`**: Enables SDF smooth unions, Bézier/B-spline panels, tertiary details, `256 px` multi-scale textures, `sdfResolution: 28`.
- **`ULTRA`**: High-curvature `sdfResolution: 38`, `surfaceSegments: 32`, `512 px` multi-scale PBR textures, `bevelSegments: 4`, full tertiary fasteners/seams, and multi-pass inspection.

## 5. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Clipped flat sides on SDF mesh | `bounds` box is tighter than the SDF zero-isosurface | Pad `bounds.min`/`max` by at least `+0.04 m` beyond outer feature radii |
| Faceted stair-stepping on SDF | `resolution < 20` on a large bounding box | Keep `resolution` `28–42` and shrink `bounds` tightly around the sculpted part |
| Paper-thin zero-thickness fairing | `thickness: 0` on `createBezierSurface` | Always pass `thickness: 0.008–0.025` for real physical panel walls |

## 6. Acceptance Criteria
- SDF meshes have smooth gradient normals, zero clipped boundary walls, and valid box UVs.
- Curved fairings and ergonomic shells exhibit continuous specular highlights across bends without faceted polygon kinks.
