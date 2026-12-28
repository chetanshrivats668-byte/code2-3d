import * as THREE from 'three';
import { generateBoxUVs } from './geometry.mjs';

/**
 * Quality mode strategies (affect modelling strategy, not merely polygon counts).
 */
export const QUALITY_MODES = {
  FAST: {
    name: 'FAST',
    useSDF: false,
    useBezierPatches: false,
    useTertiaryDetails: false,
    textureSize: 128,
    curveSegments: 14,
    surfaceSegments: 14,
    sdfResolution: 20,
    bevelSegments: 2,
    normalStrength: 1.0,
    refinementPasses: 1,
  },
  BALANCED: {
    name: 'BALANCED',
    useSDF: true,
    useBezierPatches: true,
    useTertiaryDetails: true,
    textureSize: 256,
    curveSegments: 24,
    surfaceSegments: 22,
    sdfResolution: 28,
    bevelSegments: 3,
    normalStrength: 1.4,
    refinementPasses: 2,
  },
  ULTRA: {
    name: 'ULTRA',
    useSDF: true,
    useDualContouring: false,
    useBezierPatches: true,
    useNURBSSurfaces: true,
    useSculptDeform: true,
    useTertiaryDetails: true,
    useMicroDisplacement: false,
    useAOMap: true,
    textureSize: 1024,
    curveSegments: 40,
    surfaceSegments: 36,
    sdfResolution: 44,
    subdivisionLevels: 1,
    bevelSegments: 4,
    normalStrength: 1.7,
    refinementPasses: 3,
    destructiveSimplify: false,
  },
  EXTREME: {
    name: 'EXTREME',
    useSDF: true,
    useDualContouring: true,
    useBezierPatches: true,
    useNURBSSurfaces: true,
    useSculptDeform: true,
    useTertiaryDetails: true,
    useMicroDisplacement: true,
    useAOMap: true,
    textureSize: 2048,
    maxTextureSize: 4096,
    curveSegments: 64,
    surfaceSegments: 56,
    sdfResolution: 64,
    subdivisionLevels: 2,
    bevelSegments: 6,
    normalStrength: 2.0,
    refinementPasses: 5,
    destructiveSimplify: false,
    maxMemoryMB: 4096,
    maxExecutionSec: 600,
  },
  EXTREME_FIDELITY: {
    name: 'EXTREME_FIDELITY',
    useSDF: true,
    useDualContouring: true,
    useBezierPatches: true,
    useNURBSSurfaces: true,
    useSculptDeform: true,
    useTertiaryDetails: true,
    useMicroDisplacement: true,
    useAOMap: true,
    weightedNormals: true,
    generateTangents: true,
    chordalErrorMm: 0.08,
    textureSize: 2048,
    maxTextureSize: 4096,
    allow8KTextures: true,
    anisotropy: 16,
    curveSegments: 96,
    surfaceSegments: 72,
    sdfResolution: 80,
    subdivisionLevels: 2,
    bevelSegments: 8,
    normalStrength: 2.0,
    refinementPasses: 5,
    destructiveSimplify: false,
    silentDowngrade: false,
    maxMemoryMB: 6144,
    maxExecutionSec: 900,
  },
};

export function getQualityProfile(mode = 'BALANCED') {
  const key = String(mode || 'BALANCED').toUpperCase();
  return QUALITY_MODES[key] || QUALITY_MODES.BALANCED;
}

function signedPow(val, exp) {
  return Math.sign(val) * Math.pow(Math.abs(val), exp);
}

/**
 * Superquadric / Superellipsoid surface generator.
 * Ideal for ergonomic cushions, sculpted robot armor, rounded electronics, helmets, and seats.
 * e1 controls north-south squareness (0.15 = crisp pillow box, 1.0 = ellipsoid, 2.0 = octahedron).
 * e2 controls east-west squareness (0.15 = squircle, 1.0 = circular cross-section).
 */
export function createSuperquadric({
  rx = 0.25,
  ry = 0.15,
  rz = 0.25,
  e1 = 0.45,
  e2 = 0.45,
  uSegs = 32,
  vSegs = 24,
  uvScale = 1.0,
} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vFrac = iv / vSegs;
    // Clamp poles slightly off +-PI/2 to prevent zero-area degenerate normal collapse
    const eta = -Math.PI * 0.498 + vFrac * Math.PI * 0.996;
    const cEta = Math.cos(eta);
    const sEta = Math.sin(eta);
    const y = ry * signedPow(sEta, e1);
    const rRing = signedPow(cEta, e1);

    for (let iu = 0; iu <= uSegs; iu++) {
      const uFrac = iu / uSegs;
      const omega = -Math.PI + uFrac * Math.PI * 2;
      const x = rx * rRing * signedPow(Math.cos(omega), e2);
      const z = rz * rRing * signedPow(Math.sin(omega), e2);
      positions.push(x, y, z);
      uvs.push(uFrac * uvScale, vFrac * uvScale);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  return geom;
}

function binomial(n, k) {
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - i + 1)) / i;
  return res;
}

function bernstein(n, i, t) {
  return binomial(n, i) * Math.pow(t, i) * Math.pow(1 - t, n - i);
}

