# Knowledge Guide — Plants & Trees

Covers deciduous trees, pines/conifers, shrubs, potted houseplants, and stylized low-poly foliage.

## 1. Typical Component Structures
- **Deciduous Tree**: Root flare anchored into ground (`Z = 0`), curved tapered main trunk, 3–5 primary boughs splitting at `30–55 deg`, secondary sub-branches tapering outward, layered asymmetric foliage canopy clusters (never a single sphere).
- **Conifer / Pine**: Straight tapered trunk with tiered conical/drooping branch whorls decreasing in radius toward the crown apex.
- **Potted Plant**: Revolved ceramic/terracotta pot with rim lip, recessed soil mound, arched tapered stems (`create_curve_sweep`), curved instanced leaf blades.

## 2. Real-World Proportions (Meters)
- **Mature deciduous tree**: Height `5.0–12.0 m`, trunk DBH `0.30–0.65 m`, crown width `0.65–0.90 × height`, lowest primary branch at `~0.30–0.40 × height`.
- **Potted indoor plant**: Pot height `0.18–0.30 m`, total plant height `0.45–0.90 m`.

## 3. Construction Techniques
- Build trunks and recursive branches with **`create_procedural_branch`** seeded deterministically (`CODE23D_SEED`), following Leonardo da Vinci's cross-sectional area rule (`r_child ~ 0.65–0.72 * r_parent`).
- Build canopies from **12–40 overlapping instanced irregular foliage clusters** (displaced icospheres for stylized/low-poly, or curved multi-leaf twigs for mid-poly) placed around branch tips with seeded random rotation and `0.75–1.25` scale variation.
- Add root flare at the trunk base (`z = 0..0.35 m`) by widening base radius `1.35×`.

## 4. Common Materials
- Rough matte bark (`base_color=(0.18, 0.12, 0.08)`, `roughness=0.88..0.95`).
- Foliage green with subtle warmth (`base_color=(0.12, 0.28, 0.08)` to `(0.22, 0.36, 0.10)`, `roughness=0.55..0.72`—avoid neon `(0, 1, 0)` green!).
- Terracotta / glazed ceramic pots (`roughness=0.78` unglazed or `0.18` glazed).

## 5. Detail Distribution
- **Primary**: Trunk curve, branching silhouette, asymmetric layered crown volume.
- **Secondary**: Secondary limbs visible through gaps in the canopy, root flare.
- **Tertiary**: Twigs, subtle bark displacement, color variation across canopy clusters.

## 6. Common Mistakes
- "Lollipop tree": straight cylinder + single smooth sphere.
- Pure neon RGB green `(0.0, 1.0, 0.0)` leaves.
- Modeling 10,000 unique un-instanced leaves, blowing up RAM and GLB file size.

## 7. Validation & Export
- **Usage profile**: `game_static` (open leaf cards acceptable) or `render_hero`.
- **Checks**: Reproducibility with fixed seed, trunk grounded at `Z = 0`, triangle count within budget.
- **Export**: `GLB`, `FBX`, `USD`.
