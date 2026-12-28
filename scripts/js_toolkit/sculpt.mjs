import * as THREE from 'three';
import { fbm3D } from './geometry.mjs';

/**
 * Digital Sculpting Through Code (code23d v3.0)
 * Pure-JS procedural mesh sculpting toolkit operating on any THREE.BufferGeometry:
 * - Localized sculpting brushes (inflate, pinch, crease, flatten, grab, smooth) with C2 Wendland falloff
 * - Continuous 3D crease/fold/seam carving along polylines
 * - Anatomical muscle/ridge swelling with cubic tapering
 * - Physically plausible fabric wrinkles & drapery pleats
 * - True vertex-level procedural displacement along normals
 * - Volume-preserving Taubin smoothing (anti-shrinkage fairing)
 */

function wendlandC2(rNorm) {
  if (rNorm >= 1.0) return 0.0;
  const t = 1.0 - rNorm;
  return t * t * t * t * (4.0 * rNorm + 1.0);
}

function pointToSegmentDistSq(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const denom = abx * abx + aby * aby + abz * abz;
  const t = denom > 1e-12 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / denom)) : 0;
  const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  return { distSq: dx * dx + dy * dy + dz * dz, t, cx, cy, cz };
}

/**
 * Apply a localized digital sculpting brush to a THREE.BufferGeometry in place.
 * Modes: 'inflate' | 'pinch' | 'crease' | 'flatten' | 'grab' | 'smooth'
 */
export function sculptBrush(geometry, {
  center = [0, 0, 0],
  radius = 0.12,
  strength = 0.02,
  mode = 'inflate',
  direction = null,
  recomputeNormals = true,
} = {}) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const [cx, cy, cz] = center;
  const r2 = radius * radius;

  // For 'flatten', compute weighted average plane within brush radius
  let planeN = [0, 1, 0];
  let planeP = [cx, cy, cz];
  if (mode === 'flatten') {
    let wSum = 0, ax = 0, ay = 0, az = 0, nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i) - cx, dy = pos.getY(i) - cy, dz = pos.getZ(i) - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const w = wendlandC2(Math.sqrt(d2) / radius);
      ax += pos.getX(i) * w; ay += pos.getY(i) * w; az += pos.getZ(i) * w;
      nx += norm.getX(i) * w; ny += norm.getY(i) * w; nz += norm.getZ(i) * w;
      wSum += w;
    }
    if (wSum > 1e-8) {
      planeP = [ax / wSum, ay / wSum, az / wSum];
      const nLen = Math.hypot(nx, ny, nz) || 1.0;
      planeN = [nx / nLen, ny / nLen, nz / nLen];
    }
  }

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const dx = vx - cx, dy = vy - cy, dz = vz - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r2) continue;

    const rNorm = Math.sqrt(d2) / radius;
    const w = wendlandC2(rNorm);
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);

    if (mode === 'inflate') {
      pos.setXYZ(i, vx + nx * strength * w, vy + ny * strength * w, vz + nz * strength * w);
    } else if (mode === 'grab' && direction) {
      pos.setXYZ(i, vx + direction[0] * strength * w, vy + direction[1] * strength * w, vz + direction[2] * strength * w);
    } else if (mode === 'pinch') {
      const pull = Math.min(0.85, Math.abs(strength) * w);
      const sign = Math.sign(strength) || 1;
      pos.setXYZ(i, vx - dx * pull * sign, vy - dy * pull * sign, vz - dz * pull * sign);
    } else if (mode === 'crease') {
      // Pinch toward center + carve/raise along normal
      const pinch = Math.min(0.45, Math.abs(strength) * 2.5 * w);
      pos.setXYZ(
        i,
        vx - dx * pinch - nx * strength * w,
        vy - dy * pinch - ny * strength * w,
        vz - dz * pinch - nz * strength * w
      );
    } else if (mode === 'flatten') {
      const signedDist = (vx - planeP[0]) * planeN[0] + (vy - planeP[1]) * planeN[1] + (vz - planeP[2]) * planeN[2];
      const alpha = Math.min(1.0, Math.abs(strength) * 10.0 * w);
      pos.setXYZ(i, vx - planeN[0] * signedDist * alpha, vy - planeN[1] * signedDist * alpha, vz - planeN[2] * signedDist * alpha);
    }
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}

/**
 * Carve or raise a continuous crease, panel seam, anatomical fold, or stitch groove
 * along a 3D polyline (array of [x, y, z] points).
 * Positive depth carves inward (grooves/wrinkles); negative depth raises a sharp ridge.
 */
export function sculptCreasePath(geometry, points, {
  radius = 0.03,
  depth = 0.008,
  pinch = 0.35,
  recomputeNormals = true,
} = {}) {
  if (!points || points.length < 2) return geometry;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const r2 = radius * radius;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    let bestD2 = r2;
    let bestC = null;

    for (let s = 0; s < points.length - 1; s++) {
      const a = points[s], b = points[s + 1];
      const res = pointToSegmentDistSq(vx, vy, vz, a[0], a[1], a[2], b[0], b[1], b[2]);
      if (res.distSq < bestD2) {
        bestD2 = res.distSq;
        bestC = res;
      }
    }

    if (bestC) {
      const rNorm = Math.sqrt(bestD2) / radius;
      const w = wendlandC2(rNorm);
      const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
      const pull = pinch * w * (1.0 - rNorm);
      pos.setXYZ(
        i,
        vx + (bestC.cx - vx) * pull - nx * depth * w,
        vy + (bestC.cy - vy) * pull - ny * depth * w,
        vz + (bestC.cz - vz) * pull - nz * depth * w
      );
    }
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}

/**
 * Add an anatomical muscle belly or sculpted organic ridge between two 3D landmarks
 * with smooth longitudinal tapering (0 at ends, peak at mid-belly) and cross-sectional C2 falloff.
 */
