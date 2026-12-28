import fs from 'node:fs';
import path from 'node:path';

/**
 * Generate a photorealistic interactive Three.js viewer.html featuring:
 * - Procedural HDRI-style softbox studio IBL (via PMREMGenerator, 100% self-contained)
 * - 4 studio environments: Studio Dark, Studio Light, Warm Gallery, Neutral Inspect
 * - Dual-layer soft contact shadow + ambient occlusion floor fade
 * - 2048x2048 PCFSoftShadowMap + ACESFilmicToneMapping + 38 deg product lens
 * - Auto-rotate, Fullscreen, Wireframe, Clay/Material inspection, Bounding-box
 * - Automated Playwright camera hooks via window.__CODE23D__
 */
export function buildViewerHTML({
  title = 'code23d Studio Viewer',
  modelFile = './model.glb',
  threeBaseUrl = '/node_modules/three',
} = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #141821; color: #eef2f7; }
    #viewport { width: 100%; height: 100%; display: block; }
    #hud {
      position: fixed; top: 14px; left: 14px; right: 14px; display: flex; flex-wrap: wrap; gap: 6px;
      align-items: center; pointer-events: none; z-index: 10;
    }
    .hud-group {
      display: flex; flex-wrap: wrap; gap: 5px; pointer-events: auto;
      background: rgba(15, 19, 27, 0.78); backdrop-filter: blur(12px); padding: 6px 8px;
      border-radius: 10px; border: 1px solid rgba(255,255,255,0.12);
    }
    #hud button, #hud select {
      background: rgba(255,255,255,0.06); color: #e5ebf3; border: 1px solid rgba(255,255,255,0.12);
      padding: 5px 9px; border-radius: 6px; font-size: 12px; cursor: pointer; font-family: inherit;
    }
    #hud button:hover, #hud select:hover { background: rgba(255,255,255,0.14); }
    #hud button.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
    #hud select option { background: #141821; color: #eef2f7; }
    #stats {
      position: fixed; bottom: 14px; left: 14px; font-size: 12px; line-height: 1.45;
      background: rgba(15, 19, 27, 0.78); backdrop-filter: blur(10px); padding: 8px 12px; border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.12); z-index: 10; font-family: ui-monospace, monospace;
    }
    .capture-mode #hud, .capture-mode #stats { display: none !important; }
  </style>
  <script type="importmap">
  {
    "imports": {
      "three": "${threeBaseUrl}/build/three.module.js",
      "three/addons/": "${threeBaseUrl}/examples/jsm/"
    }
  }
  </script>
