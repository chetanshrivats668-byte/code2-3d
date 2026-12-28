# 13 — Animation, Keyframe Tracks & Rigging (Three.js & glTF 2.0)

## 1. When to Use This Guide
Use this guide when an asset requires motion—rotating gears, spinning propellers, opening doors, hovering spaceships, blinking status beacons, or articulated robot limbs—exported cleanly inside `model.glb` as standard glTF 2.0 `animations`.

## 2. Why Hierarchical Pivots + `THREE.AnimationClip` Work Without Blender
glTF 2.0 natively supports keyframed node transforms (`translation`, `rotation` quaternion, `scale`) via `THREE.AnimationClip` and `THREE.KeyframeTrack`. By parenting every moving sub-assembly to a named `THREE.Group` positioned at its **exact mechanical joint or rotation axis**, `GLTFExporter` serializes real, playable animations directly into `model.glb` with zero external rigging tools.

## 3. Mathematical Foundations
- **Quaternion Rotation Keyframes (`QuaternionKeyframeTrack`)**: Avoid Euler gimbal lock by sampling rotation angles $\theta(t)$ along an axis $\hat{\mathbf{u}}$ into unit quaternions:
  $$\mathbf{q}(t) = \left(\hat{u}_x \sin\tfrac{\theta}{2},\; \hat{u}_y \sin\tfrac{\theta}{2},\; \hat{u}_z \sin\tfrac{\theta}{2},\; \cos\tfrac{\theta}{2}\right)$$
  For a full $360^\circ$ continuous loop, always provide at least **4 keyframes** ($0^\circ, 120^\circ, 240^\circ, 360^\circ$) because linear slerp between $0^\circ$ and $360^\circ$ takes the shortest path (0° rotation!).
- **Meshed Gear Angular Velocity Ratio**: Two externally meshed gears with $Z_1$ and $Z_2$ teeth rotate in opposite directions at speeds:
  $$\omega_2 = -\frac{Z_1}{Z_2} \omega_1$$

## 4. Implementation Details & Working Example
Exporting a looping animation clip from `source.mjs` through `scripts/js_toolkit/run_scene.mjs` and `exporter.mjs`:

```javascript
export function buildScene(THREE, helpers) {
  const root = new THREE.Group();
  root.name = "AnimatedGear_Root";

  const rotor = new THREE.Group();
  rotor.name = "DriveGear_Pivot"; // Unique name required for KeyframeTrack binding
  rotor.position.set(0, 0.16, 0);
  rotor.add(new THREE.Mesh(helpers.createInvoluteGear({ teeth: 24, module: 0.008 }), steelMat));
  root.add(rotor);

  // Build 360-degree continuous Z-axis rotation clip (4 keyframes)
  const times = [0, 1, 2, 3];
  const values = [];
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < times.length; i++) {
    q.setFromAxisAngle(axis, (i / (times.length - 1)) * Math.PI * 2);
    values.push(q.x, q.y, q.z, q.w);
  }
  const rotTrack = new THREE.QuaternionKeyframeTrack("DriveGear_Pivot.quaternion", times, values);
  const clip = new THREE.AnimationClip("SpinLoop", 3.0, [rotTrack]);

  helpers.groundObject(root, 0);
  return { root, animations: [clip], meta: { name: "animated_gear", seed: 42 } };
}
```

When `animations` is returned by `buildScene`, `exporter.mjs` passes `{ animations }` to `GLTFExporter.parseAsync(scene, options)`, embedding the clips into `model.glb`. `scripts/toolkit/validation.py` verifies `animation_count >= 1`, and `viewer.html` plays the clip automatically via `THREE.AnimationMixer`.

## 5. Parameter Selection
- **Loop Duration**: `2.0–4.0 s` for mechanical rotations and idle hovers; ensure final keyframe matches initial pose seamlessly.
- **Unique Node Names**: Every animated `THREE.Group` or `THREE.Mesh` must have a **unique, non-empty `.name`** matching the prefix in its `KeyframeTrack`.

## 6. Quality Improvement Methods
- **Local Pivot Placement**: Offset child meshes inside their pivot group so the pivot group's local origin `(0, 0, 0)` sits directly on the hinge pin or axle center.
- **Smooth Ease-In / Ease-Out**: For reciprocating motions (doors, pistons, bobbing), sample a cosine curve $y(t) = y_0 + A(1 - \cos(2\pi t / T)) / 2$ across 9–13 keyframes so motion never jerks at turnaround points.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Full 360° rotation does not move | Only 2 keyframes ($0^\circ$ and $360^\circ$) have identical quaternions | Use at least 4 keyframes ($0^\circ, 120^\circ, 240^\circ, 360^\circ$) |
| Animation track silently ignored in `.glb` | Duplicate or missing `.name` on animated node | Assign unique `.name` strings to every animated `THREE.Group` |
| Part orbits around world origin instead of hinge | Geometry offset was not compensated in pivot group | Place `pivotGroup.position` at the hinge and translate child mesh by `-hingeOffset` |

## 8. Acceptance Criteria
- `inspect_glb()` reports `animation_count >= 1` for animated assets.
- All animated nodes have unique names and rotate/translate cleanly around functional pivots without mesh interpenetration.
- Re-importing `model.glb` via `GLTFLoader` returns valid `gltf.animations` playable by `THREE.AnimationMixer`.
