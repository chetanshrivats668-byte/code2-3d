# Knowledge Guide — Style Intelligence (12 Visual Styles)

Maintain strict art-direction consistency across geometry density, bevel width, proportions, color saturation, and material roughness. Never mix unrelated styles unless explicitly requested.

| Visual Style | Geometry Density & Shading | Edge / Bevel Strategy | Proportions & Silhouette | Materials & Palette |
| :--- | :--- | :--- | :--- | :--- |
| **1. Low-Poly** | `500–8,000` tris; crisp **flat shading** (`use_smooth=False`) | Deliberate faceted planes; minimal or 1-segment chamfers | Slightly chunky, simplified silhouettes | Matte/satin (`roughness=0.55..0.85`), clean curated color blocks |
| **2. Stylized** | `5,000–30,000` tris; smooth shading + weighted normals | Generous rounded bevels (`2–3` segments) catching soft highlights | Slightly exaggerated focal features (larger handles, bold curves) | Rich harmonious saturation, subtle roughness variation (`0.35..0.75`) |
| **3. Cartoon** | `3,000–20,000` tris; smooth rounded SubD silhouettes | Thick soft fillets, zero harsh razor edges | Exaggerated squash/stretch ratios (e.g., chunky tires, big head) | High-contrast readable colors, soft satin plastic/matte look |
| **4. Realistic Hard-Surface** | `15,000–120,000` tris; smooth + weighted normals | Physically accurate tight chamfers (`0.5–4 mm`), nested bevels | Strict real-world ergonomic & engineering dimensions | Physically calibrated PBR (`assets/material_presets.json`), micro-roughness breakup |
| **5. Architectural** | Clean planar quads + recessed openings | Crisp `3–10 mm` architectural chamfers on masonry/wood | Exact building code standards (doors `2.1 m`, ceilings `2.8 m`) | Restrained neutral stone/plaster/wood/glass palette |
| **6. Industrial** | Functional heavy-duty frames, exposed joints & fasteners | Chamfered plates (`2–5 mm`), welded gussets, ribs | Utilitarian, heavy structural thickness | Gunmetal, safety yellow/orange accents, raw aluminum, matte rubber |
| **7. Futuristic / Sci-Fi** | Layered armor shells, canted angles, recessed light strips | Crisp multi-angle chamfers + deliberate panel seam grooves | Sleek aerodynamic wedges or bold brutalist symmetry | White/dark ceramic matte + gunmetal + glowing cyan/amber emissives |
| **8. Minimalist** | Ultra-clean pure forms, minimal part count | Continuous uniform fillets, flush seams | Balanced geometric harmony, zero clutter | Monochromatic/warm neutral palette (`2–3` refined materials) |
| **9. Voxel** | Strict uniform cubic grid (`voxel_size` constant) | Sharp `90 deg` cubes (or tiny `0.02 * voxel` micro-bevel) | Quantized integer grid coordinates `(ix, iy, iz)` | Flat/matte discrete color blocks per voxel |
| **10. Isometric** | Designed for orthographic `~35.264 deg` elevation, `45 deg` azimuth | Chunky readable bevels visible at diorama distance | Cutaway 2-wall interiors, slightly elevated prop scale for readability | Soft warm daylight palette, clean material separation |
| **11. Game-Ready** | Strict budget (`2k–50k` tris), shared mesh instances, LODs | Silhouette-focused bevels; bake fine surface details to normals | Grounded pivot at `(0,0,0)`, modular grid-snapped extents | Export-safe Principled BSDF / baked PBR maps (`1024–2048 px`) |
| **12. CAD-Oriented** | Exact analytical B-Rep (CadQuery) or watertight high-res mesh | Exact engineering fillets/chamfers (`R1`, `R2`, `C0.5`) | Exact millimeter tolerances & functional clearances | Neutral matte inspection shaders (plastic/aluminum) or raw STL/STEP |

## Style Consistency Rules
1. Lock the style in `specification.json["style"]` during Stage 1.
2. Match shading mode (`flat` for low-poly/voxel vs. `smooth + weighted normals` for stylized/realistic/sci-fi) uniformly across every sub-object.
3. Keep bevel width scale consistent across neighboring components so parts look manufactured in the same world.
