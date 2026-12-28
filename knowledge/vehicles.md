# Knowledge Guide — Vehicles

Covers sports cars, sedans, trucks, motorcycles, aircraft, and sci-fi spacecraft.

## 1. Typical Component Structures
- **Ground Vehicle (Car)**: Main sculpted monocoque body (hood, cabin greenhouse, trunk/fastback), recessed wheel wells, 4 wheel assemblies (rubber tire + multi-spoke alloy rim + brake rotor/caliper), front grille + splitter, headlights/taillights with clear lenses, side mirrors, rear diffuser/exhausts, interior silhouette (darkened seats/dash behind tinted glass).
- **Spacecraft**: Central fuselage hull, cockpit canopy, bilateral wings/stabilizers, engine nacelles + glowing thruster nozzles, landing skids, panel plating and sensor antennae.

## 2. Real-World Proportions (Meters)
- **Sports Car**: Length `4.40–4.65 m`, width `1.88–2.00 m`, height `1.22–1.30 m`, wheelbase `2.65–2.75 m`, ground clearance `0.11–0.14 m`, wheel diameter `0.66–0.70 m` (`~2.1–2.3` wheel heights = roof height).
- **Wheel Track**: Outer tire face sits flush (`±1–2 cm`) with fender arch—never tucked deep inside or poking wildly outside.

## 3. Construction Techniques
- Use **bilateral Mirror modifier (`X = 0`)** for the entire chassis, wings, lights, and mirrors.
- Construct the vehicle body from **multi-section `createLoft` cross-sections** and `createCurveSweep` beltlines/pillars with smooth hood slope, wheel arches (`booleanCSG` or recessed wells), and beveled panels—never glue raw boxes together for a car or spacecraft.
- Build wheels using **revolved profiles (`create_revolved_shape`)** for the tire sidewall + rim barrel, plus a **radial array** of 5–10 spokes; instance the 1 wheel mesh across all 4 axles.
- Cut wheel arches cleanly and keep `3–5 cm` clearance between tire crown and fender lip.

## 4. Common Materials
- Metallic automotive clearcoat paint (`metallic=0.35`, `roughness=0.22`, `coat_weight=1.0`, `coat_roughness=0.04`).
- Tinted cabin glass (`base_color=0.06`, `roughness=0.04`, `transmission_weight=0.75`).
- Matte vulcanized rubber tires (`base_color=0.05`, `roughness=0.74`).
- Brushed alloy rims (`metallic=1.0`, `roughness=0.22`), emissive LED DRLs/taillights (`emission_strength=5.0`).

## 5. Detail Distribution
- **Primary**: Wedge/fastback silhouette, wheelbase-to-length ratio, cabin greenhouse slope.
- **Secondary**: Wheel wells, splitters, side intakes, wing/spoiler, headlights, mirrors.
- **Tertiary**: Door handle recesses, exhaust tips, brake calipers, wiper blades, badging.

## 6. Common Mistakes
- Square box tires or tires intersecting through the hood/fenders.
- Flat 2D windshields with no A-pillar rake angle.
- Placing wheels at `(0,0,0)` instead of resting bottom of tires on `Z = 0`.

## 7. Validation & Export
- **Usage profile**: `game_static` (split wheels as child objects with axle pivots for spinning/steering) or `render_hero`.
- **Checks**: All 4 tires rest at `Z = 0.0 ± 0.005 m`, smooth shading free of pinching across hood/roof.
- **Export**: `GLB`, `FBX`, `USD`.

## 8. Advanced Craftsmanship Algorithms (v2.1+)
- **Sculpted Monocoque & Fairings**: Construct upper/lower aerodynamic fairings, fuel tanks, and spacecraft hulls using thickened `createBezierSurface` / `createBSplineSurface` patches (`thickness: 0.014..0.035`) or `createVariableLoft` with 6+ shaped key cross-sections (sharp nose -> wide mid-body -> tapered tail).
- **Organic Blended Fuselage / Tank-to-Cowl**: Use `extractSDFMesh` with `opSmoothUnion` (`k = 0.06..0.14`) to smoothly blend cockpit nacelles, wing roots, or motorcycle tank-to-shroud bodywork without sharp primitive intersections.
- **Layered Wheel & Brake Assemblies**: Revolved tire profile (`createLathe`) with chamfered tread shoulders, recessed multi-spoke rim (`createFilletedProfile`), drilled steel brake rotor (`anisotropic_metal`), and contrasting anodized caliper with hydraulic line (`createCurveSweep`).
- **Visual Failure -> Correction**:
  - *Faceted primitive fuselage or boxy motorcycle tank* -> Replace with SDF blended core + thickened Bézier side cowlings and recessed panel seams.
  - *Toy-like shiny plastic body* -> Use `matte_painted_wear` or calibrated clearcoat `painted_metal` (`clearcoatRoughness: 0.10..0.18`) paired with dark `anodized_micro` mechanical chassis underneath.
