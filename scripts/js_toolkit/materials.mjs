import * as THREE from 'three';
import { fbm3D, seededRandom } from './geometry.mjs';

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Create a Three.js DataTexture from RGBA Uint8Array with GLB-ready metadata.
 */
export function makeDataTexture(data, width, height, { name = 'procedural', srgb = true, repeat = [1, 1], anisotropy = 16, generateMipmaps = true } = {}) {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.name = name;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.generateMipmaps = generateMipmaps;
  tex.minFilter = generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  tex.userData = { width, height, rgba: data, srgb };
  return tex;
}

/**
 * Convert a grayscale height array [0..1] into a tangent-space normal map DataTexture.
 */
export function heightToNormalTexture(heights, width, height, strength = 2.0, name = 'normal_map') {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;
      const ym = (y - 1 + height) % height;
      const yp = (y + 1) % height;
      const dx = (heights[y * width + xp] - heights[y * width + xm]) * strength;
      const dy = (heights[yp * width + x] - heights[ym * width + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0) || 1.0;
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;
      const idx = (y * width + x) * 4;
      data[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  return makeDataTexture(data, width, height, { name, srgb: false });
}

/**
 * Procedural wood grain albedo + normal + roughness textures.
 */
export function createWoodTextures({
  baseHex = '#7a5230',
  grainHex = '#4a2e16',
  size = 256,
  seed = 11,
  ringFreq = 12,
  name = 'wood',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(grainHex);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const warp = fbm3D(u * 4.0, v * 1.5, 0.2, 4, seed) * 0.35;
      const rings = 0.5 + 0.5 * Math.sin((u * ringFreq + warp * 5.0) * Math.PI * 2);
      const streak = fbm3D(u * 28.0, v * 4.0, 0.5, 3, seed + 7) * 0.18;
      const t = Math.max(0, Math.min(1, Math.pow(rings, 1.8) * 0.78 + streak + 0.1));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r1 * (1 - t) + r2 * t);
      albedo[idx + 1] = clampByte(g1 * (1 - t) + g2 * t);
      albedo[idx + 2] = clampByte(b1 * (1 - t) + b2 * t);
      albedo[idx + 3] = 255;

      const rVal = clampByte((0.42 + t * 0.26) * 255);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = t;
    }
  }

  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.6, `${name}_normal`),
  };
}

/**
 * Procedural woven fabric / mesh texture set.
 */
export function createFabricTextures({
  baseHex = '#2c313a',
  weaveHex = '#1c2026',
  size = 256,
  seed = 23,
  density = 32,
  name = 'fabric',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(weaveHex);
  const albedo = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const wx = Math.sin(u * density * Math.PI * 2);
      const wy = Math.sin(v * density * Math.PI * 2);
      const checker = ((Math.floor(u * density) + Math.floor(v * density)) & 1) === 0;
      const weave = checker ? wx * 0.5 + 0.5 : wy * 0.5 + 0.5;
      const micro = fbm3D(u * 18, v * 18, 0.1, 2, seed) * 0.12;
      const t = Math.max(0, Math.min(1, weave * 0.65 + micro + 0.15));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r1 * t + r2 * (1 - t));
      albedo[idx + 1] = clampByte(g1 * t + g2 * (1 - t));
      albedo[idx + 2] = clampByte(b1 * t + b2 * (1 - t));
      albedo[idx + 3] = 255;
      heights[y * size + x] = t;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    normalMap: heightToNormalTexture(heights, size, size, 2.2, `${name}_normal`),
  };
}

/**
 * Procedural brushed metal roughness + normal maps.
 */
export function createBrushedMetalTextures({ size = 256, seed = 31, name = 'brushed_metal' } = {}) {
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const streak = fbm3D(u * 4.0, v * 56.0, 0.3, 3, seed) * 0.5 + 0.5;
      const idx = (y * size + x) * 4;
      const val = clampByte((0.18 + streak * 0.24) * 255);
      rough[idx] = val;
      rough[idx + 1] = val;
      rough[idx + 2] = val;
      rough[idx + 3] = 255;
      heights[y * size + x] = streak;
    }
  }
  return {
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 0.8, `${name}_normal`),
  };
}

/**
 * Procedural stone / concrete / masonry texture set.
 */
export function createStoneTextures({
  baseHex = '#8d8c86',
  fleckHex = '#5d5c58',
  size = 256,
  seed = 47,
  blocks = false,
  name = 'stone',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(fleckHex);
  const albedo = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const rng = seededRandom(seed);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let n = fbm3D(u * 10, v * 10, 0.4, 4, seed) * 0.5 + 0.5;
      let mortar = 1.0;
      if (blocks) {
        const rows = 8;
        const cols = 4;
        const row = Math.floor(v * rows);
        const offset = (row % 2) * 0.5;
        const fv = (v * rows) % 1;
        const fu = (u * cols + offset) % 1;
        if (fv < 0.06 || fu < 0.04) {
          mortar = 0.35;
        }
      }
      const grain = (rng() - 0.5) * 0.08;
      const t = Math.max(0, Math.min(1, (n + grain) * mortar));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r1 * t + r2 * (1 - t));
      albedo[idx + 1] = clampByte(g1 * t + g2 * (1 - t));
      albedo[idx + 2] = clampByte(b1 * t + b2 * (1 - t));
      albedo[idx + 3] = 255;
      heights[y * size + x] = t;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    normalMap: heightToNormalTexture(heights, size, size, 2.4, `${name}_normal`),
  };
}

/**
 * Procedural bark texture set.
 */
export function createBarkTextures({ baseHex = '#594230', creviceHex = '#2e2016', size = 256, seed = 61, name = 'bark' } = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(creviceHex);
  const albedo = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const ridge = fbm3D(u * 18.0, v * 3.5, 0.2, 4, seed) * 0.5 + 0.5;
      const fine = fbm3D(u * 40.0, v * 12.0, 0.7, 2, seed + 13) * 0.15;
      const t = Math.max(0, Math.min(1, ridge + fine));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r1 * t + r2 * (1 - t));
      albedo[idx + 1] = clampByte(g1 * t + g2 * (1 - t));
      albedo[idx + 2] = clampByte(b1 * t + b2 * (1 - t));
      albedo[idx + 3] = 255;
      heights[y * size + x] = t;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    normalMap: heightToNormalTexture(heights, size, size, 3.0, `${name}_normal`),
  };
}

