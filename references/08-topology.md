# 08 — Topology, Normals & Mesh Quality

## 1. When to Use This Guide
Apply these standards whenever writing custom vertex/face builders (`createCustomGeometry`, `createLoft`, `createParametricSurface`, `booleanCSG`, or `pymesh.py` meshes) and before exporting final `.glb`/`.stl`/`.obj` deliverables.

## 2. Why Clean Topology Matters in Code-Generated Meshes
Even though Three.js and glTF 2.0 store triangulated `BufferGeometry` buffers, **shading quality, silhouette smoothness, UV continuity, and 3D-print validity** depend directly on triangle aspect ratios, consistent outward winding, normal splitting at hard edges, and absence of degenerate faces.

## 3. Mathematical Foundations
- **Outward Winding Order (Right-Hand Rule)**: For triangle $(\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2)$, the geometric face normal is:
  $$\mathbf{n} = \frac{(\mathbf{v}_1 - \mathbf{v}_0) \times (\mathbf{v}_2 - \mathbf{v}_0)}{\|(\mathbf{v}_1 - \mathbf{v}_0) \times (\mathbf{v}_2 - \mathbf{v}_0)\|}$$
  Counter-clockwise (CCW) vertex order when viewed from outside yields an outward normal. Inverted winding causes backface culling (invisible walls) in Three.js and glTF viewers.
- **Degenerate Triangle Detection**: A triangle is degenerate if $\|(\mathbf{v}_1 - \mathbf{v}_0) \times (\mathbf{v}_2 - \mathbf{v}_0)\| < 10^{-12}$.
- **Manifold Edge Condition**: In a watertight solid, every undirected edge $(u, v)$ is shared by **exactly 2** triangles with opposite half-edge orientations $(u \to v)$ and $(v \to u)$.

## 4. Implementation Details & Working Example
Validating and computing clean normals on custom Three.js `BufferGeometry`:

```javascript
// Clean lofted mesh with verified outward normals and box UVs
const hullGeo = helpers.createLoft(rings, { closedEnds: true });

// Ensure no NaN positions and recompute smooth normals
const pos = hullGeo.getAttribute("position");
for (let i = 0; i < pos.count; i++) {
  if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
    throw new Error(`Non-finite vertex at index ${i}`);
  }
}
hullGeo.computeVertexNormals();
helpers.generateBoxUVs(hullGeo, 1.0);

// For crisp flat-shaded low-poly assets (e.g., low-poly castle stones):
const facetedGeo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
facetedGeo.computeVertexNormals(); // Flat per-face normals without blending across edges
```

In Python (`scripts/toolkit/pymesh.py`), compute per-vertex or per-face normals with NumPy cross products and check Euler characteristic $\chi = V - E + F = 2$ for genus-0 watertight solids.

## 5. Parameter Selection
- **Smooth vs. Flat Shading**:
  - Organic, curved, and beveled hero surfaces: indexed geometry + `computeVertexNormals()`.
  - Intentionally faceted low-poly or sharp-creased mechanical prisms: `toNonIndexed()` + `computeVertexNormals()` (or `flatShading: true` on the material).
- **Double-Sided Materials**: Reserve `side: THREE.DoubleSide` strictly for genuinely thin sheets (leaves, curtains, paper, fabric drapes). Never use `DoubleSide` as a band-aid for inside-out solid meshes.

## 6. Quality Improvement Methods
- **Cap Both Ends of Lofts & Sweeps**: Always enable `closedEnds: true` on `createLoft` and cap open `TubeGeometry`/`LatheGeometry` poles so no hollow interior is visible from steep camera angles.
- **Avoid Pole Pinching**: On lathe profiles, keep top/bottom pole radii at `>= 0.0005 m` or cap with a clean fan so normals do not collapse to zero length.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Inside-out / see-through mesh | Clockwise winding order | Reverse triangle index order `(a, c, b)` and call `computeVertexNormals()` |
| Dark shading bands across flat caps | Smooth normals averaged across 90° rim edges | Separate cap vertices from side wall vertices (unshared edge vertices) |
| NaN bounding box / invisible model | Division by zero in custom parametric formula | Guard denominators with `Math.max(val, 1e-6)` and validate finite coordinates |

## 8. Acceptance Criteria
- Zero `NaN` or `Infinity` vertex coordinates or normals.
- Outward-facing normals on all closed shells (no `DoubleSide` hacks on solids).
- Smooth curved silhouettes without dark normal-averaging artifacts across sharp edges.
