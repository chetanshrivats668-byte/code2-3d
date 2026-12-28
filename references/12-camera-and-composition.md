# 12 — Camera, Auto-Framing & Multi-Angle Composition

## 1. When to Use This Guide
Use this guide to frame assets consistently across scales—from a `16 cm` smartphone to a `9 m` castle—both in the interactive Three.js viewer and during automated Playwright multi-angle screenshot capture.

## 2. Why Analytical Bounding-Sphere Framing Works
Hardcoded camera coordinates (`camera.position.set(3, 2, 5)`) fail immediately when asset scale changes: a smartphone becomes a 10-pixel speck while a bedroom fills the viewport with a single wall. Computing camera distance analytically from the world-space `THREE.Box3` and vertical field of view guarantees **~70–80% viewport fill** on every model.

## 3. Mathematical Foundations
Given the model's world bounding box center $\mathbf{c}$, size $(S_x, S_y, S_z)$, and bounding sphere radius $R = \frac{1}{2}\sqrt{S_x^2 + S_y^2 + S_z^2}$, with vertical FOV $\theta_v$ (in radians) and aspect ratio $a = W/H$:
$$\theta_h = 2 \arctan\!\left(\tan(\theta_v / 2) \cdot a\right), \quad \theta_{\min} = \min(\theta_v, \theta_h)$$
$$d = \frac{R}{\sin(\theta_{\min} / 2)} \cdot k_{\text{pad}}, \quad k_{\text{pad}} \approx 1.15$$
Near and far clipping planes must also scale dynamically:
$$\text{near} = \max(0.001,\; d \cdot 0.01), \quad \text{far} = \max(50,\; d \cdot 20)$$
This prevents near-plane clipping on small handheld objects (`smartphone`) and far-plane clipping on large architectural models (`lowpoly_castle`).

## 4. Standard 8-View Inspection Camera Rig
Every `code23d` asset is rendered across 8 standardized views via `scripts/render.py`:
1. **`perspective`**: Hero 3/4 view at azimuth $+38^\circ$, elevation $+24^\circ$ (distance $d$).
2. **`front`**: $+Z$ axis facing the asset's front face at center height $c_y$.
3. **`back`**: $-Z$ axis revealing rear connections, cabling, spines, and vents.
4. **`left`**: $-X$ profile checking lateral silhouette and depth proportion.
5. **`right`**: $+X$ profile checking bilateral symmetry or asymmetrical attachments.
6. **`top`**: $+Y$ overhead view checking footprint, radial symmetry, and layout clearance.
7. **`wireframe`**: Hero 3/4 view with wireframe overlay revealing mesh density and topology.
8. **`closeup`**: Tighter $0.55 d$ framing focused on primary hero detail (bevels, textures, joints).

## 5. Implementation Details & Working Example
```javascript
function frameView(camera, controls, box, dirVec, pad = 1.15) {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const radius = Math.max(size.length() * 0.5, 0.01);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * pad;

  const dir = dirVec.clone().normalize();
  camera.position.copy(center).addScaledVector(dir, dist);
  camera.near = Math.max(0.001, dist * 0.01);
  camera.far = Math.max(50, dist * 20);
  camera.updateProjectionMatrix();

  controls.target.copy(center);
  controls.update();
}
```

## 6. Quality Improvement Methods
- **35–42° Lens FOV**: Use `fov = 38°` (equivalent to ~55 mm product lens) instead of wide `75°` FOV, which exaggerates perspective distortion on furniture, robots, and vehicles.
- **Cutaway Interior Framing**: For architectural rooms (`modern_bedroom`), leave two front/side walls open (or cutaway) so the `perspective`, `front`, and `right` cameras inspect the interior cleanly without being occluded by exterior walls.

## 7. Common Failure Patterns & Correction Strategies
| Failure Pattern | Root Cause | Correction Strategy |
|---|---|---|
| Asset clipped at front edge | Hardcoded `camera.near = 0.5` on a `0.16 m` object | Scale `near = Math.max(0.001, dist * 0.01)` |
| Camera stuck inside a room wall | Enclosed 4-wall room without cutaway | Build architectural interiors as 2-wall + floor + ceiling diorama cutaways |
| Cropped limbs or antennas | Computing distance from `max(size)` instead of bounding sphere radius | Use `size.length() * 0.5` with `pad = 1.15` |

## 8. Acceptance Criteria
- All 8 rendered views (`perspective`, `front`, `back`, `left`, `right`, `top`, `wireframe`, `closeup`) frame the complete asset with zero unintended clipping.
- `contact_sheet.png` tiles all views legibly with view labels for rapid review.
