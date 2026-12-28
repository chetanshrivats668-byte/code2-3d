import * as THREE from 'three';

/**
 * Texel Density Intelligence & Advanced UV Projection System (code23d v3.1)
 * Grounded in Khronos Asset Creation Guidelines 2.0 & Three.js Texture specs:
 * - Physical texel density planner (1K / 2K / 4K / optional 8K based on area & view distance)
 * - Planar, Cylindrical (seam-aware), Spherical, and Box/Triplanar UV projections
 * - Quantitative UV distortion & texel density consistency analyzer
 */

/**
 * Plan optimal power-of-two texture resolution based on physical surface area,
 * expected close-up viewing distance, UV coverage, fidelity mode, and memory budget.
 * Never silently degrades EXTREME_FIDELITY; reports memory caveats transparently.
 */
export function planTexelDensity({
  surfaceAreaM2 = 0.25,
  viewDistanceM = 0.25,
  viewportPx = 1200,
  fovDeg = 38,
  uvCoverage = 0.80,
  fidelityMode = 'EXTREME_FIDELITY',
  allow8K = false,
  maxMemoryMB = 4096,
} = {}) {
  const mode = String(fidelityMode || 'BALANCED').toUpperCase();
  const worldHeightAtDist = 2 * Math.max(0.03, viewDistanceM) * Math.tan(((fovDeg * Math.PI) / 180) * 0.5);
  // Required texels per linear meter for 1:1 crispness at viewDistanceM (with 1.5x supersampling margin)
  const targetPxPerMeter = (viewportPx / Math.max(1e-4, worldHeightAtDist)) * 1.5;
  const effectiveSideM = Math.sqrt(Math.max(1e-6, surfaceAreaM2) / Math.max(0.15, uvCoverage));
  const idealDim = effectiveSideM * targetPxPerMeter;

  const tiers = allow8K ? [1024, 2048, 4096, 8192] : [1024, 2048, 4096];
  let chosen = tiers[0];
  for (const t of tiers) {
    chosen = t;
    if (t >= idealDim) break;
  }

  // Respect fidelity mode floors without arbitrary inflation
  if (mode === 'FAST') chosen = Math.min(chosen, 1024);
  else if (mode === 'BALANCED') chosen = Math.min(chosen, 2048);

  // Estimate uncompressed RGBA + mipmap GPU memory for a 4-map PBR set
  const estMemoryMB = Math.round(((chosen * chosen * 4 * 1.333 * 4) / (1024 * 1024)) * 10) / 10;
  const memoryWarning = estMemoryMB > maxMemoryMB * 0.25
    ? `Estimated 4-map PBR VRAM (${estMemoryMB} MB) is high relative to budget (${maxMemoryMB} MB).`
    : null;

  const recommendedTileRepeat = idealDim > chosen ? Math.max(1, Math.round(idealDim / chosen)) : 1;

  return {
    recommendedResolution: chosen,
    targetPxPerMeter: Math.round(targetPxPerMeter),
    achievedPxPerMeter: Math.round((chosen * recommendedTileRepeat) / effectiveSideM),
    recommendedTileRepeat,
    estPBRSetMemoryMB: estMemoryMB,
    memoryWarning,
    fidelityMode: mode,
  };
}

/**
 * Planar UV projection along 'x', 'y', or 'z' with explicit real-world meter scaling.
 */
