/**
 * Close-Up & Macro Fidelity Flagship Titanium Smartphone (code23d v3.1)
 * Chordal-tessellated brushed titanium chassis, recessed OLED panel with wall thickness
 * and shadow gap, multi-element optical camera plateau with AR iridescence, USB-C & speaker grille.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_smartphone';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.00008);

  const finishMesh = (geo, mat, { crease = 36, name = '' } = {}) => {
    let g = geo;
    if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 14.0 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  const titanium = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#9fa3a9',
    secondaryHex: '#7d8187',
    texSize,
    name: 'grade5_titanium',
  });
  const backGlass = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#252830',
    secondaryHex: '#1b1d24',
    texSize,
    name: 'matte_etched_glass',
  });
  const oledBlack = toolkit.createMaterial('polished_plastic', {
    color: 0x06080d,
    roughness: 0.04,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    name: 'oled_display_glass',
  });
  const arLens = toolkit.createMaterial('iridescent_optical_coating', {
    baseHex: '#cfe4ff',
    iridescence: 0.85,
    name: 'camera_ar_glass',
  });
  const antennaBand = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#6a6e75',
    texSize: 256,
    name: 'antenna_dielectric',
  });
  const goldPin = toolkit.createMaterial('brushed_brass', {
    baseHex: '#d4af37',
    texSize: 256,
    name: 'usbc_gold_contacts',
  });
  const flashDiffuser = toolkit.createMaterial('emissive_white', {
    color: 0xfff8e7,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.35,
    name: 'truetone_flash',
  });

  const phone = new THREE.Group();
  const W = 0.0767;
  const H = 0.1599;
  const D = 0.00825;
  const cornerR = 0.0115;

  // Helper for chordal-accurate rounded rectangle shape
  const makeRoundedRect = (w, h, r) => {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hh = h / 2;
    const cSegs = toolkit.computeChordalSegments(r, { arcAngle: Math.PI / 2, maxChordalError: chordErr, minSegments: 12, maxSegments: 32 });
    s.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false);
    s.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false);
    s.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
    s.absarc(hw - r, -hh + r, r, Math.PI * 1.5, Math.PI * 2, false);
    s.closePath();
    return { shape: s, curveSegments: cSegs };
  };

  const macroBevelSegs = toolkit.computeMacroBevelSegments();
  const microRadSegs = toolkit.computeMacroRadialSegments(0.002);

  // 1. Machined Grade-5 Titanium Midframe with multi-segment contoured edge bevels
  const { shape: frameShape, curveSegments: fSegs } = makeRoundedRect(W, H, cornerR);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: D - 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.0011,
    bevelSize: 0.0010,
    bevelSegments: macroBevelSegs,
    curveSegments: fSegs,
  });
  frameGeo.translate(0, 0, -(D - 0.0022) / 2);
  phone.add(finishMesh(frameGeo, titanium, { crease: 38, name: 'titanium_frame' }));

  // 2. Front Recessed OLED Display Panel + Dynamic Island Cutout + Speaker Slit
  const { shape: screenShape, curveSegments: sSegs } = makeRoundedRect(W - 0.0032, H - 0.0032, cornerR - 0.0016);
  const screenGeo = new THREE.ExtrudeGeometry(screenShape, {
    depth: 0.0005,
    bevelEnabled: true,
    bevelThickness: 0.00025,
    bevelSize: 0.00025,
    bevelSegments: macroBevelSegs,
    curveSegments: sSegs,
  });
  const screenMesh = finishMesh(screenGeo, oledBlack, { crease: 40, name: 'front_oled_glass' });
  screenMesh.position.z = D * 0.5 - 0.00025;
  phone.add(screenMesh);

  // Dynamic Island pill (bake non-uniform Z-scale before normal computation to guarantee unit normals)
  const islandGeo = new THREE.CapsuleGeometry(0.0021, 0.0115, 14, microRadSegs);
  islandGeo.rotateZ(Math.PI / 2);
  toolkit.bakeNonUniformScale(islandGeo, 1, 1, 0.15, { creaseAngleDeg: 40 });
  const island = finishMesh(islandGeo, backGlass, { crease: 40, name: 'dynamic_island' });
  island.position.set(0, H * 0.5 - 0.0095, D * 0.5 + 0.00035);
  phone.add(island);

  const earSlit = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.0007, 0.0004), backGlass);
  earSlit.position.set(0, H * 0.5 - 0.0024, D * 0.5 + 0.0003);
  phone.add(earSlit);

  // 3. Textured Matte Back Glass Panel
  const { shape: backShape } = makeRoundedRect(W - 0.0026, H - 0.0026, cornerR - 0.0012);
  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.0005,
    bevelEnabled: true,
    bevelThickness: 0.00025,
    bevelSize: 0.00025,
    bevelSegments: macroBevelSegs,
    curveSegments: sSegs,
  });
  const backMesh = finishMesh(backGeo, backGlass, { crease: 40, name: 'back_etched_glass' });
  backMesh.position.z = -D * 0.5 - 0.00025;
  phone.add(backMesh);

  // 4. Precision Triple-Camera Plateau + Multi-Element Lenses + AR Coating + LiDAR + Flash
  const { shape: platShape, curveSegments: pSegs } = makeRoundedRect(0.0365, 0.0385, 0.0085);
  const platGeo = new THREE.ExtrudeGeometry(platShape, {
    depth: 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.00055,
    bevelSize: 0.00055,
    bevelSegments: macroBevelSegs,
    curveSegments: pSegs,
  });
  const plateau = finishMesh(platGeo, backGlass, { crease: 38, name: 'camera_plateau' });
  plateau.position.set(0.0155, H * 0.5 - 0.0245, -D * 0.5 - 0.0024);
  phone.add(plateau);

  const lensCenters = [
    [0.0235, H * 0.5 - 0.0155],
    [0.0235, H * 0.5 - 0.0335],
    [0.0075, H * 0.5 - 0.0245],
  ];
  const lensSegs = toolkit.computeChordalSegments(0.0076, { maxChordalError: chordErr, minSegments: 40, maxSegments: 80 });
  for (const [lx, ly] of lensCenters) {
    // Stepped machined titanium bezel ring
    const ringProfile = [
      [0.0061, 0.0],
      [0.0076, 0.0],
      [0.0076, 0.0021],
      [0.0071, 0.0025],
      [0.0063, 0.0025],
      [0.0061, 0.0021],
      [0.0061, 0.0],
    ];
    const rGeo = toolkit.createLatheFromProfile(ringProfile, lensSegs);
    rGeo.rotateX(-Math.PI / 2);
    const ring = finishMesh(rGeo, titanium, { crease: 32 });
    ring.position.set(lx, ly, -D * 0.5 - 0.0024);
    phone.add(ring);

    // Dark recessed optical barrel + inner aperture ring
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0060, 0.0046, 0.0022, lensSegs), oledBlack);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(lx, ly, -D * 0.5 - 0.0033);
    phone.add(barrel);

    const innerAperture = new THREE.Mesh(new THREE.TorusGeometry(0.0032, 0.00035, microRadSegs, 36), titanium);
    innerAperture.position.set(lx, ly, -D * 0.5 - 0.0038);
    phone.add(innerAperture);

    // Outer AR-coated sapphire cover glass
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.00035, lensSegs), arLens);
    cover.rotation.x = Math.PI / 2;
    cover.position.set(lx, ly, -D * 0.5 - 0.0047);
    phone.add(cover);
  }

  // Flash diffuser & LiDAR scanner
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0030, 0.0005, 28), flashDiffuser);
  flash.rotation.x = Math.PI / 2;
  flash.position.set(0.0075, H * 0.5 - 0.0135, -D * 0.5 - 0.0026);
  phone.add(flash);

  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0030, 0.0005, 28), oledBlack);
  lidar.rotation.x = Math.PI / 2;
  lidar.position.set(0.0075, H * 0.5 - 0.0355, -D * 0.5 - 0.0026);
  phone.add(lidar);

  // 5. Machined Side Buttons (Power, Volume Up/Down, Action) + Antenna Break Bands
  const addSideButton = (x, y, h) => {
    const btn = finishMesh(toolkit.createRoundedBox(0.0016, h, 0.0028, 0.0005, macroBevelSegs), titanium, { crease: 35 });
    btn.position.set(x, y, 0);
    phone.add(btn);
  };
  addSideButton(W * 0.5 + 0.0006, 0.022, 0.021);   // Power
  addSideButton(-W * 0.5 - 0.0006, 0.042, 0.0085); // Action
  addSideButton(-W * 0.5 - 0.0006, 0.025, 0.0135); // Vol+
  addSideButton(-W * 0.5 - 0.0006, 0.008, 0.0135); // Vol-

  for (const sy of [-0.062, 0.062]) {
    for (const sx of [-1, 1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0016, D + 0.0001), antennaBand);
      band.position.set(sx * (W * 0.5 - 0.0002), sy, 0);
      phone.add(band);
    }
  }

  // 6. Recessed USB-C Port with Center Tongue & Bottom Speaker Grille Holes
  const usbcOuter = new THREE.Mesh(new THREE.CapsuleGeometry(0.00135, 0.0062, 14, microRadSegs), oledBlack);
  usbcOuter.rotation.z = Math.PI / 2;
  usbcOuter.position.set(0, -H * 0.5 + 0.0002, 0);
  phone.add(usbcOuter);
  const usbcTongue = new THREE.Mesh(new THREE.BoxGeometry(0.0064, 0.0008, 0.0005), goldPin);
  usbcTongue.position.set(0, -H * 0.5 + 0.0004, 0);
  phone.add(usbcTongue);

  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.00055, 0.00055, 0.0008, microRadSegs), oledBlack);
    hole.position.set(0.011 + i * 0.0022, -H * 0.5 + 0.0002, 0);
    phone.add(hole);
  }

  // Tilt slightly backward at elegant presentation angle
  phone.rotation.x = -0.14;
  phone.rotation.y = 0.25;
  root.add(phone);
  toolkit.groundObject(root, 0);
  return { scene: root };
}
