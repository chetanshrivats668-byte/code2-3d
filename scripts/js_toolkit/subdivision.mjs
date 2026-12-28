import * as THREE from 'three';
import { generateBoxUVs } from './geometry.mjs';

/**
 * Advanced Continuous Surface & Subdivision Library (code23d v3.0)
 * - True topological Catmull-Clark subdivision (quad & polygon meshes, boundary rules)
 * - Rational NURBS surface generator with arbitrary knot vectors & weights + thickness
 * - Curvature-aware adaptive tessellation (dihedral-angle longest-edge refinement)
 */

function edgeKey(a, b) {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

/**
 * Perform one iteration of true Catmull-Clark subdivision on a quad/triangle soup.
 * @param {number[][]} vertices - Array of [x, y, z]
 * @param {number[][]} faces - Array of face vertex-index lists (triangles or quads)
 * @param {number[][]} [uvs] - Optional array of [u, v]
 */
function catmullClarkStep(vertices, faces, uvs = null) {
  const nVerts = vertices.length;
  const nFaces = faces.length;

  // 1. Face points (centroid of each face)
  const facePoints = new Array(nFaces);
  const faceUVs = uvs ? new Array(nFaces) : null;
  for (let f = 0; f < nFaces; f++) {
    const face = faces[f];
    let fx = 0, fy = 0, fz = 0, fu = 0, fv = 0;
    for (let i = 0; i < face.length; i++) {
      const p = vertices[face[i]];
      fx += p[0]; fy += p[1]; fz += p[2];
      if (uvs) {
        const uv = uvs[face[i]];
        fu += uv[0]; fv += uv[1];
      }
    }
    const inv = 1 / face.length;
    facePoints[f] = [fx * inv, fy * inv, fz * inv];
    if (uvs) faceUVs[f] = [fu * inv, fv * inv];
  }

  // 2. Build edge adjacency map and vertex-to-face/edge adjacency
  const edges = new Map(); // key -> { a, b, faces: [], edgePointIdx }
  const vertFaces = Array.from({ length: nVerts }, () => []);
  const vertEdges = Array.from({ length: nVerts }, () => []);

  for (let f = 0; f < nFaces; f++) {
    const face = faces[f];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      vertFaces[a].push(f);
      const k = edgeKey(a, b);
      let e = edges.get(k);
      if (!e) {
        e = { a: Math.min(a, b), b: Math.max(a, b), faces: [], edgePointIdx: -1 };
        edges.set(k, e);
        vertEdges[a].push(e);
        vertEdges[b].push(e);
      }
      e.faces.push(f);
    }
  }

  // 3. New vertex array: [updated original verts..., facePoints..., edgePoints...]
  const newVerts = new Array(nVerts);
  const newUVs = uvs ? new Array(nVerts) : null;

  // Update original control vertices using Catmull-Clark weights (interior vs boundary)
  for (let v = 0; v < nVerts; v++) {
    const p = vertices[v];
    const incEdges = vertEdges[v];
    const incFaces = vertFaces[v];
    const boundaryEdges = incEdges.filter((e) => e.faces.length < 2);

    if (boundaryEdges.length >= 2) {
      // Boundary crease rule: (3/4)*P + (1/8)*(E1 + E2)
      let bx = 0, by = 0, bz = 0, bu = 0, bv = 0;
      for (const e of boundaryEdges) {
        const other = e.a === v ? e.b : e.a;
        const op = vertices[other];
        bx += op[0]; by += op[1]; bz += op[2];
        if (uvs) {
          bu += uvs[other][0]; bv += uvs[other][1];
        }
      }
      const invB = 1 / boundaryEdges.length;
      newVerts[v] = [
        0.75 * p[0] + 0.25 * bx * invB,
        0.75 * p[1] + 0.25 * by * invB,
        0.75 * p[2] + 0.25 * bz * invB,
      ];
      if (uvs) {
        newUVs[v] = [
          0.75 * uvs[v][0] + 0.25 * bu * invB,
          0.75 * uvs[v][1] + 0.25 * bv * invB,
        ];
      }
    } else if (incFaces.length > 0 && incEdges.length > 0) {
      // Interior vertex rule: (F + 2R + (n - 3)P) / n
      const n = incEdges.length;
      let fx = 0, fy = 0, fz = 0, fu = 0, fv = 0;
      for (const fi of incFaces) {
        const fp = facePoints[fi];
        fx += fp[0]; fy += fp[1]; fz += fp[2];
        if (uvs) {
          fu += faceUVs[fi][0]; fv += faceUVs[fi][1];
        }
      }
      fx /= incFaces.length; fy /= incFaces.length; fz /= incFaces.length;
      if (uvs) { fu /= incFaces.length; fv /= incFaces.length; }

      let rx = 0, ry = 0, rz = 0, ru = 0, rv = 0;
      for (const e of incEdges) {
        const pa = vertices[e.a];
        const pb = vertices[e.b];
        rx += (pa[0] + pb[0]) * 0.5;
        ry += (pa[1] + pb[1]) * 0.5;
        rz += (pa[2] + pb[2]) * 0.5;
        if (uvs) {
          ru += (uvs[e.a][0] + uvs[e.b][0]) * 0.5;
          rv += (uvs[e.a][1] + uvs[e.b][1]) * 0.5;
        }
      }
      rx /= n; ry /= n; rz /= n;
      if (uvs) { ru /= n; rv /= n; }

      newVerts[v] = [
        (fx + 2 * rx + (n - 3) * p[0]) / n,
        (fy + 2 * ry + (n - 3) * p[1]) / n,
        (fz + 2 * rz + (n - 3) * p[2]) / n,
      ];
      if (uvs) {
        newUVs[v] = [
          (fu + 2 * ru + (n - 3) * uvs[v][0]) / n,
          (fv + 2 * rv + (n - 3) * uvs[v][1]) / n,
        ];
      }
    } else {
      newVerts[v] = [p[0], p[1], p[2]];
      if (uvs) newUVs[v] = [uvs[v][0], uvs[v][1]];
    }
  }

  // Append face points
  const facePointStart = newVerts.length;
  for (let f = 0; f < nFaces; f++) {
    newVerts.push(facePoints[f]);
    if (uvs) newUVs.push(faceUVs[f]);
  }

  // Append edge points
  for (const e of edges.values()) {
    e.edgePointIdx = newVerts.length;
    const pa = vertices[e.a];
    const pb = vertices[e.b];
    if (e.faces.length === 2) {
      const fp0 = facePoints[e.faces[0]];
      const fp1 = facePoints[e.faces[1]];
      newVerts.push([
        (pa[0] + pb[0] + fp0[0] + fp1[0]) * 0.25,
        (pa[1] + pb[1] + fp0[1] + fp1[1]) * 0.25,
        (pa[2] + pb[2] + fp0[2] + fp1[2]) * 0.25,
      ]);
      if (uvs) {
        newUVs.push([
          (uvs[e.a][0] + uvs[e.b][0] + faceUVs[e.faces[0]][0] + faceUVs[e.faces[1]][0]) * 0.25,
          (uvs[e.a][1] + uvs[e.b][1] + faceUVs[e.faces[0]][1] + faceUVs[e.faces[1]][1]) * 0.25,
        ]);
      }
    } else {
      // Boundary edge midpoint
      newVerts.push([(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5, (pa[2] + pb[2]) * 0.5]);
      if (uvs) {
        newUVs.push([(uvs[e.a][0] + uvs[e.b][0]) * 0.5, (uvs[e.a][1] + uvs[e.b][1]) * 0.5]);
      }
    }
  }

  // 4. Build subdivided quad faces
  const newFaces = [];
  for (let f = 0; f < nFaces; f++) {
    const face = faces[f];
    const fpIdx = facePointStart + f;
    const m = face.length;
    for (let i = 0; i < m; i++) {
      const vCurr = face[i];
      const vNext = face[(i + 1) % m];
      const vPrev = face[(i - 1 + m) % m];
      const eNext = edges.get(edgeKey(vCurr, vNext)).edgePointIdx;
      const ePrev = edges.get(edgeKey(vPrev, vCurr)).edgePointIdx;
      newFaces.push([vCurr, eNext, fpIdx, ePrev]);
    }
  }

  return { vertices: newVerts, faces: newFaces, uvs: newUVs };
}

/**
 * Weld duplicate vertices in a THREE.BufferGeometry and extract control cage for subdivision.
 */
function geometryToCage(geometry, weldEps = 1e-5) {
  const pos = geometry.attributes.position;
  const uvAttr = geometry.attributes.uv;
  const index = geometry.index;

  const vertMap = new Map();
  const vertices = [];
  const uvs = uvAttr ? [] : null;
  const oldToNew = new Int32Array(pos.count);
  const invEps = 1 / weldEps;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * invEps)},${Math.round(y * invEps)},${Math.round(z * invEps)}`;
    let ni = vertMap.get(key);
    if (ni === undefined) {
      ni = vertices.length;
      vertMap.set(key, ni);
      vertices.push([x, y, z]);
      if (uvs) uvs.push([uvAttr.getX(i), uvAttr.getY(i)]);
    }
    oldToNew[i] = ni;
  }

  const faces = [];
  const triCount = index ? index.count / 3 : pos.count / 3;
  for (let t = 0; t < triCount; t++) {
    const a = oldToNew[index ? index.getX(t * 3) : t * 3];
    const b = oldToNew[index ? index.getX(t * 3 + 1) : t * 3 + 1];
    const c = oldToNew[index ? index.getX(t * 3 + 2) : t * 3 + 2];
    if (a !== b && b !== c && c !== a) {
      faces.push([a, b, c]);
    }
  }
  return { vertices, faces, uvs };
}

/**
 * Catmull-Clark Subdivision Surface generator.
 * Accepts either a THREE.BufferGeometry OR a control cage `{ vertices, faces, uvs }`.
 * Produces smooth C2 limit surfaces (C1 at extraordinary vertices) ideal for organic bodies,
 * sculpted casings, automotive panels, furniture frames, and character heads.
 */
export function subdivideCatmullClark(input, { iterations = 2, weldEps = 1e-5, uvScale = 1.0 } = {}) {
  let cage;
  if (input && input.isBufferGeometry) {
    cage = geometryToCage(input, weldEps);
  } else if (input && Array.isArray(input.vertices) && Array.isArray(input.faces)) {
    cage = {
      vertices: input.vertices.map((p) => [p[0], p[1], p[2]]),
      faces: input.faces.map((f) => [...f]),
      uvs: input.uvs ? input.uvs.map((u) => [u[0], u[1]]) : null,
    };
  } else {
    throw new Error('subdivideCatmullClark expects a THREE.BufferGeometry or { vertices, faces }.');
  }

  const iters = Math.max(1, Math.min(5, Math.round(iterations)));
  for (let it = 0; it < iters; it++) {
    cage = catmullClarkStep(cage.vertices, cage.faces, cage.uvs);
  }

  const positions = new Float32Array(cage.vertices.length * 3);
  for (let i = 0; i < cage.vertices.length; i++) {
    positions[i * 3] = cage.vertices[i][0];
    positions[i * 3 + 1] = cage.vertices[i][1];
    positions[i * 3 + 2] = cage.vertices[i][2];
  }

  const indices = [];
  for (const f of cage.faces) {
    for (let k = 1; k < f.length - 1; k++) {
      indices.push(f[0], f[k], f[k + 1]);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  if (cage.uvs) {
    const uvArr = new Float32Array(cage.uvs.length * 2);
    for (let i = 0; i < cage.uvs.length; i++) {
      uvArr[i * 2] = cage.uvs[i][0] * uvScale;
      uvArr[i * 2 + 1] = cage.uvs[i][1] * uvScale;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  } else {
    generateBoxUVs(geom, uvScale);
  }
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  return geom;
}

/**
 * Cox-de Boor B-spline basis function N_{i,p}(u).
 */
function bsplineBasis(i, p, u, knots) {
  if (p === 0) {
    const inSpan = u >= knots[i] && u < knots[i + 1];
    const atEnd = u === knots[knots.length - 1] && knots[i + 1] === knots[knots.length - 1] && knots[i] < knots[i + 1];
    return inSpan || atEnd ? 1.0 : 0.0;
  }
  let left = 0.0;
  const denomL = knots[i + p] - knots[i];
  if (denomL > 1e-12) {
    left = ((u - knots[i]) / denomL) * bsplineBasis(i, p - 1, u, knots);
  }
  let right = 0.0;
  const denomR = knots[i + p + 1] - knots[i + 1];
  if (denomR > 1e-12) {
    right = ((knots[i + p + 1] - u) / denomR) * bsplineBasis(i + 1, p - 1, u, knots);
  }
  return left + right;
}

function makeClampedKnots(numCtrl, degree) {
  const m = numCtrl + degree + 1;
  const knots = new Array(m);
  const interior = m - 2 * (degree + 1);
  for (let i = 0; i < m; i++) {
    if (i <= degree) knots[i] = 0.0;
    else if (i >= m - degree - 1) knots[i] = 1.0;
    else knots[i] = (i - degree) / (interior + 1);
  }
  return knots;
}

/**
 * Rational NURBS Surface generator with optional physical shell thickness.
 * Supports arbitrary control grids [v][u] of [x, y, z] or [x, y, z, weight],
 * custom degrees (degreeU, degreeV), and optional custom knot vectors.
 * Ideal for precision Class-A automotive surfaces, watch crystals, camera prisms,
 * aerospace fairings, and exact conic/cylindrical/toroidal blends.
 */
export function createNURBSSurface(controlGrid, {
  degreeU = 3,
  degreeV = 3,
  knotsU = null,
  knotsV = null,
  uSegs = 32,
  vSegs = 32,
  thickness = 0.0,
  uvScale = 1.0,
} = {}) {
  const nV = controlGrid.length;
  const nU = controlGrid[0].length;
  const pU = Math.min(degreeU, nU - 1);
  const pV = Math.min(degreeV, nV - 1);
  const kU = knotsU || makeClampedKnots(nU, pU);
  const kV = knotsV || makeClampedKnots(nV, pV);

  const uMin = kU[pU], uMax = kU[kU.length - 1 - pU];
  const vMin = kV[pV], vMax = kV[kV.length - 1 - pV];

  // Precompute basis tables
  const basisU = Array.from({ length: uSegs + 1 }, (_, iu) => {
    const u = uMin + (iu / uSegs) * (uMax - uMin);
    return Array.from({ length: nU }, (__, i) => bsplineBasis(i, pU, u, kU));
  });
  const basisV = Array.from({ length: vSegs + 1 }, (_, iv) => {
    const v = vMin + (iv / vSegs) * (vMax - vMin);
    return Array.from({ length: nV }, (__, j) => bsplineBasis(j, pV, v, kV));
  });

  const topPts = [];
  const uvs = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const bv = basisV[iv];
    for (let iu = 0; iu <= uSegs; iu++) {
      const bu = basisU[iu];
      let x = 0, y = 0, z = 0, wSum = 0;
      for (let j = 0; j < nV; j++) {
        const wj = bv[j];
        if (wj === 0) continue;
        const row = controlGrid[j];
        for (let i = 0; i < nU; i++) {
          const wi = bu[i];
          if (wi === 0) continue;
          const cp = row[i];
          const weight = cp.length >= 4 ? cp[3] : 1.0;
          const coeff = wj * wi * weight;
          x += cp[0] * coeff;
          y += cp[1] * coeff;
          z += cp[2] * coeff;
          wSum += coeff;
        }
      }
      const invW = wSum > 1e-12 ? 1 / wSum : 1.0;
      topPts.push([x * invW, y * invW, z * invW]);
      uvs.push([(iu / uSegs) * uvScale, (iv / vSegs) * uvScale]);
    }
  }

  const stride = uSegs + 1;
  const positions = [];
  const uvFlat = [];
  const indices = [];

  for (let i = 0; i < topPts.length; i++) {
    positions.push(...topPts[i]);
    uvFlat.push(...uvs[i]);
  }
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  if (thickness > 1e-5) {
    // Compute per-vertex surface normals for clean shell extrusion
    const temp = new THREE.BufferGeometry();
    temp.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    temp.setIndex(indices);
    temp.computeVertexNormals();
    const normAttr = temp.attributes.normal;

    const baseOffset = topPts.length;
    for (let i = 0; i < topPts.length; i++) {
      const p = topPts[i];
      const nx = normAttr.getX(i), ny = normAttr.getY(i), nz = normAttr.getZ(i);
      positions.push(p[0] - nx * thickness, p[1] - ny * thickness, p[2] - nz * thickness);
      uvFlat.push(...uvs[i]);
    }
    // Bottom face (reversed winding)
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = baseOffset + iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, d, c, a, b, d);
      }
    }
    // Stitch perimeter rim walls
    const stitch = (t0, t1) => {
      const b0 = baseOffset + t0;
      const b1 = baseOffset + t1;
      indices.push(t0, t1, b1, t0, b1, b0);
    };
    for (let iu = 0; iu < uSegs; iu++) {
      stitch(iu, iu + 1);
      stitch(vSegs * stride + iu + 1, vSegs * stride + iu);
    }
    for (let iv = 0; iv < vSegs; iv++) {
      stitch((iv + 1) * stride, iv * stride);
      stitch(iv * stride + uSegs, (iv + 1) * stride + uSegs);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvFlat, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  return geom;
}

/**
 * Curvature-Aware Adaptive Tessellation.
 * Estimates local curvature via dihedral angles across shared edges and selectively
 * subdivides only triangles incident to high-curvature zones (using 1-to-4 midpoint
 * splits on curved triangles + 1-to-2 crack-free red-green closure on neighbors).
 * Allocates polygon density where silhouettes and fillets curve, keeping flat regions lean.
 */
export function adaptiveSubdivideByCurvature(geometry, {
  angleThresholdDeg = 12,
  maxPasses = 2,
  minEdgeLength = 0.002,
} = {}) {
  const posAttr = geometry.attributes.position;
  const uvAttr = geometry.attributes.uv;
  const idxAttr = geometry.index;

  let verts = [];
  let uvs = uvAttr ? [] : null;
  for (let i = 0; i < posAttr.count; i++) {
    verts.push([posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)]);
    if (uvs) uvs.push([uvAttr.getX(i), uvAttr.getY(i)]);
  }
  let tris = [];
  const tCount = idxAttr ? idxAttr.count / 3 : posAttr.count / 3;
  for (let t = 0; t < tCount; t++) {
    tris.push([
      idxAttr ? idxAttr.getX(t * 3) : t * 3,
      idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1,
      idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2,
    ]);
  }

  const cosThreshold = Math.cos((angleThresholdDeg * Math.PI) / 180);
  const minLenSq = minEdgeLength * minEdgeLength;

  for (let pass = 0; pass < maxPasses; pass++) {
    // Compute face normals
    const fNormals = tris.map(([a, b, c]) => {
      const pa = verts[a], pb = verts[b], pc = verts[c];
      const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
      const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      return [nx / len, ny / len, nz / len];
    });

    // Edge -> incident triangles
    const edgeFaces = new Map();
    for (let t = 0; t < tris.length; t++) {
      const tri = tris[t];
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3];
        const key = edgeKey(a, b);
        let arr = edgeFaces.get(key);
        if (!arr) { arr = []; edgeFaces.set(key, arr); }
        arr.push(t);
      }
    }

    // Mark edges that exceed dihedral curvature threshold and minEdgeLength
    const splitMidpoints = new Map();
    for (const [key, fList] of edgeFaces.entries()) {
      if (fList.length < 2) continue;
      const n0 = fNormals[fList[0]];
      const n1 = fNormals[fList[1]];
      const dot = n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2];
      if (dot < cosThreshold) {
        const [aStr, bStr] = key.split('_');
        const a = Number(aStr), b = Number(bStr);
        const pa = verts[a], pb = verts[b];
        const dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2];
        if (dx * dx + dy * dy + dz * dz >= minLenSq) {
          const midIdx = verts.length;
          verts.push([(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5, (pa[2] + pb[2]) * 0.5]);
          if (uvs) uvs.push([(uvs[a][0] + uvs[b][0]) * 0.5, (uvs[a][1] + uvs[b][1]) * 0.5]);
          splitMidpoints.set(key, midIdx);
        }
      }
    }

    if (splitMidpoints.size === 0) break;

    // Red-green crack-free triangulation of split edges
    const nextTris = [];
    for (const [a, b, c] of tris) {
      const mAB = splitMidpoints.get(edgeKey(a, b));
      const mBC = splitMidpoints.get(edgeKey(b, c));
      const mCA = splitMidpoints.get(edgeKey(c, a));
      const count = (mAB !== undefined ? 1 : 0) + (mBC !== undefined ? 1 : 0) + (mCA !== undefined ? 1 : 0);

      if (count === 0) {
        nextTris.push([a, b, c]);
      } else if (count === 3) {
        nextTris.push([a, mAB, mCA], [mAB, b, mBC], [mCA, mBC, c], [mAB, mBC, mCA]);
      } else if (count === 1) {
        if (mAB !== undefined) nextTris.push([a, mAB, c], [mAB, b, c]);
        else if (mBC !== undefined) nextTris.push([a, b, mBC], [a, mBC, c]);
        else nextTris.push([a, b, mCA], [mCA, b, c]);
      } else {
        // 2 split edges -> 3 triangles (zero T-junctions)
        if (mAB === undefined) nextTris.push([a, b, mBC], [a, mBC, mCA], [mCA, mBC, c]);
        else if (mBC === undefined) nextTris.push([a, mAB, mCA], [mAB, b, c], [mAB, c, mCA]);
        else nextTris.push([a, mAB, c], [mAB, b, mBC], [mAB, mBC, c]);
      }
    }
    tris = nextTris;
  }

  const outPos = new Float32Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) {
    outPos[i * 3] = verts[i][0];
    outPos[i * 3 + 1] = verts[i][1];
    outPos[i * 3 + 2] = verts[i][2];
  }
  const outIdx = new Uint32Array(tris.length * 3);
  for (let t = 0; t < tris.length; t++) {
    outIdx[t * 3] = tris[t][0];
    outIdx[t * 3 + 1] = tris[t][1];
    outIdx[t * 3 + 2] = tris[t][2];
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  if (uvs) {
    const outUV = new Float32Array(uvs.length * 2);
    for (let i = 0; i < uvs.length; i++) {
      outUV[i * 2] = uvs[i][0];
      outUV[i * 2 + 1] = uvs[i][1];
    }
    out.setAttribute('uv', new THREE.BufferAttribute(outUV, 2));
  }
  out.setIndex(new THREE.BufferAttribute(outIdx, 1));
  out.computeVertexNormals();
  out.computeBoundingBox();
  return out;
}
