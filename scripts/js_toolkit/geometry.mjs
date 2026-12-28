import * as THREE from 'three';

/**
 * Deterministic PRNG (Mulberry32).
 */
export function seededRandom(seed = 42) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic 3D value noise and Fractal Brownian Motion (FBM).
 */
function hash3(ix, iy, iz, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1597334677);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function valueNoise3D(x, y, z, seed = 42) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);
  const y0 = lerp(x00, x10, fy);
  const y1 = lerp(x01, x11, fy);
  return lerp(y0, y1, fz) * 2 - 1;
}

export function fbm3D(x, y, z, octaves = 4, seed = 42, lacunarity = 2.0, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3D(x * freq, y * freq, z * freq, seed + i * 97);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Custom vertex and face construction.
 * vertices: Array of [x, y, z]
 * faces: Array of [i0, i1, i2] or [i0, i1, i2, i3] (quads auto-triangulated)
 * uvs: Optional Array of [u, v] per vertex
 */
export function createCustomGeometry(vertices, faces, uvs = null) {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(vertices.length * 3);
  for (let i = 0; i < vertices.length; i++) {
    positions[i * 3] = vertices[i][0];
    positions[i * 3 + 1] = vertices[i][1];
    positions[i * 3 + 2] = vertices[i][2];
  }
  const indices = [];
  for (const f of faces) {
    if (f.length === 3) {
      indices.push(f[0], f[1], f[2]);
    } else if (f.length >= 4) {
      for (let k = 1; k < f.length - 1; k++) {
        indices.push(f[0], f[k], f[k + 1]);
      }
    }
  }
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  if (uvs && uvs.length === vertices.length) {
    const uvArr = new Float32Array(uvs.length * 2);
    for (let i = 0; i < uvs.length; i++) {
      uvArr[i * 2] = uvs[i][0];
      uvArr[i * 2 + 1] = uvs[i][1];
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  } else {
    generateBoxUVs(geom);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Automatic triplanar/box UV projection for procedural geometries lacking UVs.
 */
export function generateBoxUVs(geom, scale = 1.0) {
  if (!geom.attributes.normal) geom.computeVertexNormals();
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));
    let u = 0;
    let v = 0;
    if (ax >= ay && ax >= az) {
      u = z * scale;
      v = y * scale;
    } else if (ay >= ax && ay >= az) {
      u = x * scale;
      v = z * scale;
    } else {
      u = x * scale;
      v = y * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geom;
}

/**
 * Rounded / beveled box centered at origin.
 */
export function createRoundedBox(width, height, depth, radius = 0.02, segments = 4) {
  const r = Math.min(radius, width * 0.45, height * 0.45, depth * 0.45);
  if (r <= 1e-6) {
    return new THREE.BoxGeometry(width, height, depth);
  }
  const shape = new THREE.Shape();
  const w = width - 2 * r;
  const h = height - 2 * r;
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x, y - r);
  shape.lineTo(x + w, y - r);
  shape.quadraticCurveTo(x + w + r, y - r, x + w + r, y);
  shape.lineTo(x + w + r, y + h);
  shape.quadraticCurveTo(x + w + r, y + h + r, x + w, y + h + r);
  shape.lineTo(x, y + h + r);
  shape.quadraticCurveTo(x - r, y + h + r, x - r, y + h);
  shape.lineTo(x - r, y);
  shape.quadraticCurveTo(x - r, y - r, x, y - r);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1e-5, depth - 2 * r),
    bevelEnabled: true,
    bevelSegments: Math.max(1, segments),
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: Math.max(2, segments * 2),
  });
  geom.center();
  generateBoxUVs(geom);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 2D contour extrusion with optional holes and bevels.
 */