/**
 * Multi-scale anisotropic directional brushed metal with restrained roughness variation & micro-scratches.
 */
export function createAnisotropicMetalTextures({
  size = 512,
  seed = 101,
  direction = 'horizontal',
  baseRoughness = 0.24,
  variation = 0.14,
  name = 'anisotropic_metal',
} = {}) {
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = direction === 'horizontal' ? x / size : y / size;
      const v = direction === 'horizontal' ? y / size : x / size;
      const primaryBrush = fbm3D(u * 2.5, v * 96.0, 0.2, 3, seed) * 0.5 + 0.5;
      const microScratch = fbm3D(u * 6.0, v * 190.0, 0.7, 2, seed + 17) * 0.5 + 0.5;
      const broadSmudge = fbm3D(u * 3.0, v * 3.0, 0.4, 3, seed + 31) * 0.5 + 0.5;
      const h = primaryBrush * 0.55 + microScratch * 0.25 + broadSmudge * 0.2;
      const rVal = clampByte(Math.max(0.06, Math.min(0.92, baseRoughness + (h - 0.5) * variation * 2.0)) * 255);
      const idx = (y * size + x) * 4;
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }
  return {
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 0.65, `${name}_normal`),
  };
}

/**
 * Fine bead-blasted anodized aluminum microstructure with subtle tonal sheen.
 */
export function createMicroAnodizedTextures({
  baseHex = '#3c434e',
  size = 512,
  seed = 113,
  baseRoughness = 0.34,
  name = 'anodized_micro',
} = {}) {
  const [r0, g0, b0] = hexToRgb(baseHex);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const rng = seededRandom(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const macro = fbm3D(u * 4.0, v * 4.0, 0.25, 3, seed) * 0.5 + 0.5;
      const bead = (rng() - 0.5) * 0.14 + (fbm3D(u * 64.0, v * 64.0, 0.6, 2, seed + 9) * 0.5 + 0.5) * 0.35;
      const t = 0.94 + (macro - 0.5) * 0.08 + (bead - 0.18) * 0.06;
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r0 * t);
      albedo[idx + 1] = clampByte(g0 * t);
      albedo[idx + 2] = clampByte(b0 * t);
      albedo[idx + 3] = 255;
      const rVal = clampByte(Math.max(0.16, Math.min(0.62, baseRoughness + (macro - 0.5) * 0.09 + (bead - 0.18) * 0.08)) * 255);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = Math.max(0, Math.min(1, 0.5 + bead * 0.4));
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 0.55, `${name}_normal`),
  };
}

/**
 * Realistic 2/2 twill / herringbone upholstery fabric with thread-level normal & roughness map.
 */
export function createTwillFabricTextures({
  baseHex = '#2e343e',
  weaveHex = '#1d2229',
  size = 512,
  seed = 127,
  density = 48,
  name = 'twill_fabric',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(weaveHex);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const gx = u * density;
      const gy = v * density;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const twillPhase = (ix + iy) % 4;
      const warpOver = twillPhase < 2;
      const thread = warpOver ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const cross = warpOver ? Math.sin(fy * Math.PI) * 0.35 : Math.sin(fx * Math.PI) * 0.35;
      const macroMottle = fbm3D(u * 5.0, v * 5.0, 0.3, 3, seed) * 0.08;
      const h = Math.max(0, Math.min(1, thread * 0.68 + cross * 0.24 + macroMottle + 0.08));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r2 + (r1 - r2) * h);
      albedo[idx + 1] = clampByte(g2 + (g1 - g2) * h);
      albedo[idx + 2] = clampByte(b2 + (b1 - b2) * h);
      albedo[idx + 3] = 255;
      const rVal = clampByte((0.78 + (1.0 - h) * 0.16) * 255);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.45, `${name}_normal`),
  };
}

/**
 * Cellular full-grain leather with soft pebble cells and restrained satin-matte sheen.
 */
export function createLeatherGrainTextures({
  baseHex = '#2a2320',
  poreHex = '#191412',
  size = 512,
  seed = 139,
  name = 'leather_grain',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(poreHex);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const cellA = Math.abs(fbm3D(u * 26.0, v * 26.0, 0.2, 3, seed));
      const cellB = Math.abs(fbm3D(u * 52.0, v * 52.0, 0.7, 2, seed + 19));
      const crease = fbm3D(u * 6.0, v * 6.0, 0.4, 3, seed + 41) * 0.5 + 0.5;
      const pebble = 1.0 - Math.min(1.0, cellA * 1.45 + cellB * 0.45);
      const h = Math.max(0, Math.min(1, pebble * 0.72 + crease * 0.28));
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r2 + (r1 - r2) * (0.45 + h * 0.55));
      albedo[idx + 1] = clampByte(g2 + (g1 - g2) * (0.45 + h * 0.55));
      albedo[idx + 2] = clampByte(b2 + (b1 - b2) * (0.45 + h * 0.55));
      albedo[idx + 3] = 255;
      const rVal = clampByte((0.36 + (1.0 - h) * 0.24) * 255);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.15, `${name}_normal`),
  };
}

/**
 * Diagonal 2x2 twill carbon-fiber weave with alternating specular sheen.
 */
export function createCarbonFiberTextures({ size = 512, density = 40, name = 'carbon_fiber' } = {}) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * density;
      const v = (y / size) * density;
      const ix = Math.floor(u);
      const iy = Math.floor(v);
      const fx = u - ix;
      const fy = v - iy;
      const warp = ((ix + iy) % 4) < 2;
      const sheen = warp ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const h = 0.22 + sheen * 0.68;
      const shade = warp ? 26 + sheen * 22 : 18 + sheen * 16;
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(shade);
      albedo[idx + 1] = clampByte(shade + 1);
      albedo[idx + 2] = clampByte(shade + 3);
      albedo[idx + 3] = 255;
      const rVal = clampByte((warp ? 0.22 : 0.34) * 255 + (1 - sheen) * 32);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }
  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.35, `${name}_normal`),
  };
}

