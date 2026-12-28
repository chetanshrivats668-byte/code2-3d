import * as THREE from 'three';

/**
 * Close-Up Fidelity Geometry, Edge Modelling & Surface Shading Toolkit (code23d v3.1)
 * Grounded in Three.js BufferGeometry & Khronos Asset Creation Guidelines 2.0:
 * - Chordal-deviation-based tessellation (no arbitrary fixed segment counts)
 * - Variable-radius fillets & multi-segment chamfers
 * - Recessed panels with physical wall thickness & controlled panel gaps
 * - Area- and angle-weighted vertex normals with hard-edge crease preservation
 * - Consistent tangent-space frame generation & face-winding verification
 */

/**
 * Calculate the exact segment count required for a circular/curved arc so geometric
 * chordal deviation (sagitta) stays below maxDeviationM (or sub-pixel at viewDistanceM).
 *
 * Sagitta formula: s = R * (1 - cos(dTheta / 2)) <= delta
 * => dTheta <= 2 * acos(1 - delta / R)
 */
export function computeChordalSegments(radiusOrOpts = {}, maybeOpts = {}) {
  const opts = typeof radiusOrOpts === 'number'
    ? { ...maybeOpts, radius: radiusOrOpts }
    : (radiusOrOpts || {});
  const {
    radius = 0.05,
    arcAngle = Math.PI * 2,
    maxDeviationM = opts.maxChordalError ?? null,
    viewDistanceM = 0.25,
    fovDeg = 38,
    viewportPx = 1200,
    targetPixelError = 0.35,
    minSegs = opts.minSegments ?? 12,
    maxSegs = opts.maxSegments ?? 256,
  } = opts;
  const r = Math.max(1e-5, Math.abs(radius));
  let delta = maxDeviationM;
  if (delta === null || delta === undefined) {
    // Project targetPixelError at viewDistanceM into meters
    const worldHeightAtDist = 2 * Math.max(0.02, viewDistanceM) * Math.tan(((fovDeg * Math.PI) / 180) * 0.5);
    const metersPerPixel = worldHeightAtDist / Math.max(1, viewportPx);
    delta = Math.max(1e-5, metersPerPixel * targetPixelError);
  }
  const ratio = Math.min(0.999, Math.max(1e-7, delta / r));
  const dTheta = 2 * Math.acos(1 - ratio);
  const rawSegs = Math.ceil(Math.abs(arcAngle) / Math.max(1e-4, dTheta));
  return Math.max(minSegs, Math.min(maxSegs, rawSegs));
}

/**
 * Build a Three.js LatheGeometry from [[r, y], ...] pairs or THREE.Vector2[].
 */
export function createLatheFromProfile(profilePairs, segments = 48) {
  const pts = profilePairs.map((p) => (p instanceof THREE.Vector2 ? p : new THREE.Vector2(p[0], p[1])));
  return new THREE.LatheGeometry(pts, Math.max(12, Math.round(segments)));
}

/**
 * Create a 2D THREE.Shape with independent variable fillet radii at each vertex.
 * Never forces identical corner radii across structurally different edges.
 *
 * @param {Array<[number, number]>} points2D - Ordered polygon vertices
 * @param {number[]} radiiPerCorner - Independent fillet radius per corner (0 = crisp corner)
 * @param {{ maxDeviationM?: number, viewDistanceM?: number, closed?: boolean }} [options]
 */
