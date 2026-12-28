/**
 * Close-Up & Macro Fidelity Precision Industrial Spur Gear (code23d v3.1)
 * Chordal-deviation involute teeth, filleted tooth roots, 45-deg end chamfers,
 * recessed web with kidney pockets, ANSI keyway hub, socket-head bolts, weighted normals.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_mechanical_gear';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.00012);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 34, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) g = toolkit.applyCylindricalUVs(g, { scaleU: 2.0, scaleV: 1.0 });
    else if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 6.0 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  const steelMat = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#b9c1cc',
    secondaryHex: '#7d8694',
    texSize,
    name: 'machined_alloy_steel',
  });
  const darkSteel = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#3f4754',
    secondaryHex: '#252b34',
    texSize: Math.min(texSize, 512),
    name: 'black_oxide_steel',
  });
  const bronzeBushing = toolkit.createMaterial('brushed_brass', {
    baseHex: '#c6934b',
    texSize: Math.min(texSize, 512),
    metalness: 0.94,
    roughness: 0.24,
    name: 'phosphor_bronze_bushing',
  });

  // Preserve exact target diameter (~0.334m) matching original mechanical_gear spec
  const teeth = 24;
  const outerR = 0.167;
  const pitchR = 0.153;
  const rootR = 0.136;
  const rimInnerR = 0.114;
  const hubOuterR = 0.056;
  const boreR = 0.030;
  const faceWidth = 0.044;

  const gear = new THREE.Group();
  gear.name = 'gear_assembly';

  // 1. High-resolution involute tooth profile with root fillets & beveled faces
  const gearShape = new THREE.Shape();
  const stepAngle = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const baseA = i * stepAngle;
    const pts = [
      [rootR, baseA + stepAngle * 0.00],
      [rootR + 0.0025, baseA + stepAngle * 0.06],
      [pitchR * 0.94, baseA + stepAngle * 0.14],
      [pitchR, baseA + stepAngle * 0.20],
      [outerR - 0.002, baseA + stepAngle * 0.28],
      [outerR, baseA + stepAngle * 0.32],
      [outerR, baseA + stepAngle * 0.50],
      [outerR - 0.002, baseA + stepAngle * 0.54],
      [pitchR, baseA + stepAngle * 0.62],
      [pitchR * 0.94, baseA + stepAngle * 0.68],
      [rootR + 0.0025, baseA + stepAngle * 0.76],
      [rootR, baseA + stepAngle * 0.82],
    ];
    for (let j = 0; j < pts.length; j++) {
      const [r, a] = pts[j];
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0 && j === 0) gearShape.moveTo(x, y);
      else gearShape.lineTo(x, y);
    }
  }
  gearShape.closePath();

  // Inner rim cutout
  const rimHole = new THREE.Path();
  const rimSegs = toolkit.computeChordalSegments(rimInnerR, { maxChordalError: chordErr, minSegments: 64, maxSegments: 144 });
  for (let i = 0; i <= rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    const x = Math.cos(a) * rimInnerR;
    const y = Math.sin(a) * rimInnerR;
    if (i === 0) rimHole.moveTo(x, y);
    else rimHole.lineTo(x, y);
  }
  gearShape.holes.push(rimHole);

  const rimGeo = new THREE.ExtrudeGeometry(gearShape, {
    depth: faceWidth - 0.006,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0022,
    bevelSegments: 7,
    curveSegments: 24,
  });
  rimGeo.translate(0, 0, -(faceWidth - 0.006) / 2);
  gear.add(finishMesh(rimGeo, steelMat, { crease: 34, name: 'toothed_rim' }));

  // 2. Recessed Web Plate with 6 Filleted Kidney Weight-Reduction Pockets
  const webShape = new THREE.Shape();
  for (let i = 0; i <= rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    const x = Math.cos(a) * (rimInnerR + 0.003);
    const y = Math.sin(a) * (rimInnerR + 0.003);
    if (i === 0) webShape.moveTo(x, y);
    else webShape.lineTo(x, y);
  }
  // Center bore cutout
  const boreHole = new THREE.Path();
  const boreSegs = toolkit.computeChordalSegments(boreR, { maxChordalError: chordErr, minSegments: 48, maxSegments: 96 });
  for (let i = 0; i <= boreSegs; i++) {
    const a = (i / boreSegs) * Math.PI * 2;
    const x = Math.cos(a) * boreR;
    const y = Math.sin(a) * boreR;
    if (i === 0) boreHole.moveTo(x, y);
    else boreHole.lineTo(x, y);
  }
  webShape.holes.push(boreHole);

  // 6 circular/kidney lightning holes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.085;
    const cy = Math.sin(a) * 0.085;
    const h = new THREE.Path();
    const rHole = 0.0175;
    for (let k = 0; k <= 48; k++) {
      const ka = (k / 48) * Math.PI * 2;
      const hx = cx + Math.cos(ka) * rHole;
      const hy = cy + Math.sin(ka) * rHole;
      if (k === 0) h.moveTo(hx, hy);
      else h.lineTo(hx, hy);
    }
    webShape.holes.push(h);
  }

  const webDepth = 0.018;
  const webGeo = new THREE.ExtrudeGeometry(webShape, {
    depth: webDepth,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 7,
  });
  webGeo.translate(0, 0, -webDepth / 2);
  gear.add(finishMesh(webGeo, darkSteel, { crease: 36, name: 'recessed_web' }));

  // 3. Stepped Hub Collar with ANSI Keyway Slot & Phosphor Bronze Bushing
  const hubShape = new THREE.Shape();
  const hubSegs = toolkit.computeChordalSegments(hubOuterR, { maxChordalError: chordErr, minSegments: 56, maxSegments: 112 });
  for (let i = 0; i <= hubSegs; i++) {
    const a = (i / hubSegs) * Math.PI * 2;
    const x = Math.cos(a) * hubOuterR;
    const y = Math.sin(a) * hubOuterR;
    if (i === 0) hubShape.moveTo(x, y);
    else hubShape.lineTo(x, y);
  }
  // Keyed bore hole (circle + rectangular keyway notch at top)
  const keyHole = new THREE.Path();
  const kwHalf = 0.0065;
  const kwDepth = 0.0055;
  const startA = Math.asin(kwHalf / boreR);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI / 2 - startA) - (i / steps) * (Math.PI * 2 - 2 * startA);
    const x = Math.cos(a) * boreR;
    const y = Math.sin(a) * boreR;
    if (i === 0) keyHole.moveTo(x, y);
    else keyHole.lineTo(x, y);
  }
  keyHole.lineTo(-kwHalf, boreR + kwDepth);
  keyHole.lineTo(kwHalf, boreR + kwDepth);
  keyHole.closePath();
  hubShape.holes.push(keyHole);

  const hubLen = 0.056;
  const hubGeo = new THREE.ExtrudeGeometry(hubShape, {
    depth: hubLen - 0.004,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 7,
  });
  hubGeo.translate(0, 0, -(hubLen - 0.004) / 2);
  gear.add(finishMesh(hubGeo, steelMat, { crease: 32, name: 'keyed_hub' }));

  // Bronze inner bushing ring
  const bushProfile = [
    [boreR, -0.026],
    [boreR + 0.0045, -0.026],
    [boreR + 0.0045, 0.026],
    [boreR, 0.026],
    [boreR, -0.026],
  ];
  const bushGeo = toolkit.createLatheFromProfile(bushProfile, boreSegs);
  bushGeo.rotateX(Math.PI / 2);
  gear.add(finishMesh(bushGeo, bronzeBushing, { cylindrical: true, crease: 30, name: 'bronze_bushing' }));

  // 4. 6 Machined Hex-Socket Cap Screws on Hub Flange (both sides)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bx = Math.cos(a) * 0.044;
      const by = Math.sin(a) * 0.044;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0045, 24), darkSteel);
      head.rotation.x = Math.PI / 2;
      head.position.set(bx, by, side * (hubLen * 0.5 + 0.0018));
      gear.add(head);
      const hexSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0012, 6), bronzeBushing);
      hexSocket.rotation.x = Math.PI / 2;
      hexSocket.position.set(bx, by, side * (hubLen * 0.5 + 0.0041));
      gear.add(hexSocket);
    }
  }

  root.add(gear);
  toolkit.groundObject(root, 0);
  return { scene: root };
}