/**
 * Evaluate a tensor-product Bézier surface patch (e.g., 4x4 bicubic control grid)
 * and optionally solidify it into a double-walled shell with closed rim edges.
 *
 * @param {Array<Array<[number,number,number]>>} controlGrid - M rows x N cols of [x,y,z]
 */
export function createBezierSurface(controlGrid, {
  uSegs = 24,
  vSegs = 24,
  thickness = 0.0,
  uvScale = 1.0,
} = {}) {
  const m = controlGrid.length - 1;
  const n = controlGrid[0].length - 1;
  const evalPt = (u, v) => {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i <= m; i++) {
      const bu = bernstein(m, i, u);
      for (let j = 0; j <= n; j++) {
        const w = bu * bernstein(n, j, v);
        const p = controlGrid[i][j];
        x += p[0] * w;
        y += p[1] * w;
        z += p[2] * w;
      }
    }
    return [x, y, z];
  };
  return _buildParametricPatch(evalPt, uSegs, vSegs, thickness, uvScale);
}

function cubicBSplineWeights(t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    ((1 - t) * (1 - t) * (1 - t)) / 6,
    (3 * t3 - 6 * t2 + 4) / 6,
    (-3 * t3 + 3 * t2 + 3 * t + 1) / 6,
    t3 / 6,
  ];
}

/**
 * Evaluate a clamped uniform cubic B-spline surface patch for C2-continuous fairings & panels.
 * Accepts >= 4x4 control points; boundary points are clamped automatically so edges meet cleanly.
 */
export function createBSplineSurface(controlGrid, {
  uSegs = 24,
  vSegs = 24,
  thickness = 0.0,
  uvScale = 1.0,
} = {}) {
  const rows = controlGrid.length;
  const cols = controlGrid[0].length;
  // Clamp endpoints by repeating boundary rows/cols
  const padded = [controlGrid[0], ...controlGrid, controlGrid[rows - 1]].map((row) => [
    row[0],
    ...row,
    row[cols - 1],
  ]);
  const pRows = padded.length;
  const pCols = padded[0].length;
  const uSpans = pRows - 3;
  const vSpans = pCols - 3;

  const evalPt = (u, v) => {
    const uScaled = Math.min(uSpans - 1e-6, Math.max(0, u * uSpans));
    const vScaled = Math.min(vSpans - 1e-6, Math.max(0, v * vSpans));
    const ui = Math.floor(uScaled);
    const vi = Math.floor(vScaled);
    const wu = cubicBSplineWeights(uScaled - ui);
    const wv = cubicBSplineWeights(vScaled - vi);
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const w = wu[i] * wv[j];
        const p = padded[ui + i][vi + j];
        x += p[0] * w;
        y += p[1] * w;
        z += p[2] * w;
      }
    }
    return [x, y, z];
  };
  return _buildParametricPatch(evalPt, uSegs, vSegs, thickness, uvScale);
}

function _buildParametricPatch(evalPt, uSegs, vSegs, thickness, uvScale) {
  const topPts = [];
  const uvs = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const p = evalPt(u, v);
      topPts.push(p[0], p[1], p[2]);
      uvs.push(u * uvScale, v * uvScale);
    }
  }

  const stride = uSegs + 1;
  const topIndices = [];
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      topIndices.push(a, c, b, b, c, d);
    }
  }

  const baseGeom = new THREE.BufferGeometry();
  baseGeom.setAttribute('position', new THREE.Float32BufferAttribute(topPts, 3));
  baseGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  baseGeom.setIndex(topIndices);
  baseGeom.computeVertexNormals();

  if (thickness <= 1e-5) {
    baseGeom.computeBoundingBox();
    return baseGeom;
  }

  // Solidify sheet along vertex normals into a closed thick panel
  const normAttr = baseGeom.getAttribute('normal');
  const nVerts = topPts.length / 3;
  const positions = [...topPts];
  const allUvs = [...uvs];
  for (let i = 0; i < nVerts; i++) {
    positions.push(
      topPts[i * 3] - normAttr.getX(i) * thickness,
      topPts[i * 3 + 1] - normAttr.getY(i) * thickness,
      topPts[i * 3 + 2] - normAttr.getZ(i) * thickness
    );
    allUvs.push(uvs[i * 2], uvs[i * 2 + 1]);
  }

  const indices = [...topIndices];
  // Bottom face (reversed winding)
  for (let i = 0; i < topIndices.length; i += 3) {
    indices.push(topIndices[i] + nVerts, topIndices[i + 2] + nVerts, topIndices[i + 1] + nVerts);
  }
  // Stitch 4 perimeter borders
  const stitchEdge = (ring) => {
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      const a2 = a + nVerts, b2 = b + nVerts;
      indices.push(a, b, b2, a, b2, a2);
    }
  };
  const edge0 = [], edge1 = [], edge2 = [], edge3 = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    edge0.push(iu);
    edge2.push(vSegs * stride + (uSegs - iu));
  }
  for (let iv = 0; iv <= vSegs; iv++) {
    edge1.push(iv * stride + uSegs);
    edge3.push((vSegs - iv) * stride);
  }
  stitchEdge(edge0);
  stitchEdge(edge1);
  stitchEdge(edge2);
  stitchEdge(edge3);

  const solid = new THREE.BufferGeometry();
  solid.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  solid.setAttribute('uv', new THREE.Float32BufferAttribute(allUvs, 2));
  solid.setIndex(indices);
  solid.computeVertexNormals();
  solid.computeBoundingBox();
  return solid;
}