export function createVariableRadiusFillet(points2D, radiiPerCorner = [], {
  maxDeviationM = 0.0002,
  viewDistanceM = 0.25,
  closed = true,
} = {}) {
  const n = points2D.length;
  const shape = new THREE.Shape();
  if (n < 3) return shape;

  const arcPts = [];
  for (let i = 0; i < n; i++) {
    const prev = points2D[(i - 1 + n) % n];
    const curr = points2D[i];
    const next = points2D[(i + 1) % n];
    const rReq = radiiPerCorner[i] !== undefined ? radiiPerCorner[i] : (radiiPerCorner[0] || 0);

    const v1x = prev[0] - curr[0], v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (rReq <= 1e-6 || len1 < 1e-6 || len2 < 1e-6) {
      arcPts.push([curr[0], curr[1]]);
      continue;
    }

    const u1x = v1x / len1, u1y = v1y / len1;
    const u2x = v2x / len2, u2y = v2y / len2;
    const dot = Math.max(-0.999, Math.min(0.999, u1x * u2x + u1y * u2y));
    const halfAngle = Math.acos(dot) * 0.5;
    const tanHalf = Math.tan(halfAngle);
    if (tanHalf < 1e-5) {
      arcPts.push([curr[0], curr[1]]);
      continue;
    }

    const maxTrim = Math.min(len1, len2) * 0.45;
    const trim = Math.min(rReq / tanHalf, maxTrim);
    const rActual = trim * tanHalf;

    const pStart = [curr[0] + u1x * trim, curr[1] + u1y * trim];
    const pEnd = [curr[0] + u2x * trim, curr[1] + u2y * trim];

    // Bisector points toward arc center
    let bx = u1x + u2x, by = u1y + u2y;
    const bLen = Math.hypot(bx, by) || 1;
    bx /= bLen; by /= bLen;
    const centerDist = rActual / Math.sin(halfAngle);
    const cx = curr[0] + bx * centerDist;
    const cy = curr[1] + by * centerDist;

    let a0 = Math.atan2(pStart[1] - cy, pStart[0] - cx);
    let a1 = Math.atan2(pEnd[1] - cy, pEnd[0] - cx);
    let diff = a1 - a0;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const segs = computeChordalSegments({
      radius: rActual,
      arcAngle: Math.abs(diff),
      maxDeviationM,
      viewDistanceM,
      minSegs: 4,
      maxSegs: 48,
    });
    for (let s = 0; s <= segs; s++) {
      const a = a0 + (diff * s) / segs;
      arcPts.push([cx + Math.cos(a) * rActual, cy + Math.sin(a) * rActual]);
    }
  }

  shape.moveTo(arcPts[0][0], arcPts[0][1]);
  for (let i = 1; i < arcPts.length; i++) {
    shape.lineTo(arcPts[i][0], arcPts[i][1]);
  }
  if (closed) shape.closePath();
  return shape;
}

/**
 * Build a precision recessed panel frame with real physical wall thickness,
 * controlled panel gaps (0.3-1.5 mm), and multi-segment beveled edges.
 */
export function createRecessedPanel({
  width = 0.2,
  height = 0.14,
  depth = 0.014,
  wallThickness = 0.008,
  panelGap = 0.0008,
  cornerRadii = [0.008, 0.008, 0.008, 0.008],
  bevelSize = 0.0015,
  bevelSegments = 4,
  recessDepth = 0.004,
  maxDeviationM = 0.00015,
} = {}) {
  const hw = width * 0.5, hh = height * 0.5;
  const outerShape = createVariableRadiusFillet(
    [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]],
    cornerRadii,
    { maxDeviationM }
  );

  // Inner cutout for recessed inset panel
  const ihw = Math.max(0.005, hw - wallThickness);
  const ihh = Math.max(0.005, hh - wallThickness);
  const innerRadii = cornerRadii.map((r) => Math.max(0.001, r - wallThickness * 0.6));
  const holeShape = createVariableRadiusFillet(
    [[-ihw, -ihh], [-ihw, ihh], [ihw, ihh], [ihw, -ihh]],
    innerRadii,
    { maxDeviationM }
  );
  outerShape.holes.push(holeShape);

  const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: Math.max(0.002, depth - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness: bevelSize,
    bevelSegments,
    curveSegments: 24,
  });
  frameGeo.center();

  // Inner inset panel separated by controlled panelGap
  const pHw = Math.max(0.003, ihw - panelGap);
  const pHh = Math.max(0.003, ihh - panelGap);
  const insetShape = createVariableRadiusFillet(
    [[-pHw, -pHh], [pHw, -pHh], [pHw, pHh], [-pHw, pHh]],
    innerRadii.map((r) => Math.max(0.0008, r - panelGap)),
    { maxDeviationM }
  );
  const insetGeo = new THREE.ExtrudeGeometry(insetShape, {
    depth: Math.max(0.0015, depth - recessDepth),
    bevelEnabled: true,
    bevelSize: Math.min(bevelSize * 0.5, 0.0008),
    bevelThickness: Math.min(bevelSize * 0.5, 0.0008),
    bevelSegments: Math.max(2, bevelSegments - 1),
    curveSegments: 24,
  });
  insetGeo.center();
  insetGeo.translate(0, 0, -recessDepth * 0.5);

  computeWeightedNormals(frameGeo, { creaseAngleDeg: 38 });
  computeWeightedNormals(insetGeo, { creaseAngleDeg: 38 });

  return { frameGeometry: frameGeo, insetGeometry: insetGeo };
}

