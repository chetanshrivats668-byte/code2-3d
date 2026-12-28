# Knowledge Guide — Stylized Characters (and Organic Limitations)

Covers stylized, low-poly, chibi, cartoon, and mascot characters—plus explicit capability boundaries.

## Honest Capability Boundary
Code-driven procedural modelling excels at **stylized, geometric, low-poly, voxel, cartoon, and armored/mascot characters**. It is **NOT** well-suited for photorealistic human anatomy, lifelike facial likenesses, micro-skin pores, or intricate cloth simulation. Always disclose this limitation clearly if a user requests a photorealistic human actor or hyper-realistic creature, and offer a stylized/low-poly alternative or clean base-mesh blockout.

## 1. Typical Component Structures
- **Stylized Character**: Head (sculpted/subdivided ovoid + stylized hair volume + recessed/layered eyes + nose/brow landmarks), neck, tapered torso/chest + waist + pelvis, upper/lower arms with elbow loops + stylized mitten or 4/5-finger hands, upper/lower legs with knee loops + shoes/boots, outfit/accessories (collar, belt, backpack, cape).

## 2. Real-World Proportions (Meters)
- **Stylized Hero**: `1.65–1.80 m` tall (`6.0–7.0` head heights).
- **Cartoon / Chibi**: `0.90–1.20 m` tall (`2.5–3.5` head heights; oversized head `~0.35 m`, compact limbs).
- **Pose**: Author in a clean **A-pose** (arms angled `~35–45 deg` down, feet hip-width apart on `Z = 0`, facing `-Y`) so rigging and skinning deform cleanly.

## 3. Construction Techniques
- Use **parametric bilateral symmetry** (`for (const side of [-1, 1])`) with smooth `createLoft` torso/limb rings, `subdivideGeometry`, and `deformGeometry` (or optional Blender SubD only when explicitly requested).
- Place **at least 3 concentric quad edge loops** at shoulders, elbows, wrists, hips, knees, and ankles for deformation.
- Separate rigid accessories (glasses, hats, armor pads, shoes) as child meshes rather than extruding everything from one tangled skin mesh.

## 4. Common Materials
- Stylized matte skin (`roughness=0.55..0.65`, subtle warm tone), matte fabric clothing (`roughness=0.82..0.90`, `sheen_weight=0.4`), glossy stylized eyes (`roughness=0.06`, `coat_weight=0.8`), leather/rubber boots (`roughness=0.50..0.68`).

## 5. Detail Distribution
- **Primary**: Head-to-body ratio, expressive silhouette (hair, jacket, boots), clean A-pose.
- **Secondary**: Facial planes, clothing collars/cuffs/belts, shoe soles.
- **Tertiary**: Buttons, shoelaces, eye highlights, lapel pins.

## 6. Common Mistakes
- Uncanny valley: attempting realistic human lips/eyelids with primitive spheres.
- Modeling limbs without joint edge loops, causing severe candy-wrapper collapsing when rigged.
- Forgetting `use_clip=True` on Mirror, leaving an open seam down the character's center.

## 7. Validation & Export
- **Usage profile**: `animated_character`.
- **Checks**: All-quad joint flow, symmetric `X = 0` seam merged, feet resting on `Z = 0`, UVs unwrapped cleanly.
- **Export**: `GLB`, `FBX` (with Armature), `BLEND`.
