# Knowledge Guide — Mechanical Parts

Covers spur/helical gears, brackets, flanges, fasteners, linkages, bearings, and parametric enclosures.

## 1. Typical Component Structures
- **Spur Gear**: Outer toothed rim (exact pitch radius $r_p = m \cdot Z / 2$, addendum $r_a = r_p + m$, dedendum $r_d = r_p - 1.25 m$), recessed web with weight-reduction holes, raised central hub boss, bore hole + rectangular keyway slot.
- **Mounting Bracket**: Base flange with mounting bolt holes (`ISO M3–M8` clearance), perpendicular gusseted arm, stiffening rib/gusset, filleted inner corner (`r >= 2 * wall`) to reduce stress concentration.
- **Parametric Enclosure**: Bottom shell with inner mounting standoffs + wall thickness `>= 2 mm`, recessed lip/tongue-and-groove mating seam (`0.25–0.35 mm` radial clearance), top lid with countersunk screw bosses.

## 2. Real-World Proportions (Millimeters -> Meters)
- **Spur Gear (`module = 2 mm`, `24 teeth`)**: Pitch diameter `48 mm` (`0.048 m`), face width `12–16 mm`, bore `10–12 mm`, hub diameter `22 mm`.
- **Standard Bolt Clearances (FDM / CNC)**: M3 = `3.4 mm`, M4 = `4.5 mm`, M5 = `5.5 mm`, M6 = `6.6 mm`.

## 3. Construction Techniques
- Use **Three.js (`createInvoluteGear`, `createBeveledExtrusion`, `booleanCSG`)** as the default engine for mechanical assemblies, visualization, animation, and `.glb`/`.stl` export; use **Python (`pymesh.py` + optional `manifold3d`)** when watertight CSG solids are required, or optional legacy CadQuery/Blender only if explicitly requested.
- Generate gear profiles parametrically via `create_parametric_profile_extrusion` using true involute or symmetric trapezoidal-filleted tooth geometry—never stick rectangles onto a cylinder.
- Cut bores, keyways, and lightening holes cleanly with manifold `EXACT` booleans or direct 2D profile rings, then chamfer all sharp edges (`0.5–1.0 mm`).

## 4. Common Materials
- Machined steel / stainless (`metallic=1.0`, `roughness=0.22..0.32`).
- Bead-blasted anodized aluminum (`metallic=0.95`, `roughness=0.38`).
- Brass / bronze bushings (`base_color=(0.82, 0.64, 0.28)`, `metallic=1.0`, `roughness=0.26`).
- Molded nylon/Delrin gears (`metallic=0.0`, `roughness=0.40`).

## 5. Detail Distribution
- **Primary**: Pitch diameter, tooth count, bore/keyway alignment, mounting hole pattern.
- **Secondary**: Recessed webs, hub bosses, stiffening ribs, chamfers/fillets.
- **Tertiary**: Countersinks, set-screw holes, engraved markings (optional).

## 6. Common Mistakes
- Wrong tooth count or unequal tooth spacing.
- Zero clearance between mating shafts/holes or lid/box rims.
- Non-watertight meshes (`boundary_edges > 0`) exported to STL for 3D printing.

## 7. Validation & Export
- **Usage profile**: `mechanical_cad` or `print_3d`.
- **Checks**: Strict dimensional tolerance (`<= 2%`), `boundary_edges == 0`, `non_manifold_edges == 0`, `degenerate_faces == 0`.
- **Export**: `STEP` (CadQuery), `STL` (3D print, check mm scale), `GLB` (web/animation).