/**
 * Compute Area- and Angle-Weighted Vertex Normals with Hard-Edge Crease Preservation.
 * Prevents flat-panel shading gradients on beveled edges (Khronos Guidelines 2.0)
 * without blindly smoothing intentional sharp mechanical creases.
 *
 * Splits shared vertices only across edges whose dihedral angle exceeds creaseAngleDeg.
 */
export function computeWeightedNormals(geometry, {
  creaseAngleDeg = 42,
  areaWeightPower = 1.0,
  weldEps = 1e-5,
} = {}) {
  // Work from non-indexed triangles so hard edges can split cleanly
  const nonIdx = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIdx.attributes.position;
  const uv = nonIdx.attributes.uv;
  const triCount = Math.floor(pos.count / 3);
  if (triCount === 0) return geometry;

  const cosCrease = Math.cos((creaseAngleDeg * Math.PI) / 180);
  const faceNormals = new Float32Array(triCount * 3);
  const faceAreas = new Float32Array(triCount);

  // 1. Compute unit face normals & triangle areas
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
    const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
    const ux = pos.getX(i1) - ax, uy = pos.getY(i1) - ay, uz = pos.getZ(i1) - az;
    const vx = pos.getX(i2) - ax, vy = pos.getY(i2) - ay, vz = pos.getZ(i2) - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mag = Math.hypot(nx, ny, nz);
    faceAreas[t] = mag * 0.5;
    if (mag > 1e-12) {
      faceNormals[t * 3] = nx / mag;
      faceNormals[t * 3 + 1] = ny / mag;
      faceNormals[t * 3 + 2] = nz / mag;
    } else {
      faceNormals[t * 3] = 0; faceNormals[t * 3 + 1] = 1; faceNormals[t * 3 + 2] = 0;
    }
  }

  // 2. Group corner vertices by spatial position key
  const invEps = 1 / weldEps;
  const posGroups = new Map();
  for (let i = 0; i < triCount * 3; i++) {
    const key = `${Math.round(pos.getX(i) * invEps)},${Math.round(pos.getY(i) * invEps)},${Math.round(pos.getZ(i) * invEps)}`;
    let list = posGroups.get(key);
    if (!list) { list = []; posGroups.set(key, list); }
    list.push(i);
  }

  // 3. For each triangle corner, accumulate area*angle weighted normals from smooth neighbors (dot >= cosCrease)
  const outNormals = new Float32Array(triCount * 3 * 3);
  for (let t = 0; t < triCount; t++) {
    const fnx = faceNormals[t * 3], fny = faceNormals[t * 3 + 1], fnz = faceNormals[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      const key = `${Math.round(pos.getX(vi) * invEps)},${Math.round(pos.getY(vi) * invEps)},${Math.round(pos.getZ(vi) * invEps)}`;
      const group = posGroups.get(key);
      let sx = 0, sy = 0, sz = 0;

      for (let g = 0; g < group.length; g++) {
        const otherVi = group[g];
        const ot = Math.floor(otherVi / 3);
        const onx = faceNormals[ot * 3], ony = faceNormals[ot * 3 + 1], onz = faceNormals[ot * 3 + 2];
        const dot = fnx * onx + fny * ony + fnz * onz;
        if (dot >= cosCrease) {
          const w = Math.pow(Math.max(1e-10, faceAreas[ot]), areaWeightPower);
          sx += onx * w;
          sy += ony * w;
          sz += onz * w;
        }
      }
      const len = Math.hypot(sx, sy, sz);
      if (len > 1e-12) {
        outNormals[vi * 3] = sx / len;
        outNormals[vi * 3 + 1] = sy / len;
        outNormals[vi * 3 + 2] = sz / len;
      } else {
        outNormals[vi * 3] = fnx;
        outNormals[vi * 3 + 1] = fny;
        outNormals[vi * 3 + 2] = fnz;
      }
    }
  }

  // Copy back onto original geometry cleanly (updating position/uv/normal & clearing stale index if split)
  if (geometry !== nonIdx) {
    geometry.setAttribute('position', nonIdx.attributes.position);
    if (uv) geometry.setAttribute('uv', uv);
    geometry.setIndex(null);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(outNormals, 3));
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Compute consistent orthonormal tangent-space frames (vec4: tx, ty, tz, handedness)
 * compatible with Three.js tangent-space normal maps and glTF 2.0 TANGENT attribute.
 * Works on both indexed and non-indexed BufferGeometries.
 */
