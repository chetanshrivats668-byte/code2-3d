# Reference 22 — Art Direction, Industrial Design & Artistic Self-Correction

## 1. When to Use
Load this reference whenever designing a hero 3D asset, consumer product, vehicle, robot, furniture piece, architectural scene, or organic prop intended to reach **9/10 studio-grade visual craftsmanship** rather than a 6–7/10 technical prototype.

## 2. Industrial Design & Art Direction Principles

### 2.1 Consistent Shape Language
Choose **one dominant shape family** before writing any geometry code and carry it across every sub-component:
- **Precision Chamfered Industrial** (cameras, keyboards, smartphones, watches): crisp `45°` chamfers (`1–3 mm`), G1 tangent-filleted corners (`createFilletedProfile`), flat machined faces, concentric turned collars.
- **Aerodynamic Sculpted Organic** (motorcycles, spacecraft, ergonomic chairs, headphones): continuous Bézier/B-spline curvature (`createBezierSurface`), SDF smooth unions (`opSmoothUnion`), tapered variable lofts (`createVariableLoft`), zero raw 90° box corners.
- **Architectural / Stylized Handcrafted** (castles, treehouses, furniture): battered/tapered masonry walls, chamfered timber beams, shingle/plank layering, intentional asymmetry in organic elements.

### 2.2 Color Harmony (60–30–10 Rule)
- **60% Primary Surface**: Restrained, slightly desaturated base tone (warm stone `#d8d2c6`, ceramic off-white `#dfe4ec`, graphite `#252a32`, deep walnut `#68452a`). Never use pure `#ffffff` (clips highlights) or pure `#000000` (crushes shadows).
- **30% Secondary Structural Material**: Contrasting tactile material (anodized gunmetal `#2d333d`, brushed titanium `#9aa4b2`, dark twill fabric `#2d3440`, vulcanized rubber `#191b20`).
- **10% Focal Accents**: Intentional functional highlights only (brushed brass `#cfa452`, Öhlins gold `#c79c3d`, squadron cobalt `#25589c`, recessed cyan/amber LED optics).

### 2.3 Visual Hierarchy & Negative Space
Cluster **tertiary functional details** (fasteners, knurled dials, cooling fins, panel seams, calipers, port recesses) around **focal interaction zones** (lens barrels, cockpit canopies, control knobs, joint servos) and intentionally leave **broad primary panels clean** so studio reflections read smoothly across curvature.

## 3. Technique Selection, Parameters & Failure Corrections

| Technique | When to Use | Why It Elevates Quality | Parameter Guide | Common Visual Mistake -> Detection & Correction |
| --- | --- | --- | --- | --- |
| **SDF + Surface Nets** (`extractSDFMesh`) | Blended hubs, helmets, tank-to-cowl fairings, root flares, carved recesses | Eliminates sharp primitive-into-primitive seams with true smooth fillets | `k = 0.02..0.16` (10–25% of smaller radius); `res = 36..48`; `smoothIterations = 2` | *Blobby/melted look*: `k` too large -> halve `k`. *Stair-stepping*: `res < 28` -> raise `res >= 36` + `smoothIterations: 2`. |
| **Superquadrics** (`createSuperquadric`) | Cushions, armrests, ear pads, pauldrons, keycaps, camera grips | Continuous G2 roundedness without flat box faces or balloon spheres | `e1, e2 = 0.18..0.28` (crisp product), `0.36..0.48` (soft cushion) | *Pillow balloon*: `e1 > 0.7` -> lower to `0.38..0.45`. *Faceted rim*: `uSegs < 24` -> raise `uSegs: 32..44`. |
| **Thickened Bézier / B-Spline** (`createBezierSurface`) | Cambered wings, S-curve backrests, fairings, headbands | True double-curved surfaces with real wall thickness and clean rim reflections | `4×4` control grid; `uSegs, vSegs = 20..28`; `thickness = 0.012..0.07` | *Paper-thin single-sided sheet*: `thickness = 0` -> always pass physical `thickness > 0`. *Inside-out lighting*: reverse row order on mirrored `-X` side. |
| **Variable Loft** (`createVariableLoft`) | Tapered limbs, engine nacelles, tree branches, robotic booms | Organic/engineered cross-section taper instead of rigid uniform cylinders | `3–6` key rings with equal vertex counts (`20–24`), `subdivisionsPerSpan = 4..5` | *Twisted tube*: misaligned ring start angles -> generate every ring from `a = (i / n) * 2π`. |
| **Filleted Profile Extrusion** (`createFilletedProfile`) | Watch cases, keyboard frames, phone rails, brackets, swingarms | Crisp G1 corner tangents + subtle edge bevels catch specular studio highlights | `filletRadius <= 0.35 * minEdgeLen`; `bevelThickness = 0.002..0.008` | *Razor-sharp CG edges*: `bevelEnabled: false` -> always enable `bevelEnabled: true` with `bevelSegments: 2..3`. |
| **Multi-Scale PBR Maps** (`materials.mjs`) | Every visible hero surface (`anisotropic_metal`, `twill_fabric`, `carbon_fiber`, `layered_wood`, `knurled_metal`) | Breaks up uniform CG shading with realistic micro-roughness and tactile normals | `texSize = 512` (`ULTRA`); keep `normalScale = 0.16..0.55` (never noisy) | *Plastic toy shine*: uniform `roughness: 0.2` on dielectric -> use `roughnessMap` + calibrated `roughness` (`0.35..0.85` for non-metals). |

