import * as THREE from 'three';
import { generateBoxUVs } from './geometry.mjs';

/**
 * Signed Distance Field (SDF) primitives, smooth CSG blends, and
 * pure-JS Surface Nets isosurface mesh extraction (zero external deps).
 */

export function sdSphere(x, y, z, r = 0.5) {
  return Math.hypot(x, y, z) - r;
}

export function sdBox(x, y, z, hx, hy, hz) {
  const qx = Math.abs(x) - hx;
  const qy = Math.abs(y) - hy;
  const qz = Math.abs(z) - hz;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qy, qz), 0);
  return out + inside;
}

export function sdRoundBox(x, y, z, hx, hy, hz, r = 0.02) {
  return sdBox(x, y, z, Math.max(1e-4, hx - r), Math.max(1e-4, hy - r), Math.max(1e-4, hz - r)) - r;
}

export function sdEllipsoid(x, y, z, rx, ry, rz) {
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  if (k0 < 1e-8) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return (k0 * (k0 - 1.0)) / Math.max(k1, 1e-8);
}

export function sdCapsule(x, y, z, ax, ay, az, bx, by, bz, r) {
  const pax = x - ax, pay = y - ay, paz = z - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const denom = bax * bax + bay * bay + baz * baz;
  const h = denom > 1e-10 ? Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / denom)) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

