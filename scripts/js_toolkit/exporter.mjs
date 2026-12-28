import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { PLYExporter } from 'three/examples/jsm/exporters/PLYExporter.js';

if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
}

/**
 * Pure-JS PNG encoder (RGBA Uint8Array -> PNG Buffer) using Node built-in zlib.
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

export function encodeRGBAtoPNG(rgba, width, height) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    const srcStart = y * stride;
    for (let i = 0; i < stride; i++) {
      raw[rowStart + 1 + i] = rgba[srcStart + i];
    }
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Install minimal Node.js browser shims required by Three.js GLTFExporter so
 * DataTextures export cleanly as embedded PNGs inside .glb without native canvas deps.
 */
export function installNodeGLTFShims() {
  if (typeof globalThis.FileReader === 'undefined') {
    globalThis.FileReader = class NodeFileReader {
      readAsArrayBuffer(blob) {
        blob.arrayBuffer().then((buf) => {
          this.result = buf;
          if (this.onloadend) this.onloadend({ target: this });
          if (this.onload) this.onload({ target: this });
        });
      }
      readAsDataURL(blob) {
        blob.arrayBuffer().then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          const mime = blob.type || 'application/octet-stream';
          this.result = `data:${mime};base64,${b64}`;
          if (this.onloadend) this.onloadend({ target: this });
          if (this.onload) this.onload({ target: this });
        });
      }
    };
  }

  if (typeof globalThis.document === 'undefined') {
    class MiniCanvas {
      constructor() {
        this._width = 1;
        this._height = 1;
        this._rgba = new Uint8Array(4);
      }
      get width() { return this._width; }
      set width(w) {
        this._width = Math.max(1, Math.floor(w));
        this._rgba = new Uint8Array(this._width * this._height * 4);
      }
      get height() { return this._height; }
      set height(h) {
        this._height = Math.max(1, Math.floor(h));
        this._rgba = new Uint8Array(this._width * this._height * 4);
      }
      getContext() {
        const self = this;
        return {
          fillStyle: '#ffffff',
          globalCompositeOperation: 'source-over',
          createImageData(w, h) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
          },
          getImageData(sx = 0, sy = 0, sw = self._width, sh = self._height) {
            const w = Math.max(1, Math.floor(sw));
            const h = Math.max(1, Math.floor(sh));
            const out = new Uint8ClampedArray(w * h * 4);
            for (let y = 0; y < h; y++) {
              const srcY = sy + y;
              if (srcY < 0 || srcY >= self._height) continue;
              for (let x = 0; x < w; x++) {
                const srcX = sx + x;
                if (srcX < 0 || srcX >= self._width) continue;
                const si = (srcY * self._width + srcX) * 4;
                const di = (y * w + x) * 4;
                out[di] = self._rgba[si];
                out[di + 1] = self._rgba[si + 1];
                out[di + 2] = self._rgba[si + 2];
                out[di + 3] = self._rgba[si + 3];
              }
            }
            return { width: w, height: h, data: out };
          },
          putImageData(imgData, dx = 0, dy = 0) {
            if (dx === 0 && dy === 0 && imgData.width === self._width && imgData.height === self._height) {
              self._rgba = new Uint8Array(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);
              return;
            }
            const src = imgData.data;
            for (let y = 0; y < imgData.height; y++) {
              const ty = dy + y;
              if (ty < 0 || ty >= self._height) continue;
              for (let x = 0; x < imgData.width; x++) {
                const tx = dx + x;
                if (tx < 0 || tx >= self._width) continue;
                const si = (y * imgData.width + x) * 4;
                const di = (ty * self._width + tx) * 4;
                self._rgba[di] = src[si];
                self._rgba[di + 1] = src[si + 1];
                self._rgba[di + 2] = src[si + 2];
                self._rgba[di + 3] = src[si + 3];
              }
            }
          },
          fillRect(x, y, w, h) {
            const c = new THREE.Color(typeof this.fillStyle === 'string' ? this.fillStyle : '#ffffff');
            const r = Math.round(c.r * 255);
            const g = Math.round(c.g * 255);
            const b = Math.round(c.b * 255);
            const x0 = Math.max(0, Math.floor(x));
            const y0 = Math.max(0, Math.floor(y));
            const x1 = Math.min(self._width, Math.ceil(x + w));
            const y1 = Math.min(self._height, Math.ceil(y + h));
            for (let py = y0; py < y1; py++) {
              for (let px = x0; px < x1; px++) {
                const di = (py * self._width + px) * 4;
                self._rgba[di] = r;
                self._rgba[di + 1] = g;
                self._rgba[di + 2] = b;
                self._rgba[di + 3] = 255;
              }
            }
          },
          clearRect() {
            self._rgba.fill(0);
          },
          drawImage(img) {
            const srcRgba = img && (img._rgba || img.data);
            const sw = img && (img._width || img.width);
            const sh = img && (img._height || img.height);
            if (!srcRgba || !sw || !sh) return;
            if (sw === self._width && sh === self._height) {
              self._rgba.set(srcRgba.subarray(0, self._rgba.length));
              return;
            }
            for (let y = 0; y < self._height; y++) {
              const sy = Math.min(sh - 1, Math.floor((y * sh) / self._height));
              for (let x = 0; x < self._width; x++) {
                const sx = Math.min(sw - 1, Math.floor((x * sw) / self._width));
                const si = (sy * sw + sx) * 4;
                const di = (y * self._width + x) * 4;
                self._rgba[di] = srcRgba[si];
                self._rgba[di + 1] = srcRgba[si + 1];
                self._rgba[di + 2] = srcRgba[si + 2];
                self._rgba[di + 3] = srcRgba[si + 3];
              }
            }
          },
          translate() {},
          scale() {},
        };
      }
      toBlob(cb, mimeType = 'image/png') {
        const png = encodeRGBAtoPNG(this._rgba, this._width, this._height);
        cb(new Blob([png], { type: mimeType }));
      }
      toDataURL(mimeType = 'image/png') {
        const png = encodeRGBAtoPNG(this._rgba, this._width, this._height);
        return `data:${mimeType};base64,${png.toString('base64')}`;
      }
    }

    globalThis.HTMLCanvasElement = MiniCanvas;
    globalThis.OffscreenCanvas = MiniCanvas;
    if (typeof globalThis.HTMLImageElement === 'undefined') {
      globalThis.HTMLImageElement = class NodeHTMLImageElement {};
    }
    if (typeof globalThis.ImageBitmap === 'undefined') {
      globalThis.ImageBitmap = class NodeImageBitmap {};
    }
    if (typeof globalThis.ImageData === 'undefined') {
      globalThis.ImageData = class NodeImageData {
        constructor(data, w, h) {
          this.data = data;
          this.width = w;
          this.height = h;
        }
      };
    }

    globalThis.document = {
      createElementNS(_ns, tag) {
        if (tag === 'canvas') return new MiniCanvas();
        return {};
      },
      createElement(tag) {
        if (tag === 'canvas') return new MiniCanvas();
        return {};
      },
    };
  }
}

