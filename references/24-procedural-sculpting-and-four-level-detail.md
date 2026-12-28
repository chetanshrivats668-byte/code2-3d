# Reference 24 — Digital Sculpting Through Code & Four-Level Detail Intelligence

## 1. Procedural Digital Sculpting (`scripts/js_toolkit/sculpt.mjs`)
True 3D craftsmanship requires localized, organic, and tactile form shaping beyond rigid CAD primitives. `code23d` provides a pure-JS procedural sculpting engine operating directly on any `THREE.BufferGeometry`:

### 1.1 Mathematical Falloff Kernel (Wendland $C^2$)
Every brush and ridge operator uses the compactly supported Wendland $C^2$ radial basis function for normalized distance $r = \|\mathbf{v} - \mathbf{c}\| / R \in [0, 1]$:
$$w(r) = (1 - r)^4 (4r + 1)$$
Because $w(1) = w'(1) = w''(1) = 0$, sculpted strokes blend with **zero visible seam ring** into surrounding curvature.

### 1.2 Available Sculpting Operators
- **`sculptBrush(geom, { center, radius, strength, mode, direction })`**:
  - `inflate`: Pushes vertices outward/inward along vertex normals (cheeks, brow ridges, bolster cushions).
  - `pinch`: Pulls vertices laterally toward the stroke center to sharpen ridges and folds.
  - `crease`: Simultaneously pinches laterally and carves along the normal for crisp panel seams, brow furrows, and stitch grooves.
  - `flatten`: Projects local vertices onto the weighted tangent plane (chiseled planes, cheekbones, planar facets).
  - `grab`: Translates a localized region along `direction` (organic posture tweaks, asymmetric drape pull).
- **`sculptCreasePath(geom, points, { radius, depth, pinch })`**: Carves or raises a continuous groove or ridge along any 3D polyline (clothing seams, anatomical collarbones, leather stitching, armor parting lines).
- **`sculptMuscleRidge(geom, start, end, { radius, height, peakT })`**: Builds smooth anatomical muscle bellies (sternocleidomastoid, deltoid, trapezius, bicep) with asymmetric longitudinal sine-squared tapering.
- **`sculptFabricWrinkles(geom, { origin, axis, foldCount, amplitude, wavelength, tensionWarp, maskFn })`**: Generates pinched-valley / rounded-crest cloth drapery folds warped by FBM tension fields.
- **`applyProceduralDisplacement(geom, heightFn, { scale, clamp })`**: True geometric vertex displacement along normals (chiseled stone, tree bark, hammered metal, skin/leather pores).
- **`sculptSmoothPass(geom, { iterations, lambda, mu })`**: **Taubin volume-preserving fairing** ($\lambda = 0.45$, $\mu = -0.48$) that eliminates voxel/sculpt noise without shrinking the silhouette.

### 1.3 Working Example: Sculpted Anatomical Form + Drapery
```javascript
// Start from SDF smooth-blended torso/neck/head, then sculpt anatomy & drapery folds
let bustGeo = toolkit.extractSDFMesh(anatomySDF, bounds, 56, { smoothIterations: 2 });

// 1. Add sternocleidomastoid neck muscles & clavicle ridges
toolkit.sculptMuscleRidge(bustGeo, [-0.045, 0.25, 0.02], [-0.015, 0.14, 0.065], { radius: 0.028, height: 0.009 });
toolkit.sculptMuscleRidge(bustGeo, [0.045, 0.25, 0.02], [0.015, 0.14, 0.065], { radius: 0.028, height: 0.009 });

// 2. Carve collarbone hollow & orbital brow crease
toolkit.sculptCreasePath(bustGeo, [[-0.08, 0.155, 0.058], [0, 0.145, 0.072], [0.08, 0.155, 0.058]], {
  radius: 0.022, depth: 0.006, pinch: 0.3,
});

// 3. Apply subtle chiseled marble surface irregularity + Taubin fairing
toolkit.applyProceduralDisplacement(bustGeo, (x, y, z) => toolkit.fbm3D(x * 24, y * 24, z * 24, 3, 91), { scale: 0.0012 });
toolkit.sculptSmoothPass(bustGeo, { iterations: 1, lambda: 0.35, mu: -0.37 });
```

## 2. Four-Level Detail Intelligence
Construct every asset systematically from macro massing down to surface microstructure:

| Level | Focus | Geometric Scale | Primary Tools |
| --- | --- | --- | --- |
| **1. Primary** | Iconic silhouette, gesture, real-world bounding dimensions, grounding at `y = 0` | `100%–20%` of asset size | `extractSDFMesh`, `extractDualContouring`, `subdivideCatmullClark`, `createVariableLoft` |
| **2. Secondary** | Major structural & functional sub-assemblies (limbs, bezels, fairings, joints, cushions, doors) | `20%–3%` of asset size | `createNURBSSurface`, `createBezierSurface`, `createSuperquadric`, `createFilletedProfile`, `sculptMuscleRidge` |
| **3. Tertiary** | Functional & manufacturing details (fasteners, panel seams, knurled crowns, vents, stitch grooves, calipers, drapery folds) | `3%–0.3%` of asset size | `sculptCreasePath`, `sculptFabricWrinkles`, `createInvoluteGear`, chamfered collars, recessed ports |
| **4. Micro** | Tactile surface microstructure (brushed metal grain, pores, scratches, marble veins, carbon weave, patina cavities) | `< 0.3%` of asset size | `createLayeredPBRMaterial` (2K/4K `map`, `roughnessMap`, `metalnessMap`, `normalMap`, `aoMap`) & `applyProceduralDisplacement` |

### Geometry vs. Texture Decision Rule
- **Use Real Geometry** when a feature breaks the **silhouette** at the intended viewing distance (`> 1.5 px` apparent height in a `1200×900` hero or closeup shot): chamfers, recessed dials, cooling fins, drapery folds, stitches on close-up luxury leather, watch hands/gears, anatomical muscles.
- **Use 2K/4K Normal + Roughness + AO Maps** when detail is purely interior surface microstructure (`< 1 px` silhouette impact): brushed anisotropy, bead-blasted aluminum, micro-pores, woven twill, fine patina, marble veining.

## 3. Failure Patterns & Corrections
- **Mesh tearing / self-intersection from strong brush strokes**: Always verify mesh density before sculpting (`adaptiveSubdivideByCurvature` or `sdfResolution >= 48`) and keep single-pass `depth <= 0.35 * radius`.
- **Clay-blob organic anatomy**: Follow every `sculptMuscleRidge` with a gentle `flatten` or `sculptCreasePath` plane break—real anatomy and industrial design alternate between soft convex volumes and crisp structural planes.
- **Noisy high-frequency displacement**: Never apply raw white noise to vertex positions; use low-amplitude band-limited `fbm3D` (`scale <= 0.002 * assetSize`) followed by 1 pass of `sculptSmoothPass`.