### Reusable Working Code Pattern (Blended Product Assembly)
```javascript
// Combine SDF sculpted body + filleted bezel + multi-scale PBR material
const matBody = toolkit.createMaterial('anodized_micro', { baseHex: '#2c333e', texSize: 512 });
const matDial = toolkit.createMaterial('knurled_metal', { color: 0xd0d6de, texSize: 256 });
const bodyGeo = toolkit.extractSDFMesh(
  (x, y, z) => toolkit.opSmoothSubtract(
    toolkit.sdRoundBox(x, y, z, 0.07, 0.04, 0.025, 0.008),
    toolkit.sdCylinder(x - 0.01, z - 0.026, y, 0.026, 0.015),
    0.004
  ),
  { min: [-0.085, -0.055, -0.04], max: [0.085, 0.055, 0.04] },
  40,
  { smoothIterations: 2, uvScale: 6.0 }
);
const body = new THREE.Mesh(bodyGeo, matBody);
```

## 4. Eight-Point Artistic Self-Correction Checklist
Before marking any asset complete, run **automated geometry validation** (`scripts/validate.py`) AND inspect multi-angle renders (`perspective`, `front`, `left`, `closeup`, `wireframe`) against all 8 criteria when multimodal image inspection is available. **Never fabricate visual inspection findings or scores when image viewing is unavailable** — report automated metrics honestly and direct the user to the interactive viewer.

1. **Silhouette Quality**: Is the object instantly recognizable from `3/4`, `front`, and `side` purely as a dark silhouette?
2. **Proportions & Grounding**: Do real-world dimensions match `specification.json` within tolerance and rest cleanly on `y = 0` with zero floating parts?
3. **Surface Smoothness & Edge Treatment**: Are primary curves free of faceting/pinching, and do hard edges carry realistic bevels or chamfers?
4. **Material Realism**: Do metals, woods, fabrics, leathers, rubbers, and glasses show distinct, physically plausible roughness and micro-texture (zero uniform plastic sheen)?
5. **Functional & Manufacturing Details**: Are real joints, collars, fasteners, vents, bezels, lenses, and seams present where the real object requires them?
6. **Color Harmony**: Does the palette follow a cohesive 60–30–10 balance with restrained saturation?
7. **Design Consistency**: Do all sub-components share one unified shape language (no mismatched blocky primitives next to smooth curves)?
8. **Overall Premium Appearance**: Does the asset hold up under both `Studio Dark` and `Neutral Inspect` lighting (proving the geometry and materials—not just studio lighting—carry the quality)?

## 5. Acceptance Criteria
- Exported `.glb` passes strict world-space validation (`score = 100.0`, `critical_failures = []`, `bbox_min_y = 0.0 ± 0.01 m`).
- Preview lighting enhancements remain strictly inside `viewer.html` and never mask unmodeled or intersecting geometry.
- Zero Blender dependency; 100% deterministic Node.js Three.js generation.
