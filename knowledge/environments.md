# Knowledge Guide — Environments & Low-Poly Scenes

Covers low-poly dioramas, medieval castles, island scenes, terrain patches, and multi-asset environments.

## 1. Typical Component Structures
- **Environment Diorama**: Ground terrain base (layered plinth or displaced heightfield grid), hero focal landmark (castle keep, cabin, bridge, shrine), secondary framing structures (towers, walls, paths, docks), instanced environmental dressing (trees, rocks, boulders, bushes, fences, lanterns), water plane (if applicable).

## 2. Real-World Proportions (Meters)
- **Diorama Footprint**: `12 × 12 m` to `40 × 40 m` (or scaled modular tile units of `2 m` / `4 m`).
- **Castle Curtain Wall**: Height `6.0–9.0 m`, thickness `1.5–2.2 m`, crenellation merlons `0.8–1.0 m` wide × `1.0 m` tall.
- **Castle Corner Tower**: Diameter `4.5–6.5 m`, height `10.0–15.0 m` (`~1.5×` curtain wall height).
- **Scale Consistency Rule**: Anchor every prop (doors `2.1 m`, trees `5–9 m`, boulders `0.5–1.8 m`) to the same human-scale yardstick (`1.75 m`) so nothing looks like a mismatched miniature.

## 3. Construction Techniques
- **Terrain Base**: Build a subdivided grid displaced with deterministic `mathutils.noise` (flat plateau in the center for buildings, rolling relief around the perimeter).
- **Modular Kit + Instancing**: Build 1 tower, 1 wall segment, 2–3 tree variants, and 3 rock variants, then instantiate them across the scene with seeded rotation/scale jitter (`obj.copy()`).
- **Ground Snapping**: Query the terrain height function `terrain_z(x, y)` and embed building foundations/rocks `0.15–0.30 m` *into* the slope so nothing floats on hillsides.

## 4. Common Materials
- Harmonized limited palette (5–8 matte/satin materials): warm stone (`roughness=0.84`), slate/terracotta roofs (`0.65`), grass green (`0.82`), dirt path (`0.90`), bark (`0.90`), reflective stylized water (`roughness=0.08`, `transmission_weight=0.5`).

## 5. Detail Distribution
- **Primary**: Terrain silhouette, hero landmark height hierarchy (keep > towers > walls > courtyard).
- **Secondary**: Gatehouse arch, drawbridge, pitched roofs, trees framing the composition.
- **Tertiary**: Banners, torches, wooden barrels, stepping stones, perimeter rocks.

## 6. Common Mistakes
- Floating trees or castle walls on uneven terrain slopes.
- Mixing photorealistic high-poly assets with flat-shaded low-poly trees in the same scene.
- Neglecting the back/courtyard interior of a castle (looks hollow from `top.png` or `back.png`).

## 7. Validation & Export
- **Usage profile**: `game_static`.
- **Checks**: Instancing keeps triangle count reasonable (`<= 50,000` tris for low-poly dioramas), zero floating props, consistent art style across all objects.
- **Export**: `GLB`, `FBX`, `BLEND`.