/**
 * Convert DataTexture images to MiniCanvas (HTMLCanvasElement) so GLTFExporter embeds real PNGs.
 */
function prepareTexturesForGLTFExport(root) {
  const mapKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const hasAO = mats.some((m) => m && m.aoMap);
    if (hasAO && obj.geometry && obj.geometry.attributes && obj.geometry.attributes.uv && !obj.geometry.attributes.uv1) {
      obj.geometry.setAttribute('uv1', obj.geometry.attributes.uv.clone());
    }
    for (const mat of mats) {
      for (const k of mapKeys) {
        const tex = mat[k];
        if (!tex || !tex.image) continue;
        if (typeof globalThis.HTMLCanvasElement !== 'undefined' && tex.image instanceof globalThis.HTMLCanvasElement) {
          continue;
        }
        const img = tex.image;
        if (img.data && img.width && img.height) {
          const c = globalThis.document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          c._rgba.set(img.data.subarray(0, c._rgba.length));
          c.data = c._rgba;
          tex.image = c;
        }
      }
    }
  });
}

/**
 * Save all procedural DataTextures used in the scene as PNGs into texturesDir.
 */
export function saveSceneTextures(scene, texturesDir) {
  fs.mkdirSync(texturesDir, { recursive: true });
  const saved = [];
  const seen = new Set();
  const mapKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];

  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      for (const k of mapKeys) {
        const tex = mat[k];
        if (!tex || seen.has(tex.uuid)) continue;
        seen.add(tex.uuid);
        const img = tex.image;
        if (img && img.data && img.width && img.height) {
          const safeName = (tex.name || `${mat.name || 'mat'}_${k}`).replace(/[^a-zA-Z0-9_-]/g, '_');
          const outPath = path.join(texturesDir, `${safeName}.png`);
          const png = encodeRGBAtoPNG(img.data, img.width, img.height);
          fs.writeFileSync(outPath, png);
          saved.push(outPath);
        }
      }
    }
  });
  return saved;
}

