# 27. Close-Up Fidelity, UV Mapping, Texel Density & Surface Shading

Assets that look acceptable in a full-frame thumbnail frequently collapse under `2x`, `4x`, or `8x` macro inspection: silhouettes facet into straight segments, razor-sharp 90-degree edges catch no specular highlight, flat normals pinch across bevels, UVs stretch across curved surfaces, and generic noise betrays procedural textures.

This reference establishes the mathematical, structural, shading, UV, and material standards required for **close-up and macro-ready 3D assets** in `code23d` (Blender-free, Three.js + glTF 2.0).

---

## 1. Multi-Distance Inspection Protocol

Never sign off on an asset from a single 3/4 thumbnail. Inspect every production asset at five camera scales plus diagnostic modes:

| Inspection Stage | Camera Preset | What It Reveals |
|---|---|---|
| Full Object | `perspective` / `front` / `left` / `top` | Overall silhouette, proportions, grounding, global balance |
| Medium Distance | `medium` (`0.78x` dist) | Secondary forms, panel rhythm, material contrast |
| 2x Close-Up | `closeup_2x` (`0.50x` dist) | Bevels, chamfers, seams, fasteners, texture tiling |
| 4x Close-Up | `closeup_4x` (`0.27x` dist) | Curve faceting, shading gradients, normal continuity, UV stretch |
| 8x Macro | `macro_8x` (`0.14x` dist) | Micro-chamfers, threads, knurling, dial markings, surface microstructure |
| Diagnostic Passes | `grazing`, `normals`, `uv_checker`, `wireframe` | Raking-light faceting/pinching, inverted winding, UV distortion, topology density |

**Mandatory rule**: Never hide geometric faceting or flat shading behind dark lighting or glossy reflections. Always inspect under `neutral` (Khronos PBR Neutral tone mapping) and `grazing` (low-angle raking light) before export.

---

## 2. Mathematical Surface Accuracy (Chordal Deviation)

Arbitrary fixed segment counts (`16`, `24`, `32`) waste polygons on small pins while visibly faceting large bezels, wheels, and curved housings. Always derive radial/curve segment counts from **maximum chordal error (sagitta)** $\delta$:

$$s = R \left(1 - \cos\frac{\Delta\theta}{2}\right) \le \delta \implies N \ge \left\lceil \frac{\Theta}{2 \arccos\!\left(1 - \frac{\delta}{R}\right)} \right\rceil$$

Toolkit implementation (`scripts/js_toolkit/closeup_geometry.mjs`):
```js
const segs = toolkit.computeChordalSegments(radiusMeters, {
  arcAngle: Math.PI * 2,
  maxChordalError: 0.00012, // 0.12 mm for close-up hero curves
  minSegments: 24,
  maxSegments: 256,
});
```

**Recommended chordal error targets ($\delta$)**:
- `BALANCED`: `0.0005 m` (`0.5 mm`)
- `ULTRA`: `0.00025 m` (`0.25 mm`)
- `EXTREME` / `EXTREME_FIDELITY`: `0.00008 m` – `0.00015 m` (`0.08–0.15 mm`)

---

## 3. Professional Edge Modelling & Structural Construction

Real manufactured objects do not have mathematically razor-sharp 0 mm edges or zero-thickness floating shells.

1. **Multi-segment bevels & variable-radius fillets**: Use `createVariableRadiusFillet(points, radiusFn, opts)` when transitioning between two surfaces whose curvature changes along an edge (e.g., watch lugs meeting the case, motorcycle fairing chines, ergonomic chair frames).
2. **Recessed panels & controlled panel gaps**: Use `createRecessedPanel({ width, height, depth, wallThickness, panelGap, bevelWidth, bevelSegments })` for screens, access hatches, watch dials, and armor seams so close-up views reveal real wall thickness, shadow gaps (`0.3–1.5 mm`), and beveled lips.
3. **Multi-scale geometry hierarchy**:
   - **Primary**: Overall silhouette, stance, and ergonomic proportions (NURBS, lofting, superquadrics, SDF).
   - **Secondary**: Functional sub-assemblies (bezel, lugs, crown guards, suspension forks, keyboard switches, gear webs).
   - **Tertiary**: Physical fasteners, chamfers, knurling ridges, dial indices, threaded collars, stitching beads, recessed vents.
   - **Micro**: Procedural PBR microstructure maps (directional brushing, weave threads, wood pores, molded stipple) backed by tangent-space normal maps and AO.
   - **Rule**: Model real geometry whenever a feature affects silhouette, depth parallax, or specular edge catch at `2x–8x`; reserve normal maps for sub-millimeter surface micro-texture.

---

## 4. Surface Shading Quality (Three.js & Khronos glTF 2.0)

Per Three.js `BufferGeometry` documentation and Khronos 3D Asset Creation Guidelines 2.0:

1. **Face-weighted vertex normals**: Standard `computeVertexNormals()` weights all adjacent faces equally, causing large flat faces to bend their shading toward tiny bevel polygons ("pillow shading"). Use `toolkit.computeWeightedNormals(geo, { creaseAngleDeg: 38 })` to weight vertex normals by triangle area (so flat faces stay optically flat while bevels carry smooth specular highlights) and split normals across creases exceeding `creaseAngleDeg`.
2. **Face-winding verification**: Boolean operations, mirrored transforms, and custom lofts can invert triangle winding. Run `toolkit.verifyAndFixWinding(geo)` on closed meshes to enforce consistent outward CCW winding.
3. **Tangent-space consistency**: Tangent-space normal maps require consistent orthonormal `vec4` tangents (`x, y, z, handedness`). Run `toolkit.ensureConsistentTangents(geo)` on normal-mapped meshes so `GLTFExporter` exports clean tangent frames with no mirrored-seam lighting flips.

