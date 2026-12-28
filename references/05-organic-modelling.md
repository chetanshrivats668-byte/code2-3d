# 05 — Organic Modelling (Three.js & Python)

## 1. When to Use This Guide
Use this guide for natural, biological, and soft-form assets: trees, plants, rocks, terrain, cushions, pillows, draped fabrics, ergonomic shells, and stylized creatures or characters.

## 2. Why Procedural Organic Modelling Works Without Sculpting Tools
Organic forms do not require interactive brush sculpting when decomposed into **smooth lofted/swept skeletons**, **multi-octave 3D noise displacement**, **vertex-space deformation** (taper, bend, twist, bulge), and **subdivision**. Writing these mathematically in Three.js or NumPy produces repeatable, resolution-scalable organic geometry.

## 3. Mathematical Foundations
- **Fractional Brownian Motion (fBm)**: Summing $K$ octaves of 3D value or gradient noise creates natural multi-scale surface irregularity (bark fissures, rock facets, fabric wrinkles):
  $$\text{fBm}(\mathbf{p}) = \sum_{k=0}^{K-1} g^k \, \mathcal{N}(f_0 \cdot 2^k \mathbf{p}), \quad g \approx 0.5$$
- **Space Deformations**:
  - *Taper along Y*: $(x', z') = (x, z) \cdot s(y)$
  - *Twist around Y*: rotate $(x, z)$ by $\theta(y) = \kappa y$
  - *Bend*: map height $y$ onto a circular arc of radius $R$.
- **Allometric Branching (Da Vinci's Rule)**: For trees and roots, parent cross-sectional area roughly equals the sum of child branch areas:
  $$r_{\text{parent}}^2 \approx \sum_i r_{\text{child}, i}^2 \implies r_{\text{child}} \approx 0.65\text{–}0.75\,r_{\text{parent}}$$

## 4. Implementation Details & Working Example
Constructing natural pillows, boulders, and branching trees using `scripts/js_toolkit/geometry.mjs`:

```javascript
// 1. Soft pinched pillow via parametric deformation + subtle fBm noise
const pillowGeo = new THREE.BoxGeometry(0.62, 0.16, 0.42, 20, 8, 16);
helpers.deformGeometry(pillowGeo, (v) => {
  const nx = v.x / 0.31, nz = v.z / 0.21;
  const puff = Math.max(0, 1 - 0.65 * (nx * nx + nz * nz));
  v.y *= 0.35 + 1.15 * Math.sqrt(puff);
  v.y += 0.008 * helpers.fbm3D(v.x * 6, v.y * 6, v.z * 6, 3);
});

// 2. Displaced mossy boulder from subdivided icosahedron
const rockGeo = new THREE.IcosahedronGeometry(0.45, 3);
helpers.displaceWithNoise(rockGeo, {
  frequency: 2.2,
  amplitude: 0.11,
  octaves: 4,
  seed: 42,
});

// 3. Recursive branching tree with root flare and foliage clusters
const tree = helpers.createBranchingTree({
  seed: 42,
  trunkHeight: 2.6,
  trunkRadius: 0.24,
  levels: 4,
  branchFactor: 3,
  spreadAngle: 0.52,
  canopyClusters: 36,
  barkMaterial: helpers.createMaterial("bark"),
  leafMaterial: helpers.createMaterial("foliage"),
});
```

## 5. Parameter Selection
- **Noise Frequency vs. Object Scale**: Set `frequency ≈ 2.0 / radius` for large-scale rock/canopy lumps, and `8.0 / radius` for fine wrinkles or bark ridges.
- **Displacement Amplitude**: Keep `amplitude <= 0.22 * radius` to prevent self-intersecting triangles.
- **Mesh Density**: Subdivide (`detail: 3` on `IcosahedronGeometry`, or `16–24` segments on deformed boxes/lofts) *before* applying displacement so silhouettes stay smooth.

## 6. Quality Improvement Methods
- **Asymmetry via Seeded Perturbation**: Break robotic symmetry on plants, rocks, and pillows with small deterministic phase offsets (`seededRandom(seed)`).
- **Normal Recomputation**: Always call `geo.computeVertexNormals()` after any vertex deformation or noise displacement so lighting reacts accurately to every crease.
- **Layered Foliage**: Combine 3–4 slightly varied green `MeshStandardMaterial` tones across clustered icosahedra/lobes to avoid a monolithic green blob.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Spiky or self-intersecting rock | Noise amplitude too high relative to radius | Clamp `amplitude <= 0.2 * radius` and use 3–4 fBm octaves with gain `0.5` |
| Seam tear on UV sphere after displacement | Displacing by UV instead of 3D position | Always evaluate `fbm3D(v.x, v.y, v.z)` in 3D object space |
| Floating canopy leaves | Leaf clusters placed randomly in a sphere | Anchor every foliage cluster strictly to terminal branch tip coordinates |

## 8. Acceptance Criteria
- Organic silhouettes exhibit smooth, natural curvature without visible low-poly faceting (unless intentionally stylized low-poly).
- Vertex normals are recomputed post-deformation and show smooth shading transitions.
- Multi-part organic structures (roots, trunks, branches, leaves) connect continuously with zero floating gaps.