</head>
<body>
  <canvas id="viewport"></canvas>
  <div id="hud">
    <div class="hud-group">
      <button data-view="perspective" class="active">3/4 Hero</button>
      <button data-view="front">Front</button>
      <button data-view="back">Back</button>
      <button data-view="left">Left</button>
      <button data-view="right">Right</button>
      <button data-view="top">Top</button>
      <button data-view="medium">Medium</button>
      <button data-view="closeup_2x">2x</button>
      <button data-view="closeup_4x">4x</button>
      <button data-view="macro_8x">8x Macro</button>
    </div>
    <div class="hud-group">
      <select id="env-select" aria-label="Studio Environment">
        <option value="studio_dark">Env: Dark Studio</option>
        <option value="studio_light">Env: Light Cyclorama</option>
        <option value="warm_gallery">Env: Warm Gallery</option>
        <option value="neutral">Env: Neutral PBR</option>
        <option value="grazing">Env: Grazing Raking</option>
      </select>
      <button id="btn-wireframe">Wireframe</button>
      <button id="btn-clay">Clay</button>
      <button id="btn-normals">Normals</button>
      <button id="btn-uv">UV Checker</button>
      <button id="btn-bbox">BBox</button>
      <button id="btn-rotate">Auto-Rotate</button>
      <button id="btn-fullscreen">Fullscreen</button>
    </div>
  </div>
  <div id="stats">Loading ${modelFile}...</div>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

    const params = new URLSearchParams(window.location.search);
    if (params.get('capture') === '1') {
      document.body.classList.add('capture-mode');
    }

    const canvas = document.getElementById('viewport');
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      logarithmicDepthBuffer: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    const reqDpr = Number(params.get('dpr')) || window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(Math.max(reqDpr, 1), 3));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;

    const scene = new THREE.Scene();

    // Procedural Softbox HDRI-style Studio Environment Generator (self-contained, zero external assets)
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    function buildSoftboxEnv({ topColor = 0xffffff, keyColor = 0xfff3e0, rimColor = 0xc8e0ff, floorColor = 0x1a202c, intensity = 1.0 } = {}) {
      const envScene = new THREE.Scene();
      // Gradient studio dome
      const domeGeo = new THREE.SphereGeometry(28, 32, 24);
      const domeMat = new THREE.MeshBasicMaterial({ color: floorColor, side: THREE.BackSide });
      envScene.add(new THREE.Mesh(domeGeo, domeMat));

      // Overhead diffused softbox panel
      const overhead = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(topColor).multiplyScalar(2.4 * intensity), side: THREE.DoubleSide })
      );
      overhead.position.set(0, 12, 0);
      overhead.rotation.x = Math.PI / 2;
      envScene.add(overhead);

      // Warm key strip softbox (front-right)
      const keyBox = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(keyColor).multiplyScalar(3.2 * intensity), side: THREE.DoubleSide })
      );
      keyBox.position.set(9, 6.5, 8);
      keyBox.lookAt(0, 0, 0);
      envScene.add(keyBox);

      // Cool fill/rim strip softbox (left-back)
      const rimBox = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 5),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(rimColor).multiplyScalar(2.2 * intensity), side: THREE.DoubleSide })
      );
      rimBox.position.set(-10, 5.5, -7);
      rimBox.lookAt(0, 0, 0);
      envScene.add(rimBox);

      // Subtle horizon kicker card for metallic sheen
      const kicker = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 2.6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdbeafe).multiplyScalar(1.35 * intensity), side: THREE.DoubleSide })
      );
      kicker.position.set(-8, 2.2, 7);
      kicker.lookAt(0, 1, 0);
      envScene.add(kicker);

      const rt = pmrem.fromScene(envScene, 0.035);
      return rt.texture;
    }

    const ENVS = {
      studio_dark: {
        bg: 0x161b24,
        env: buildSoftboxEnv({ topColor: 0xf1f5f9, keyColor: 0xfff5e6, rimColor: 0xbfd9ff, floorColor: 0x11161f, intensity: 1.05 }),
        envIntensity: 0.95,
        exposure: 1.12,
        keyIntensity: 2.35,
        keyColor: 0xfff4e4,
        fillIntensity: 0.85,
        rimIntensity: 1.45,
        shadowOpacity: 0.34,
        gridVisible: true,
        gridMain: 0x354052,
        gridSub: 0x222936,
      },
      studio_light: {
        bg: 0xe9edf2,
        env: buildSoftboxEnv({ topColor: 0xffffff, keyColor: 0xfffaf0, rimColor: 0xdbeafe, floorColor: 0xcbd5e1, intensity: 1.0 }),
        envIntensity: 0.90,
        exposure: 1.05,
        keyIntensity: 2.15,
        keyColor: 0xfff8ee,
        fillIntensity: 1.05,
        rimIntensity: 1.15,
        shadowOpacity: 0.22,
        gridVisible: false,
        gridMain: 0xb6c0cc,
        gridSub: 0xd5dce4,
      },
      warm_gallery: {
        bg: 0x1c1816,
        env: buildSoftboxEnv({ topColor: 0xfff1dc, keyColor: 0xffd7a8, rimColor: 0xd6e6ff, floorColor: 0x1f1916, intensity: 1.08 }),
        envIntensity: 1.0,
        exposure: 1.14,
        keyIntensity: 2.55,
        keyColor: 0xffe4c2,
        fillIntensity: 0.78,
        rimIntensity: 1.35,
        shadowOpacity: 0.36,
        gridVisible: false,
        gridMain: 0x453b34,
        gridSub: 0x2c2520,
      },
      neutral: {
        bg: 0x2a2f38,
        env: buildSoftboxEnv({ topColor: 0xffffff, keyColor: 0xffffff, rimColor: 0xffffff, floorColor: 0x3a3f4a, intensity: 0.85 }),
        envIntensity: 0.65,
        exposure: 1.0,
        toneMapping: THREE.NeutralToneMapping,
        keyIntensity: 0.0,
        keyColor: 0xffffff,
        fillIntensity: 0.0,
        rimIntensity: 0.0,
        shadowOpacity: 0.0,
        gridVisible: true,
        gridMain: 0x4b5563,
        gridSub: 0x374151,
      },
      grazing: {
        bg: 0x0e1116,
        env: buildSoftboxEnv({ topColor: 0x2a3140, keyColor: 0xffffff, rimColor: 0xdbeafe, floorColor: 0x080a0e, intensity: 0.45 }),
        envIntensity: 0.32,
        exposure: 1.05,
        toneMapping: THREE.NeutralToneMapping,
        keyIntensity: 3.4,
        keyColor: 0xffffff,
        keyPos: [9.5, 1.35, 1.8],
        fillIntensity: 0.18,
        rimIntensity: 0.65,
        shadowOpacity: 0.42,
        gridVisible: false,
        gridMain: 0x262c36,
        gridSub: 0x1a1f26,
      },
    };

    // 38 deg product-photography lens (~55mm equivalent)
    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.005, 500);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.6;

    // Studio 3-point key/fill/rim + hemisphere ground bounce
    const studioGroup = new THREE.Group();
    const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.35);
    keyLight.position.set(4.5, 6.8, 5.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.016;
    keyLight.shadow.radius = 3.8;

    const fillLight = new THREE.DirectionalLight(0xcbe0ff, 0.85);
    fillLight.position.set(-5.2, 3.4, 2.6);

    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.45);
    rimLight.position.set(-1.6, 4.4, -5.6);

    const hemi = new THREE.HemisphereLight(0xe4eefb, 0x222833, 0.56);
    studioGroup.add(keyLight, fillLight, rimLight, hemi);

    // Dual-layer radial contact shadow + ambient occlusion grounding pad (presentation only, never exported)
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 512;
    contactCanvas.height = 512;
    const cctx = contactCanvas.getContext('2d');
    const aoGrad = cctx.createRadialGradient(256, 256, 12, 256, 256, 240);
    aoGrad.addColorStop(0.0, 'rgba(6, 9, 15, 0.50)');
    aoGrad.addColorStop(0.32, 'rgba(6, 9, 15, 0.28)');
    aoGrad.addColorStop(0.65, 'rgba(6, 9, 15, 0.09)');
    aoGrad.addColorStop(1.0, 'rgba(6, 9, 15, 0.0)');
    cctx.fillStyle = aoGrad;
    cctx.fillRect(0, 0, 512, 512);
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.0004;
    contactPlane.name = '__studio_contact_shadow__';
    studioGroup.add(contactPlane);
    scene.add(studioGroup);

    // Neutral inspection rig
    const neutralGroup = new THREE.Group();
    const nAmbient = new THREE.AmbientLight(0xffffff, 1.15);
    const nDir1 = new THREE.DirectionalLight(0xffffff, 0.85);
    nDir1.position.set(3, 5, 4);
    const nDir2 = new THREE.DirectionalLight(0xffffff, 0.65);
    nDir2.position.set(-3, -2, -4);
    neutralGroup.add(nAmbient, nDir1, nDir2);
    neutralGroup.visible = false;
    scene.add(neutralGroup);

    // Subtle ground grid + shadow catcher
    let grid = new THREE.GridHelper(10, 20, 0x354052, 0x222936);
    grid.position.y = -0.001;
    scene.add(grid);

    const groundMat = new THREE.ShadowMaterial({ opacity: 0.34 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.0004;
    ground.receiveShadow = true;
    scene.add(ground);

    let modelRoot = null;
    let bboxHelper = null;
    let modelBox = new THREE.Box3();
    let modelCenter = new THREE.Vector3();
    let modelRadius = 1;
    let isReady = false;
    let wireframeOn = false;
    let inspectMode = 'pbr'; // 'pbr' | 'clay' | 'normals' | 'uv_checker'
    let lightingMode = 'studio_dark';
    const originalMaterials = new Map();
    const clayMaterial = new THREE.MeshStandardMaterial({ color: 0xc2c8d2, roughness: 0.58, metalness: 0.04 });
    const normalMaterial = new THREE.MeshNormalMaterial({ flatShading: false });

    // Procedural numbered UV checker texture for close-up UV stretch & texel-density inspection
    function buildUVCheckerMaterial() {
      const uvCanvas = document.createElement('canvas');
      uvCanvas.width = 512;
      uvCanvas.height = 512;
      const uctx = uvCanvas.getContext('2d');
      const tiles = 16;
      const step = 512 / tiles;
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          const alt = (tx + ty) % 2 === 0;
          const quad = (ty < tiles / 2 ? 0 : 2) + (tx < tiles / 2 ? 0 : 1);
          const palette = ['#2563eb', '#059669', '#d97706', '#dc2626'];
          uctx.fillStyle = alt ? '#f1f5f9' : palette[quad];
          uctx.fillRect(tx * step, ty * step, step, step);
          uctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
          uctx.strokeRect(tx * step + 0.5, ty * step + 0.5, step - 1, step - 1);
          uctx.fillStyle = alt ? '#0f172a' : '#ffffff';
          uctx.font = 'bold 11px monospace';
          uctx.textAlign = 'center';
          uctx.textBaseline = 'middle';
          uctx.fillText(String.fromCharCode(65 + (tx % 16)) + ty, tx * step + step / 2, ty * step + step / 2);
        }
      }
      const tex = new THREE.CanvasTexture(uvCanvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = maxAnisotropy;
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.0 });
    }
    const uvCheckerMaterial = buildUVCheckerMaterial();

    function setLighting(mode) {
      const key = mode === 'studio' ? 'studio_dark' : (ENVS[mode] ? mode : 'studio_dark');
      lightingMode = key;
      const cfg = ENVS[key];
      const isNeutral = key === 'neutral';
      studioGroup.visible = !isNeutral;
      neutralGroup.visible = isNeutral;
      scene.background = new THREE.Color(cfg.bg);
      scene.environment = cfg.env;
      scene.environmentIntensity = cfg.envIntensity;
      renderer.toneMapping = cfg.toneMapping || THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = cfg.exposure;
      keyLight.intensity = cfg.keyIntensity;
      keyLight.color.setHex(cfg.keyColor);
      if (cfg.keyPos) keyLight.position.set(cfg.keyPos[0], cfg.keyPos[1], cfg.keyPos[2]);
      else keyLight.position.set(4.5, 6.8, 5.2);
      fillLight.intensity = cfg.fillIntensity;
      rimLight.intensity = cfg.rimIntensity;
      groundMat.opacity = cfg.shadowOpacity;
      grid.visible = cfg.gridVisible;
      const sel = document.getElementById('env-select');
      if (sel) sel.value = key;
      renderer.render(scene, camera);
    }

    setLighting(params.get('env') || 'studio_dark');

    function fitCamera(viewName = 'perspective') {
      if (!modelRoot) return;
      const fovRad = (camera.fov * Math.PI) / 180;
      const dist = (modelRadius / Math.sin(fovRad / 2)) * 1.15;
      const c = modelCenter;
      const size = modelBox.getSize(new THREE.Vector3());
      const dirs = {
        perspective: new THREE.Vector3(0.76, 0.42, 0.80),
        medium: new THREE.Vector3(0.72, 0.38, 0.82),
        front: new THREE.Vector3(0, 0.05, 1),
        back: new THREE.Vector3(0, 0.05, -1),
        left: new THREE.Vector3(-1, 0.05, 0),
        right: new THREE.Vector3(1, 0.05, 0),
        top: new THREE.Vector3(0, 1, 0.001),
        closeup: new THREE.Vector3(0.56, 0.34, 0.62),
        closeup_2x: new THREE.Vector3(0.58, 0.36, 0.64),
        closeup_4x: new THREE.Vector3(0.52, 0.32, 0.60),
        macro_8x: new THREE.Vector3(0.46, 0.28, 0.56),
      };
      const scaleMap = {
        perspective: 1.0,
        medium: 0.78,
        closeup: 0.56,
        closeup_2x: 0.50,
        closeup_4x: 0.27,
        macro_8x: 0.14,
      };
      const d = (dirs[viewName] || dirs.perspective).clone().normalize();
      const scale = scaleMap[viewName] ?? 1.0;
      const camDist = dist * scale;
      camera.position.copy(c).addScaledVector(d, camDist);
      camera.near = Math.max(0.0005, camDist * 0.002);
      camera.far = Math.max(100, dist * 20);
      camera.updateProjectionMatrix();
      controls.target.copy(c);
      if (viewName === 'closeup' || viewName === 'closeup_2x') {
        controls.target.y = c.y + size.y * 0.10;
      } else if (viewName === 'closeup_4x' || viewName === 'macro_8x') {
        controls.target.y = c.y + size.y * 0.14;
      }
      controls.update();
      renderer.render(scene, camera);
    }

    function applyMaterialState() {
      if (!modelRoot) return;
      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        if (inspectMode === 'clay') {
          clayMaterial.wireframe = wireframeOn;
          obj.material = clayMaterial;
        } else if (inspectMode === 'normals') {
          normalMaterial.wireframe = wireframeOn;
          obj.material = normalMaterial;
        } else if (inspectMode === 'uv_checker') {
          uvCheckerMaterial.wireframe = wireframeOn;
          obj.material = uvCheckerMaterial;
        } else {
          const orig = originalMaterials.get(obj.uuid);
          if (orig) {
            obj.material = orig;
            const mats = Array.isArray(orig) ? orig : [orig];
            for (const m of mats) m.wireframe = wireframeOn;
          }
        }
      });
      renderer.render(scene, camera);
    }

    const loader = new GLTFLoader();
    const modelUrl = params.get('model') || '${modelFile}';
    loader.load(modelUrl, (gltf) => {
      modelRoot = gltf.scene;
      let triCount = 0;
      let meshCount = 0;
      modelRoot.traverse((obj) => {
        if (obj.isMesh) {
          meshCount++;
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'clearcoatNormalMap', 'anisotropyMap', 'sheenColorMap']) {
              if (m[key] && m[key].isTexture) {
                m[key].anisotropy = maxAnisotropy;
                m[key].needsUpdate = true;
              }
            }
          }
          originalMaterials.set(obj.uuid, obj.material);
          const g = obj.geometry;
          triCount += g.index ? Math.floor(g.index.count / 3) : Math.floor(g.attributes.position.count / 3);
        }
      });
      scene.add(modelRoot);

      modelBox.setFromObject(modelRoot);
      modelBox.getCenter(modelCenter);
      const sphere = modelBox.getBoundingSphere(new THREE.Sphere());
      modelRadius = Math.max(0.05, sphere.radius);

      const sz = modelBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(sz.x, sz.y, sz.z, 0.2);
      grid.scale.setScalar(Math.max(0.25, maxDim * 0.35));

      // Calibrate shadow frustum & contact shadow to model dimensions
      const shadowExtent = Math.max(1.2, maxDim * 1.15);
      keyLight.shadow.camera.left = -shadowExtent;
      keyLight.shadow.camera.right = shadowExtent;
      keyLight.shadow.camera.top = shadowExtent;
      keyLight.shadow.camera.bottom = -shadowExtent;
      keyLight.shadow.camera.near = 0.2;
      keyLight.shadow.camera.far = Math.max(25, maxDim * 8);
      keyLight.shadow.camera.updateProjectionMatrix();

      const footprint = Math.max(sz.x, sz.z, 0.22) * 1.48;
      contactPlane.scale.set(footprint, footprint, 1);
      contactPlane.position.set(modelCenter.x, 0.0004, modelCenter.z);

      bboxHelper = new THREE.Box3Helper(modelBox, 0x38bdf8);
      bboxHelper.visible = false;
      scene.add(bboxHelper);

      document.getElementById('stats').textContent =
        \`Meshes: \${meshCount} | Tris: \${triCount.toLocaleString()} | Size: \${sz.x.toFixed(2)}m x \${sz.y.toFixed(2)}m x \${sz.z.toFixed(2)}m\`;

      fitCamera(params.get('view') || 'perspective');
      isReady = true;
      window.__CODE23D_READY__ = true;
    }, undefined, (err) => {
      document.getElementById('stats').textContent = 'Load error: ' + err.message;
      window.__CODE23D_ERROR__ = String(err);
    });

    // UI button bindings
    document.querySelectorAll('#hud button[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#hud button[data-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        fitCamera(btn.dataset.view);
      });
    });
    document.getElementById('env-select').addEventListener('change', (e) => {
      setLighting(e.target.value);
    });
    document.getElementById('btn-wireframe').addEventListener('click', (e) => {
      wireframeOn = !wireframeOn;
      e.target.classList.toggle('active', wireframeOn);
      applyMaterialState();
    });
    function syncModeButtons() {
      document.getElementById('btn-clay')?.classList.toggle('active', inspectMode === 'clay');
      document.getElementById('btn-normals')?.classList.toggle('active', inspectMode === 'normals');
      document.getElementById('btn-uv')?.classList.toggle('active', inspectMode === 'uv_checker');
    }
    document.getElementById('btn-clay').addEventListener('click', () => {
      inspectMode = inspectMode === 'clay' ? 'pbr' : 'clay';
      syncModeButtons();
      applyMaterialState();
    });
    document.getElementById('btn-normals').addEventListener('click', () => {
      inspectMode = inspectMode === 'normals' ? 'pbr' : 'normals';
      syncModeButtons();
      applyMaterialState();
    });
    document.getElementById('btn-uv').addEventListener('click', () => {
      inspectMode = inspectMode === 'uv_checker' ? 'pbr' : 'uv_checker';
      syncModeButtons();
      applyMaterialState();
    });
    document.getElementById('btn-bbox').addEventListener('click', (e) => {
      if (!bboxHelper) return;
      bboxHelper.visible = !bboxHelper.visible;
      e.target.classList.toggle('active', bboxHelper.visible);
      renderer.render(scene, camera);
    });
    document.getElementById('btn-rotate').addEventListener('click', (e) => {
      controls.autoRotate = !controls.autoRotate;
      e.target.classList.toggle('active', controls.autoRotate);
    });
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });

    window.__CODE23D__ = {
      isReady: () => isReady,
      setView: (v) => fitCamera(v),
      setWireframe: (on) => { wireframeOn = !!on; applyMaterialState(); },
      setClay: (on) => { inspectMode = on ? 'clay' : 'pbr'; syncModeButtons(); applyMaterialState(); },
      setInspectMode: (m) => { inspectMode = ['pbr', 'clay', 'normals', 'uv_checker'].includes(m) ? m : 'pbr'; syncModeButtons(); applyMaterialState(); },
      setBBox: (on) => { if (bboxHelper) bboxHelper.visible = !!on; renderer.render(scene, camera); },
      setLighting: (m) => setLighting(m),
      setAutoRotate: (on) => { controls.autoRotate = !!on; },
      renderFrame: () => renderer.render(scene, camera),
    };

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.render(scene, camera);
    });

    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
  </script>
</body>
</html>`;
}

export function writeViewerHTML(outputPath, options = {}) {
  const html = buildViewerHTML(options);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html, 'utf8');
  return outputPath;
}