---

## 5. Texel Density Intelligence & UV Mapping

Per Three.js `Texture` documentation:
- Always set `colorSpace = THREE.SRGBColorSpace` on albedo and emissive maps, and `THREE.NoColorSpace` on normal, roughness, metalness, AO, clearcoat, anisotropy, and iridescence maps.
- Enable mipmapping (`generateMipmaps = true`, `minFilter = THREE.LinearMipmapLinearFilter`) and high anisotropic filtering (`anisotropy = 16`, clamped to `renderer.capabilities.getMaxAnisotropy()` at render time) so oblique close-up surfaces stay sharp.

### Texel Density Formula
Given world surface area $A$ ($\text{m}^2$), target viewing distance $d$ ($\text{m}$), vertical FOV, and UV utilization $u \in (0, 1]$:

$$\text{Resolution} = \text{pow2}\!\left(\sqrt{\frac{A \cdot \rho^2}{u}}\right)$$

Use `toolkit.planTexelDensity({ surfaceAreaM2, viewingDistanceM, uvCoverage, qualityMode, memoryBudgetMB })` to select `1024`, `2048`, `4096`, or optional `8192` textures deterministically while respecting memory budgets (reporting limits honestly rather than silently downgrading in `EXTREME_FIDELITY` mode).

### UV Projection Selection (`scripts/js_toolkit/uv_and_texel.mjs`)
- **`applyPlanarUVs`**: Flat panels, dials, screens, machined end caps.
- **`applyCylindricalUVs`** (seam-aware): Watch cases, pen barrels, rims, pipes, columns (automatically duplicates seam vertices where $|\Delta u| > 0.5$ to eliminate wrap-around texture streaks).
- **`applySphericalUVs`** (seam-aware): Domes, lenses, bulbs, helmets.
- **`applyBoxTriplanarUVs`**: Complex mechanical housings, sculpted/SDF/marching-cubes meshes without parametric UVs.
- **`measureUVQuality(geo, texSize)`**: Audits degenerate UV triangles, UV area-stretch ratio (`p95/p05`), and actual texels/meter (`median`, `p05`, `p95`, consistency ratio).

---

## 6. Material Microstructure & Khronos PBR Next

Avoid generic isotropic Perlin noise across all materials. Use physically grounded microstructure generators (`createMicrostructureTextures` / `createMaterial` presets in `scripts/js_toolkit/materials.mjs`):

| Material Class | Microstructure Features | Khronos glTF 2.0 Extensions | Preset Name |
|---|---|---|---|
| Brushed Metal | Fine directional brush streaks, lathe pass lines, micro-scratches | `KHR_materials_anisotropy` | `brushed_anisotropic_steel` |
| Molded Polymer / ABS | Fine bead-blasted micro-stipple, controlled specular sheen | `KHR_materials_specular`, `KHR_materials_ior` | `molded_polymer_abs` |
| Woven Fabric / Velvet | Interlaced warp/weft threads, fiber micro-normals, grazing velvet sheen | `KHR_materials_sheen` | `woven_sheen_velvet` |
| Coated Optics / Sapphire | Ultra-low roughness, high IOR, thin-film interference tint | `KHR_materials_transmission`, `KHR_materials_iridescence`, `KHR_materials_ior` | `iridescent_optical_coating` |
| End-Grain Wood | Concentric annual rings, medullary rays, open wood pores | `KHR_materials_clearcoat` | `end_grain_walnut` |
| Granite / Mineral Stone | Multi-scale feldspar/quartz/mica crystal roughness contrast | `KHR_materials_specular` | `mineral_granite_stone` |

---

## 7. Common Close-Up Failure Patterns & Fixes

| Close-Up Defect | Root Cause | Fix |
|---|---|---|
| Faceted circular bezel or rim | Fixed low radial segments (`16–32`) | Compute segments via `computeChordalSegments(R, { maxChordalError: 0.0001 })` |
| Faceted small tubes, springs, threads, or bevels | Low radial segments (`8–18`, $>18^\circ$ step) or `bevelSegments: 2–4` ($22.5^\circ$–$45^\circ$ step) | Use `computeMacroRadialSegments(r)` ($\ge 24$ segs, $\le 15^\circ$/step) and `computeMacroBevelSegments()` ($\ge 7$ segs for $90^\circ$ bevels) |
| Non-unit normals / stretched highlights in glTF | Non-uniform `mesh.scale.set(sx, sy, sz)` applied after normal computation | Bake into geometry via `bakeNonUniformScale(geo, sx, sy, sz)` before normal/tangent generation |
| Pillow-shaded flat panel next to bevel | Unweighted `computeVertexNormals()` | Apply `computeWeightedNormals(geo, { creaseAngleDeg: 38 })` |
| Texture streak along cylinder seam | Cylindrical UV wrap without seam split | Use seam-aware `applyCylindricalUVs` or `applySphericalUVs` |
| Blurry oblique textures in close-up | Default `texture.anisotropy = 1` | Set `anisotropy = 16` + mipmaps (`LinearMipmapLinearFilter`) |
| Plastic/artificial metallic look | Flat uniform roughness or wrong colorSpace | Use `NoColorSpace` on roughness/normal/AO + directional microstructure maps |
| Z-fighting on recessed bezels/dials | Loose camera near plane + small gaps | Enable `logarithmicDepthBuffer: true` + `0.3–1.0 mm` physical clearance |
| False confidence from auto-scores | Conflating validation metrics with art quality | Run `validate.py --macro` for objective gates, then visually inspect `2x`/`4x`/`8x`/`grazing`/`normals`/`uv_checker` |
