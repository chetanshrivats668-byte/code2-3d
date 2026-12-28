# Reference 23 — Extreme Computational Geometry: SDF, Marching Cubes, Dual Contouring, Catmull-Clark, NURBS & Adaptive Tessellation

## 1. Philosophy: Curvature-Driven Geometry Without Artificial Caps
In **EXTREME** quality mode (`--quality EXTREME`), `code23d` removes arbitrary polygon ceilings and mesh-count caps (`scripts/validate.py` defaults to `--max-triangles 0`, unlimited). Millions of triangles are permitted when genuinely justified by fine curvature, organic anatomy, intricate mechanical assemblies, or architectural ornament—and **never** merely to inflate polygon count on flat planes.

Allocate triangles **strictly where curvature and silhouette demand them**:
- Flat planes & straight shafts -> low-to-moderate density.
- Compound curves, ergonomic transitions, beveled edges, carved reliefs, organic anatomy -> high-density continuous surfaces (`Dual Contouring`, `Catmull-Clark`, `NURBS`, `adaptiveSubdivideByCurvature`).

## 2. Choosing the Right Surface Representation

| Method | Toolkit Function | Best For | Sharp Edges? | Topology |
| --- | --- | --- | --- | --- |
| **Surface Nets SDF** | `extractSDFMesh` (`sdf.mjs`) | Smooth organic blends, helmets, sculpted hubs, ergonomic shells | Soft / filleted | Quad-dominant dual grid |
| **Dual Contouring (QEF)** | `extractDualContouring` (`sdf.mjs`) | Hard-surface CSG with **razor-crisp chamfers, recessed cavities, and sharp edges** | **Yes (QEF Hermite solver)** | Dual grid with sharp feature vertices |
| **Marching Tetrahedra / Cubes** | `extractMarchingCubes` (`sdf.mjs`) | Watertight implicit volumes, cave/rock/organic casts, zero face ambiguity | Soft / smooth | Guaranteed manifold triangles |
| **Catmull-Clark Subdivision** | `subdivideCatmullClark` (`subdivision.mjs`) | Sculpted characters, furniture frames, automotive bodies, organic bases from clean control cages | Creased via boundary/double-loop rules | Smooth C2 quad limit surface |
| **Rational NURBS Surface** | `createNURBSSurface` (`subdivision.mjs`) | Class-A automotive panels, domed watch crystals, aerospace fairings, weighted conic curves | Controlled via knot multiplicity | Exact parametric patch (+ physical thickness) |
| **Curvature-Aware Adaptive Tessellation** | `adaptiveSubdivideByCurvature` (`subdivision.mjs`) | Refining high-curvature silhouettes & creases without subdividing flat areas | Preserves edges | Crack-free red-green triangle refinement |

## 3. Mathematical Foundations & Working Implementations

### 3.1 Dual Contouring with QEF Sharp-Feature Preservation
Standard Marching Cubes and Surface Nets place vertices at edge-crossing averages, which rounds off sharp 90° edges and machined chamfers. **Dual Contouring** samples both crossing positions $\mathbf{p}_i$ and analytical SDF gradients $\mathbf{n}_i = \nabla f(\mathbf{p}_i)$ on every sign-changing cell edge, then minimizes the **Quadratic Error Function**:
$$E(\mathbf{x}) = \sum_i \left(\mathbf{n}_i \cdot (\mathbf{x} - \mathbf{p}_i)\right)^2 + \lambda \|\mathbf{x} - \bar{\mathbf{p}}\|^2$$
Solving the regularized $3 \times 3$ normal equations $(A^T A + \lambda I)\mathbf{x} = A^T \mathbf{b} + \lambda \bar{\mathbf{p}}$ places each cell's dual vertex directly onto sharp creases and corners!

```javascript
// Precision watch case with recessed dial cavity & smooth curved lugs via Dual Contouring
const caseGeo = toolkit.extractDualContouring(
  (x, y, z) => {
    const barrel = toolkit.sdRoundedCylinder(x, y, z, 0.021, 0.006, 0.0014);
    const lugL = toolkit.sdRoundBox(x, y + 0.001, z - 0.022, 0.011, 0.0035, 0.006, 0.0012);
    const lugR = toolkit.sdRoundBox(x, y + 0.001, z + 0.022, 0.011, 0.0035, 0.006, 0.0012);
    const body = toolkit.opSmoothUnion(barrel, Math.min(lugL, lugR), 0.0028);
    const dialRecess = toolkit.sdCylinder(x, y - 0.0035, z, 0.0175, 0.004);
    return toolkit.opSmoothSubtract(dialRecess, body, 0.0006);
  },
  { min: [-0.028, -0.012, -0.032], max: [0.028, 0.012, 0.032] },
  56,
  { qefRegularization: 0.012, uvScale: 12.0 }
);
```

