# 20 — Artistic Design Intelligence & Craftsmanship

## 1. When to Use This Guide
Consult this guide **before modelling any hero asset** (vehicles, furniture, robots, electronics, environments, or characters) whenever the goal is professional industrial or artistic visual quality rather than a quick blockout.

## 2. Why Technical Validity Is Not Artistic Quality
A model can pass every automated check (grounded at `y = 0`, exact dimensions, valid PBR materials) and still look like a 6/10 toy if it is assembled from unblended geometric primitives. Professional 3D assets read as **designed, manufactured, or grown** because they follow deliberate artistic principles:

### A. Visual Hierarchy & Detail Distribution (70 / 25 / 5 Rule)
Never spread equal detail uniformly across an entire object. Allocate visual density deliberately:
- **70% Primary Rest Areas**: Clean, continuous curved panels, fairings, and shells that give the eye calm surfaces to read the silhouette and catch studio light gradients.
- **25% Secondary Functional Forms**: Structural frames, joints, bezels, armrests, wheel arches, intakes, and mounting flanges that explain *how the object works*.
- **5% Tertiary & Micro Accents**: Fasteners, recessed panel seams, knurled knobs, vent louvers, stitching, and subtle brushed/woven micro-texture concentrated around functional focal zones.

### B. Shape Language & Design Consistency
Choose **one dominant shape vocabulary** and echo it across every sub-assembly:
- **Sleek Industrial / Automotive**: Swept Bézier/B-spline surfaces, taut crown radii, recessed dark shut-lines (`2–4 mm`), chamfered rims, flush glass.
- **Ergonomic / Soft-Tech**: Superquadric (`e1 ≈ 0.35–0.55`) cushions and housings, continuous tangent fillets (`createFilletedProfile`), smooth SDF blends (`opSmoothUnion`), warm matte fabrics paired with satin anodized aluminum.
- **Heavy Mechanical / Utilitarian**: Chamfered flanges, gusset ribs, hex bolt circles, cast-iron pedestals, machined chrome shafts, clear load paths from ground to actuator.

### C. Silhouette Readability & Negative Space
- Check the asset's silhouette from **all four cardinal elevations plus 3/4 perspective**. If blacked out to a flat shadow, the object must still be immediately recognizable.
- **Negative space** (the gap under a cantilevered chair seat, the hollow inside a hubless wheel, the daylight between a robot's torso and forearm, the open arch under a motorcycle tail) creates elegance and visual lightness.

### D. Real-World Manufacturing Logic
Ask how each part would physically be made and joined:
- **No accidental floating or raw interpenetration**: Where a leg meets a frame, add a **mounting collar, bracket, weld fillet, or recessed socket**.
- **Scale-appropriate edge treatments**: A `16 cm` smartphone has `0.5–1.5 mm` edge chamfers; a `75 cm` chair has `8–20 mm` fillets; a `2 m` motorcycle fairing has `25–60 mm` sweep radii.

## 3. Preventing Primitive-Looking Models
| Amateur Primitive Pattern | Professional Craftsmanship Replacement |
|---|---|
| Stacking raw `BoxGeometry` panels | Use `createSuperquadric` for soft housings/cushions, or `createBezierSurface` / `createBSplineSurface` with `thickness > 0` for curved panels |
| Gluing cylinders at sharp 90° T-junctions | Blend intersecting volumes with `extractSDFMesh` + `opSmoothUnion` or add a machined collar flange |
| Flat 2D extrusions with sharp corners | Pass vertices through `createFilletedProfile(pts, r)` before `createBeveledExtrusion` |
| Monotone uniform grey or overly noisy textures | Pair 3–4 harmonized PBR materials with subtle multi-scale roughness variation and directional brushing |

## 4. Reference-Driven Modelling Protocol
When working from reference images:
1. **Analyze visible silhouettes** across available viewpoints and mark primary landmark heights/widths as ratios of total height.
2. **Reconstruct cross-sections** (elliptical, squircle, airfoil, U-channel) rather than assuming circular/rectangular profiles.
3. **Identify material boundaries & shut-lines** (where painted metal meets rubber trim, glass, or fabric).
4. **Never hallucinate hidden geometry as fact**: Explicitly note assumptions for unseen rear/underside areas and design them conservatively using consistent functional logic.

## 5. Seven-Pass Quality-Driven Refinement Workflow
Do not advance a pass merely because code executed without errors:
1. **Pass 1 — Silhouette & Proportions**: Verify overall envelope, stance, negative space, and real-world scale.
2. **Pass 2 — Structural Geometry**: Establish load-bearing frames, pivots, sockets, and exact mating contacts.
3. **Pass 3 — Smooth Surfaces & Transitions**: Replace rough blockouts with superquadrics, Bézier/B-spline patches, variable lofts, and SDF smooth unions.
4. **Pass 4 — Functional Details (Tertiary)**: Add seams, recesses, fasteners, vents, calipers, lenses, and controls at scale-appropriate density.
5. **Pass 5 — Materials & Micro-Textures**: Assign harmonized PBR palettes (`brushed_anisotropic`, `twill_fabric`, `anodized_micro`, `layered_wood`, `leather_grain`) with restrained roughness variation.
6. **Pass 6 — Inspection & Targeted Correction**: Render 8 views + wireframe + closeup; inspect (or prepare comparison sheets for human review when multimodal viewing is unavailable) and fix defects surgically.
7. **Pass 7 — Optimization & Export**: Deduplicate shared materials/geometries, validate world-space bounds, and export `.glb` (+ requested secondary formats).

## 6. Acceptance Criteria
- Primary silhouette reads cleanly without relying on studio lighting tricks.
- Major transitions between components use fillets, collars, sockets, or SDF smooth blends.
- Detail follows a clear Primary / Secondary / Tertiary / Micro hierarchy with intentional rest areas.