export function createBeveledExtrusion(points2D, options = {}) {
  const {
    depth = 0.1,
    bevelEnabled = true,
    bevelSize = 0.005,
    bevelThickness = 0.005,
    bevelSegments = 3,
    curveSegments = 12,
    holes = [],
    center = true,
  } = options;

  const shape = new THREE.Shape();
  points2D.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p[0], p[1]);
    else shape.lineTo(p[0], p[1]);
  });
  shape.closePath();

  for (const holePts of holes) {
    const hole = new THREE.Path();
    holePts.forEach((p, idx) => {
      if (idx === 0) hole.moveTo(p[0], p[1]);
      else hole.lineTo(p[0], p[1]);
    });
    hole.closePath();
    shape.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments,
  });
  if (center) geom.center();
  generateBoxUVs(geom);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Lathe / rotational surface from 2D [radius, y] profile points.
 */
export function createLathe(profile2D, segments = 32, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile2D.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  const geom = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Lofting between an ordered array of 3D cross-section rings.
 * Each ring is an array of [x, y, z] points of the same length.
 */
export function createLoft(rings, options = {}) {
  const { closedRing = true, capStart = true, capEnd = true } = options;
  if (!rings || rings.length < 2) {
    throw new Error('createLoft requires at least 2 rings.');
  }
  const nRings = rings.length;
  const nPts = rings[0].length;
  const vertices = [];
  const uvs = [];
  const faces = [];

  for (let r = 0; r < nRings; r++) {
    const vCoord = r / (nRings - 1);
    for (let p = 0; p < nPts; p++) {
      const pt = rings[r][p];
      vertices.push([pt[0], pt[1], pt[2]]);
      uvs.push([p / nPts, vCoord]);
    }
  }

  const segCount = closedRing ? nPts : nPts - 1;
  for (let r = 0; r < nRings - 1; r++) {
    for (let p = 0; p < segCount; p++) {
      const pNext = (p + 1) % nPts;
      const a = r * nPts + p;
      const b = r * nPts + pNext;
      const c = (r + 1) * nPts + pNext;
      const d = (r + 1) * nPts + p;
      faces.push([a, b, c], [a, c, d]);
    }
  }

  if (capStart && closedRing) {
    const cx = rings[0].reduce((s, p) => s + p[0], 0) / nPts;
    const cy = rings[0].reduce((s, p) => s + p[1], 0) / nPts;
    const cz = rings[0].reduce((s, p) => s + p[2], 0) / nPts;
    const centerIdx = vertices.length;
    vertices.push([cx, cy, cz]);
    uvs.push([0.5, 0]);
    for (let p = 0; p < nPts; p++) {
      const pNext = (p + 1) % nPts;
      faces.push([centerIdx, pNext, p]);
    }
  }

  if (capEnd && closedRing) {
    const last = rings[nRings - 1];
    const base = (nRings - 1) * nPts;
    const cx = last.reduce((s, p) => s + p[0], 0) / nPts;
    const cy = last.reduce((s, p) => s + p[1], 0) / nPts;
    const cz = last.reduce((s, p) => s + p[2], 0) / nPts;
    const centerIdx = vertices.length;
    vertices.push([cx, cy, cz]);
    uvs.push([0.5, 1]);
    for (let p = 0; p < nPts; p++) {
      const pNext = (p + 1) % nPts;
      faces.push([centerIdx, base + p, base + pNext]);
    }
  }

  return createCustomGeometry(vertices, faces, uvs);
}

/**
 * Curve sweep along a 3D Catmull-Rom spline with optional tapered radius or custom 2D cross-section.
 */
export function createCurveSweep(points3D, options = {}) {
  const {
    radius = 0.02,
    radiusFn = null, // (t) => radius
    profile2D = null, // Array of [u, v] in local normal/binormal plane
    tubularSegments = 32,
    radialSegments = 12,
    closed = false,
    capStart = true,
    capEnd = true,
  } = options;

  const curvePts = points3D.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(curvePts, closed);
  const frames = curve.computeFrenetFrames(tubularSegments, closed);

  const rings = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radiusFn ? radiusFn(t) : radius;

    const ring = [];
    if (profile2D) {
      for (const [pu, pv] of profile2D) {
        const vx = center.x + N.x * pu * r + B.x * pv * r;
        const vy = center.y + N.y * pu * r + B.y * pv * r;
        const vz = center.z + N.z * pu * r + B.z * pv * r;
        ring.push([vx, vy, vz]);
      }
    } else {
      for (let j = 0; j < radialSegments; j++) {
        const theta = (j / radialSegments) * Math.PI * 2;
        const cosT = Math.cos(theta) * r;
        const sinT = Math.sin(theta) * r;
        ring.push([
          center.x + N.x * cosT + B.x * sinT,
          center.y + N.y * cosT + B.y * sinT,
          center.z + N.z * cosT + B.z * sinT,
        ]);
      }
    }
    rings.push(ring);
  }

  return createLoft(rings, {
    closedRing: true,
    capStart: !closed && capStart,
    capEnd: !closed && capEnd,
  });
}

