# 10 — Procedural Textures, Baking & UV Mapping

## 1. When to Use This Guide
Use this guide whenever surfaces need realistic micro-detail—wood grain, woven fabric, brushed metal streaks, stone masonry, tree bark, screen UI graphics, or normal/roughness variation—without relying on external downloaded image files.

## 2. Why Programmatic `DataTexture` Baking Works Without Blender
In Node.js Three.js, there is no browser DOM `<canvas>` by default. `code23d` solves this cleanly by synthesizing RGBA pixel buffers (`Uint8Array(w * h * 4)`) directly in pure JavaScript (`scripts/js_toolkit/materials.mjs`), deriving tangent-space **normal maps** via Sobel gradients (`heightToNormalTexture`), and encoding those buffers to real PNG images inside `.glb` via `scripts/js_toolkit/exporter.mjs` (using Node's built-in `zlib` + CRC32).

## 3. Mathematical Foundations
- **Height-to-Normal Map (Sobel Gradient)**: Given a scalar heightfield $h(u, v) \in [0, 1]$ and bump strength $s$:
  $$\frac{\partial h}{\partial u} \approx \frac{h(u+1, v) - h(u-1, v)}{2}, \quad \frac{\partial h}{\partial v} \approx \frac{h(u, v+1) - h(u, v-1)}{2}$$
  $$\mathbf{n} = \text{normalize}\!\left(-s\frac{\partial h}{\partial u},\; -s\frac{\partial h}{\partial v},\; 1\right), \quad \text{RGB} = \lfloor (0.5\mathbf{n} + 0.5) \cdot 255 \rfloor$$
- **Tri-Planar Box UV Projection (`generateBoxUVs`)**: For each triangle with face normal $\mathbf{n} = (n_x, n_y, n_z)$, project vertex $(x, y, z)$ onto the dominant orthogonal plane:
  - $|n_x|$ max $\implies (u, v) = (z \cdot k, y \cdot k)$
  - $|n_y|$ max $\implies (u, v) = (x \cdot k, z \cdot k)$
  - $|n_z|$ max $\implies (u, v) = (x \cdot k, y \cdot k)$
  This eliminates UV stretching on custom lofts, extrusions, and CSG booleans automatically.

## 4. Implementation Details & Working Example
Synthesizing a paired albedo + normal + roughness texture set and applying box UVs:

```javascript
// 1. Built-in procedural texture generators (wood, fabric, brushed_metal, stone, bark)
const woodTex = helpers.createWoodTextures({
  size: 256,
  baseHex: 0x8b5a2b,
  ringHex: 0x5c3618,
  ringFreq: 14,
  seed: 42,
});

const tableMat = new THREE.MeshStandardMaterial({
  map: woodTex.map,
  normalMap: woodTex.normalMap,
  normalScale: new THREE.Vector2(0.6, 0.6),
  roughnessMap: woodTex.roughnessMap,
  roughness: 0.65,
  metalness: 0.0,
});

// 2. Apply scale-consistent UVs to any custom or CSG BufferGeometry
const topGeo = helpers.createRoundedBox(1.4, 0.04, 0.75, 0.008, 3);
helpers.generateBoxUVs(topGeo, 1.0); // 1 UV repeat per meter
const tableTop = new THREE.Mesh(topGeo, tableMat);
```

When exporting via `exporter.mjs`, `prepareTexturesForGLTFExport(scene)` automatically converts every `THREE.DataTexture` into a PNG-backed `MiniCanvas` shim so `GLTFExporter` embeds real, standard `image/png` buffers inside `model.glb`—readable by Blender, Windows 3D Viewer, Three.js, Babylon.js, and Unity.

## 5. Parameter Selection
- **Texture Resolution**: `256x256` for repeating procedural materials (wood, metal, fabric, bark, stone) keeps `.glb` files compact (`0.4–2.0 MB`) while preserving crisp surface variation; use `512x512` for hero displays or signage.
- **Wrapping**: Always set `tex.wrapS = tex.wrapT = THREE.RepeatWrapping` for tiling procedural maps, and `THREE.ClampToEdgeWrapping` for decals/screens.
- **Normal Strength**: Keep `normalScale` between `0.3` and `0.9`; excessive normal strength (`> 1.5`) creates harsh inverted lighting artifacts.

## 6. Quality Improvement Methods
- **Seamless Tiling**: Make procedural heightfields periodic using trigonometric coordinates $\cos(2\pi u), \sin(2\pi u)$ so texture seams never appear across large walls or floors.
- **Save Standalone Copies**: `exporter.mjs` also writes PNG copies to `output/<model>/textures/` for direct inspection and reuse.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Textures missing after `.glb` export | Raw `DataTexture` not converted to image/canvas before `GLTFExporter` | Always run `prepareTexturesForGLTFExport(scene)` (automatic in `exporter.mjs`) |
| Stretched or smeared wood grain | Custom mesh lacks `uv` attribute or has non-uniform scale | Call `helpers.generateBoxUVs(geo, repeatScale)` on custom meshes |
| Washed-out pastel colors | Albedo `DataTexture` left in linear space instead of sRGB | Set `tex.colorSpace = THREE.SRGBColorSpace` on color/emissive maps |

## 8. Acceptance Criteria
- Every textured mesh has a valid `uv` attribute with consistent texel density.
- Exported `.glb` contains real embedded PNG images (`image_count > 0`, `texture_count > 0`).
- Re-importing `model.glb` in Three.js `GLTFLoader` renders all textures with zero missing-image errors.
