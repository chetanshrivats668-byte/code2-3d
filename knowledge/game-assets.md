# Knowledge Guide — Game Assets & Household Products

Covers real-time game props (crates, lanterns, weapons, barrels, modular kits) and everyday household products (mugs, lamps, kettles, bottles, kitchenware).

## 1. Typical Component Structures
- **Game Prop (e.g., Wooden Crate / Barrel / Lantern)**: Strong chunky silhouette readable at gameplay distance, reinforcing bands/corner brackets, handle/latch focal points, slightly exaggerated edge bevels (`5–12 mm`) that catch specular highlights cleanly under real-time lighting.
- **Household Product (e.g., Desk Lamp / Coffee Mug / Kettle)**: Weighted base (`Z = 0`), ergonomic handle or articulated arm (curve sweep), turned/revolved body (`create_revolved_shape` with real wall thickness via `make_hollow_shell`), lid/spout/switch details.

## 2. Real-World Proportions (Meters)
- **Coffee Mug**: Height `0.095 m`, outer diameter `0.082 m`, wall thickness `0.004 m`, handle loop `0.032 m` projection.
- **Mechanical Desk Lamp**: Base diameter `0.17–0.20 m`, lower arm `0.30–0.35 m`, upper arm `0.28–0.32 m`, shade diameter `0.15–0.18 m`, working height `0.42–0.52 m`.
- **Game Storage Crate**: `0.80–1.00 m` cube with recessed inner slats and proud outer frame rails (`0.06–0.08 m` wide).

## 3. Construction Techniques
- **Silhouette First**: Real-time game props rely on clean outer profile breaks (straps, rivets, recessed panels) rather than microscopic geometry.
- **Pivot Placement**: Set object origin at bottom-center (`0, 0, 0`) on `Z = 0` so level designers can snap props directly onto floors and tables.
- **Texture & Material Economy**: Consolidate into `1–3` shared PBR materials with clean non-overlapping Smart UV maps (`island_margin >= 0.02`).

## 4. Common Materials
- Glazed ceramic (`roughness=0.16`, `coat_weight=0.65`), matte painted metal (`roughness=0.38`), weathered wood (`roughness=0.62`), dark iron (`metallic=0.92`, `roughness=0.45`), warm emissive bulb (`emission_strength=6.0`).

## 5. Detail Distribution
- **Primary**: Instantly recognizable silhouette, functional handle/base/lid massing.
- **Secondary**: Recessed slats, hinge joints, shade vents, toggle switches.
- **Tertiary**: Fasteners, rubber foot pads, power cord stub, subtle bevels.

## 6. Common Mistakes
- Single-sided zero-thickness mugs or lamp shades (look paper-thin and vanish under backface culling).
- Floating origin offset meters away from the prop's base.
- Blowing `100,000+` triangles on a small tabletop prop.

## 7. Validation & Export
- **Usage profile**: `game_static`.
- **Checks**: Origin at bottom-center `Z = 0`, `tris <= 15,000` for standard props, UVs present, glTF-safe materials.
- **Export**: `GLB` (default), `FBX` (Unity/Unreal).