/**
 * Parametric surface: fn(u, v) => [x, y, z] for u, v in [0, 1].
 */
export function createParametricSurface(fn, uSegments = 32, vSegments = 32) {
  const vertices = [];
  const uvs = [];
  const faces = [];
  for (let iv = 0; iv <= vSegments; iv++) {
    const v = iv / vSegments;
    for (let iu = 0; iu <= uSegments; iu++) {
      const u = iu / uSegments;
      const pt = fn(u, v);
      vertices.push([pt[0], pt[1], pt[2]]);
      uvs.push([u, v]);
    }
  }
  const stride = uSegments + 1;
  for (let iv = 0; iv < vSegments; iv++) {
    for (let iu = 0; iu < uSegments; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu + 1;
      const d = (iv + 1) * stride + iu;
      faces.push([a, b, c], [a, c, d]);
    }
  }
  return createCustomGeometry(vertices, faces, uvs);
}

/**
 * Surface deformation callback: fn(x, y, z, nx, ny, nz) => [x2, y2, z2].
 */
export function deformGeometry(geom, fn) {
  const g = geom.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = fn(
      pos.getX(i),
      pos.getY(i),
      pos.getZ(i),
      norm.getX(i),
      norm.getY(i),
      norm.getZ(i)
    );
    pos.setXYZ(i, nx, ny, nz);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Midpoint triangle subdivision with optional smoothing factor (0 = flat split, 0.25 = organic smooth).
 */
export function subdivideGeometry(geom, iterations = 1, smoothFactor = 0.2) {
  let current = geom.index ? geom.toNonIndexed() : geom.clone();
  for (let iter = 0; iter < iterations; iter++) {
    const pos = current.attributes.position;
    const newPositions = [];
    for (let i = 0; i < pos.count; i += 3) {
      const a = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      const b = new THREE.Vector3(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1));
      const c = new THREE.Vector3(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      const ab = a.clone().add(b).multiplyScalar(0.5);
      const bc = b.clone().add(c).multiplyScalar(0.5);
      const ca = c.clone().add(a).multiplyScalar(0.5);
      const tris = [
        [a, ab, ca],
        [ab, b, bc],
        [ca, bc, c],
        [ab, bc, ca],
      ];
      for (const tri of tris) {
        for (const v of tri) newPositions.push(v.x, v.y, v.z);
      }
    }
    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.Float32BufferAttribute(newPositions, 3));

    if (smoothFactor > 0) {
      // Weld by quantized key and apply one Laplacian smoothing step
      const pAttr = next.attributes.position;
      const keyMap = new Map();
      const unique = [];
      const vertToUnique = new Int32Array(pAttr.count);
      const quant = 1e4;
      for (let i = 0; i < pAttr.count; i++) {
        const x = pAttr.getX(i);
        const y = pAttr.getY(i);
        const z = pAttr.getZ(i);
        const key = `${Math.round(x * quant)}_${Math.round(y * quant)}_${Math.round(z * quant)}`;
        let uid = keyMap.get(key);
        if (uid === undefined) {
          uid = unique.length;
          keyMap.set(key, uid);
          unique.push({ x, y, z, neighbors: new Set() });
        }
        vertToUnique[i] = uid;
      }
      for (let i = 0; i < pAttr.count; i += 3) {
        const u0 = vertToUnique[i];
        const u1 = vertToUnique[i + 1];
        const u2 = vertToUnique[i + 2];
        unique[u0].neighbors.add(u1); unique[u0].neighbors.add(u2);
        unique[u1].neighbors.add(u0); unique[u1].neighbors.add(u2);
        unique[u2].neighbors.add(u0); unique[u2].neighbors.add(u1);
      }
      const smoothed = unique.map((u) => {
        if (u.neighbors.size === 0) return [u.x, u.y, u.z];
        let ax = 0, ay = 0, az = 0;
        for (const nid of u.neighbors) {
          ax += unique[nid].x;
          ay += unique[nid].y;
          az += unique[nid].z;
        }
        const n = u.neighbors.size;
        return [
          u.x + (ax / n - u.x) * smoothFactor,
          u.y + (ay / n - u.y) * smoothFactor,
          u.z + (az / n - u.z) * smoothFactor,
        ];
      });
      for (let i = 0; i < pAttr.count; i++) {
        const s = smoothed[vertToUnique[i]];
        pAttr.setXYZ(i, s[0], s[1], s[2]);
      }
      pAttr.needsUpdate = true;
    }
    generateBoxUVs(next);
    next.computeVertexNormals();
    current = next;
  }
  return current;
}