/**
 * Diamond knurled metal pattern for camera dials, watch crowns, and precision grips.
 */
export function createKnurledMetalTextures({ size = 256, density = 36, name = 'knurled_metal' } = {}) {
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * density;
      const v = (y / size) * density;
      const d1 = Math.abs(((u + v) % 1 + 1) % 1 - 0.5) * 2;
      const d2 = Math.abs(((u - v) % 1 + 1) % 1 - 0.5) * 2;
      const h = Math.min(d1, d2);
      const rVal = clampByte((0.18 + (1.0 - h) * 0.36) * 255);
      const idx = (y * size + x) * 4;
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }
  return {
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 2.2, `${name}_normal`),
  };
}

/**
 * PBR Material Preset Library (100% GLB-compatible MeshStandardMaterial / MeshPhysicalMaterial).
 */
export function createMaterial(preset = 'matte_plastic', overrides = {}) {
  let mat;
  switch (preset) {
    case 'brushed_aluminum': {
      const tex = createBrushedMetalTextures({ name: overrides.name || 'brushed_aluminum' });
      mat = new THREE.MeshStandardMaterial({
        color: 0xd4d8de,
        metalness: 0.92,
        roughness: 0.32,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
      });
      break;
    }
    case 'chrome':
      mat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.98, roughness: 0.08 });
      break;
    case 'dark_steel': {
      const tex = createBrushedMetalTextures({ seed: 44, name: overrides.name || 'dark_steel' });
      mat = new THREE.MeshStandardMaterial({
        color: 0x3b4048,
        metalness: 0.88,
        roughness: 0.36,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
      });
      break;
    }
    case 'titanium': {
      const tex = createBrushedMetalTextures({ seed: 52, name: overrides.name || 'titanium' });
      mat = new THREE.MeshStandardMaterial({
        color: 0x7b8089,
        metalness: 0.9,
        roughness: 0.28,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.2, 0.2),
      });
      break;
    }
    case 'brass':
      mat = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.92, roughness: 0.26 });
      break;
    case 'painted_metal':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0x26466d,
        metalness: 0.45,
        roughness: 0.28,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      });
      break;
    case 'clear_glass':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0xdff2ff,
        metalness: 0.0,
        roughness: 0.06,
        transmission: 0.88,
        ior: 1.5,
        thickness: 0.02,
        transparent: true,
        opacity: 0.42,
      });
      break;
    case 'display_glass':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0x0b0e14,
        metalness: 0.08,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      break;
    case 'oak_wood': {
      const tex = createWoodTextures({ baseHex: '#b88b5a', grainHex: '#7d5630', name: overrides.name || 'oak_wood' });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.0,
        roughness: 0.62,
      });
      break;
    }
    case 'walnut_wood': {
      const tex = createWoodTextures({ baseHex: '#634128', grainHex: '#382213', seed: 19, name: overrides.name || 'walnut_wood' });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.0,
        roughness: 0.56,
      });
      break;
    }
    case 'matte_plastic':
      mat = new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.02, roughness: 0.58 });
      break;
    case 'glossy_plastic':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0xebeef2,
        metalness: 0.0,
        roughness: 0.16,
        clearcoat: 0.5,
        clearcoatRoughness: 0.12,
      });
      break;
    case 'soft_rubber':
      mat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.0, roughness: 0.86 });
      break;
    case 'woven_fabric': {
      const tex = createFabricTextures({
        baseHex: overrides.baseHex || '#353c47',
        weaveHex: overrides.weaveHex || '#1e2229',
        name: overrides.name || 'woven_fabric',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        metalness: 0.0,
        roughness: 0.88,
      });
      break;
    }
    case 'leather': {
      const tex = createStoneTextures({ baseHex: '#2a2420', fleckHex: '#1b1714', seed: 77, name: overrides.name || 'leather' });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        metalness: 0.0,
        roughness: 0.48,
      });
      break;
    }
    case 'stone_brick': {
      const tex = createStoneTextures({
        baseHex: overrides.baseHex || '#999488',
        fleckHex: overrides.fleckHex || '#5f5b52',
        blocks: true,
        name: overrides.name || 'stone_brick',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        metalness: 0.0,
        roughness: 0.9,
      });
      break;
    }
    case 'concrete': {
      const tex = createStoneTextures({
        baseHex: overrides.baseHex || '#b4b2ac',
        fleckHex: overrides.fleckHex || '#8b8982',
        blocks: false,
        name: overrides.name || 'concrete',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.5, 0.5),
        metalness: 0.0,
        roughness: 0.85,
      });
      break;
    }
    case 'plaster':
      mat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, metalness: 0.0, roughness: 0.88 });
      break;
    case 'bark': {
      const tex = createBarkTextures({ name: overrides.name || 'bark' });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        metalness: 0.0,
        roughness: 0.92,
      });
      break;
    }
    case 'foliage':
      mat = new THREE.MeshStandardMaterial({ color: 0x3b6e34, metalness: 0.0, roughness: 0.78 });
      break;
    case 'emissive_cyan':
      mat = new THREE.MeshStandardMaterial({
        color: 0x38d9ff,
        emissive: 0x22c8ff,
        emissiveIntensity: 2.2,
        roughness: 0.2,
        metalness: 0.1,
      });
      break;
    case 'anisotropic_metal': {
      const tex = createAnisotropicMetalTextures({
        size: overrides.texSize || 512,
        seed: overrides.seed || 101,
        direction: overrides.direction || 'horizontal',
        baseRoughness: overrides.baseRoughness ?? 0.24,
        name: overrides.name || 'anisotropic_metal',
      });
      mat = new THREE.MeshStandardMaterial({
        color: 0xcfd5de,
        metalness: 0.94,
        roughness: 1.0,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
      });
      break;
    }
    case 'anodized_micro': {
      const tex = createMicroAnodizedTextures({
        baseHex: overrides.baseHex || '#3a414c',
        size: overrides.texSize || 512,
        seed: overrides.seed || 113,
        name: overrides.name || 'anodized_micro',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        metalness: 0.84,
        roughness: 1.0,
      });
      break;
    }
    case 'twill_fabric': {
      const tex = createTwillFabricTextures({
        baseHex: overrides.baseHex || '#2f3540',
        weaveHex: overrides.weaveHex || '#1d2128',
        size: overrides.texSize || 512,
        density: overrides.density || 48,
        name: overrides.name || 'twill_fabric',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        metalness: 0.0,
        roughness: 1.0,
      });
      break;
    }
    case 'leather_grain': {
      const tex = createLeatherGrainTextures({
        baseHex: overrides.baseHex || '#2b2421',
        poreHex: overrides.poreHex || '#181412',
        size: overrides.texSize || 512,
        name: overrides.name || 'leather_grain',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        metalness: 0.0,
        roughness: 1.0,
      });
      break;
    }
    case 'matte_painted_wear': {
      const tex = createMicroAnodizedTextures({
        baseHex: overrides.baseHex || '#d8dde4',
        size: overrides.texSize || 512,
        seed: overrides.seed || 149,
        baseRoughness: 0.42,
        name: overrides.name || 'matte_painted_wear',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        metalness: 0.12,
        roughness: 1.0,
        clearcoat: 0.32,
        clearcoatRoughness: 0.24,
      });
      break;
    }
    case 'carbon_fiber': {
      const tex = createCarbonFiberTextures({
        size: overrides.texSize || 512,
        density: overrides.density || 40,
        name: overrides.name || 'carbon_fiber',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.22,
        roughness: 1.0,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      });
      break;
    }
    case 'knurled_metal': {
      const tex = createKnurledMetalTextures({
        size: overrides.texSize || 256,
        density: overrides.density || 36,
        name: overrides.name || 'knurled_metal',
      });
      mat = new THREE.MeshStandardMaterial({
        color: 0xc8ced6,
        metalness: 0.94,
        roughness: 1.0,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
      });
      break;
    }
    case 'brushed_brass': {
      const tex = createAnisotropicMetalTextures({
        size: overrides.texSize || 512,
        seed: overrides.seed || 173,
        baseRoughness: 0.26,
        variation: 0.12,
        name: overrides.name || 'brushed_brass',
      });
      mat = new THREE.MeshStandardMaterial({
        color: 0xcfa452,
        metalness: 0.94,
        roughness: 1.0,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
      });
      break;
    }
    case 'matte_ceramic': {
      const tex = createMicroAnodizedTextures({
        baseHex: overrides.baseHex || '#ece9e2',
        size: overrides.texSize || 512,
        seed: overrides.seed || 191,
        baseRoughness: 0.36,
        name: overrides.name || 'matte_ceramic',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.12, 0.12),
        metalness: 0.0,
        roughness: 1.0,
        clearcoat: 0.28,
        clearcoatRoughness: 0.22,
      });
      break;
    }
    case 'frosted_glass':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0xe6f0fa,
        metalness: 0.0,
        roughness: 0.28,
        transmission: 0.76,
        ior: 1.48,
        thickness: 0.015,
        transparent: true,
        opacity: 0.58,
      });
      break;
    case 'layered_wood': {
      const tex = createWoodTextures({
        baseHex: overrides.baseHex || '#7c5333',
        grainHex: overrides.grainHex || '#442914',
        size: overrides.texSize || 512,
        seed: overrides.seed || 211,
        ringFreq: 14,
        name: overrides.name || 'layered_wood',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        metalness: 0.0,
        roughness: 0.52,
        clearcoat: 0.25,
        clearcoatRoughness: 0.28,
      });
      break;
    }
    case 'emissive_amber':
      mat = new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff9224,
        emissiveIntensity: 2.0,
        roughness: 0.25,
        metalness: 0.1,
      });
      break;
    case 'emissive_white':
      mat = new THREE.MeshStandardMaterial({
        color: 0xfff7e8,
        emissive: 0xfff1d6,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      });
      break;
    case 'hammered_bronze': {
      const sz = overrides.texSize || 1024;
      const tex = createLayeredPBRTextures({
        baseHex: overrides.baseHex || '#8b5e34',
        wearHex: overrides.wearHex || '#c69355',
        cavityHex: overrides.cavityHex || '#3a2412',
        baseRoughness: 0.32,
        cavityRoughness: 0.72,
        baseMetalness: 0.94,
        cavityMetalness: 0.65,
        pattern: 'hammered',
        size: sz,
        seed: overrides.seed || 307,
        name: overrides.name || 'hammered_bronze',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        metalnessMap: tex.metalnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.85,
        normalScale: new THREE.Vector2(0.55, 0.55),
        metalness: 1.0,
        roughness: 1.0,
      });
      break;
    }
    case 'aged_patina_brass': {
      const sz = overrides.texSize || 1024;
      const tex = createLayeredPBRTextures({
        baseHex: overrides.baseHex || '#c49b46',
        wearHex: overrides.wearHex || '#e2be6e',
        cavityHex: overrides.cavityHex || '#3d5e50',
        baseRoughness: 0.26,
        cavityRoughness: 0.82,
        baseMetalness: 0.95,
        cavityMetalness: 0.18,
        pattern: 'patina',
        size: sz,
        seed: overrides.seed || 313,
        name: overrides.name || 'aged_patina_brass',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        metalnessMap: tex.metalnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.9,
        normalScale: new THREE.Vector2(0.42, 0.42),
        metalness: 1.0,
        roughness: 1.0,
      });
      break;
    }
    case 'sculpted_marble': {
      const sz = overrides.texSize || 1024;
      const tex = createSculptedMarbleTextures({
        baseHex: overrides.baseHex || '#ece8df',
        veinHex: overrides.veinHex || '#8c8a84',
        warmHex: overrides.warmHex || '#d8cfc0',
        size: sz,
        seed: overrides.seed || 331,
        name: overrides.name || 'sculpted_marble',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.7,
        normalScale: new THREE.Vector2(0.24, 0.24),
        metalness: 0.0,
        roughness: 1.0,
        clearcoat: 0.35,
        clearcoatRoughness: 0.22,
        sheen: 0.12,
      });
      break;
    }
    case 'subsurface_porcelain': {
      const sz = overrides.texSize || 1024;
      const tex = createMicroAnodizedTextures({
        baseHex: overrides.baseHex || '#f2eee6',
        size: sz,
        seed: overrides.seed || 347,
        baseRoughness: 0.22,
        name: overrides.name || 'subsurface_porcelain',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.08, 0.08),
        metalness: 0.0,
        roughness: 1.0,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        transmission: 0.08,
        thickness: 0.02,
      });
      break;
    }
    case 'micro_perforated_leather': {
      const sz = overrides.texSize || 1024;
      const tex = createLayeredPBRTextures({
        baseHex: overrides.baseHex || '#27201c',
        wearHex: overrides.wearHex || '#3a2f28',
        cavityHex: overrides.cavityHex || '#0e0b09',
        baseRoughness: 0.56,
        cavityRoughness: 0.92,
        baseMetalness: 0.0,
        cavityMetalness: 0.0,
        pattern: 'perforated_leather',
        size: sz,
        seed: overrides.seed || 359,
        name: overrides.name || 'micro_perforated_leather',
      });
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.95,
        normalScale: new THREE.Vector2(0.55, 0.55),
        metalness: 0.0,
        roughness: 1.0,
      });
      break;
    }
    case 'forged_carbon': {
      const sz = overrides.texSize || 1024;
      const tex = createLayeredPBRTextures({
        baseHex: overrides.baseHex || '#1e2126',
        wearHex: overrides.wearHex || '#3b414c',
        cavityHex: overrides.cavityHex || '#101216',
        baseRoughness: 0.28,
        cavityRoughness: 0.52,
        baseMetalness: 0.26,
        cavityMetalness: 0.12,
        pattern: 'forged_carbon',
        size: sz,
        seed: overrides.seed || 373,
        name: overrides.name || 'forged_carbon',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        metalnessMap: tex.metalnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.65,
        normalScale: new THREE.Vector2(0.35, 0.35),
        metalness: 1.0,
        roughness: 1.0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      });
      break;
    }
    case 'optical_sapphire_glass':
      mat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f9ff,
        metalness: 0.0,
        roughness: 0.02,
        transmission: 0.96,
        ior: 1.77,
        thickness: 0.004,
        reflectivity: 0.95,
        transparent: true,
        opacity: 0.22,
      });
      break;
    case 'brushed_anisotropic_steel': {
      const sz = overrides.texSize || 1024;
      const tex = createMicrostructureTextures({
        kind: 'brushed_metal',
        baseHex: overrides.baseHex || '#c9cfd8',
        secondaryHex: overrides.secondaryHex || '#aeb6c2',
        size: sz,
        seed: overrides.seed || 503,
        name: overrides.name || 'brushed_anisotropic_steel',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.55,
        normalScale: new THREE.Vector2(0.28, 0.28),
        metalness: 0.96,
        roughness: 1.0,
        anisotropy: 0.78,
        anisotropyRotation: overrides.anisotropyRotation ?? 0.0,
      });
      break;
    }
    case 'molded_polymer_abs': {
      const sz = overrides.texSize || 1024;
      const tex = createMicrostructureTextures({
        kind: 'molded_stipple',
        baseHex: overrides.baseHex || '#242830',
        secondaryHex: overrides.secondaryHex || '#1b1e25',
        size: sz,
        seed: overrides.seed || 509,
        name: overrides.name || 'molded_polymer_abs',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        metalness: 0.0,
        roughness: 1.0,
        ior: 1.54,
        specularIntensity: 0.65,
        specularColor: new THREE.Color(0xeef2f7),
      });
      break;
    }
    case 'woven_sheen_velvet': {
      const sz = overrides.texSize || 1024;
      const tex = createMicrostructureTextures({
        kind: 'woven_fabric',
        baseHex: overrides.baseHex || '#2c3645',
        secondaryHex: overrides.secondaryHex || '#1e2531',
        size: sz,
        seed: overrides.seed || 521,
        name: overrides.name || 'woven_sheen_velvet',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.85,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.0,
        roughness: 1.0,
        sheen: 0.85,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color(overrides.sheenHex || '#7d8ea8'),
      });
      break;
    }
    case 'iridescent_optical_coating': {
      mat = new THREE.MeshPhysicalMaterial({
        color: overrides.baseHex || '#e9f2ff',
        metalness: 0.0,
        roughness: 0.03,
        transmission: 0.92,
        ior: 1.62,
        thickness: 0.003,
        iridescence: 0.75,
        iridescenceIOR: 1.38,
        iridescenceThicknessRange: [180, 420],
        transparent: true,
        opacity: 0.28,
      });
      break;
    }
    case 'end_grain_walnut': {
      const sz = overrides.texSize || 1024;
      const tex = createMicrostructureTextures({
        kind: 'end_grain_wood',
        baseHex: overrides.baseHex || '#6e472b',
        secondaryHex: overrides.secondaryHex || '#3b2212',
        size: sz,
        seed: overrides.seed || 541,
        name: overrides.name || 'end_grain_walnut',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.8,
        normalScale: new THREE.Vector2(0.48, 0.48),
        metalness: 0.0,
        roughness: 1.0,
        clearcoat: 0.2,
        clearcoatRoughness: 0.34,
      });
      break;
    }
    case 'mineral_granite_stone': {
      const sz = overrides.texSize || 1024;
      const tex = createMicrostructureTextures({
        kind: 'mineral_stone',
        baseHex: overrides.baseHex || '#8d8c88',
        secondaryHex: overrides.secondaryHex || '#3a3b3e',
        size: sz,
        seed: overrides.seed || 547,
        name: overrides.name || 'mineral_granite_stone',
      });
      mat = new THREE.MeshPhysicalMaterial({
        map: tex.map,
        roughnessMap: tex.roughnessMap,
        normalMap: tex.normalMap,
        aoMap: tex.aoMap,
        aoMapIntensity: 0.75,
        normalScale: new THREE.Vector2(0.42, 0.42),
        metalness: 0.0,
        roughness: 1.0,
        specularIntensity: 0.55,
      });
      break;
    }
    default:
      mat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.1, roughness: 0.5 });
  }

  const skip = new Set(['baseHex', 'secondaryHex', 'sheenHex', 'weaveHex', 'fleckHex', 'poreHex', 'wearHex', 'cavityHex', 'veinHex', 'warmHex', 'texSize', 'seed', 'direction', 'baseRoughness', 'density', 'pattern']);
  for (const [k, v] of Object.entries(overrides)) {
    if (skip.has(k)) continue;
    if (k === 'color' || k === 'emissive') {
      mat[k] = new THREE.Color(v);
    } else if (k in mat) {
      mat[k] = v;
    }
  }
  mat.name = overrides.name || preset;
  return mat;
}