export function applyPlanarUVs(geometry, { axis = 'y', scale = 1.0, offset = [0, 0] } = {}) {
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u, v;
    if (axis === 'x') { u = z; v = y; }
    else if (axis === 'z') { u = x; v = y; }
    else { u = x; v = z; }
    uvs[i * 2] = u * scale + offset[0];
    uvs[i * 2 + 1] = v * scale + offset[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * Seam-aware Cylindrical UV projection (splits triangles crossing the +/-PI seam
 * so textures never streak backward across the cylinder seam!).
 */
export function applyCylindricalUVs(geometry, {
  axis = 'y',
  uScale = 1.0,
  vScale = 1.0,
  center = [0, 0, 0],
} = {}) {
  const nonIdx = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIdx.attributes.position;
  const triCount = Math.floor(pos.count / 3);
  const uvs = new Float32Array(pos.count * 2);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
    const p0x = pos.getX(i0) - center[0], p0y = pos.getY(i0) - center[1], p0z = pos.getZ(i0) - center[2];
    const p1x = pos.getX(i1) - center[0], p1y = pos.getY(i1) - center[1], p1z = pos.getZ(i1) - center[2];
    const p2x = pos.getX(i2) - center[0], p2y = pos.getY(i2) - center[1], p2z = pos.getZ(i2) - center[2];
    const e1x = p1x - p0x, e1y = p1y - p0y, e1z = p1z - p0z;
    const e2x = p2x - p0x, e2y = p2y - p0y, e2z = p2z - p0z;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const nLen = Math.hypot(nx, ny, nz) || 1.0;
    const axialDot = Math.abs(axis === 'x' ? nx / nLen : (axis === 'z' ? nz / nLen : ny / nLen));

    if (axialDot > 0.85) {
      // End-cap triangle: use planar projection to prevent zero-area degenerate cap UVs
      const pts = [[p0x, p0y, p0z], [p1x, p1y, p1z], [p2x, p2y, p2z]];
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k;
        const [x, y, z] = pts[k];
        if (axis === 'x') { uvs[i * 2] = y * uScale; uvs[i * 2 + 1] = z * vScale; }
        else if (axis === 'z') { uvs[i * 2] = x * uScale; uvs[i * 2 + 1] = y * vScale; }
        else { uvs[i * 2] = x * uScale; uvs[i * 2 + 1] = z * vScale; }
      }
      continue;
    }

    const uTri = [0, 0, 0];
    const vTri = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      const x = pos.getX(i) - center[0];
      const y = pos.getY(i) - center[1];
      const z = pos.getZ(i) - center[2];
      let ang, h;
      if (axis === 'x') { ang = Math.atan2(z, y); h = x; }
      else if (axis === 'z') { ang = Math.atan2(y, x); h = z; }
      else { ang = Math.atan2(x, z); h = y; }
      uTri[k] = (ang / (Math.PI * 2) + 0.5);
      vTri[k] = h * vScale;
    }
    // Fix seam-crossing triangles (where max(u) - min(u) > 0.5)
    const maxU = Math.max(uTri[0], uTri[1], uTri[2]);
    const minU = Math.min(uTri[0], uTri[1], uTri[2]);
    if (maxU - minU > 0.5) {
      for (let k = 0; k < 3; k++) {
        if (uTri[k] < 0.5) uTri[k] += 1.0;
      }
    }
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      uvs[i * 2] = uTri[k] * uScale;
      uvs[i * 2 + 1] = vTri[k];
    }
  }

  if (geometry !== nonIdx) {
    geometry.setAttribute('position', nonIdx.attributes.position);
    if (nonIdx.attributes.normal) geometry.setAttribute('normal', nonIdx.attributes.normal);
    geometry.setIndex(null);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * Seam-aware Spherical UV projection for domes, bulbs, helmets, and organic heads.
 */
export function applySphericalUVs(geometry, { uScale = 1.0, vScale = 1.0, center = [0, 0, 0] } = {}) {
  const nonIdx = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIdx.attributes.position;
  const triCount = Math.floor(pos.count / 3);
  const uvs = new Float32Array(pos.count * 2);

  for (let t = 0; t < triCount; t++) {
    const uTri = [0, 0, 0];
    const vTri = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      const dx = pos.getX(i) - center[0];
      const dy = pos.getY(i) - center[1];
      const dz = pos.getZ(i) - center[2];
      const len = Math.hypot(dx, dy, dz) || 1.0;
      uTri[k] = Math.atan2(dx, dz) / (Math.PI * 2) + 0.5;
      vTri[k] = Math.acos(Math.max(-1, Math.min(1, dy / len))) / Math.PI;
    }
    if (Math.max(...uTri) - Math.min(...uTri) > 0.5) {
      for (let k = 0; k < 3; k++) if (uTri[k] < 0.5) uTri[k] += 1.0;
    }
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      uvs[i * 2] = uTri[k] * uScale;
      uvs[i * 2 + 1] = (1.0 - vTri[k]) * vScale;
    }
  }

  if (geometry !== nonIdx) {
    geometry.setAttribute('position', nonIdx.attributes.position);
    if (nonIdx.attributes.normal) geometry.setAttribute('normal', nonIdx.attributes.normal);
    geometry.setIndex(null);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * World-space Box / Triplanar UV projection with consistent face orientation
 * so tileable wood grain, brushed metal, and fabric textures keep uniform texel density.
 */
export function applyBoxTriplanarUVs(geometry, { metersPerTile = 0.25 } = {}) {
  const nonIdx = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIdx.attributes.position;
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
  const norm = nonIdx.attributes.normal;
  const triCount = Math.floor(pos.count / 3);
  const invTile = 1.0 / Math.max(1e-4, metersPerTile);
  const uvs = new Float32Array(pos.count * 2);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
    const nx = Math.abs(norm.getX(i0) + norm.getX(i1) + norm.getX(i2));
    const ny = Math.abs(norm.getY(i0) + norm.getY(i1) + norm.getY(i2));
    const nz = Math.abs(norm.getZ(i0) + norm.getZ(i1) + norm.getZ(i2));

    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let u, v;
      if (nx >= ny && nx >= nz) { u = z * invTile; v = y * invTile; }
      else if (ny >= nx && ny >= nz) { u = x * invTile; v = z * invTile; }
      else { u = x * invTile; v = y * invTile; }
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = v;
    }
  }

  if (geometry !== nonIdx) {
    geometry.setAttribute('position', nonIdx.attributes.position);
    geometry.setAttribute('normal', nonIdx.attributes.normal);
    geometry.setIndex(null);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * Measure UV distortion, texel density (px/m), and consistency ratio across a BufferGeometry.
 */
export function measureUVQuality(geometry, textureSize = 1024) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) {
    return { hasUV: false, triangleCount: 0, degenerateUVTris: 0, medianTexelsPerMeter: 0, texelConsistencyRatio: 0 };
  }
  const idx = geometry.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  const densities = [];
  let totalArea3D = 0;
  let degenerateUVTris = 0;

  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx.getX(t * 3) : t * 3;
    const b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    const e1x = pos.getX(b) - pos.getX(a), e1y = pos.getY(b) - pos.getY(a), e1z = pos.getZ(b) - pos.getZ(a);
    const e2x = pos.getX(c) - pos.getX(a), e2y = pos.getY(c) - pos.getY(a), e2z = pos.getZ(c) - pos.getZ(a);
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    const area3D = 0.5 * Math.hypot(cx, cy, cz);
    if (area3D < 1e-10) continue;
    totalArea3D += area3D;

    const u1 = uv.getX(b) - uv.getX(a), v1 = uv.getY(b) - uv.getY(a);
    const u2 = uv.getX(c) - uv.getX(a), v2 = uv.getY(c) - uv.getY(a);
    const areaUV = 0.5 * Math.abs(u1 * v2 - u2 * v1);
    if (areaUV < 1e-10) {
      degenerateUVTris++;
      continue;
    }
    const pxPerMeter = Math.sqrt(areaUV / area3D) * textureSize;
    densities.push(pxPerMeter);
  }

  densities.sort((x, y) => x - y);
  const n = densities.length;
  const p05 = n ? densities[Math.floor(n * 0.05)] : 0;
  const median = n ? densities[Math.floor(n * 0.50)] : 0;
  const p95 = n ? densities[Math.min(n - 1, Math.floor(n * 0.95))] : 0;
  const consistencyRatio = p05 > 1e-3 ? Number((p95 / p05).toFixed(2)) : 0;

  return {
    hasUV: true,
    triangleCount: triCount,
    surfaceAreaM2: Number(totalArea3D.toFixed(5)),
    degenerateUVTris,
    medianTexelsPerMeter: Math.round(median),
    p05TexelsPerMeter: Math.round(p05),
    p95TexelsPerMeter: Math.round(p95),
    texelConsistencyRatio: consistencyRatio,
  };
}
