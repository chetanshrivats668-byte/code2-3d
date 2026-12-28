import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import * as geom from './geometry.mjs';
import * as mats from './materials.mjs';
import * as sdf from './sdf.mjs';
import * as surfaces from './surfaces.mjs';
import * as subdivision from './subdivision.mjs';
import * as sculpt from './sculpt.mjs';
import * as closeupGeom from './closeup_geometry.mjs';
import * as uvTexel from './uv_and_texel.mjs';
import {
  exportGLB,
  exportGLTF,
  exportOBJ,
  exportSTL,
  exportPLY,
  saveSceneTextures,
  computeSceneStats,
} from './exporter.mjs';
import { writeViewerHTML } from './viewer_builder.mjs';

const toolkit = {
  ...geom,
  ...mats,
  ...sdf,
  ...surfaces,
  ...subdivision,
  ...sculpt,
  ...closeupGeom,
  ...uvTexel,
};

function parseArgs(argv) {
  const args = { formats: ['glb'], seed: 42, quality: 'BALANCED', texSize: null };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--script') args.script = argv[++i];
    else if (k === '--output') args.output = argv[++i];
    else if (k === '--spec') args.spec = argv[++i];
    else if (k === '--formats') args.formats = argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    else if (k === '--seed') args.seed = Number(argv[++i]) || 42;
    else if (k === '--quality') args.quality = String(argv[++i] || 'BALANCED').toUpperCase();
    else if (k === '--tex-size') args.texSize = Number(argv[++i]) || null;
    else if (k === '--title') args.title = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.script || !args.output) {
    console.error('Usage: node run_scene.mjs --script <model.mjs> --output <output_dir> [--spec <spec.json>] [--quality FAST|BALANCED|ULTRA|EXTREME] [--tex-size 2048] [--formats glb,obj,stl,ply]');
    process.exit(2);
  }

  const startMs = Date.now();
  const scriptAbs = path.resolve(args.script);
  const outDir = path.resolve(args.output);
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.join(outDir, 'textures'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'previews'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'iterations'), { recursive: true });

  let spec = { seed: args.seed, quality: args.quality };
  if (args.spec && fs.existsSync(args.spec)) {
    spec = { ...JSON.parse(fs.readFileSync(args.spec, 'utf8')), quality: args.quality };
    fs.copyFileSync(args.spec, path.join(outDir, 'specification.json'));
  }
  const baseQuality = surfaces.getQualityProfile(spec.quality || args.quality);
  const activeQuality = args.texSize ? { ...baseQuality, textureSize: args.texSize } : baseQuality;
  const activeToolkit = {
    ...toolkit,
    quality: activeQuality,
  };

  // Copy source script into output/source.mjs (and source.js for contract compatibility)
  const srcExt = path.extname(scriptAbs) || '.mjs';
  const copiedSource = path.join(outDir, srcExt === '.js' ? 'source.js' : 'source.mjs');
  if (path.resolve(copiedSource) !== scriptAbs) {
    fs.copyFileSync(scriptAbs, copiedSource);
  }

  const mod = await import(pathToFileURL(scriptAbs).href);
  const builder = mod.buildScene || mod.default;
  if (typeof builder !== 'function') {
    throw new Error(`Model script ${scriptAbs} must export a buildScene(THREE, toolkit, spec) or default function.`);
  }

  const built = await builder(THREE, activeToolkit, spec);
  let scene;
  let animations = [];
  if (built && (built.scene || built.root)) {
    const target = built.scene || built.root;
    if (target.isScene) {
      scene = target;
    } else {
      scene = new THREE.Scene();
      scene.add(target);
    }
    animations = built.animations || [];
  } else if (built && built.isObject3D) {
    scene = new THREE.Scene();
    scene.add(built);
  } else {
    throw new Error('buildScene() must return a THREE.Object3D / THREE.Scene or { scene|root, animations }.');
  }

  const savedTextures = saveSceneTextures(scene, path.join(outDir, 'textures'));
  const stats = computeSceneStats(scene);

  const exportedFiles = {};
  for (const fmt of args.formats) {
    if (fmt === 'glb') {
      const p = path.join(outDir, 'model.glb');
      await exportGLB(scene, p, { animations });
      exportedFiles.glb = p;
    } else if (fmt === 'gltf') {
      const p = path.join(outDir, 'model.gltf');
      await exportGLTF(scene, p, { animations });
      exportedFiles.gltf = p;
    } else if (fmt === 'obj') {
      const p = path.join(outDir, 'model.obj');
      exportOBJ(scene, p);
      exportedFiles.obj = p;
    } else if (fmt === 'stl') {
      const p = path.join(outDir, 'model.stl');
      exportSTL(scene, p, true);
      exportedFiles.stl = p;
    } else if (fmt === 'ply') {
      const p = path.join(outDir, 'model.ply');
      await exportPLY(scene, p, false);
      exportedFiles.ply = p;
    }
  }

  // Always ensure model.glb exists as primary deliverable
  if (!exportedFiles.glb) {
    const p = path.join(outDir, 'model.glb');
    await exportGLB(scene, p, { animations });
    exportedFiles.glb = p;
  }

  const title = args.title || spec.name || path.basename(scriptAbs, srcExt);
  const viewerPath = path.join(outDir, 'viewer.html');
  writeViewerHTML(viewerPath, { title, modelFile: './model.glb' });

  const elapsedMs = Date.now() - startMs;
  const report = {
    engine: 'threejs',
    quality: activeToolkit.quality.name,
    node_version: process.version,
    source_script: copiedSource,
    output_dir: outDir,
    exported_files: exportedFiles,
    viewer_html: viewerPath,
    textures_saved: savedTextures.map((t) => path.basename(t)),
    stats,
    elapsed_ms: elapsedMs,
    status: 'ok',
  };

  fs.writeFileSync(path.join(outDir, 'generation-report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
