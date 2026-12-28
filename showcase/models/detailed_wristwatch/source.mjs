/**
 * Close-Up & Macro Fidelity Luxury Mechanical Wristwatch (code23d v3.1)
 * Uses chordal-deviation tessellation, face-weighted normals, seam-aware cylindrical UVs,
 * Khronos PBR Next (anisotropy, iridescence, transmission), and real horological construction.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_wristwatch';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.0001);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 36, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) {
      g = toolkit.applyCylindricalUVs(g, { scaleU: 1.0, scaleV: 1.0 });
    } else if (!g.attributes.uv) {
      g = toolkit.applyBoxTriplanarUVs(g, { scale: 12.0 });
    }
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  // Materials (Khronos PBR Next + microstructure)
  const brushedSteel = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#cfd5de',
    secondaryHex: '#9ea6b2',
    texSize,
    name: 'case_brushed_steel',
  });
  const polishedSteel = toolkit.createMaterial('chrome', {
    color: 0xe6ebf2,
    metalness: 0.98,
    roughness: 0.08,
    name: 'polished_steel',
  });
  const dialBlue = toolkit.createMaterial('anodized_micro', {
    baseHex: '#122642',
    texSize,
    metalness: 0.45,
    baseRoughness: 0.28,
    name: 'sunburst_dial',
  });
  const subdialMat = toolkit.createMaterial('anodized_micro', {
    baseHex: '#0b192e',
    texSize: Math.min(texSize, 512),
    metalness: 0.55,
    baseRoughness: 0.34,
    name: 'subdial_guilloche',
  });
  const roseGold = toolkit.createMaterial('brushed_brass', {
    baseHex: '#d4a373',
    texSize: Math.min(texSize, 512),
    metalness: 0.96,
    roughness: 0.16,
    name: 'rose_gold_accents',
  });
  const lumeMat = toolkit.createMaterial('emissive_white', {
    color: 0xeefcf5,
    emissive: 0x7ef7c4,
    emissiveIntensity: 0.55,
    name: 'super_luminova',
  });
  const bezelCeramic = toolkit.createMaterial('matte_ceramic', {
    baseHex: '#151b26',
    texSize: Math.min(texSize, 512),
    roughness: 0.14,
    metalness: 0.1,
    name: 'ceramic_bezel_insert',
  });
  const sapphireCrystal = toolkit.createMaterial('iridescent_optical_coating', {
    baseHex: '#eef6ff',
    iridescence: 0.65,
    name: 'ar_sapphire_crystal',
  });

  // Watch assembly rotated gently upright on a low-profile exhibition stand
  const watch = new THREE.Group();
  watch.name = 'watch_assembly';

  const caseR = 0.021; // 42mm case diameter
  const caseH = 0.0115;
  const caseSegs = toolkit.computeChordalSegments(caseR, { maxChordalError: chordErr, minSegments: 64, maxSegments: 160 });

  // 1. Stepped Case Profile (Lathe with multi-segment bevels & caseback chamfer)
  const caseProfile = [
    [0.0, 0.0],
    [0.0172, 0.0],
    [0.0192, 0.0011],
    [0.0205, 0.0024],
    [0.0210, 0.0038],
    [0.0210, 0.0080],
    [0.0203, 0.0092],
    [0.0194, 0.0098],
    [0.0174, 0.0098],
    [0.0174, 0.0056],
    [0.0, 0.0056],
  ];
  const caseGeo = toolkit.createLatheFromProfile(caseProfile, caseSegs);
  watch.add(finishMesh(caseGeo, brushedSteel, { cylindrical: true, crease: 32, name: 'main_case' }));

  // 2. Fluted Coin-Edge Bezel + Ceramic Tachymeter Insert
  const bezelRingGeo = new THREE.TorusGeometry(0.0192, 0.00145, 24, caseSegs);
  bezelRingGeo.rotateX(Math.PI / 2);
  const bezelMesh = finishMesh(bezelRingGeo, polishedSteel, { crease: 45, name: 'bezel_ring' });
  bezelMesh.position.y = 0.0097;
  watch.add(bezelMesh);

  // 72 machined coin-edge flutes around bezel perimeter
  const fluteCount = 72;
  const microRadSegs = toolkit.computeMacroRadialSegments(0.00038);
  const macroBevelSegs = toolkit.computeMacroBevelSegments();
  const fluteGeo = new THREE.CylinderGeometry(0.00038, 0.00038, 0.0021, microRadSegs);
  for (let i = 0; i < fluteCount; i++) {
    const a = (i / fluteCount) * Math.PI * 2;
    const f = new THREE.Mesh(fluteGeo, polishedSteel);
    f.position.set(Math.cos(a) * 0.02055, 0.0096, Math.sin(a) * 0.02055);
    watch.add(f);
  }

  // Ceramic bezel insert ring
  const insertProfile = [
    [0.0168, 0.0096],
    [0.0196, 0.0096],
    [0.0194, 0.0108],
    [0.0170, 0.0108],
    [0.0168, 0.0096],
  ];
  const insertGeo = toolkit.createLatheFromProfile(insertProfile, caseSegs);
  watch.add(finishMesh(insertGeo, bezelCeramic, { cylindrical: true, crease: 28, name: 'ceramic_insert' }));

  // Bezel 12-o'clock lume pip & 12 engraved bezel markers
  const pipGeo = new THREE.SphereGeometry(0.00065, microRadSegs, 18);
  const pip = new THREE.Mesh(pipGeo, lumeMat);
  pip.position.set(0, 0.01085, -0.0182);
  watch.add(pip);

  const bTickGeo = new THREE.BoxGeometry(0.00045, 0.00025, 0.0015);
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(bTickGeo, roseGold);
    tick.position.set(Math.sin(a) * 0.0182, 0.01085, -Math.cos(a) * 0.0182);
    tick.rotation.y = -a;
    watch.add(tick);
  }

  // 3. Recessed Multi-Layer Dial + Angled Rehaut Chapter Ring
  const dialSegs = toolkit.computeChordalSegments(0.017, { maxChordalError: chordErr, minSegments: 64, maxSegments: 128 });
  const dialGeo = new THREE.CylinderGeometry(0.0171, 0.0171, 0.0008, dialSegs);
  const dialMesh = finishMesh(dialGeo, dialBlue, { crease: 35, name: 'main_dial' });
  dialMesh.position.y = 0.0064;
  watch.add(dialMesh);

  // Angled inner rehaut ring
  const rehautProfile = [
    [0.0160, 0.0068],
    [0.0172, 0.0068],
    [0.0172, 0.0097],
    [0.0166, 0.0097],
    [0.0160, 0.0068],
  ];
  watch.add(finishMesh(toolkit.createLatheFromProfile(rehautProfile, dialSegs), brushedSteel, { cylindrical: true, crease: 30, name: 'rehaut_ring' }));

  // 60 minute track markers + 12 faceted applied indices with lume
  const minTickGeo = new THREE.BoxGeometry(0.00018, 0.00018, 0.00085);
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i / 60) * Math.PI * 2;
    const mt = new THREE.Mesh(minTickGeo, polishedSteel);
    mt.position.set(Math.sin(a) * 0.0154, 0.0069, -Math.cos(a) * 0.0154);
    mt.rotation.y = -a;
    watch.add(mt);
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isDouble = i === 0;
    const offsets = isDouble ? [-0.00065, 0.00065] : [0];
    for (const off of offsets) {
      const idxFrame = new THREE.Mesh(new THREE.BoxGeometry(0.00095, 0.00055, 0.0028), roseGold);
      const idxLume = new THREE.Mesh(new THREE.BoxGeometry(0.00052, 0.00062, 0.0021), lumeMat);
      const g = new THREE.Group();
      g.add(idxFrame, idxLume);
      const rIdx = 0.0138;
      g.position.set(Math.sin(a) * rIdx + Math.cos(a) * off, 0.00705, -Math.cos(a) * rIdx + Math.sin(a) * off);
      g.rotation.y = -a;
      watch.add(g);
    }
  }

  // 3 Recessed Chronograph Sub-Dials (3, 6, 9 o'clock) with beveled gold chapter rings & hands
  const subPositions = [
    [0.0072, 0.0],
    [0.0, 0.0072],
    [-0.0072, 0.0],
  ];
  const subSegs = toolkit.computeChordalSegments(0.0039, { maxChordalError: chordErr, minSegments: 36, maxSegments: 72 });
  for (let si = 0; si < subPositions.length; si++) {
    const [sx, sz] = subPositions[si];
    const subDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.0003, subSegs), subdialMat);
    subDisk.position.set(sx, 0.00685, sz);
    watch.add(subDisk);
    const subRing = new THREE.Mesh(new THREE.TorusGeometry(0.00385, 0.00022, microRadSegs, subSegs), roseGold);
    subRing.rotation.x = Math.PI / 2;
    subRing.position.set(sx, 0.00705, sz);
    watch.add(subRing);
    const subHand = new THREE.Mesh(new THREE.BoxGeometry(0.00022, 0.00018, 0.0028), roseGold);
    subHand.position.set(sx, 0.00725, sz);
    subHand.rotation.y = si * 1.15 + 0.4;
    watch.add(subHand);
  }

  // Faceted Dauphine Hour & Minute Hands + Sweep Seconds Hand + Pinion Cap
  const makeHand = (len, width, yPos, angle, mat) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -len * 0.18);
    shape.lineTo(width * 0.5, 0);
    shape.lineTo(0, len);
    shape.lineTo(-width * 0.5, 0);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.00028, bevelEnabled: true, bevelThickness: 0.0001, bevelSize: 0.0001, bevelSegments: macroBevelSegs });
    g.rotateX(-Math.PI / 2);
    const mesh = finishMesh(g, mat, { crease: 25 });
    mesh.position.y = yPos;
    mesh.rotation.y = angle;
    return mesh;
  };
  watch.add(makeHand(0.0098, 0.0017, 0.00745, -0.85, roseGold)); // ~10 o'clock
  watch.add(makeHand(0.0138, 0.0013, 0.00795, 0.55, roseGold));  // ~10 past
  const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.00018, 0.00016, 0.0172), polishedSteel);
  secHand.position.set(0, 0.0084, -0.0022);
  secHand.rotation.y = -2.35;
  watch.add(secHand);
  const pinion = new THREE.Mesh(new THREE.CylinderGeometry(0.00105, 0.00115, 0.0015, 24), roseGold);
  pinion.position.y = 0.0078;
  watch.add(pinion);

  // 4. Domed Anti-Reflective Sapphire Crystal (physical thickness)
  const crystalProfile = [
    [0.0, 0.0114],
    [0.006, 0.01132],
    [0.012, 0.01105],
    [0.0168, 0.01055],
    [0.0168, 0.00995],
    [0.012, 0.01045],
    [0.006, 0.01072],
    [0.0, 0.0108],
  ];
  watch.add(finishMesh(toolkit.createLatheFromProfile(crystalProfile, caseSegs), sapphireCrystal, { crease: 60, name: 'sapphire_crystal' }));

  // 5. Machined Crown with 24 Flutes, Crown Guards & Twin Chronograph Pushers
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0.0226, 0.0056, 0);
  const crownCore = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0034, 36), polishedSteel);
  crownCore.rotation.z = Math.PI / 2;
  crownGroup.add(crownCore);
  const crownFluteGeo = new THREE.CylinderGeometry(0.00028, 0.00028, 0.0031, microRadSegs);
  crownFluteGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const fl = new THREE.Mesh(crownFluteGeo, roseGold);
    fl.position.set(0, Math.cos(a) * 0.00325, Math.sin(a) * 0.00325);
    crownGroup.add(fl);
  }
  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0030, 0.0006, 36), roseGold);
  crownCap.rotation.z = Math.PI / 2;
  crownCap.position.x = 0.0019;
  crownGroup.add(crownCap);
  watch.add(crownGroup);

  // Crown guards & twin chronograph pushers (2 o'clock & 4 o'clock)
  for (const sgn of [-1, 1]) {
    const guard = finishMesh(toolkit.createRoundedBox(0.0048, 0.0046, 0.0034, 0.0008, macroBevelSegs), brushedSteel, { crease: 35 });
    guard.position.set(0.0205, 0.0056, sgn * 0.0052);
    watch.add(guard);

    const pAngle = sgn * 0.52;
    const pusher = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0015, 0.0032, 24), brushedSteel);
    tube.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0021, 0.0020, 0.0018, 28), polishedSteel);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = 0.0022;
    pusher.add(tube, cap);
    pusher.position.set(Math.cos(pAngle) * 0.0216, 0.0056, Math.sin(pAngle) * 0.0216);
    pusher.rotation.y = -pAngle;
    watch.add(pusher);
  }

  // 6. Sculpted Curved Lugs + Articulated 3-Link Chamfered Bracelet Forming Full Loop
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const lug = finishMesh(toolkit.createRoundedBox(0.0046, 0.0068, 0.0115, 0.0011, macroBevelSegs), brushedSteel, { crease: 34 });
      lug.position.set(sx * 0.0124, 0.0045, sz * 0.0212);
      lug.rotation.x = sz * 0.22;
      lug.rotation.y = -sx * sz * 0.14;
      watch.add(lug);
    }
  }

  // Full oval bracelet loop with articulated chamfered outer & polished center links
  const linkCount = 16;
  const rxLoop = 0.0285;
  const rzLoop = 0.0345;
  for (let i = 0; i < linkCount; i++) {
    const t = (i / linkCount) * Math.PI * 2;
    const yPos = Math.cos(t) * rxLoop - rxLoop + 0.002;
    const zPos = Math.sin(t) * rzLoop;
    // Skip top gap occupied by watch case
    if (yPos > -0.002 && Math.abs(zPos) < 0.022) continue;

    const linkGroup = new THREE.Group();
    const linkLen = 0.0098;
    const linkThick = 0.0034;
    const outerW = 0.0058;
    const centerW = 0.0074;

    const leftL = finishMesh(toolkit.createRoundedBox(outerW, linkThick, linkLen, 0.0007, macroBevelSegs), brushedSteel, { crease: 35 });
    leftL.position.x = -0.0068;
    const rightL = finishMesh(toolkit.createRoundedBox(outerW, linkThick, linkLen, 0.0007, macroBevelSegs), brushedSteel, { crease: 35 });
    rightL.position.x = 0.0068;
    const midL = finishMesh(toolkit.createRoundedBox(centerW, linkThick * 1.04, linkLen * 0.96, 0.0007, macroBevelSegs), polishedSteel, { crease: 35 });
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.00055, 0.00055, 0.0202, microRadSegs), roseGold);
    pin.rotation.z = Math.PI / 2;

    linkGroup.add(leftL, rightL, midL, pin);
    linkGroup.position.set(0, yPos, zPos);
    const dy = -Math.sin(t) * rxLoop;
    const dz = Math.cos(t) * rzLoop;
    linkGroup.rotation.x = Math.atan2(-dy, dz);
    watch.add(linkGroup);
  }

  // Display orientation: tilt watch face toward hero 3/4 camera
  watch.rotation.x = 0.72;
  watch.rotation.y = -0.22;
  root.add(watch);
  toolkit.groundObject(root, 0);

  return { scene: root };
}
