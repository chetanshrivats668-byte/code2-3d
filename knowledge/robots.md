# Knowledge Guide — Robots & Articulated Mechs

Covers humanoid robots, service bots, robotic arms, quadrupeds, and autonomous drones.

## 1. Typical Component Structures
- **Humanoid / Service Robot**: Armored torso shell + internal dark mechanical core/chassis, articulated neck + head with visor/sensor optics, shoulder pauldrons + dual-axis shoulder joints, upper/lower arms with elbow clevis hinges + articulated hands/grippers, pelvis block + hip joints, upper/lower legs + knee actuators + wide flat stability feet.
- **Articulated Robotic Arm**: Heavy bolted pedestal base, rotating waist turret, shoulder clevis, lower boom, elbow actuator, forearm tube, 3-axis wrist, parallel-jaw gripper.

## 2. Real-World Proportions (Meters)
- **Humanoid Robot**: Height `1.50–1.85 m`, shoulder width `~0.26–0.30 × height`, leg length `~0.48–0.52 × height`, foot length `~0.15 × height` for believable balance.
- **Desktop Cobot Arm**: Reach `0.60–0.85 m`, base diameter `0.16–0.20 m`.

## 3. Construction Techniques
- **Two-Layer Design Rule**: Build an inner dark structural skeleton (cylindrical actuators, clevis joints via `create_mechanical_joint`, piston rods) AND outer beveled armor plates wrapped around it with `3–8 mm` panel gaps. This immediately reads as engineered robotics rather than stacked toy blocks.
- Use **bilateral Mirror (`X = 0`)** for symmetric limbs and armor, then separate L/R limbs under named pivot `Empty` objects (or rigid Armature bones) at every joint center.
- Route flexible hydraulic/power cables across joints using `create_curve_sweep`.

## 4. Common Materials
- Painted matte/satin ceramic-white or tactical armor (`roughness=0.28..0.38`, `coat_weight=0.4`).
- Dark gunmetal inner frame (`metallic=0.90`, `roughness=0.40`).
- Exposed hydraulic chrome pistons (`metallic=1.0`, `roughness=0.08`).
- Glowing optical visor / status strips (`led_emissive_cyan`, `emission_strength=5.0`).

## 5. Detail Distribution
- **Primary**: Silhouette stance, torso-to-limb balance, recognizable head/visor read.
- **Secondary**: Mechanical joint housings, armor plates, cable conduits, thruster/cooling vents.
- **Tertiary**: Fastener bolts, warning stripe panels, recessed sensor lenses.

## 6. Common Mistakes
- Connecting limbs directly into flat boxes with no visible mechanical joint or clearance to rotate.
- Placing joint pivots at the middle of the thigh instead of the hip/knee center.
- Center of mass overhanging outside the foot support polygon (looks ready to tip over).

## 7. Validation & Export
- **Usage profile**: `animated_character` (if rigged) or `game_static`.
- **Checks**: Both feet flat on `Z = 0`, zero unintended limb clipping in rest pose, clean parent-child hierarchy.
- **Export**: `GLB`, `FBX`, `BLEND`.

## 8. Advanced Craftsmanship Algorithms (v2.1+)
- **Sculpted Bio-Mechanical Armor**: Model the chest carapace, helmet dome, and shoulder pauldrons using `extractSDFMesh` (`opSmoothUnion` for chest/clavicle flow + `opSmoothSubtract` for recessed visor and vent cavities) or thickened `createBezierSurface` armor plates hovering `4–6 mm` over the dark inner frame.
- **Contoured Limbs & Actuators**: Replace plain cylinder limbs with `createVariableLoft` tapered forearm/shin housings (`5+` cross-section rings with chamfered ridges) and `createSuperquadric` hip/shoulder servo drums with machined bolt rings.
- **Purposeful Mechanical Connections**: Every limb junction must expose a real clevis fork, axle pin, rubberized cable conduit (`createCurveSweep`), and chamfered collar (`createFilletedProfile`) — never jam a cylinder directly into a box.
- **Visual Failure -> Correction**:
  - *Stacked primitive mannequin* -> Separate inner dark `anodized_micro` endoskeleton from sculpted `matte_painted_wear` outer armor shells with deliberate negative-space gaps.
  - *Flat dead visor* -> Recess a curved `display_glass` shield over an internal emissive optical sensor array (`emissive_cyan` / `emissive_amber`) inside a beveled bezel.