/**
 * Noise-driven organic displacement along normals or a specific axis.
 */
export function displaceWithNoise(geom, options = {}) {
  const { amplitude = 0.05, frequency = 2.0, octaves = 4, seed = 42, axis = 'normal' } = options;
  return deformGeometry(geom, (x, y, z, nx, ny, nz) => {
    const n = fbm3D(x * frequency, y * frequency, z * frequency, octaves, seed) * amplitude;
    if (axis === 'y') return [x, y + n, z];
    if (axis === 'radial') {
      const len = Math.hypot(x, y, z) || 1;
      return [x + (x / len) * n, y + (y / len) * n, z + (z / len) * n];
    }
    return [x + nx * n, y + ny * n, z + nz * n];
  });
}

/**
 * Procedural terrain mesh with FBM / ridged multifractal elevation.
 */
export function createProceduralTerrain(width = 10, depth = 10, segX = 64, segZ = 64, options = {}) {
  const { heightScale = 1.2, frequency = 0.35, octaves = 5, seed = 42, ridge = false } = options;
  return createParametricSurface((u, v) => {
    const x = (u - 0.5) * width;
    const z = (v - 0.5) * depth;
    let h = fbm3D(x * frequency, 0.0, z * frequency, octaves, seed);
    if (ridge) {
      h = 1.0 - Math.abs(h);
      h = h * h;
    }
    return [x, h * heightScale, z];
  }, segX, segZ);
}

/**
 * Precision involute-profile mechanical spur gear with bore, optional hub, and optional spokes.
 */
