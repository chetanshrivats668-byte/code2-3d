# 11 — Lighting & Environment Setup (Three.js WebGL)

## 1. When to Use This Guide
Use this guide when configuring studio inspection lighting, neutral look-dev lighting, or scene-specific lighting for interactive Three.js viewers (`scripts/js_toolkit/viewer_builder.mjs`) and automated Playwright multi-angle renders (`scripts/render.py`).

## 2. Why Dual-Mode Lighting + IBL Matters
Physically Based Rendering (PBR) materials—especially metals (`metalness > 0.7`) and glass (`transmission > 0.5`)—depend on **Image-Based Lighting (IBL)** for specular reflections. Without an environment map (`scene.environment`), metallic parts render pitch black even under bright directional lights. `code23d` solves this with zero external HDRI downloads by using Three.js's built-in `RoomEnvironment` processed through `PMREMGenerator`.

## 3. Mathematical Foundations
- **Tone Mapping (ACES Filmic)**: Maps high-dynamic-range linear radiance $L \in [0, \infty)$ into display sRGB $[0, 1]$ with smooth highlight roll-off:
  $$f(x) = \frac{x(2.51x + 0.03)}{x(2.43x + 0.59) + 0.14}$$
  Configure `renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;`.
- **Three-Point Studio Ratio**:
  - **Key Light** (directional, shadow-casting): $2.2\text{–}2.8$ intensity at $45^\circ$ azimuth, $45^\circ$ elevation.
  - **Fill Light** (directional, softer, opposite side): $0.7\text{–}1.0$ intensity (roughly $1:3$ key-to-fill contrast ratio).
  - **Rim / Back Light**: $1.0\text{–}1.4$ intensity behind the asset to separate dark silhouettes from the studio backdrop.
- **Shadow Frustum Sizing**: Fit the orthographic directional shadow camera tightly to the model's bounding sphere radius $R$ (`left = -1.6R`, `right = 1.6R`, `top = 1.6R`, `bottom = -1.6R`) so shadow texels (`2048x2048`) stay crisp regardless of whether the asset is a `0.16 m` smartphone or an `8.9 m` castle.

## 4. Implementation Details & Working Example
```javascript
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.85;

// Studio 3-point rig scaled to bounding radius R
const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.4);
keyLight.position.set(1.6 * R, 2.4 * R, 1.8 * R);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.02;

const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.85);
fillLight.position.set(-1.8 * R, 1.2 * R, 1.0 * R);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.2);
rimLight.position.set(0.0, 1.6 * R, -2.2 * R);

const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x334155, 0.55);
scene.add(keyLight, fillLight, rimLight, hemiLight);
```

## 5. Parameter Selection
- **Studio Mode** (`lighting = "studio"`): Warm key (`#fff6ea`), cool fill (`#dce8ff`), rim highlight, `RoomEnvironment` IBL, soft ground shadow receiver. Best for showcase renders and material evaluation.
- **Neutral Inspection Mode** (`lighting = "neutral"`): Flat white directional + hemisphere lights, no color cast. Best for verifying raw albedo accuracy, silhouette defects, and seam alignment.

## 6. Quality Improvement Methods
- **Scale-Adaptive Shadow Bias**: Always set `shadow.normalBias = 0.02 * Math.max(0.1, R)` to eliminate shadow acne on thin curved surfaces and avoid peter-panning on tiny objects like smartphones.
- **Ground Contact Shadow Plane**: Place a `ShadowMaterial({ opacity: 0.28 })` plane at `y = 0.0` so grounded objects visually anchor to the floor without cluttering orthographic views.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Black chrome / dark steel | Missing `scene.environment` | Attach `PMREMGenerator` + `RoomEnvironment` |
| Striped shadow acne on curved faces | `shadow.bias = 0` | Set `shadow.bias = -0.0004` and `shadow.normalBias = 0.02` |
| Blown-out white highlights | `toneMapping` left at `NoToneMapping` or exposure too high | Use `ACESFilmicToneMapping` at exposure `1.0–1.1` |

## 8. Acceptance Criteria
- Both Studio and Neutral lighting presets toggle cleanly in `viewer.html`.
- Metals show crisp environment reflections; shadows ground the object cleanly at `y = 0.0`.
- Zero clipped whiteout or unreadable crushed black regions across all 8 rendered views.