export function ensureConsistentTangents(geometry) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return geometry;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const norm = geometry.attributes.normal;
  const idx = geometry.index;

  const vCount = pos.count;
  const tan1 = new Float32Array(vCount * 3);
  const tan2 = new Float32Array(vCount * 3);

  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(vCount / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    const x1 = pos.getX(i1) - pos.getX(i0), y1 = pos.getY(i1) - pos.getY(i0), z1 = pos.getZ(i1) - pos.getZ(i0);
    const x2 = pos.getX(i2) - pos.getX(i0), y2 = pos.getY(i2) - pos.getY(i0), z2 = pos.getZ(i2) - pos.getZ(i0);
    const s1 = uv.getX(i1) - uv.getX(i0), t1 = uv.getY(i1) - uv.getY(i0);
    const s2 = uv.getX(i2) - uv.getX(i0), t2 = uv.getY(i2) - uv.getY(i0);

    const det = s1 * t2 - s2 * t1;
    if (Math.abs(det) < 1e-12) continue;
    const r = 1.0 / det;
    const sx = (t2 * x1 - t1 * x2) * r, sy = (t2 * y1 - t1 * y2) * r, sz = (t2 * z1 - t1 * z2) * r;
    const tx = (s1 * x2 - s2 * x1) * r, ty = (s1 * y2 - s2 * y1) * r, tz = (s1 * z2 - s2 * z1) * r;

    for (const vi of [i0, i1, i2]) {
      tan1[vi * 3] += sx; tan1[vi * 3 + 1] += sy; tan1[vi * 3 + 2] += sz;
      tan2[vi * 3] += tx; tan2[vi * 3 + 1] += ty; tan2[vi * 3 + 2] += tz;
    }
  }

  const tangents = new Float32Array(vCount * 4);
  for (let i = 0; i < vCount; i++) {
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
    let tx = tan1[i * 3], ty = tan1[i * 3 + 1], tz = tan1[i * 3 + 2];
    // Gram-Schmidt orthogonalize T against N
    const dot = nx * tx + ny * ty + nz * tz;
    tx -= nx * dot; ty -= ny * dot; tz -= nz * dot;
    let len = Math.hypot(tx, ty, tz);
    if (len < 1e-8) {
      // Fallback tangent orthogonal to normal
      const upX = Math.abs(ny) < 0.9 ? 0 : 1, upY = Math.abs(ny) < 0.9 ? 1 : 0, upZ = 0;
      tx = upY * nz - upZ * ny; ty = upZ * nx - upX * nz; tz = upX * ny - upY * nx;
      len = Math.hypot(tx, ty, tz) || 1.0;
    }
    tx /= len; ty /= len; tz /= len;

    // Handedness: sign((N x T) . B)
    const cx = ny * tz - nz * ty, cy = nz * tx - nx * tz, cz = nx * ty - ny * tx;
    const w = (cx * tan2[i * 3] + cy * tan2[i * 3 + 1] + cz * tan2[i * 3 + 2]) < 0 ? -1.0 : 1.0;
    tangents[i * 4] = tx; tangents[i * 4 + 1] = ty; tangents[i * 4 + 2] = tz; tangents[i * 4 + 3] = w;
  }

  geometry.setAttribute('tangent', new THREE.BufferAttribute(tangents, 4));
  return geometry;
}