/**
 * Bake an Ambient Occlusion (AO) DataTexture from a procedural heightfield [0..1].
 * Fast local-horizon cavity estimator — glTF-compatible (occlusionTexture).
 */
export function heightToAOTexture(heights, width, height, { radius = 3, strength = 1.6, name = 'ao_map' } = {}) {
  const data = new Uint8Array(width * height * 4);
  const r = Math.max(1, Math.min(6, Math.round(radius)));
  const offsets = [
    [-r, 0], [r, 0], [0, -r], [0, r],
    [-r, -r], [r, -r], [-r, r], [r, r],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const h0 = heights[y * width + x];
      let occ = 0;
      for (let k = 0; k < offsets.length; k++) {
        const sx = (x + offsets[k][0] + width) % width;
        const sy = (y + offsets[k][1] + height) % height;
        const diff = heights[sy * width + sx] - h0;
        if (diff > 0) occ += diff;
      }
      const ao = Math.max(0.18, Math.min(1.0, 1.0 - (occ / offsets.length) * strength * 3.2));
      const b = clampByte(ao * 255);
      const idx = (y * width + x) * 4;
      data[idx] = b; data[idx + 1] = b; data[idx + 2] = b; data[idx + 3] = 255;
    }
  }
  return makeDataTexture(data, width, height, { name, srgb: false });
}