export function createInvoluteGear(options = {}) {
  const {
    teeth = 24,
    moduleSize = 0.008, // pitch diameter = teeth * moduleSize
    thickness = 0.024,
    boreRadius = 0.025,
    pressureAngleDeg = 20,
    bevel = 0.0015,
    spokes = 5,
    webThickness = 0.012,
  } = options;

  const pitchR = (teeth * moduleSize) / 2;
  const addendum = moduleSize * 1.0;
  const dedendum = moduleSize * 1.25;
  const outerR = pitchR + addendum;
  const rootR = Math.max(boreRadius + 0.008, pitchR - dedendum);
  const pa = (pressureAngleDeg * Math.PI) / 180;
  const toothAngle = (Math.PI * 2) / teeth;

  // Build gear contour
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = i * toothAngle;
    const halfRoot = toothAngle * 0.28;
    const halfPitch = toothAngle * 0.23;
    const halfTip = toothAngle * (0.14 - 0.03 * Math.tan(pa));

    const angles = [
      [rootR, a0 - halfRoot],
      [pitchR, a0 - halfPitch],
      [outerR, a0 - halfTip],
      [outerR, a0 + halfTip],
      [pitchR, a0 + halfPitch],
      [rootR, a0 + halfRoot],
    ];
    for (const [r, a] of angles) {
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  // Center bore hole + optional weight-reduction spoke cutouts
  const holes = [];
  const boreSegs = 32;
  const boreHole = [];
  for (let i = 0; i < boreSegs; i++) {
    const a = -(i / boreSegs) * Math.PI * 2; // clockwise for hole
    boreHole.push([Math.cos(a) * boreRadius, Math.sin(a) * boreRadius]);
  }
  holes.push(boreHole);

  const innerCutR = boreRadius + (rootR - boreRadius) * 0.32;
  const outerCutR = rootR - (rootR - boreRadius) * 0.22;
  if (spokes >= 3 && outerCutR - innerCutR > 0.012) {
    const sector = (Math.PI * 2) / spokes;
    const pad = sector * 0.16;
    for (let s = 0; s < spokes; s++) {
      const aStart = s * sector + pad;
      const aEnd = (s + 1) * sector - pad;
      if (aEnd <= aStart + 0.05) continue;
      const cutout = [];
      const arcSteps = 8;
      for (let k = 0; k <= arcSteps; k++) {
        const a = aEnd - (k / arcSteps) * (aEnd - aStart);
        cutout.push([Math.cos(a) * outerCutR, Math.sin(a) * outerCutR]);
      }
      for (let k = 0; k <= arcSteps; k++) {
        const a = aStart + (k / arcSteps) * (aEnd - aStart);
        cutout.push([Math.cos(a) * innerCutR, Math.sin(a) * innerCutR]);
      }
      holes.push(cutout);
    }
  }

  const geom = createBeveledExtrusion(pts, {
    depth: Math.max(0.002, thickness - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    holes,
    center: true,
  });
  return { geometry: geom, pitchRadius: pitchR, outerRadius: outerR, rootRadius: rootR, webThickness };
}

/**
 * Lightweight pure-JS BSP CSG engine for real boolean union, subtract, and intersect.
 */
class CSGPlane {
  constructor(normal, w) {
    this.normal = normal;
    this.w = w;
  }
  clone() { return new CSGPlane(this.normal.clone(), this.w); }
  flip() { this.normal.negate(); this.w = -this.w; }
  static fromPoints(a, b, c) {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-12) return null;
    n.normalize();
    return new CSGPlane(n, n.dot(a));
  }
  splitPolygon(polygon, coplanarFront, coplanarBack, front, back) {
    const EPS = 1e-5;
    let polygonType = 0;
    const types = [];
    for (let i = 0; i < polygon.vertices.length; i++) {
      const t = this.normal.dot(polygon.vertices[i]) - this.w;
      const type = t < -EPS ? 2 : t > EPS ? 1 : 0;
      polygonType |= type;
      types.push(type);
    }
    if (polygonType === 0) {
      (this.normal.dot(polygon.plane.normal) > 0 ? coplanarFront : coplanarBack).push(polygon);
    } else if (polygonType === 1) {
      front.push(polygon);
    } else if (polygonType === 2) {
      back.push(polygon);
    } else {
      const f = [];
      const b = [];
      for (let i = 0; i < polygon.vertices.length; i++) {
        const j = (i + 1) % polygon.vertices.length;
        const ti = types[i];
        const tj = types[j];
        const vi = polygon.vertices[i];
        const vj = polygon.vertices[j];
        if (ti !== 2) f.push(vi);
        if (ti !== 1) b.push(ti !== 2 ? vi.clone() : vi);
        if ((ti | tj) === 3) {
          const denom = this.normal.dot(vj.clone().sub(vi));
          const t = Math.abs(denom) > 1e-12 ? (this.w - this.normal.dot(vi)) / denom : 0.5;
          const v = vi.clone().lerp(vj, t);
          f.push(v);
          b.push(v.clone());
        }
      }
      if (f.length >= 3) front.push(new CSGPolygon(f));
      if (b.length >= 3) back.push(new CSGPolygon(b));
    }
  }
}

class CSGPolygon {
  constructor(vertices) {
    this.vertices = vertices;
    this.plane = CSGPlane.fromPoints(vertices[0], vertices[1], vertices[2]);
  }
  clone() { return new CSGPolygon(this.vertices.map((v) => v.clone())); }
  flip() { this.vertices.reverse(); if (this.plane) this.plane.flip(); }
}

class CSGNode {
  constructor(polygons = null) {
    this.plane = null;
    this.front = null;
    this.back = null;
    this.polygons = [];
    if (polygons && polygons.length) this.build(polygons);
  }
  clone() {
    const node = new CSGNode();
    node.plane = this.plane && this.plane.clone();
    node.front = this.front && this.front.clone();
    node.back = this.back && this.back.clone();
    node.polygons = this.polygons.map((p) => p.clone());
    return node;
  }
  invert() {
    for (const p of this.polygons) p.flip();
    if (this.plane) this.plane.flip();
    if (this.front) this.front.invert();
    if (this.back) this.back.invert();
    const tmp = this.front;
    this.front = this.back;
    this.back = tmp;
  }
  clipPolygons(polygons) {
    if (!this.plane) return polygons.slice();
    let front = [];
    let back = [];
    for (const p of polygons) {
      if (p.plane) this.plane.splitPolygon(p, front, back, front, back);
    }
    if (this.front) front = this.front.clipPolygons(front);
    back = this.back ? this.back.clipPolygons(back) : [];
    return front.concat(back);
  }
  clipTo(bsp) {
    this.polygons = bsp.clipPolygons(this.polygons);
    if (this.front) this.front.clipTo(bsp);
    if (this.back) this.back.clipTo(bsp);
  }
  allPolygons() {
    let polys = this.polygons.slice();
    if (this.front) polys = polys.concat(this.front.allPolygons());
    if (this.back) polys = polys.concat(this.back.allPolygons());
    return polys;
  }
  build(polygons) {
    if (!polygons.length) return;
    if (!this.plane) {
      const valid = polygons.find((p) => p.plane);
      if (!valid) return;
      this.plane = valid.plane.clone();
    }
    const front = [];
    const back = [];
    for (const p of polygons) {
      if (p.plane) this.plane.splitPolygon(p, this.polygons, this.polygons, front, back);
    }
    if (front.length) {
      if (!this.front) this.front = new CSGNode();
      this.front.build(front);
    }
    if (back.length) {
      if (!this.back) this.back = new CSGNode();
      this.back.build(back);
    }
  }
}

function geometryToCSGPolygons(geom, matrix = null) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  const pos = g.attributes.position;
  const polys = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
    const b = new THREE.Vector3(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1));
    const c = new THREE.Vector3(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    if (matrix) {
      a.applyMatrix4(matrix);
      b.applyMatrix4(matrix);
      c.applyMatrix4(matrix);
    }
    const poly = new CSGPolygon([a, b, c]);
    if (poly.plane) polys.push(poly);
  }
  return polys;
}