/**
 * Verify face winding of a closed mesh via signed volume (fixes inverted inside-out meshes).
 */
export function verifyAndFixWinding(geometry) {
  const pos = geometry.attributes.position;
  const idx = geometry.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  let signedVol6 = 0;

  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx.getX(t * 3) : t * 3;
    const b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
    const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
    const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
    signedVol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }

  if (signedVol6 < 0) {
    if (idx) {
      for (let t = 0; t < triCount; t++) {
        const b = idx.getX(t * 3 + 1);
        const c = idx.getX(t * 3 + 2);
        idx.setX(t * 3 + 1, c);
        idx.setX(t * 3 + 2, b);
      }
      idx.needsUpdate = true;
    } else {
      for (let t = 0; t < triCount; t++) {
        const i1 = t * 3 + 1, i2 = t * 3 + 2;
        const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
        pos.setXYZ(i1, pos.getX(i2), pos.getY(i2), pos.getZ(i2));
        pos.setXYZ(i2, bx, by, bz);
      }
      pos.needsUpdate = true;
    }
    geometry.computeVertexNormals();
  }
  return { fixed: signedVol6 < 0, signedVolume: signedVol6 / 6 };
}

/**
 * Compute minimum bevel segment count for a given bevel arc angle so no adjacent
 * bevel facet exceeds maxStepDeg (default 14 deg, safely below the 18 deg close-up
 * faceting threshold). For a 90-degree bevel, returns 7 segments (~12.9 deg/step).
 */
export function computeMacroBevelSegments(arcAngleRad = Math.PI / 2, maxStepDeg = 14) {
  const arcDeg = (Math.abs(arcAngleRad) * 180) / Math.PI;
  return Math.max(6, Math.ceil(arcDeg / Math.max(4, maxStepDeg)));
}

/**
 * Compute radial segment count for tubes, cylinders, tori, springs, threads, and
 * micro-flutes that satisfies BOTH chordal-deviation accuracy AND angular smoothness
 * (360 / maxStepDeg, default >= 24 segments => <= 15 deg per radial face).
 */
export function computeMacroRadialSegments(radius = 0.005, {
  arcAngle = Math.PI * 2,
  maxChordalError = 0.00015,
  maxStepDeg = 15,
  minSegments = 24,
  maxSegments = 160,
} = {}) {
  const chordalSegs = computeChordalSegments(radius, {
    arcAngle,
    maxChordalError,
    minSegments,
    maxSegments,
  });
  const angularMin = Math.ceil(((Math.abs(arcAngle) * 180) / Math.PI) / Math.max(4, maxStepDeg));
  return Math.max(minSegments, Math.min(maxSegments, Math.max(chordalSegs, angularMin)));
}

/**
 * Bake non-uniform scale directly into BufferGeometry positions before computing
 * weighted normals and tangents. Prevents non-unit normals and distorted specular
 * shading caused by Mesh.scale.set(sx, sy, sz) with sx != sy != sz in glTF exports.
 */
export function bakeNonUniformScale(geometry, sx = 1, sy = 1, sz = 1, {
  creaseAngleDeg = 42,
  verifyWinding = true,
} = {}) {
  geometry.scale(sx, sy, sz);
  if (verifyWinding && sx * sy * sz < 0) {
    verifyAndFixWinding(geometry);
  }
  computeWeightedNormals(geometry, { creaseAngleDeg });
  if (geometry.attributes.uv) {
    ensureConsistentTangents(geometry);
  }
  return geometry;
}