/**
 * Bake a grayscale height / displacement DataTexture from a heightfield [0..1].
 */
export function createHeightDisplacementTexture(heights, width, height, name = 'displacement_map') {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const b = clampByte(Math.max(0, Math.min(1, heights[i])) * 255);
    const idx = i * 4;
    data[idx] = b; data[idx + 1] = b; data[idx + 2] = b; data[idx + 3] = 255;
  }
  return makeDataTexture(data, width, height, { name, srgb: false });
}

/**
 * Multi-layer procedural PBR texture generator supporting up to 2K (2048) and 4K (4096) maps.
 * Produces unified GLB-compatible map, roughnessMap, metalnessMap, normalMap, aoMap, and displacementMap.
 * Patterns: 'hammered' | 'patina' | 'perforated_leather' | 'forged_carbon' | 'brushed_wear'
 */
export function createLayeredPBRTextures({
  baseHex = '#6c727c',
  wearHex = '#9ba3b0',
  cavityHex = '#2a2e36',
  baseRoughness = 0.34,
  cavityRoughness = 0.78,
  baseMetalness = 0.88,
  cavityMetalness = 0.25,
  pattern = 'brushed_wear',
  size = 1024,
  seed = 401,
  name = 'layered_pbr',
} = {}) {
  const [br, bg, bb] = hexToRgb(baseHex);
  const [wr, wg, wb] = hexToRgb(wearHex);
  const [cr, cg, cb] = hexToRgb(cavityHex);

  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const metal = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0.5;
      let cavityMask = 0.0;
      let wearMask = 0.0;

      if (pattern === 'hammered') {
        const dimple = Math.abs(fbm3D(u * 16.0, v * 16.0, 0.3, 3, seed));
        const fine = fbm3D(u * 48.0, v * 48.0, 0.7, 2, seed + 11) * 0.12;
        h = Math.max(0, Math.min(1, 0.65 - dimple * 0.6 + fine));
        cavityMask = Math.max(0, Math.min(1, (0.42 - h) * 2.4));
        wearMask = Math.max(0, Math.min(1, (h - 0.58) * 2.5));
      } else if (pattern === 'patina') {
        const macro = fbm3D(u * 6.0, v * 6.0, 0.2, 4, seed);
        const pit = fbm3D(u * 24.0, v * 24.0, 0.9, 3, seed + 17);
        h = Math.max(0, Math.min(1, 0.55 + macro * 0.35 + pit * 0.15));
        cavityMask = Math.max(0, Math.min(1, (0.45 - h) * 3.0));
        wearMask = Math.max(0, Math.min(1, (h - 0.62) * 2.4));
      } else if (pattern === 'perforated_leather') {
        const grain = fbm3D(u * 38.0, v * 38.0, 0.4, 3, seed) * 0.2;
        const gx = ((u * 24) % 1) - 0.5;
        const gy = ((v * 24) % 1) - 0.5;
        const dist = Math.hypot(gx, gy);
        const hole = dist < 0.16 ? 1.0 : Math.max(0, 1.0 - (dist - 0.16) / 0.06);
        h = Math.max(0, Math.min(1, 0.65 + grain - hole * 0.62));
        cavityMask = hole;
        wearMask = Math.max(0, Math.min(1, grain * 2.2));
      } else if (pattern === 'forged_carbon') {
        const flakeA = fbm3D(u * 14.0, v * 14.0, 0.1, 2, seed);
        const flakeB = fbm3D(u * 22.0 + flakeA * 1.4, v * 22.0 - flakeA * 1.4, 0.6, 3, seed + 23);
        const step = Math.floor((flakeB + 1.0) * 3.5) / 7.0;
        h = Math.max(0, Math.min(1, 0.4 + step * 0.45 + flakeA * 0.1));
        wearMask = Math.max(0, Math.min(1, step));
        cavityMask = Math.max(0, Math.min(1, 1.0 - step * 1.4));
      } else {
        const brush = fbm3D(u * 90.0, v * 7.0, 0.3, 3, seed);
        const grime = fbm3D(u * 8.0, v * 8.0, 0.8, 3, seed + 29);
        h = Math.max(0, Math.min(1, 0.5 + brush * 0.22 + grime * 0.18));
        cavityMask = Math.max(0, Math.min(1, (0.4 - h) * 2.2));
        wearMask = Math.max(0, Math.min(1, (h - 0.62) * 2.2));
      }

      const idx = (y * size + x) * 4;
      const rCol = (br * (1 - wearMask) + wr * wearMask) * (1 - cavityMask) + cr * cavityMask;
      const gCol = (bg * (1 - wearMask) + wg * wearMask) * (1 - cavityMask) + cg * cavityMask;
      const bCol = (bb * (1 - wearMask) + wb * wearMask) * (1 - cavityMask) + cb * cavityMask;
      albedo[idx] = clampByte(rCol);
      albedo[idx + 1] = clampByte(gCol);
      albedo[idx + 2] = clampByte(bCol);
      albedo[idx + 3] = 255;

      const rVal = clampByte(Math.max(0.06, Math.min(0.98, baseRoughness * (1 - cavityMask) + cavityRoughness * cavityMask - wearMask * 0.08)) * 255);
      rough[idx] = rVal; rough[idx + 1] = rVal; rough[idx + 2] = rVal; rough[idx + 3] = 255;

      const mVal = clampByte(Math.max(0.0, Math.min(1.0, baseMetalness * (1 - cavityMask) + cavityMetalness * cavityMask)) * 255);
      metal[idx] = mVal; metal[idx + 1] = mVal; metal[idx + 2] = mVal; metal[idx + 3] = 255;

      heights[y * size + x] = h;
    }
  }

  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    metalnessMap: makeDataTexture(metal, size, size, { name: `${name}_metalness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 2.2, `${name}_normal`),
    aoMap: heightToAOTexture(heights, size, size, { radius: 3, strength: 1.5, name: `${name}_ao` }),
    displacementMap: createHeightDisplacementTexture(heights, size, size, `${name}_displacement`),
  };
}

/**
 * Procedural Carrara / sculpted marble texture set (veining + micro-crystalline roughness + AO + normal).
 */
export function createSculptedMarbleTextures({
  baseHex = '#ece8df',
  veinHex = '#8c8a84',
  warmHex = '#d8cfc0',
  size = 1024,
  seed = 331,
  name = 'sculpted_marble',
} = {}) {
  const [br, bg, bb] = hexToRgb(baseHex);
  const [vr, vg, vb] = hexToRgb(veinHex);
  const [wr, wg, wb] = hexToRgb(warmHex);

  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = fbm3D(u * 4.5, v * 4.5, 0.25, 4, seed) * 1.35;
      const band = Math.sin((u * 5.0 + v * 3.0 + warp) * Math.PI);
      const vein = Math.pow(1.0 - Math.min(1.0, Math.abs(band)), 6.0);
      const cloud = 0.5 + 0.5 * fbm3D(u * 9.0, v * 9.0, 0.7, 3, seed + 13);
      const crystal = fbm3D(u * 42.0, v * 42.0, 0.4, 2, seed + 31) * 0.08;

      const idx = (y * size + x) * 4;
      const r0 = br * (1 - cloud * 0.28) + wr * (cloud * 0.28);
      const g0 = bg * (1 - cloud * 0.28) + wg * (cloud * 0.28);
      const b0 = bb * (1 - cloud * 0.28) + wb * (cloud * 0.28);
      albedo[idx] = clampByte(r0 * (1 - vein * 0.65) + vr * (vein * 0.65));
      albedo[idx + 1] = clampByte(g0 * (1 - vein * 0.65) + vg * (vein * 0.65));
      albedo[idx + 2] = clampByte(b0 * (1 - vein * 0.65) + vb * (vein * 0.65));
      albedo[idx + 3] = 255;

      const rVal = clampByte((0.26 + vein * 0.22 + crystal * 0.5) * 255);
      rough[idx] = rVal; rough[idx + 1] = rVal; rough[idx + 2] = rVal; rough[idx + 3] = 255;
      heights[y * size + x] = Math.max(0, Math.min(1, 0.55 - vein * 0.18 + crystal));
    }
  }

  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.4, `${name}_normal`),
    aoMap: heightToAOTexture(heights, size, size, { radius: 2, strength: 1.1, name: `${name}_ao` }),
    displacementMap: createHeightDisplacementTexture(heights, size, size, `${name}_displacement`),
  };
}

/**
 * High-level Layered PBR Material factory (supports 2K/4K maps, AO, metalness, normal, and optional clearcoat).
 */
export function createLayeredPBRMaterial(options = {}) {
  const tex = createLayeredPBRTextures(options);
  const matOpts = {
    map: tex.map,
    roughnessMap: tex.roughnessMap,
    metalnessMap: tex.metalnessMap,
    normalMap: tex.normalMap,
    aoMap: tex.aoMap,
    aoMapIntensity: options.aoMapIntensity ?? 0.85,
    normalScale: new THREE.Vector2(options.normalScale ?? 0.45, options.normalScale ?? 0.45),
    metalness: 1.0,
    roughness: 1.0,
  };
  if (options.clearcoat && options.clearcoat > 0) {
    matOpts.clearcoat = options.clearcoat;
    matOpts.clearcoatRoughness = options.clearcoatRoughness ?? 0.18;
    const mat = new THREE.MeshPhysicalMaterial(matOpts);
    mat.name = options.name || 'layered_pbr';
    return mat;
  }
  const mat = new THREE.MeshStandardMaterial(matOpts);
  mat.name = options.name || 'layered_pbr';
  return mat;
}

/**
 * Material-specific close-up microstructure generator (avoids generic random noise).
 * Kinds: 'brushed_metal' | 'molded_stipple' | 'woven_fabric' | 'end_grain_wood' | 'mineral_stone'
 * Strict glTF 2.0 colorSpace rules: sRGB for albedo, NoColorSpace for roughness/normal/AO.
 */
export function createMicrostructureTextures({
  kind = 'brushed_metal',
  baseHex = '#c9cfd8',
  secondaryHex = '#9ea6b2',
  size = 1024,
  seed = 503,
  name = 'microstructure',
} = {}) {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(secondaryHex);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0.5;
      let mix = 0.0;
      let rNorm = 0.4;

      if (kind === 'brushed_metal') {
        const fineBrush = fbm3D(u * 4.5, v * 190.0, 0.2, 3, seed);
        const machinePass = Math.sin(v * Math.PI * 120.0) * 0.08;
        const microScratch = Math.max(0, Math.abs(fbm3D(u * 18.0 + v * 6.0, v * 85.0, 0.9, 2, seed + 17)) - 0.62) * 1.4;
        h = Math.max(0, Math.min(1, 0.52 + fineBrush * 0.22 + machinePass - microScratch * 0.25));
        mix = Math.max(0, Math.min(1, 0.35 + fineBrush * 0.35 + microScratch * 0.3));
        rNorm = Math.max(0.14, Math.min(0.46, 0.24 + fineBrush * 0.08 + microScratch * 0.14));
      } else if (kind === 'molded_stipple') {
        const cellA = fbm3D(u * 96.0, v * 96.0, 0.3, 2, seed);
        const cellB = fbm3D(u * 192.0, v * 192.0, 0.7, 2, seed + 11);
        const bead = 0.5 + 0.5 * Math.sin(cellA * Math.PI * 2.2);
        h = Math.max(0, Math.min(1, 0.48 + bead * 0.26 + cellB * 0.14));
        mix = Math.max(0, Math.min(1, 0.25 + bead * 0.45));
        rNorm = Math.max(0.28, Math.min(0.62, 0.38 + (1.0 - bead) * 0.16));
      } else if (kind === 'woven_fabric') {
        const freq = 64.0;
        const warpPhase = Math.sin(u * Math.PI * 2.0 * freq);
        const weftPhase = Math.sin(v * Math.PI * 2.0 * freq);
        const checker = ((Math.floor(u * freq) + Math.floor(v * freq)) & 1) === 0;
        const thread = checker ? (0.5 + 0.5 * warpPhase) : (0.5 + 0.5 * weftPhase);
        const fiber = fbm3D(u * 140.0, v * 140.0, 0.5, 2, seed + 23) * 0.12;
        h = Math.max(0, Math.min(1, 0.22 + thread * 0.66 + fiber));
        mix = Math.max(0, Math.min(1, 1.0 - thread * 0.85));
        rNorm = Math.max(0.68, Math.min(0.96, 0.78 + (1.0 - thread) * 0.16));
      } else if (kind === 'end_grain_wood') {
        const cx = u - 0.5;
        const cy = v - 0.5;
        const rad = Math.hypot(cx, cy);
        const ang = Math.atan2(cy, cx);
        const warp = fbm3D(u * 5.0, v * 5.0, 0.3, 3, seed) * 0.045;
        const rings = 0.5 + 0.5 * Math.sin((rad + warp) * Math.PI * 36.0);
        const rays = 0.5 + 0.5 * Math.sin(ang * 48.0 + fbm3D(u * 8.0, v * 8.0, 0.6, 2, seed + 5) * 1.5);
        const pore = fbm3D(u * 110.0, v * 110.0, 0.8, 2, seed + 19) < -0.35 ? 1.0 : 0.0;
        h = Math.max(0, Math.min(1, 0.58 + rings * 0.24 - rays * 0.08 - pore * 0.35));
        mix = Math.max(0, Math.min(1, rings * 0.72 + pore * 0.28));
        rNorm = Math.max(0.38, Math.min(0.88, 0.48 + mix * 0.28 + pore * 0.12));
      } else {
        const macro = fbm3D(u * 12.0, v * 12.0, 0.2, 3, seed);
        const grain = fbm3D(u * 58.0, v * 58.0, 0.5, 3, seed + 13);
        const mica = fbm3D(u * 130.0, v * 130.0, 0.9, 2, seed + 31);
        const darkFleck = grain < -0.22 ? 1.0 : 0.0;
        const quartzSparkle = mica > 0.42 ? 1.0 : 0.0;
        h = Math.max(0, Math.min(1, 0.5 + macro * 0.22 + grain * 0.24 - darkFleck * 0.12));
        mix = Math.max(0, Math.min(1, 0.3 + darkFleck * 0.65 - quartzSparkle * 0.25));
        rNorm = Math.max(0.18, Math.min(0.86, 0.56 + darkFleck * 0.22 - quartzSparkle * 0.34));
      }

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r1 * (1 - mix) + r2 * mix);
      albedo[idx + 1] = clampByte(g1 * (1 - mix) + g2 * mix);
      albedo[idx + 2] = clampByte(b1 * (1 - mix) + b2 * mix);
      albedo[idx + 3] = 255;

      const rByte = clampByte(rNorm * 255);
      rough[idx] = rByte; rough[idx + 1] = rByte; rough[idx + 2] = rByte; rough[idx + 3] = 255;
      heights[y * size + x] = h;
    }
  }

  return {
    map: makeDataTexture(albedo, size, size, { name: `${name}_albedo`, srgb: true }),
    roughnessMap: makeDataTexture(rough, size, size, { name: `${name}_roughness`, srgb: false }),
    normalMap: heightToNormalTexture(heights, size, size, 1.85, `${name}_normal`),
    aoMap: heightToAOTexture(heights, size, size, { radius: 2, strength: 1.35, name: `${name}_ao` }),
  };
}