function csgPolygonsToGeometry(polygons) {
  const positions = [];
  for (const p of polygons) {
    for (let i = 1; i < p.vertices.length - 1; i++) {
      const a = p.vertices[0];
      const b = p.vertices[i];
      const c = p.vertices[i + 1];
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  generateBoxUVs(geom);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Boolean CSG operation between two BufferGeometries (or Meshes).
 * operation: 'union' | 'subtract' | 'intersect'
 */
export function booleanCSG(geomOrMeshA, geomOrMeshB, operation = 'subtract') {
  const geomA = geomOrMeshA.isMesh ? geomOrMeshA.geometry : geomOrMeshA;
  const matA = geomOrMeshA.isMesh ? (geomOrMeshA.updateMatrixWorld(true), geomOrMeshA.matrixWorld) : null;
  const geomB = geomOrMeshB.isMesh ? geomOrMeshB.geometry : geomOrMeshB;
  const matB = geomOrMeshB.isMesh ? (geomOrMeshB.updateMatrixWorld(true), geomOrMeshB.matrixWorld) : null;

  const a = new CSGNode(geometryToCSGPolygons(geomA, matA));
  const b = new CSGNode(geometryToCSGPolygons(geomB, matB));

  if (operation === 'union') {
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
    return csgPolygonsToGeometry(a.allPolygons());
  } else if (operation === 'subtract') {
    a.invert();
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
    a.invert();
    return csgPolygonsToGeometry(a.allPolygons());
  } else if (operation === 'intersect') {
    a.invert();
    b.clipTo(a);
    b.invert();
    a.clipTo(b);
    b.clipTo(a);
    a.build(b.allPolygons());
    a.invert();
    return csgPolygonsToGeometry(a.allPolygons());
  }
  throw new Error(`Unsupported CSG operation: ${operation}`);
}

/**
 * Recursive branching tree generator returning a Group with bark trunk/branches and organic foliage clusters.
 */
export function createBranchingTree(materials, options = {}) {
  const {
    seed = 42,
    trunkHeight = 2.2,
    trunkRadius = 0.22,
    levels = 4,
    branchSpread = 0.62,
    foliageDensity = 1.0,
  } = options;

  const rng = seededRandom(seed);
  const group = new THREE.Group();
  group.name = 'ProceduralTree';

  const barkMat = materials?.bark;
  const leafMat = materials?.foliage;
  const leafTipMat = materials?.foliageLight || leafMat;
  if (!barkMat || !leafMat) {
    throw new Error('createBranchingTree(materials, options) requires shared materials.bark and materials.foliage.');
  }

  // Root flare + main trunk via tapered curve sweep
  const leanX = (rng() - 0.5) * 0.25;
  const leanZ = (rng() - 0.5) * 0.25;
  const trunkPts = [
    [0, 0, 0],
    [leanX * 0.3, trunkHeight * 0.35, leanZ * 0.3],
    [leanX * 0.7, trunkHeight * 0.72, leanZ * 0.7],
    [leanX, trunkHeight, leanZ],
  ];
  const trunkGeom = createCurveSweep(trunkPts, {
    tubularSegments: 14,
    radialSegments: 10,
    radiusFn: (t) => {
      const flare = t < 0.18 ? 1.0 + Math.pow((0.18 - t) / 0.18, 2) * 0.65 : 1.0;
      return trunkRadius * (1.0 - 0.48 * t) * flare;
    },
  });
  const trunkMesh = new THREE.Mesh(trunkGeom, barkMat);
  trunkMesh.name = 'Trunk';
  group.add(trunkMesh);

  // Exposed surface roots
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const rootLen = trunkRadius * (2.2 + rng() * 1.1);
    const rPts = [
      [Math.cos(a) * trunkRadius * 0.5, trunkHeight * 0.16, Math.sin(a) * trunkRadius * 0.5],
      [Math.cos(a) * rootLen * 0.55, trunkHeight * 0.05, Math.sin(a) * rootLen * 0.55],
      [Math.cos(a) * rootLen, 0.01, Math.sin(a) * rootLen],
    ];
    const rGeom = createCurveSweep(rPts, {
      tubularSegments: 8,
      radialSegments: 7,
      radiusFn: (t) => trunkRadius * 0.42 * (1.0 - 0.75 * t),
    });
    const rMesh = new THREE.Mesh(rGeom, barkMat);
    rMesh.name = `Root_${r}`;
    group.add(rMesh);
  }

  // Recursive branch builder
  const leafBaseGeom = displaceWithNoise(new THREE.IcosahedronGeometry(0.45, 2), {
    amplitude: 0.12,
    frequency: 3.2,
    octaves: 3,
    seed: seed + 303,
  });

  function spawnBranches(origin, dir, length, radius, depth) {
    if (depth <= 0) return;
    const childCount = depth === levels ? 5 : depth === 1 ? 2 : 3;
    for (let i = 0; i < childCount; i++) {
      const azimuth = (i / childCount) * Math.PI * 2 + rng() * 0.9;
      const pitch = branchSpread * (0.65 + rng() * 0.55);

      const childDir = new THREE.Vector3(
        Math.sin(pitch) * Math.cos(azimuth),
        Math.cos(pitch),
        Math.sin(pitch) * Math.sin(azimuth)
      );
      childDir.lerp(dir, 0.38).normalize();
      if (childDir.y < 0.15) {
        childDir.y = 0.25 + rng() * 0.2;
        childDir.normalize();
      }

      const bLen = length * (0.66 + rng() * 0.24);
      const startFrac = depth === levels ? 0.65 + (i / childCount) * 0.32 : 0.7 + rng() * 0.28;
      const startPt = origin.clone().addScaledVector(dir, length * (startFrac - 1.0) * 0.35);
      const midPt = startPt.clone().addScaledVector(childDir, bLen * 0.52);
      midPt.y += bLen * 0.08;
      const endPt = startPt.clone().addScaledVector(childDir, bLen);

      const bGeom = createCurveSweep(
        [
          [startPt.x, startPt.y, startPt.z],
          [midPt.x, midPt.y, midPt.z],
          [endPt.x, endPt.y, endPt.z],
        ],
        {
          tubularSegments: depth > 2 ? 8 : 5,
          radialSegments: depth > 2 ? 7 : 5,
          radiusFn: (t) => Math.max(0.012, radius * (0.68 - 0.36 * t)),
        }
      );
      const bMesh = new THREE.Mesh(bGeom, barkMat);
      bMesh.name = `Branch_L${depth}_${i}`;
      group.add(bMesh);

      if (depth <= 2) {
        const clusterCount = Math.max(1, Math.round((depth === 1 ? 2 : 1) * foliageDensity));
        for (let c = 0; c < clusterCount; c++) {
          const leafMesh = new THREE.Mesh(leafBaseGeom, rng() > 0.35 ? leafMat : leafTipMat);
          const s = (0.75 + rng() * 0.65) * (depth === 1 ? 1.05 : 1.25);
          leafMesh.scale.set(s * (0.9 + rng() * 0.3), s * (0.72 + rng() * 0.25), s * (0.9 + rng() * 0.3));
          leafMesh.position.set(
            endPt.x + (rng() - 0.5) * 0.35,
            endPt.y + (rng() - 0.3) * 0.28,
            endPt.z + (rng() - 0.5) * 0.35
          );
          leafMesh.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
          leafMesh.name = `Foliage_L${depth}_${i}_${c}`;
          group.add(leafMesh);
        }
      }

      spawnBranches(endPt, childDir, bLen, radius * 0.64, depth - 1);
    }
  }

  spawnBranches(
    new THREE.Vector3(leanX, trunkHeight, leanZ),
    new THREE.Vector3(leanX * 0.2, 1, leanZ * 0.2).normalize(),
    trunkHeight * 0.75,
    trunkRadius * 0.58,
    levels
  );

  return group;
}

/**
 * Instancing helper: places repeated geometry along transforms as a clean group (or InstancedMesh).
 */
export function createInstancedMeshes(geom, material, transforms, namePrefix = 'Instance') {
  const group = new THREE.Group();
  group.name = `${namePrefix}_Group`;
  transforms.forEach((tr, idx) => {
    const m = new THREE.Mesh(geom, material);
    if (tr.position) m.position.set(...tr.position);
    if (tr.rotation) m.rotation.set(...tr.rotation);
    if (tr.scale) {
      if (Array.isArray(tr.scale)) m.scale.set(...tr.scale);
      else m.scale.setScalar(tr.scale);
    }
    m.name = `${namePrefix}_${idx}`;
    group.add(m);
  });
  return group;
}

/**
 * Ground an object so its bounding box min Y sits at y = 0, optionally centering X and Z.
 */
export function groundObject(obj, centerXZ = true) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return obj;
  const center = box.getCenter(new THREE.Vector3());
  if (centerXZ) {
    obj.position.x -= center.x;
    obj.position.z -= center.z;
  }
  obj.position.y -= box.min.y;
  obj.updateMatrixWorld(true);
  return obj;
}