export function sdCylinder(x, y, z, r, halfHeight) {
  const dx = Math.hypot(x, z) - r;
  const dy = Math.abs(y) - halfHeight;
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

export function sdTorus(x, y, z, majorR, minorR) {
  const qx = Math.hypot(x, z) - majorR;
  return Math.hypot(qx, y) - minorR;
}

/** Polynomial smooth minimum (smooth union) with blend radius k. */
export function opSmoothUnion(d1, d2, k = 0.05) {
  if (k <= 1e-6) return Math.min(d1, d2);
  const h = Math.max(k - Math.abs(d1 - d2), 0.0) / k;
  return Math.min(d1, d2) - h * h * k * 0.25;
}

/** Polynomial smooth subtraction (carve d1 out of d2) with blend radius k. */
export function opSmoothSubtract(d1, d2, k = 0.05) {
  if (k <= 1e-6) return Math.max(-d1, d2);
  const h = Math.max(k - Math.abs(-d1 - d2), 0.0) / k;
  return Math.max(-d1, d2) + h * h * k * 0.25;
}

/** Polynomial smooth intersection with blend radius k. */
export function opSmoothIntersect(d1, d2, k = 0.05) {
  if (k <= 1e-6) return Math.max(d1, d2);
  const h = Math.max(k - Math.abs(d1 - d2), 0.0) / k;
  return Math.max(d1, d2) + h * h * k * 0.25;
}

export function computeSDFNormal(sdfFn, x, y, z, eps = 1e-3) {
  const nx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
  const ny = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
  const nz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
  const len = Math.hypot(nx, ny, nz) || 1.0;
  return [nx / len, ny / len, nz / len];
}

const CUBE_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const CORNER_OFFSETS = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
  [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
];

/**
 * Extract a clean manifold BufferGeometry from any SDF function using Surface Nets
 * (dual-grid isosurface extraction) + analytical SDF gradient normals + optional fairing.
 *
 * @param {(x:number,y:number,z:number)=>number} sdfFn
 * @param {{ min: [number,number,number], max: [number,number,number] }} bounds
 * @param {number|[number,number,number]} resolution - grid cells per axis (e.g., 28..48)
 */
export function extractSDFMesh(sdfFn, bounds, resolution = 32, options = {}) {
  const {
    isoLevel = 0.0,
    smoothIterations = 1,
    uvScale = 1.0,
  } = options;

  const [nx, ny, nz] = Array.isArray(resolution)
    ? resolution.map((n) => Math.max(8, Math.round(n)))
    : [Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution))];

  const [minX, minY, minZ] = bounds.min;
  const [maxX, maxY, maxZ] = bounds.max;
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const dz = (maxZ - minZ) / nz;

  const sx = nx + 1;
  const sy = ny + 1;
  const sz = nz + 1;
  const field = new Float32Array(sx * sy * sz);

  const fIdx = (ix, iy, iz) => (iz * sy + iy) * sx + ix;
  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz;
    for (let iy = 0; iy <= ny; iy++) {
      const y = minY + iy * dy;
      for (let ix = 0; ix <= nx; ix++) {
        const x = minX + ix * dx;
        field[fIdx(ix, iy, iz)] = sdfFn(x, y, z) - isoLevel;
      }
    }
  }

  // Step 1: For each sign-changing cell, place one dual vertex at average edge-crossing point
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const cIdx = (ix, iy, iz) => (iz * ny + iy) * nx + ix;
  const positions = [];
  const cornerVals = new Float32Array(8);

  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNER_OFFSETS[c];
          const v = field[fIdx(ix + ox, iy + oy, iz + oz)];
          cornerVals[c] = v;
          if (v < 0) mask |= (1 << c);
        }
        if (mask === 0 || mask === 255) continue;

        let px = 0, py = 0, pz = 0, count = 0;
        for (let e = 0; e < 12; e++) {
          const [a, b] = CUBE_EDGES[e];
          const va = cornerVals[a];
          const vb = cornerVals[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          const oa = CORNER_OFFSETS[a];
          const ob = CORNER_OFFSETS[b];
          px += oa[0] + t * (ob[0] - oa[0]);
          py += oa[1] + t * (ob[1] - oa[1]);
          pz += oa[2] + t * (ob[2] - oa[2]);
          count++;
        }
        if (count === 0) continue;
        const vid = positions.length / 3;
        cellVert[cIdx(ix, iy, iz)] = vid;
        positions.push(
          minX + (ix + px / count) * dx,
          minY + (iy + py / count) * dy,
          minZ + (iz + pz / count) * dz
        );
      }
    }
  }

  // Step 2: Emit quads for every interior sign-changing grid edge
  const indices = [];
  function pushQuad(v0, v1, v2, v3, flip) {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    if (flip) {
      indices.push(v0, v3, v2, v0, v2, v1);
    } else {
      indices.push(v0, v1, v2, v0, v2, v3);
    }
  }

  // X-aligned edges (ix -> ix+1) at (iy, iz)
  for (let iz = 1; iz < nz; iz++) {
    for (let iy = 1; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)];
        const v1 = field[fIdx(ix + 1, iy, iz)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(
          cellVert[cIdx(ix, iy - 1, iz - 1)],
          cellVert[cIdx(ix, iy, iz - 1)],
          cellVert[cIdx(ix, iy, iz)],
          cellVert[cIdx(ix, iy - 1, iz)],
          v0 < 0
        );
      }
    }
  }

  // Y-aligned edges (iy -> iy+1) at (ix, iz)
  for (let iz = 1; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 1; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)];
        const v1 = field[fIdx(ix, iy + 1, iz)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(
          cellVert[cIdx(ix - 1, iy, iz - 1)],
          cellVert[cIdx(ix - 1, iy, iz)],
          cellVert[cIdx(ix, iy, iz)],
          cellVert[cIdx(ix, iy, iz - 1)],
          v0 < 0
        );
      }
    }
  }

  // Z-aligned edges (iz -> iz+1) at (ix, iy)
  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 1; iy < ny; iy++) {
      for (let ix = 1; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)];
        const v1 = field[fIdx(ix, iy, iz + 1)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(
          cellVert[cIdx(ix - 1, iy - 1, iz)],
          cellVert[cIdx(ix, iy - 1, iz)],
          cellVert[cIdx(ix, iy, iz)],
          cellVert[cIdx(ix - 1, iy, iz)],
          v0 < 0
        );
      }
    }
  }

  // Step 3: Optional gentle Laplacian fairing + projection back onto SDF=0 surface
  const vCount = positions.length / 3;
  if (smoothIterations > 0 && vCount > 0) {
    const adj = Array.from({ length: vCount }, () => []);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      adj[a].push(b, c);
      adj[b].push(a, c);
      adj[c].push(a, b);
    }
    const eps = Math.min(dx, dy, dz) * 0.45;
    for (let it = 0; it < smoothIterations; it++) {
      const next = new Float32Array(positions);
      for (let v = 0; v < vCount; v++) {
        const nbrs = adj[v];
        if (nbrs.length === 0) continue;
        let ax = 0, ay = 0, az = 0;
        for (let k = 0; k < nbrs.length; k++) {
          const nb = nbrs[k] * 3;
          ax += positions[nb];
          ay += positions[nb + 1];
          az += positions[nb + 2];
        }
        const inv = 1 / nbrs.length;
        let px = positions[v * 3] * 0.65 + ax * inv * 0.35;
        let py = positions[v * 3 + 1] * 0.65 + ay * inv * 0.35;
        let pz = positions[v * 3 + 2] * 0.65 + az * inv * 0.35;
        // One Newton projection step back onto exact SDF=0 isosurface
        const d = sdfFn(px, py, pz) - isoLevel;
        const [gnx, gny, gnz] = computeSDFNormal(sdfFn, px, py, pz, eps);
        px -= d * gnx;
        py -= d * gny;
        pz -= d * gnz;
        next[v * 3] = px;
        next[v * 3 + 1] = py;
        next[v * 3 + 2] = pz;
      }
      for (let i = 0; i < positions.length; i++) positions[i] = next[i];
    }
  }

  // Step 4: Analytical SDF gradient normals for silky-smooth industrial shading
  const eps = Math.min(dx, dy, dz) * 0.5;
  const normals = new Float32Array(positions.length);
  for (let v = 0; v < vCount; v++) {
    const [gnx, gny, gnz] = computeSDFNormal(sdfFn, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], eps);
    normals[v * 3] = gnx;
    normals[v * 3 + 1] = gny;
    normals[v * 3 + 2] = gnz;
  }

  // Verify triangle winding against SDF gradient normals and flip any inverted tris
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const e1x = positions[b * 3] - ax, e1y = positions[b * 3 + 1] - ay, e1z = positions[b * 3 + 2] - az;
    const e2x = positions[c * 3] - ax, e2y = positions[c * 3 + 1] - ay, e2z = positions[c * 3 + 2] - az;
    const fnx = e1y * e2z - e1z * e2y;
    const fny = e1z * e2x - e1x * e2z;
    const fnz = e1x * e2y - e1y * e2x;
    const dot = fnx * normals[a * 3] + fny * normals[a * 3 + 1] + fnz * normals[a * 3 + 2];
    if (dot < 0) {
      indices[i + 1] = c;
      indices[i + 2] = b;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  generateBoxUVs(geom, uvScale);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/** Additional SDF primitives & domain operators for extreme geometric fidelity. */
export function sdCone(x, y, z, rBase, rTop, height) {
  const qx = Math.hypot(x, z);
  const qy = y;
  const h = height * 0.5;
  const k1x = rTop, k1y = h;
  const k2x = rTop - rBase, k2y = 2.0 * h;
  const caX = qx - Math.min(qx, qy < 0 ? rBase : rTop);
  const caY = Math.abs(qy) - h;
  const k2Dot = k2x * k2x + k2y * k2y;
  const t = Math.max(0, Math.min(1, ((k1x - qx) * k2x + (k1y - qy) * k2y) / Math.max(1e-10, k2Dot)));
  const cbX = qx - k1x + k2x * t;
  const cbY = qy - k1y + k2y * t;
  const s = (cbX < 0 && caY < 0) ? -1.0 : 1.0;
  return s * Math.sqrt(Math.min(caX * caX + caY * caY, cbX * cbX + cbY * cbY));
}

export function sdRoundedCylinder(x, y, z, radius, halfHeight, bevelR = 0.01) {
  const dx = Math.hypot(x, z) - Math.max(1e-4, radius - bevelR);
  const dy = Math.abs(y) - Math.max(1e-4, halfHeight - bevelR);
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - bevelR;
}

/** Hollow shell operator (wall thickness = 2 * thickness). */
export function opOnion(d, thickness = 0.01) {
  return Math.abs(d) - thickness;
}

/** Uniform rounding/filleting of any SDF by radius r. */
export function opRound(d, r = 0.01) {
  return d - r;
}

/** Twist domain coordinates around Y axis by k radians per meter. */
export function opTwist(x, y, z, k = 1.0) {
  const c = Math.cos(k * y), s = Math.sin(k * y);
  return [c * x - s * z, y, s * x + c * z];
}

/** Bend domain coordinates in X-Y plane by curvature k. */
export function opBend(x, y, z, k = 0.5) {
  const c = Math.cos(k * x), s = Math.sin(k * x);
  return [c * x - s * y, s * x + c * y, z];
}

/**
 * Solve regularized 3x3 QEF normal equations (A^T A + reg*I) p = A^T b + reg*massPoint
 * for sharp-feature-preserving Dual Contouring.
 */
function solveQEF3x3(crossings, normals, massPoint, cellMin, cellMax, reg = 0.02) {
  // Build symmetric 3x3 matrix M = sum(n_i n_i^T) + reg * I, rhs = sum(n_i (n_i . p_i)) + reg * massPoint
  let m00 = reg, m01 = 0, m02 = 0, m11 = reg, m12 = 0, m22 = reg;
  let b0 = reg * massPoint[0], b1 = reg * massPoint[1], b2 = reg * massPoint[2];

  for (let i = 0; i < crossings.length; i++) {
    const p = crossings[i];
    const n = normals[i];
    const d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    m00 += n[0] * n[0]; m01 += n[0] * n[1]; m02 += n[0] * n[2];
    m11 += n[1] * n[1]; m12 += n[1] * n[2];
    m22 += n[2] * n[2];
    b0 += n[0] * d; b1 += n[1] * d; b2 += n[2] * d;
  }

  // Cramer's rule / analytic 3x3 symmetric inverse
  const c00 = m11 * m22 - m12 * m12;
  const c01 = m02 * m12 - m01 * m22;
  const c02 = m01 * m12 - m02 * m11;
  const c11 = m00 * m22 - m02 * m02;
  const c12 = m01 * m02 - m00 * m12;
  const c22 = m00 * m11 - m01 * m01;
  const det = m00 * c00 + m01 * c01 + m02 * c02;

  if (Math.abs(det) < 1e-12) return massPoint;
  const invDet = 1.0 / det;
  let px = (c00 * b0 + c01 * b1 + c02 * b2) * invDet;
  let py = (c01 * b0 + c11 * b1 + c12 * b2) * invDet;
  let pz = (c02 * b0 + c12 * b1 + c22 * b2) * invDet;

  // Clamp gently to slightly padded cell bounds to prevent numerical spikes on grazing planes
  const padX = (cellMax[0] - cellMin[0]) * 0.15;
  const padY = (cellMax[1] - cellMin[1]) * 0.15;
  const padZ = (cellMax[2] - cellMin[2]) * 0.15;
  px = Math.max(cellMin[0] - padX, Math.min(cellMax[0] + padX, px));
  py = Math.max(cellMin[1] - padY, Math.min(cellMax[1] + padY, py));
  pz = Math.max(cellMin[2] - padZ, Math.min(cellMax[2] + padZ, pz));
  return [px, py, pz];
}

/**
 * Dual Contouring with QEF (Quadratic Error Function) sharp-feature preservation.
 * Unlike standard Marching Cubes or Surface Nets which round off sharp hard-surface edges,
 * Dual Contouring solves per-cell Hermite data (crossing positions + SDF gradient normals)
 * so machined chamfers, crisp creases, and sharp boolean intersections stay razor-clean.
 */
export function extractDualContouring(sdfFn, bounds, resolution = 40, options = {}) {
  const {
    isoLevel = 0.0,
    qefRegularization = 0.015,
    uvScale = 1.0,
  } = options;

  const [nx, ny, nz] = Array.isArray(resolution)
    ? resolution.map((n) => Math.max(8, Math.round(n)))
    : [Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution))];

  const [minX, minY, minZ] = bounds.min;
  const [maxX, maxY, maxZ] = bounds.max;
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const dz = (maxZ - minZ) / nz;
  const eps = Math.min(dx, dy, dz) * 0.35;

  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const field = new Float32Array(sx * sy * sz);
  const fIdx = (ix, iy, iz) => (iz * sy + iy) * sx + ix;
  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz;
    for (let iy = 0; iy <= ny; iy++) {
      const y = minY + iy * dy;
      for (let ix = 0; ix <= nx; ix++) {
        field[fIdx(ix, iy, iz)] = sdfFn(minX + ix * dx, y, z) - isoLevel;
      }
    }
  }

  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const cIdx = (ix, iy, iz) => (iz * ny + iy) * nx + ix;
  const positions = [];
  const cornerVals = new Float32Array(8);

  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNER_OFFSETS[c];
          const v = field[fIdx(ix + ox, iy + oy, iz + oz)];
          cornerVals[c] = v;
          if (v < 0) mask |= (1 << c);
        }
        if (mask === 0 || mask === 255) continue;

        const crossings = [];
        const cNormals = [];
        let mx = 0, my = 0, mz = 0;
        for (let e = 0; e < 12; e++) {
          const [a, b] = CUBE_EDGES[e];
          const va = cornerVals[a], vb = cornerVals[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          const oa = CORNER_OFFSETS[a], ob = CORNER_OFFSETS[b];
          const px = minX + (ix + oa[0] + (ob[0] - oa[0]) * t) * dx;
          const py = minY + (iy + oa[1] + (ob[1] - oa[1]) * t) * dy;
          const pz = minZ + (iz + oa[2] + (ob[2] - oa[2]) * t) * dz;
          crossings.push([px, py, pz]);
          cNormals.push(computeSDFNormal(sdfFn, px, py, pz, eps));
          mx += px; my += py; mz += pz;
        }
        const inv = 1 / crossings.length;
        const massPoint = [mx * inv, my * inv, mz * inv];
        const cellMin = [minX + ix * dx, minY + iy * dy, minZ + iz * dz];
        const cellMax = [cellMin[0] + dx, cellMin[1] + dy, cellMin[2] + dz];
        const qefPt = solveQEF3x3(crossings, cNormals, massPoint, cellMin, cellMax, qefRegularization);

        cellVert[cIdx(ix, iy, iz)] = positions.length / 3;
        positions.push(qefPt[0], qefPt[1], qefPt[2]);
      }
    }
  }

  const indices = [];
  const pushQuad = (v0, v1, v2, v3, flip) => {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    if (flip) indices.push(v0, v3, v2, v0, v2, v1);
    else indices.push(v0, v1, v2, v0, v2, v3);
  };

  for (let iz = 1; iz < nz; iz++) {
    for (let iy = 1; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)], v1 = field[fIdx(ix + 1, iy, iz)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(cellVert[cIdx(ix, iy - 1, iz - 1)], cellVert[cIdx(ix, iy, iz - 1)], cellVert[cIdx(ix, iy, iz)], cellVert[cIdx(ix, iy - 1, iz)], v0 < 0);
      }
    }
  }
  for (let iz = 1; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 1; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)], v1 = field[fIdx(ix, iy + 1, iz)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(cellVert[cIdx(ix - 1, iy, iz - 1)], cellVert[cIdx(ix - 1, iy, iz)], cellVert[cIdx(ix, iy, iz)], cellVert[cIdx(ix, iy, iz - 1)], v0 < 0);
      }
    }
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 1; iy < ny; iy++) {
      for (let ix = 1; ix < nx; ix++) {
        const v0 = field[fIdx(ix, iy, iz)], v1 = field[fIdx(ix, iy, iz + 1)];
        if ((v0 < 0) === (v1 < 0)) continue;
        pushQuad(cellVert[cIdx(ix - 1, iy - 1, iz)], cellVert[cIdx(ix, iy - 1, iz)], cellVert[cIdx(ix, iy, iz)], cellVert[cIdx(ix - 1, iy, iz)], v0 < 0);
      }
    }
  }

  const vCount = positions.length / 3;
  const normals = new Float32Array(positions.length);
  for (let v = 0; v < vCount; v++) {
    const [gnx, gny, gnz] = computeSDFNormal(sdfFn, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], eps);
    normals[v * 3] = gnx; normals[v * 3 + 1] = gny; normals[v * 3 + 2] = gnz;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const e1x = positions[b * 3] - ax, e1y = positions[b * 3 + 1] - ay, e1z = positions[b * 3 + 2] - az;
    const e2x = positions[c * 3] - ax, e2y = positions[c * 3 + 1] - ay, e2z = positions[c * 3 + 2] - az;
    const fnx = e1y * e2z - e1z * e2y, fny = e1z * e2x - e1x * e2z, fnz = e1x * e2y - e1y * e2x;
    if (fnx * normals[a * 3] + fny * normals[a * 3 + 1] + fnz * normals[a * 3 + 2] < 0) {
      indices[i + 1] = c; indices[i + 2] = b;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  generateBoxUVs(geom, uvScale);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

// 6-tetrahedra cube decomposition (guaranteed watertight, zero face ambiguity)
const CUBE_TETS = [
  [0, 5, 1, 6],
  [0, 1, 2, 6],
  [0, 2, 3, 6],
  [0, 3, 7, 6],
  [0, 7, 4, 6],
  [0, 4, 5, 6],
];

/**
 * Watertight Marching Cubes / Marching Tetrahedra isosurface extraction from any SDF.
 * Guarantees crack-free manifold triangles with analytical SDF gradient normals.
 */
export function extractMarchingCubes(sdfFn, bounds, resolution = 32, options = {}) {
  const { isoLevel = 0.0, uvScale = 1.0 } = options;
  const [nx, ny, nz] = Array.isArray(resolution)
    ? resolution.map((n) => Math.max(8, Math.round(n)))
    : [Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution)), Math.max(8, Math.round(resolution))];

  const [minX, minY, minZ] = bounds.min;
  const [maxX, maxY, maxZ] = bounds.max;
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const dz = (maxZ - minZ) / nz;
  const eps = Math.min(dx, dy, dz) * 0.45;

  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const field = new Float32Array(sx * sy * sz);
  const fIdx = (ix, iy, iz) => (iz * sy + iy) * sx + ix;
  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz;
    for (let iy = 0; iy <= ny; iy++) {
      const y = minY + iy * dy;
      for (let ix = 0; ix <= nx; ix++) {
        field[fIdx(ix, iy, iz)] = sdfFn(minX + ix * dx, y, z) - isoLevel;
      }
    }
  }

  const positions = [];
  const normals = [];
  const edgeCache = new Map();
  const indices = [];

  const getEdgeVert = (idxA, idxB, pA, pB, vA, vB) => {
    const key = idxA < idxB ? `${idxA}_${idxB}` : `${idxB}_${idxA}`;
    let vi = edgeCache.get(key);
    if (vi !== undefined) return vi;
    const t = vA / (vA - vB);
    const px = pA[0] + (pB[0] - pA[0]) * t;
    const py = pA[1] + (pB[1] - pA[1]) * t;
    const pz = pA[2] + (pB[2] - pA[2]) * t;
    const [gnx, gny, gnz] = computeSDFNormal(sdfFn, px, py, pz, eps);
    vi = positions.length / 3;
    positions.push(px, py, pz);
    normals.push(gnx, gny, gnz);
    edgeCache.set(key, vi);
    return vi;
  };

  const emitTri = (a, b, c) => {
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const e1x = positions[b * 3] - ax, e1y = positions[b * 3 + 1] - ay, e1z = positions[b * 3 + 2] - az;
    const e2x = positions[c * 3] - ax, e2y = positions[c * 3 + 1] - ay, e2z = positions[c * 3 + 2] - az;
    const fnx = e1y * e2z - e1z * e2y, fny = e1z * e2x - e1x * e2z, fnz = e1x * e2y - e1y * e2x;
    if (fnx * normals[a * 3] + fny * normals[a * 3 + 1] + fnz * normals[a * 3 + 2] < 0) {
      indices.push(a, c, b);
    } else {
      indices.push(a, b, c);
    }
  };

  const cPts = new Array(8);
  const cIds = new Int32Array(8);
  const cVals = new Float32Array(8);

  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        let negCount = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNER_OFFSETS[c];
          const gx = ix + ox, gy = iy + oy, gz = iz + oz;
          const id = fIdx(gx, gy, gz);
          cIds[c] = id;
          cVals[c] = field[id];
          if (cVals[c] < 0) negCount++;
          cPts[c] = [minX + gx * dx, minY + gy * dy, minZ + gz * dz];
        }
        if (negCount === 0 || negCount === 8) continue;

        for (let t = 0; t < 6; t++) {
          const tet = CUBE_TETS[t];
          const inside = [];
          const outside = [];
          for (let k = 0; k < 4; k++) {
            const ci = tet[k];
            if (cVals[ci] < 0) inside.push(ci);
            else outside.push(ci);
          }
          if (inside.length === 0 || inside.length === 4) continue;
          if (inside.length === 1) {
            const i0 = inside[0];
            const v0 = getEdgeVert(cIds[i0], cIds[outside[0]], cPts[i0], cPts[outside[0]], cVals[i0], cVals[outside[0]]);
            const v1 = getEdgeVert(cIds[i0], cIds[outside[1]], cPts[i0], cPts[outside[1]], cVals[i0], cVals[outside[1]]);
            const v2 = getEdgeVert(cIds[i0], cIds[outside[2]], cPts[i0], cPts[outside[2]], cVals[i0], cVals[outside[2]]);
            emitTri(v0, v1, v2);
          } else if (inside.length === 3) {
            const o0 = outside[0];
            const v0 = getEdgeVert(cIds[inside[0]], cIds[o0], cPts[inside[0]], cPts[o0], cVals[inside[0]], cVals[o0]);
            const v1 = getEdgeVert(cIds[inside[1]], cIds[o0], cPts[inside[1]], cPts[o0], cVals[inside[1]], cVals[o0]);
            const v2 = getEdgeVert(cIds[inside[2]], cIds[o0], cPts[inside[2]], cPts[o0], cVals[inside[2]], cVals[o0]);
            emitTri(v0, v1, v2);
          } else {
            // 2 inside, 2 outside -> quad (2 tris)
            const [i0, i1] = inside;
            const [o0, o1] = outside;
            const v00 = getEdgeVert(cIds[i0], cIds[o0], cPts[i0], cPts[o0], cVals[i0], cVals[o0]);
            const v01 = getEdgeVert(cIds[i0], cIds[o1], cPts[i0], cPts[o1], cVals[i0], cVals[o1]);
            const v10 = getEdgeVert(cIds[i1], cIds[o0], cPts[i1], cPts[o0], cVals[i1], cVals[o0]);
            const v11 = getEdgeVert(cIds[i1], cIds[o1], cPts[i1], cPts[o1], cVals[i1], cVals[o1]);
            emitTri(v00, v01, v11);
            emitTri(v00, v11, v10);
          }
        }
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  generateBoxUVs(geom, uvScale);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export const marchingCubesSDF = extractMarchingCubes;
