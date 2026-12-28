# Knowledge Guide — Architecture (Buildings & Rooms)

Covers exterior buildings, towers, castles, facades, and interior rooms (bedrooms, offices, living rooms).

## 1. Typical Component Structures
- **Exterior Building**: Foundation plinth, structural walls with recessed window/door openings, floor slabs/cornices, roof assembly (pitched, crenellated, or flat parapet), entrance portico, exterior trim (sills, lintels, mullions, gutters).
- **Interior Room**: Floor slab (with baseboards `0.08–0.12 m` high), 2–4 walls (omit 1–2 cutaway walls if an isometric/diorama room view is requested), ceiling (or open top for cutaway), recessed windows with frames/sills, door + casing, hero furniture + wall accents + lighting fixtures.

## 2. Real-World Proportions (Meters)
- **Standard residential ceiling height**: `2.60–3.00 m`; commercial `3.20–4.00 m`.
- **Exterior wall thickness**: `0.25–0.35 m`; interior partition wall `0.12–0.15 m`.
- **Standard doorway**: `0.90 m` wide × `2.10 m` tall.
- **Standard window**: sill height `0.85–0.95 m`, height `1.20–1.50 m`, recessed `0.10–0.18 m` inside wall depth.
- **Stair riser / tread**: riser `0.17–0.18 m`, tread `0.27–0.30 m`.

## 3. Construction Techniques
- Build walls with **real thickness** (extruded 2D floorplan or modular wall panels), never zero-thickness single planes.
- Cut window and door openings cleanly via `BOOLEAN` (`EXACT`) or modular pier/spandrel assembly, then insert separate frame, sill, and thin glass panes (`4–8 mm` thick).
- Use **linear arrays** for repeating window bays, crenellations, roof tiles, and floor planks.
- For room interiors, place furniture strictly inside inner wall bounds (`x_min + wall_t + margin`) so nothing clips through drywall.

## 4. Common Materials
- Concrete/plaster/stucco (`roughness=0.78..0.90`), brick/stone (`0.80..0.92`), satin hardwood flooring (`0.38..0.48`), painted trim (`0.35..0.45`), architectural glass (`transmission_weight=0.92`, `roughness=0.04`).

## 5. Detail Distribution
- **Primary**: Massing, roofline silhouette, window rhythm, room layout.
- **Secondary**: Window mullions, door frames, baseboards, roof overhang, balconies, stairs.
- **Tertiary**: Door handles, light switches, picture frames, gutters, stone quoins.

## 6. Common Mistakes
- Sticking flat blue rectangles onto the outside of a solid wall instead of recessing windows.
- Making doors `1.5 m` tall or `2.5 m` wide (destroys perceived architectural scale immediately).
- Rendering an enclosed 4-wall room from outside (camera sees only a solid box—use cutaway walls or interior camera!).

## 7. Validation & Export
- **Usage profile**: `game_static` or `render_hero`.
- **Checks**: Outward normals on exterior walls, inward-visible normals on interior rooms, zero Z-fighting between baseboards and walls (`+1 mm` proud).
- **Export**: `GLB`, `FBX`, `USD`.