/**
 * Export Three.js Scene/Object3D to binary GLB.
 */
export async function exportGLB(root, outputPath, options = {}) {
  installNodeGLTFShims();
  prepareTexturesForGLTFExport(root);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const exporter = new GLTFExporter();
  const result = await new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true, onlyVisible: true, animations: options.animations || [] }
    );
  });
  fs.writeFileSync(outputPath, Buffer.from(result));
  return outputPath;
}

/**
 * Export Three.js Scene/Object3D to JSON glTF.
 */
export async function exportGLTF(root, outputPath, options = {}) {
  installNodeGLTFShims();
  prepareTexturesForGLTFExport(root);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const exporter = new GLTFExporter();
  const result = await new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: false, onlyVisible: true, animations: options.animations || [] }
    );
  });
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
  return outputPath;
}

export function exportOBJ(root, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const exporter = new OBJExporter();
  const text = exporter.parse(root);
  fs.writeFileSync(outputPath, text, 'utf8');
  return outputPath;
}

export function exportSTL(root, outputPath, binary = true) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const exporter = new STLExporter();
  const result = exporter.parse(root, { binary });
  if (binary) {
    fs.writeFileSync(outputPath, Buffer.from(result.buffer, result.byteOffset, result.byteLength));
  } else {
    fs.writeFileSync(outputPath, result, 'utf8');
  }
  return outputPath;
}

export async function exportPLY(root, outputPath, binary = false) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const exporter = new PLYExporter();
  const result = await new Promise((resolve) => {
    exporter.parse(root, (res) => resolve(res), { binary });
  });
  if (binary) {
    fs.writeFileSync(outputPath, Buffer.from(result));
  } else {
    fs.writeFileSync(outputPath, result, 'utf8');
  }
  return outputPath;
}

/**
 * Compute scene geometry and bounding-box statistics.
 */
export function computeSceneStats(root) {
  root.updateMatrixWorld(true);
  let vertices = 0;
  let triangles = 0;
  let meshes = 0;
  const matIds = new Set();
  const texIds = new Set();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    meshes++;
    const geom = obj.geometry;
    const pos = geom.attributes.position;
    if (pos) vertices += pos.count;
    if (geom.index) {
      triangles += Math.floor(geom.index.count / 3);
    } else if (pos) {
      triangles += Math.floor(pos.count / 3);
    }
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const m of mats) {
      matIds.add(m.uuid);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
        if (m[k]) texIds.add(m[k].uuid);
      }
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const size = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
  const center = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());

  return {
    mesh_count: meshes,
    vertex_count: vertices,
    triangle_count: triangles,
    material_count: matIds.size,
    texture_count: texIds.size,
    dimensions_m: [
      Number(size.x.toFixed(4)),
      Number(size.y.toFixed(4)),
      Number(size.z.toFixed(4)),
    ],
    bbox_min: box.isEmpty() ? [0, 0, 0] : [Number(box.min.x.toFixed(4)), Number(box.min.y.toFixed(4)), Number(box.min.z.toFixed(4))],
    bbox_max: box.isEmpty() ? [0, 0, 0] : [Number(box.max.x.toFixed(4)), Number(box.max.y.toFixed(4)), Number(box.max.z.toFixed(4))],
    center: [Number(center.x.toFixed(4)), Number(center.y.toFixed(4)), Number(center.z.toFixed(4))],
  };
}