/**
 * 2D Polyline Filleting -> THREE.Shape with smooth tangent circular arcs at every corner.
 * Eliminates harsh 90-degree silhouette kinks on custom extrusions.
 */
export function createFilletedProfile(points, filletRadius = 0.01, segsPerCorner = 4, closed = true) {
  const n = points.length;
  const shape = new THREE.Shape();
  if (n < 3) return shape;

  const arcPoints = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const v1x = prev[0] - curr[0], v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y) || 1e-6;
    const l2 = Math.hypot(v2x, v2y) || 1e-6;
    const u1x = v1x / l1, u1y = v1y / l1;
    const u2x = v2x / l2, u2y = v2y / l2;

    const dot = Math.max(-0.999, Math.min(0.999, u1x * u2x + u1y * u2y));
    const halfAngle = Math.acos(dot) * 0.5;
    const maxDist = Math.min(l1, l2) * 0.45;
    const tanDist = Math.min(maxDist, filletRadius / Math.max(0.05, Math.tan(halfAngle)));

    const pStart = [curr[0] + u1x * tanDist, curr[1] + u1y * tanDist];
    const pEnd = [curr[0] + u2x * tanDist, curr[1] + u2y * tanDist];

    // Quadratic Bézier approximation of tangent fillet arc
    for (let s = 0; s <= segsPerCorner; s++) {
      const t = s / segsPerCorner;
      const omt = 1 - t;
      arcPoints.push([
        omt * omt * pStart[0] + 2 * omt * t * curr[0] + t * t * pEnd[0],
        omt * omt * pStart[1] + 2 * omt * t * curr[1] + t * t * pEnd[1],
      ]);
    }
  }

  shape.moveTo(arcPoints[0][0], arcPoints[0][1]);
  for (let i = 1; i < arcPoints.length; i++) {
    shape.lineTo(arcPoints[i][0], arcPoints[i][1]);
  }
  if (closed) shape.closePath();
  return shape;
}

/**
 * Cross-section interpolation loft using Catmull-Rom spline smoothing along the spine
 * so transitions between disparate section shapes (e.g., airfoil -> fuselage -> tail) are C1 smooth.
 *
 * @param {Array<Array<[number,number,number]>>} keyRings - array of closed rings (same vertex count per ring)
 */
export function createVariableLoft(keyRings, {
  subdivisionsPerSpan = 4,
  closedEnds = true,
  uvScale = 1.0,
} = {}) {
  const numKeys = keyRings.length;
  const ringLen = keyRings[0].length;
  const totalRings = (numKeys - 1) * subdivisionsPerSpan + 1;

  // Build Catmull-Rom curves for each longitudinal vertex lane
  const curves = [];
  for (let j = 0; j < ringLen; j++) {
    const pts = keyRings.map((ring) => new THREE.Vector3(ring[j][0], ring[j][1], ring[j][2]));
    curves.push(new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5));
  }

  const sampledRings = [];
  for (let r = 0; r < totalRings; r++) {
    const t = r / Math.max(1, totalRings - 1);
    const ring = [];
    for (let j = 0; j < ringLen; j++) {
      const p = curves[j].getPoint(t);
      ring.push([p.x, p.y, p.z]);
    }
    sampledRings.push(ring);
  }

  const positions = [];
  const indices = [];
  for (let r = 0; r < totalRings; r++) {
    for (let j = 0; j < ringLen; j++) {
      positions.push(...sampledRings[r][j]);
    }
  }

  for (let r = 0; r < totalRings - 1; r++) {
    const rowA = r * ringLen;
    const rowB = (r + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      indices.push(rowA + j, rowB + j, rowB + jn, rowA + j, rowB + jn, rowA + jn);
    }
  }

  if (closedEnds) {
    // Cap start
    const cStartIdx = positions.length / 3;
    let sx = 0, sy = 0, sz = 0;
    for (const p of sampledRings[0]) { sx += p[0]; sy += p[1]; sz += p[2]; }
    positions.push(sx / ringLen, sy / ringLen, sz / ringLen);
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      indices.push(cStartIdx, jn, j);
    }

    // Cap end
    const cEndIdx = positions.length / 3;
    const lastOffset = (totalRings - 1) * ringLen;
    let ex = 0, ey = 0, ez = 0;
    for (const p of sampledRings[totalRings - 1]) { ex += p[0]; ey += p[1]; ez += p[2]; }
    positions.push(ex / ringLen, ey / ringLen, ez / ringLen);
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      indices.push(cEndIdx, lastOffset + j, lastOffset + jn);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  generateBoxUVs(geom, uvScale);
  geom.computeBoundingBox();
  return geom;
}
