# 09 — PBR Materials & glTF 2.0 Compatibility

## 1. When to Use This Guide
Use this guide when authoring materials for Three.js scenes destined for `.glb`/`.gltf` export and browser rendering.

## 2. Why glTF-Compatible PBR Matters
glTF 2.0 uses the **Metallic-Roughness Physically Based Rendering (PBR)** workflow (`THREE.MeshStandardMaterial` and `THREE.MeshPhysicalMaterial`). Unlike Blender's node-graph shaders (which silently break or turn flat white on export unless baked), authoring directly with Three.js `MeshStandardMaterial` + programmatic `DataTexture` maps guarantees **1-to-1 visual fidelity** between generation, `.glb` export, and every glTF viewer.

## 3. Mathematical Foundations of PBR Parameters
- **Metallicity ($m \in \{0, 1\}$)**:
  - **Dielectrics** (wood, plastic, fabric, stone, paint, rubber, glass): $m = 0.0$. Specular reflectance $F_0 \approx 0.04$ (white specular); baseColor controls diffuse albedo.
  - **Conductors / Metals** (steel, aluminum, brass, gold, chrome, copper): $m = 1.0$ (or `0.85–0.95` for oxidized/painted metal). Diffuse term is zero; `baseColor` tints the specular reflection.
- **Roughness ($r \in [0.04, 1.0]$)**: Controls microfacet normal distribution (GGX). Never set $r = 0.0$ on real surfaces; even polished chrome sits at `0.06–0.12`.
- **Linear vs. sRGB Color Space**: Set `texture.colorSpace = THREE.SRGBColorSpace` on albedo/color maps (`map`, `emissiveMap`), and leave data maps (`roughnessMap`, `metalnessMap`, `normalMap`, `aoMap`) in linear space (`THREE.NoColorSpace`).

## 4. Material Parameter Reference Table
| Material | `color` (Hex) | `metalness` | `roughness` | Extra Properties |
|---|---|---|---|---|
| Brushed Steel / Aluminum | `#b8bec6` | `0.90` | `0.28` | `createBrushedMetalTextures()` normal + roughness |
| Polished Chrome | `#dce2e8` | `0.98` | `0.08` | High envMap reflection |
| Machined Brass / Gold | `#c9a24b` | `0.92` | `0.24` | Brushed anisotropy map |
| Matte Black Anodized | `#1e2024` | `0.75` | `0.38` | Subtle micro-grain normal |
| Injection-Molded Plastic | `#2c3038` | `0.0` | `0.35` | Clean specular highlight |
| Soft-Touch Rubber | `#1b1d20` | `0.0` | `0.82` | High roughness, dark albedo |
| Warm Oak / Walnut Wood | `#8b5e3c` | `0.0` | `0.58` | `createWoodTextures()` color + normal |
| Woven Fabric / Mesh | `#3a4654` | `0.0` | `0.88` | `createFabricTextures()` weave normal |
| Architectural Glass | `#d8eef5` | `0.0` | `0.06` | `MeshPhysicalMaterial`, `transmission: 0.88`, `ior: 1.5` |
| Emissive LED / Display | `#101820` | `0.0` | `0.20` | `emissive: #38bdf8`, `emissiveIntensity: 1.8` |

## 5. Implementation Details & Working Example
Using `scripts/js_toolkit/materials.mjs`:

```javascript
// Preset factory with built-in procedural RGBA DataTextures
const walnutMat = helpers.createMaterial("wood", { color: 0x7c4f2c, roughness: 0.55 });
const steelMat  = helpers.createMaterial("brushed_metal", { color: 0xc2c8d0, roughness: 0.26 });
const fabricMat = helpers.createMaterial("fabric", { color: 0x334155, roughness: 0.88 });
const glassMat  = helpers.createMaterial("glass", { color: 0xdbeafe, transmission: 0.85, ior: 1.5 });
const glowMat   = helpers.createMaterial("emissive", { color: 0x0ea5e9, emissiveIntensity: 2.2 });
```

## 6. Quality Improvement Methods
- **Material Contrast**: Every hero asset should pair at least 3 distinct roughness/metalness regimes (e.g., matte fabric `r=0.88` + satin polymer `r=0.38` + brushed aluminum `m=0.90, r=0.25`) so surfaces read cleanly under studio lighting.
- **Avoid Pure Black (`#000000`) & Pure White (`#ffffff`)**: Clamp dark dielectrics to `#181a1e` (so shadows retain detail) and bright whites to `#e8eaed` (so highlights do not clip).

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Metals look pitch black in viewer | No environment map (`scene.environment`) | Always pair metallic PBR materials with `RoomEnvironment` IBL in `viewer_builder.mjs` |
| Plastic looks like wet metal | `metalness` set to `0.5` on non-metal | Keep dielectrics strictly at `metalness: 0.0` |
| Custom `ShaderMaterial` missing in `.glb` | `GLTFExporter` only exports Standard/Physical/Basic materials | Bake procedural patterns into `DataTexture` maps on `MeshStandardMaterial` |

## 8. Acceptance Criteria
- Every mesh uses `MeshStandardMaterial` or `MeshPhysicalMaterial`.
- Exported `.glb` preserves all materials (`material_count >= 1`) and embedded PNG textures (`texture_count >= 1` for textured assets).
- Metals reflect studio IBL cleanly and dielectrics never clip to pure black or pure white.
