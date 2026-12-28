# 06 — Procedural Modelling (Three.js & Python)

## 1. When to Use This Guide
Use procedural modelling whenever geometry should be driven by rules, algorithms, noise fields, or recursive grammars rather than manually placed parts: terrains, branching trees, architectural facades, stairs, bridges, gear trains, lattices, and modular sci-fi greebles.

## 2. Why Procedural Generation Excels in Code-First 3D
Procedural rules encode *design intent* instead of fixed vertex dumps. Changing a single parameter (`floors: 5`, `seed: 108`, `teeth: 32`) regenerates an entire coherent asset with matched UVs, bevels, and grounded contacts—and remains 100% deterministic and version-controllable.

## 3. Mathematical Foundations
- **Deterministic PRNG (Mulberry32)**: Never call `Math.random()` inside geometry builders. Seeded PRNGs guarantee reproducible assets across runs and platforms:
  ```javascript
  const rng = helpers.seededRandom(42);
  const jitter = (rng() - 0.5) * 0.04;
  ```
- **Heightfield Terrain ($y = f(x, z)$)**: Combine low-frequency ridge/billow fBm with radial falloff masks to sculpt islands, hills, or courtyard mounds:
  $$y(x, z) = A \cdot \text{fBm}\!\left(\frac{x}{\lambda}, 0, \frac{z}{\lambda}\right) \cdot \max\!\left(0, 1 - \frac{x^2 + z^2}{R^2}\right)$$
- **L-Systems & Recursive Branching**: Define a state tuple $(\mathbf{p}, \mathbf{d}, r, \ell)$ (position, direction, radius, length) and spawn $k$ child branches rotated by azimuth $\phi_i = \frac{2\pi i}{k} + \delta_i$ and pitch $\theta$ with radius decay $r' = 0.68 r$.
- **Instancing**: For $N$ repeated modules (rivets, fence pickets, roof tiles, stones), store one shared `BufferGeometry` and apply $N$ transform matrices via `THREE.InstancedMesh` or `helpers.createInstancedMeshes()`.

## 4. Implementation Details & Working Example
Procedural terrain + instanced battlements in Three.js:

```javascript
// 1. Procedural terrain mound with deterministic seed
const terrainGeo = helpers.createProceduralTerrain({
  width: 9.0,
  depth: 9.0,
  segmentsX: 48,
  segmentsZ: 48,
  amplitude: 0.45,
  frequency: 0.35,
  octaves: 4,
  seed: 42,
  falloffRadius: 4.2,
});
const terrain = new THREE.Mesh(terrainGeo, helpers.createMaterial("grass"));

// 2. Parametric radial battlement merlons via instancing
const merlonGeo = helpers.createRoundedBox(0.32, 0.36, 0.28, 0.02, 2);
const matrices = [];
const count = 12;
const radius = 1.15;
for (let i = 0; i < count; i++) {
  const angle = (i / count) * Math.PI * 2;
  const m = new THREE.Matrix4()
    .makeTranslation(Math.cos(angle) * radius, 3.2, Math.sin(angle) * radius)
    .multiply(new THREE.Matrix4().makeRotationY(-angle));
  matrices.push(m);
}
const merlons = helpers.createInstancedMeshes(merlonGeo, stoneMat, matrices);
```

## 5. Parameter Selection
- **Grid Resolution**: `32x32` to `64x64` for hero terrains; `128x128` only for dedicated landscape scenes.
- **Recursion Depth**: `3–4` levels for branching trees (`branchFactor: 2–3`) balances organic richness against triangle budgets (~5k–20k tris).
- **Instance Deduplication**: Prefer `THREE.InstancedMesh` or shared `BufferGeometry` whenever repeating a part $\ge 6$ times.

## 6. Quality Improvement Methods
- **Rule-Driven Variation**: Vary height, rotation, and slight material tint across modular elements using the seeded PRNG so rows of books, stones, or windows do not look cloned.
- **Boundary Clamping**: Clamp procedural scatter positions inside valid footprints (e.g., inside room walls, outside doorways, above terrain height $y(x, z)$).

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Non-reproducible output across runs | Using `Math.random()` | Replace all randomness with `helpers.seededRandom(seed)` |
| Exponential triangle explosion | Recursive depth $\ge 6$ with `branchFactor >= 3` | Cap depth at `4` and reduce `radialSegments` on outer twigs to `5–6` |
| Overlapping scattered objects | Random placement without minimum spacing | Use Poisson-disc or grid-plus-jitter placement |

## 8. Acceptance Criteria
- Running `source.mjs` twice with the same `seed` yields identical vertex and triangle counts.
- All procedural elements respect structural bounds (no intersections through walls or floating off terrain).
- Triangle counts remain bounded within `poly_budget_tris`.
