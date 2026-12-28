# Reference 25 — Reference-Based Reconstruction & Extreme 2K/4K PBR Materials

## 1. Reference-Based Reconstruction Protocol
When the user provides one or more reference images (orthographic blueprints, product photos, concept art, or turnaround sheets), follow this disciplined 7-step reconstruction workflow:

1. **Landmark Identification**: Mark primary structural landmarks in normalized coordinates (`[0..1]` along width, height, depth): silhouette apexes, symmetry planes, joint centers, lens/bezel axes, wheelbases, parting lines, and focal cutouts.
2. **Silhouette Extraction**: Trace outer contours from every visible view (`front`, `side`, `3/4`, `top`). Convert key profiles directly into parametric `createFilletedProfile`, `createBezierSurface`, `createNURBSSurface`, or SDF equations rather than approximating with raw boxes.
3. **Proportional Ratios**: Compute dimensionless ratios (`height / width`, `depth / width`, `subPart / totalHeight`) from the reference image(s) and anchor them to real-world metric dimensions in `specification.json`.
4. **Visible Surface Curvature Analysis**: Read specular highlights and shadow terminators in the reference photo:
   - Tight, crisp specular line -> small fillet radius (`1–3 mm`) or `extractDualContouring`.
   - Broad, soft gradient roll-off -> large compound curvature (`createNURBSSurface`, `createSuperquadric`, `subdivideCatmullClark`).
   - Sharp terminator across a seam -> real recessed groove (`sculptCreasePath` or physical gap).
5. **Material & Texture Decomposition**: Break every visible surface into base albedo, roughness range, metallic vs. dielectric class, micro-texture frequency, and wear/patina distribution.
6. **Iterative Visual Comparison**: Render `code23d` from the **matching camera angle and focal length** as the reference image, inspect side-by-side when multimodal vision is available, list concrete geometric/material discrepancies (never vague praise), and refine `source.mjs` with `--snapshot`.
7. **Strict Honesty About Unseen Geometry (NON-NEGOTIABLE)**:
   - **Never pretend unseen geometry is known.** If a user supplies only a front 3/4 photo, explicitly document in `specification.json` (`"inferred_regions": ["rear backplate", "underside base"]`) and in your response which rear, underside, or interior areas were inferred using plausible industrial design conventions rather than observed directly.

## 2. Extreme 2K & 4K PBR Material Intelligence (`scripts/js_toolkit/materials.mjs`)
In `EXTREME` mode (`--quality EXTREME`), procedural textures default to **2K (`2048×2048`)** and support **4K (`4096×4096`)** via `--tex-size 4096` or `texSize: 4096`.

### 2.1 Complete glTF 2.0 PBR Channel Stack
| Map | Three.js Property | glTF 2.0 Field | Purpose |
| --- | --- | --- | --- |
| **Albedo / Base Color** | `map` (sRGB) | `baseColorTexture` | Macro color variation, subtle dirt/patina, zero baked lighting |
| **Roughness** | `roughnessMap` (linear) | `metallicRoughnessTexture` (G) | Physically calibrated gloss breakup (avoids plastic uniformity) |
| **Metalness** | `metalnessMap` (linear) | `metallicRoughnessTexture` (B) | Exact dielectric-vs-metal transitions (e.g., painted edge wear, patina brass) |
| **Tangent Normal** | `normalMap` (linear) | `normalTexture` | Micro-scratches, brushed anisotropy, leather pores, knurling, weave |
| **Ambient Occlusion** | `aoMap` (linear) | `occlusionTexture` | Cavity darkening in grooves, perforations, dimples (`exporter.mjs` auto-clones `uv1` from `uv`) |
| **Displacement / Height** | `displacementMap` + `applyProceduralDisplacement` | Baked into geometry for GLB | Real geometric relief in high-poly exports (since glTF 2.0 core does not natively evaluate runtime displacement shaders, bake strong macro/meso displacement directly into vertex positions via `applyProceduralDisplacement`!) |

### 2.2 Layered PBR Material Construction
Use `createLayeredPBRMaterial` or the v3.0 extreme presets (`hammered_bronze`, `aged_patina_brass`, `sculpted_marble`, `subsurface_porcelain`, `micro_perforated_leather`, `forged_carbon`, `optical_sapphire_glass`):

```javascript
const texSize = toolkit.quality.textureSize; // 2048 in EXTREME mode
const matCase = toolkit.createLayeredPBRMaterial({
  baseHex: '#b8c0cc',
  wearHex: '#dfe5ee',
  cavityHex: '#464d58',
  baseRoughness: 0.24,
  cavityRoughness: 0.68,
  baseMetalness: 0.96,
  cavityMetalness: 0.55,
  pattern: 'brushed_wear',
  size: texSize,
  name: 'brushed_titanium_case',
});
```

### 2.3 GLB Compatibility & Baking Rules
- Always keep exported `.glb` materials within standard glTF 2.0 PBR (`MeshStandardMaterial` + `KHR_materials_clearcoat`, `KHR_materials_transmission`, `KHR_materials_ior`, `KHR_materials_sheen` via `MeshPhysicalMaterial`).
- Never rely on Three.js-only custom GLSL shaders (`ShaderMaterial`) for final hero surfaces—they do **not** survive GLB export. Bake procedural patterns into `DataTexture` maps (`map`, `roughnessMap`, `metalnessMap`, `normalMap`, `aoMap`) or vertex displacement (`applyProceduralDisplacement`).
- Always verify material realism under **`Neutral Inspect`** lighting (`--lighting neutral`) as well as `studio_dark` so studio reflections never conceal flat or overly shiny materials.
