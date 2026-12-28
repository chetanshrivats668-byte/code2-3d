# Knowledge Guide — Consumer Electronics

Covers smartphones, laptops, tablets, headphones, cameras, speakers, and desk monitors.

## 1. Typical Component Structures
- **Smartphone**: Machined metal perimeter frame (chamfered pill/rounded-rectangle profile), flush front glass display with thin bezel, rear glass/matte backplate, raised camera island with 2–3 ringed lens barrels + LED flash, tactile side buttons (power, volume), bottom USB-C port recess + speaker grille holes.
- **Laptop**: Hinged lower aluminum chassis (recessed keyboard well, individual keycap array, recessed glass trackpad, side ports) + thin display lid with rubber bezel gasket and screen plane.

## 2. Real-World Proportions (Meters)
- **Smartphone**: Height `0.148–0.162 m`, width `0.071–0.078 m`, thickness `0.0078–0.0088 m`, corner radius `0.010–0.013 m`, camera bump protrusion `0.0025–0.004 m`.
- **Laptop (14-inch)**: Width `0.312 m`, depth `0.221 m`, closed thickness `0.0155 m`, screen bezel `0.006 m`.

## 3. Construction Techniques
- Construct the outer frame from a **rounded-rectangle 2D profile extrusion** or `create_rounded_box` with smooth corner fillets (`segments=6..8` on corners) and tight perimeter chamfers (`0.5–1.0 mm`).
- Use **revolved/beveled cylinders** for camera lens rings with recessed dark glass elements inside.
- Keep thin screens and glass faces offset by `0.2–0.4 mm` from backing plates to prevent Z-fighting in real-time viewers.
- Use `create_linear_array` for speaker holes and keycaps.

## 4. Common Materials
- Brushed titanium/anodized aluminum frame (`metallic=0.95..1.0`, `roughness=0.24..0.34`).
- Glossy oleophobic display glass (`base_color=0.02`, `roughness=0.04`, `coat_weight=1.0`).
- Frosted matte rear glass (`roughness=0.32`, subtle specular).
- Dark optical lens coatings (`base_color=0.01..0.04`, `roughness=0.03`).

## 5. Detail Distribution
- **Primary**: Thinness, corner curvature, camera island proportion.
- **Secondary**: Individual lens rings, side buttons, USB-C cutout, speaker grille.
- **Tertiary**: Antenna band lines (`1 mm` breaks on metal frame), micro-chamfers around ports.

## 6. Common Mistakes
- Making a smartphone `2.5 cm` thick like a brick instead of `~8 mm`.
- Leaving sharp `90 deg` corners on handheld electronics.
- Z-fighting between the display plane and chassis front face.

## 7. Validation & Export
- **Usage profile**: `render_hero` or `game_static`.
- **Checks**: Tight dimension tolerance (`<= 5%`), zero Z-fighting, camera `clip_start <= 0.005 m` for close-ups.
- **Export**: `GLB`, `USD`, `BLEND`.

## 8. Advanced Craftsmanship Algorithms (v2.1+)
- **Precision Enclosure Shells**: Build handheld and desktop housings from `createFilletedProfile` (continuous G1 corner tangents) extruded with tight micro-bevels (`0.8–1.5 mm`), or `createSuperquadric` (`e1: 0.18, e2: 0.18`) for sculpted ergonomic mice, earbuds, and camera grips.
- **Surface Microstructure**: Apply `anodized_micro` for bead-blasted aluminum enclosures and `anisotropic_metal` for diamond-cut chamfers, rotary dials, and lens barrels — keeping normal strength subtle (`0.16..0.24`) so reflections stay crisp.
- **Visual Failure -> Correction**:
  - *Sharp razor edges* -> Add a `0.8–1.5 mm` chamfer ring or use `createSuperquadric` with controlled squareness (`e = 0.15..0.25`).
  - *Sticker-flat ports and buttons* -> Recess dark port cavities (`2–4 mm` deep) with metallic inner lip bezels and raised chamfered buttons.