### 3.2 Catmull-Clark Subdivision Surfaces
Given a clean low-poly quad control cage, each Catmull-Clark iteration computes face points $F$, edge points $E = \frac{V_1 + V_2 + F_1 + F_2}{4}$, and updates interior vertices via $V' = \frac{\bar{F} + 2\bar{R} + (n-3)V}{n}$, converging to a $C^2$ continuous limit surface everywhere except extraordinary vertices ($C^1$).

```javascript
// Sculpted architectural plinth or ergonomic organic form from a hand-crafted quad cage
const cage = {
  vertices: [
    [-0.22, 0.0, -0.18], [0.22, 0.0, -0.18], [0.22, 0.0, 0.18], [-0.22, 0.0, 0.18],
    [-0.16, 0.14, -0.13], [0.16, 0.14, -0.13], [0.16, 0.14, 0.13], [-0.16, 0.14, 0.13],
  ],
  faces: [
    [0, 3, 2, 1], [4, 5, 6, 7],
    [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7],
  ],
};
const smoothPlinth = toolkit.subdivideCatmullClark(cage, { iterations: 3, uvScale: 2.0 });
```

### 3.3 Rational NURBS Surfaces
A rational NURBS surface $S(u, v) = \frac{\sum_{i,j} N_{i,p}(u) N_{j,q}(v) w_{ij} \mathbf{P}_{ij}}{\sum_{i,j} N_{i,p}(u) N_{j,q}(v) w_{ij}}$ lets you weight individual control points $w_{ij} > 1$ to pull curvature tightly toward a feature ridge or produce exact domed optics without increasing control-grid size.

```javascript
// Weighted domed sapphire crystal with physical 2mm glass thickness
const crystalGrid = [
  [[-0.018, 0, -0.018, 1], [0, 0.001, -0.018, 1.4], [0.018, 0, -0.018, 1]],
  [[-0.018, 0.001, 0, 1.4], [0, 0.0045, 0, 2.2], [0.018, 0.001, 0, 1.4]],
  [[-0.018, 0, 0.018, 1], [0, 0.001, 0.018, 1.4], [0.018, 0, 0.018, 1]],
];
const crystalGeo = toolkit.createNURBSSurface(crystalGrid, {
  degreeU: 2, degreeV: 2, uSegs: 40, vSegs: 40, thickness: 0.002,
});
```

### 3.4 Combining Techniques in One Hero Asset
The highest-craft assets never rely on a single technique:
1. **Dual Contouring** for the main blended chassis / housing with crisp recessed cavities.
2. **NURBS / Thickened Bézier** for Class-A outer skins, fairings, and curved glass optics.
3. **Catmull-Clark + Procedural Sculpting** for organic cushions, anatomical forms, or sculpted drapery.
4. **Filleted Extrusions & Involute Gears** for precision machined brackets, dials, gears, and fasteners.
5. **Curvature-Aware Adaptive Tessellation** (`adaptiveSubdivideByCurvature`) before localized sculpting or displacement so high-curvature silhouettes stay silky smooth.

## 4. Failure Patterns & Targeted Corrections

| Defect | Root Cause | Targeted Correction |
| --- | --- | --- |
| **Spikes/pinches in Dual Contouring** | Near-parallel edge normals making $A^T A$ ill-conditioned | Raise `qefRegularization` from `0.01` to `0.03–0.05` or increase grid resolution (`48–64`). |
| **Over-shrunk Catmull-Clark mesh** | Single-ring control cage without holding edges | Add close supporting edge loops near intended creases or pre-scale cage by `1.04–1.08×`. |
| **Cracks / T-junctions on adaptive meshes** | Splitting triangles without closing 1-edge/2-edge neighbors | Always use `adaptiveSubdivideByCurvature` (implements crack-free red-green closure). |
| **Step aliasing on thin SDF shells** | Shell wall thinner than `2 × voxelSize` | Ensure `wallThickness >= 2.2 * (extent / resolution)` or use `createNURBSSurface({ thickness })`. |