export function sculptMuscleRidge(geometry, start, end, {
  radius = 0.06,
  height = 0.018,
  peakT = 0.5,
  recomputeNormals = true,
} = {}) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const r2 = radius * radius;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const res = pointToSegmentDistSq(vx, vy, vz, start[0], start[1], start[2], end[0], end[1], end[2]);
    if (res.distSq >= r2) continue;

    // Longitudinal asymmetric bell curve peaking at peakT
    const t = res.t;
    const belly = t <= peakT
      ? Math.sin((t / Math.max(1e-4, peakT)) * Math.PI * 0.5)
      : Math.sin(((1 - t) / Math.max(1e-4, 1 - peakT)) * Math.PI * 0.5);
    const radial = wendlandC2(Math.sqrt(res.distSq) / radius);
    const disp = height * belly * belly * radial;

    pos.setXYZ(
      i,
      vx + norm.getX(i) * disp,
      vy + norm.getY(i) * disp,
      vz + norm.getZ(i) * disp
    );
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}

/**
 * Generate physically plausible fabric wrinkles, tension folds, and drapery pleats
 * across a mesh or localized region.
 */
export function sculptFabricWrinkles(geometry, {
  origin = [0, 0, 0],
  axis = [0, 1, 0],
  foldCount = 7,
  amplitude = 0.012,
  wavelength = 0.14,
  tensionWarp = 0.35,
  maskFn = null,
  seed = 73,
  recomputeNormals = true,
} = {}) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const axLen = Math.hypot(axis[0], axis[1], axis[2]) || 1.0;
  const ax = [axis[0] / axLen, axis[1] / axLen, axis[2] / axLen];

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const mask = maskFn ? maskFn(vx, vy, vz) : 1.0;
    if (mask <= 1e-4) continue;

    const rx = vx - origin[0], ry = vy - origin[1], rz = vz - origin[2];
    const along = rx * ax[0] + ry * ax[1] + rz * ax[2];
    const px = rx - ax[0] * along, py = ry - ax[1] * along, pz = rz - ax[2] * along;
    const angle = Math.atan2(pz, px);

    const warp = fbm3D(vx * 5.0, vy * 5.0, vz * 5.0, 3, seed) * tensionWarp;
    const primaryFold = Math.sin(angle * foldCount + along / Math.max(1e-3, wavelength) * Math.PI + warp * 4.0);
    // Secondary sharpened crest (cloth folds pinch at valleys and round at crests)
    const shaped = primaryFold - 0.22 * Math.cos(2.0 * (angle * foldCount + warp * 4.0));
    const micro = fbm3D(vx * 18.0, vy * 18.0, vz * 18.0, 2, seed + 19) * 0.25;
    const disp = amplitude * (shaped * 0.78 + micro) * mask;

    pos.setXYZ(
      i,
      vx + norm.getX(i) * disp,
      vy + norm.getY(i) * disp,
      vz + norm.getZ(i) * disp
    );
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}

/**
 * True geometric procedural displacement along vertex normals.
 * Ideal for carved stone chiseling, hammered bronze, bark ridges, pores, and surface relief.
 */
export function applyProceduralDisplacement(geometry, heightFn, {
  scale = 0.01,
  clamp = null,
  recomputeNormals = true,
} = {}) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvAttr = geometry.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const u = uvAttr ? uvAttr.getX(i) : 0;
    const v = uvAttr ? uvAttr.getY(i) : 0;
    let h = heightFn(vx, vy, vz, u, v) * scale;
    if (clamp !== null) h = Math.max(-clamp, Math.min(clamp, h));
    pos.setXYZ(
      i,
      vx + norm.getX(i) * h,
      vy + norm.getY(i) * h,
      vz + norm.getZ(i) * h
    );
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}

/**
 * Volume-preserving Taubin smoothing (lambda > 0 shrink step + mu < -lambda inflate step).
 * Removes voxel stair-stepping or sculpt noise while preserving sharp volume & silhouette.
 */
export function sculptSmoothPass(geometry, {
  iterations = 2,
  lambda = 0.45,
  mu = -0.48,
  recomputeNormals = true,
} = {}) {
  const pos = geometry.attributes.position;
  const index = geometry.index;
  const count = pos.count;

  const neighbors = Array.from({ length: count }, () => new Set());
  const triCount = index ? index.count / 3 : count / 3;
  for (let t = 0; t < triCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    neighbors[a].add(b); neighbors[a].add(c);
    neighbors[b].add(a); neighbors[b].add(c);
    neighbors[c].add(a); neighbors[c].add(b);
  }

  const tmp = new Float32Array(count * 3);
  const step = (factor) => {
    for (let i = 0; i < count; i++) {
      const nb = neighbors[i];
      if (nb.size === 0) {
        tmp[i * 3] = pos.getX(i); tmp[i * 3 + 1] = pos.getY(i); tmp[i * 3 + 2] = pos.getZ(i);
        continue;
      }
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) {
        sx += pos.getX(j); sy += pos.getY(j); sz += pos.getZ(j);
      }
      const inv = 1 / nb.size;
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      tmp[i * 3] = vx + factor * (sx * inv - vx);
      tmp[i * 3 + 1] = vy + factor * (sy * inv - vy);
      tmp[i * 3 + 2] = vz + factor * (sz * inv - vz);
    }
    for (let i = 0; i < count; i++) {
      pos.setXYZ(i, tmp[i * 3], tmp[i * 3 + 1], tmp[i * 3 + 2]);
    }
  };

  for (let it = 0; it < iterations; it++) {
    step(lambda);
    step(mu);
  }

  pos.needsUpdate = true;
  if (recomputeNormals) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
  }
  return geometry;
}
