# Knowledge Guide — Furniture

Covers chairs, office chairs, desks, dining tables, sofas, stools, cabinets, and shelving units.

## 1. Typical Component Structures
- **Office Chair**: 5-star caster wheelbase (5 radial legs + 5 dual-wheel casters), pneumatic gas cylinder + telescoping sleeve, under-seat tilt mechanism + lever, contoured seat pan + cushion, backrest spine + ergonomic lumbar frame, bilateral T-armrests with soft pads.
- **Desk / Table**: Tabletop slab (beveled edges), apron/frame rails, 4 legs or 2 sled/A-frame trestles, optional drawers with recessed pulls and cable grommet.
- **Sofa**: Base plinth + short angled legs, structural box frame + armrests, segmented seat cushions (2–3 separate cushions with seam gaps, never one solid brick), tilted backrest cushions.

## 2. Real-World Proportions (Meters)
- **Chair seat height**: `0.44–0.48 m` (office chair adjustable `0.45–0.54 m`).
- **Chair seat width × depth**: `0.46–0.52 m × 0.45–0.50 m`.
- **Office chair overall height**: `1.00–1.20 m`; 5-star base diameter `0.62–0.68 m`.
- **Desk / dining table height**: `0.73–0.76 m`; tabletop thickness `0.025–0.045 m`.
- **Sofa**: seat height `0.42–0.45 m`, total depth `0.85–0.98 m`, backrest height `0.80–0.90 m`.

## 3. Construction Techniques
- Use **curve sweeps (`create_curve_sweep`)** for bent-tube legs, armrests, and backrest spines.
- Use **radial arrays (`create_radial_array`)** for 5-star bases and caster assemblies.
- Model cushions from **subdivided rounded box cages** with subtle center bulge and pinched welt seams—never flat sharp cubes.
- Derive every vertical Z coordinate algebraically from the floor (`Z = 0`) upward so casters/legs touch `Z = 0` exactly.

## 4. Common Materials
- Brushed aluminum or matte powder-coated steel (`metallic=0.92..1.0`, `roughness=0.28..0.42`).
- Satin oak/walnut wood (`roughness=0.42..0.52`, subtle coat `0.15`).
- Woven mesh/fabric (`roughness=0.84..0.92`, `sheen_weight=0.45`).
- Vulcanized rubber casters (`base_color=0.05`, `roughness=0.72`).

## 5. Detail Distribution
- **Primary**: Overall silhouette, leg stance, seat-to-backrest angle (`100–108 deg`).
- **Secondary**: Armrest pads, lumbar support bar, tilt box under seat, drawer fronts.
- **Tertiary**: Height-adjustment paddle lever, caster yokes, edge chamfers (`3–8 mm`), screw heads.

## 6. Common Mistakes
- Modeling a 4-leg office chair instead of a realistic 5-star base.
- Making chair backrest 90 degrees bolt-upright (looks rigid and unnatural).
- Leaving casters floating `1–2 cm` above `Z = 0` or sinking into the floor.

## 7. Validation & Export
- **Usage profile**: `game_static` (real-time) or `render_hero` (archviz).
- **Checks**: Ground contact at `Z = 0`, applied scales, UVs present, `tris <= 25,000` for game props.
- **Export**: `GLB` (default), `FBX` (Unreal/Unity), `USD` (archviz/visionOS).

## 8. Advanced Craftsmanship Algorithms (v2.1+)
- **Sculpted Ergonomic Cushions**: Replace rounded boxes with `createSuperquadric({ rx, ry, rz, e1: 0.42, e2: 0.36 })` deformed with a subtle waterfall front-edge drop (`y -= 0.018 * max(0, z - 0.14)^1.5`) and side bolsters. Pair with `twill_fabric` or `leather_grain` multi-scale PBR textures.
- **Continuous S-Curve Backrest**: Build the lumbar shell from a thickened `createBezierSurface(controlGrid, { thickness: 0.018 })` or `createBSplineSurface` framed by a swept tubular rim (`createCurveSweep`) so the backrest curves smoothly in both X (wrap) and Y (S-curve lumbar).
- **Cast-Aluminum 5-Star Spider Hub**: Use `extractSDFMesh` with `opSmoothUnion` (`k = 0.035`) to fuse the central column boss smoothly into 5 tapered radial arms — eliminating visible cylinder-into-cylinder seams.
- **Visual Failure -> Correction**:
  - *Blocky armrest stalks* -> Replace with `createFilletedProfile` extruded brackets + recessed height-lock trigger + `createSuperquadric` soft PU arm pads.
  - *Flat single-color mesh* -> Apply `twill_fabric` with `texSize = toolkit.quality.textureSize` and contrasting matte nylon outer frame (`anodized_micro` / `matte_plastic`).
