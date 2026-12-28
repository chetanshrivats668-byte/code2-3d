/**
 * Swiss Tourbillon Chronograph — code23d v3.0 EXTREME Fidelity Reference Asset
 * Exercises:
 * - QEF Dual Contouring (sharp chamfered titanium case + recessed dial cavity + blended curved lugs)
 * - Rational NURBS Surface (weighted domed optical sapphire crystal with physical thickness)
 * - Precision Involute Gears (skeletonized meshing tourbillon & mainspring gear train)
 * - Procedural Sculpting (sculptCreasePath stitch grooves on curved leather strap)
 * - 2K Layered PBR Materials (brushed titanium wear, aged patina brass, micro-perforated leather, sapphire)
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'SwissTourbillonChronograph';

  const q = toolkit.quality || toolkit.getQualityProfile('EXTREME');
  const texSize = Math.min(2048, q.textureSize || 1024);
  const dcRes = q.name === 'EXTREME' ? 48 : 36;

  // --- Materials (60-30-10 luxury horology palette: brushed titanium, obsidian dial/leather, warm brass/ruby) ---
  const matCase = toolkit.createLayeredPBRMaterial({
    baseHex: '#b4bcc8',
    wearHex: '#dde3ec',
    cavityHex: '#464d59',
    baseRoughness: 0.22,
    cavityRoughness: 0.62,
    baseMetalness: 0.96,
    cavityMetalness: 0.65,
    pattern: 'brushed_wear',
    size: texSize,
    name: 'titanium_case',
  });
  const matBezel = toolkit.createMaterial('anisotropic_metal', {
    color: 0xd6dce6,
    metalness: 0.97,
    baseRoughness: 0.16,
    texSize: Math.min(1024, texSize),
    name: 'polished_bezel',
  });
  const matBrass = toolkit.createMaterial('aged_patina_brass', {
    baseHex: '#d4aa52',
    wearHex: '#f0ce7c',
    cavityHex: '#5c461f',
    texSize: Math.min(1024, texSize),
    name: 'horology_brass',
  });
  const matKnurl = toolkit.createMaterial('knurled_metal', {
    color: 0xd0d6df,
    texSize: Math.min(512, texSize),
    density: 44,
    name: 'knurled_crown',
  });
  const matDial = toolkit.createMaterial('forged_carbon', {
    texSize: Math.min(1024, texSize),
    name: 'skeleton_dial_plate',
  });
  const matStrap = toolkit.createMaterial('micro_perforated_leather', {
    baseHex: '#251e1a',
    wearHex: '#3a2f28',
    cavityHex: '#0e0b09',
    texSize: Math.min(1024, texSize),
    name: 'perforated_leather_strap',
  });
  const matSapphire = toolkit.createMaterial('optical_sapphire_glass', { name: 'domed_sapphire' });
  const matRuby = new THREE.MeshPhysicalMaterial({
    color: 0xc81446,
    metalness: 0.0,
    roughness: 0.08,
    transmission: 0.65,
    ior: 1.77,
    clearcoat: 1.0,
    name: 'synthetic_ruby_jewel',
  });
  const matBluedSteel = new THREE.MeshStandardMaterial({
    color: 0x1d4b96,
    metalness: 0.94,
    roughness: 0.16,
    name: 'thermally_blued_steel',
  });

  // Display watch holder assembly tilted at an elegant 32 deg presentation angle
  const watchGroup = new THREE.Group();
  watchGroup.position.set(0, 0.056, 0);
  watchGroup.rotation.x = 0.52;
  root.add(watchGroup);

  // 1. PRIMARY: QEF Dual Contouring Titanium Case + Blended Lugs + Recessed Dial Cavity
  const caseGeo = toolkit.extractDualContouring(
    (x, y, z) => {
      const barrel = toolkit.sdRoundedCylinder(x, y, z, 0.022, 0.0058, 0.0014);
      // Four integrated curved lugs
      const ax = Math.abs(x) - 0.0115;
      const az = Math.abs(z) - 0.0225;
      const lug = toolkit.sdRoundBox(ax, y + 0.0018, az, 0.0032, 0.0028, 0.0068, 0.001);
      const body = toolkit.opSmoothUnion(barrel, lug, 0.0024);
      // Recessed movement well
      const dialWell = toolkit.sdCylinder(x, y - 0.0032, z, 0.0182, 0.0042);
      return toolkit.opSmoothSubtract(dialWell, body, 0.0005);
    },
    { min: [-0.026, -0.009, -0.032], max: [0.026, 0.009, 0.032] },
    dcRes,
    { qefRegularization: 0.018, uvScale: 14.0 }
  );
  const caseMesh = new THREE.Mesh(caseGeo, matCase);
  watchGroup.add(caseMesh);

  // 2. SECONDARY: Chamfered Stepped Tachymeter Bezel Ring + 8 Bezel Screws
  const bezelProfile = [
    [0.0182, 0.0034], [0.0222, 0.0034], [0.0220, 0.0054],
    [0.0204, 0.0068], [0.0182, 0.0064], [0.0182, 0.0034],
  ];
  const bezelGeo = toolkit.createLathe(bezelProfile, 64);
  watchGroup.add(new THREE.Mesh(bezelGeo, matBezel));

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0008, 12), matBluedSteel);
    screw.position.set(Math.cos(a) * 0.0201, 0.0065, Math.sin(a) * 0.0201);
    watchGroup.add(screw);
  }

  // Skeleton forged-carbon dial baseplate + chapter ring + 12 applied baton indices
  const dialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0180, 0.0180, 0.0012, 48), matDial);
  dialBase.position.y = 0.0002;
  watchGroup.add(dialBase);

  const chapterRing = new THREE.Mesh(new THREE.TorusGeometry(0.0168, 0.00075, 14, 64), matBezel);
  chapterRing.rotation.x = Math.PI / 2;
  chapterRing.position.y = 0.0026;
  watchGroup.add(chapterRing);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const idxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(isCardinal ? 0.0014 : 0.0008, 0.0009, isCardinal ? 0.0032 : 0.0022),
      matBrass
    );
    idxMesh.position.set(Math.sin(a) * 0.0146, 0.0025, -Math.cos(a) * 0.0146);
    idxMesh.rotation.y = -a;
    watchGroup.add(idxMesh);
  }

  // 3. TERTIARY: Skeletonized Meshing Involute Gear Train + Tourbillon Cage + Ruby Jewels
  const gearMain = toolkit.createInvoluteGear({
    teeth: 22, moduleSize: 0.00058, thickness: 0.0010, boreRadius: 0.0014, bevel: 0.00015, spokes: 5,
  });
  const mGearMain = new THREE.Mesh(gearMain.geometry, matBrass);
  mGearMain.rotation.x = Math.PI / 2;
  mGearMain.position.set(-0.0042, 0.0018, -0.0026);
  watchGroup.add(mGearMain);

  const gearEscape = toolkit.createInvoluteGear({
    teeth: 14, moduleSize: 0.00058, thickness: 0.0011, boreRadius: 0.0011, bevel: 0.00012, spokes: 4,
  });
  const mGearEscape = new THREE.Mesh(gearEscape.geometry, matBezel);
  mGearEscape.rotation.x = Math.PI / 2;
  mGearEscape.position.set(0.0056, 0.0020, 0.0004);
  watchGroup.add(mGearEscape);

  // 6-o'clock Tourbillon Cage + Balance Wheel + Bridge + Ruby Jewels
  const tourbGroup = new THREE.Group();
  tourbGroup.position.set(0, 0.0024, 0.0076);
  const balanceRim = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.00045, 12, 36), matBrass);
  balanceRim.rotation.x = Math.PI / 2;
  tourbGroup.add(balanceRim);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.0088, 0.00035, 0.00045), matBezel);
    spoke.rotation.y = (s / 3) * Math.PI;
    tourbGroup.add(spoke);
  }
  const rubyCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0008, 16), matRuby);
  rubyCenter.position.y = 0.0004;
  tourbGroup.add(rubyCenter);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.0135, 0.0006, 0.0016), matBezel);
  bridge.position.y = 0.0009;
  tourbGroup.add(bridge);
  watchGroup.add(tourbGroup);

  // Additional jewel bearings on movement plate
  for (const [jx, jz] of [[-0.0042, -0.0026], [0.0056, 0.0004], [-0.0068, 0.0042]]) {
    const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.00075, 0.00075, 0.0009, 14), matRuby);
    jewel.position.set(jx, 0.0024, jz);
    watchGroup.add(jewel);
  }

  // Faceted Dauphine Hour, Minute & Blued Chronograph Seconds Hands
  const hourHand = new THREE.Mesh(new THREE.ConeGeometry(0.0011, 0.0105, 4), matBezel);
  hourHand.rotation.z = -Math.PI * 0.5;
  hourHand.rotation.y = 0.72;
  hourHand.position.set(-0.0038, 0.0041, -0.0032);
  const minHand = new THREE.Mesh(new THREE.ConeGeometry(0.0009, 0.0148, 4), matBezel);
  minHand.rotation.z = -Math.PI * 0.5;
  minHand.rotation.y = -0.48;
  minHand.position.set(0.0052, 0.0046, -0.0028);
  const secHand = new THREE.Mesh(new THREE.CylinderGeometry(0.00022, 0.00012, 0.016, 8), matBluedSteel);
  secHand.rotation.x = Math.PI / 2;
  secHand.rotation.z = 0.35;
  secHand.position.set(0, 0.0051, -0.002);
  const centerPinion = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.0024, 18), matBrass);
  centerPinion.position.y = 0.0042;
  watchGroup.add(hourHand, minHand, secHand, centerPinion);

  // Knurled Winding Crown + Crown Guard + Twin Chronograph Pushers
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.0032, 32), matKnurl);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.0236, 0.0, 0);
  const crownStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.0035, 16), matBezel);
  crownStem.rotation.z = Math.PI / 2;
  crownStem.position.set(0.0216, 0.0, 0);
  watchGroup.add(crown, crownStem);

  for (const angle of [-0.52, 0.52]) {
    const pusherGroup = new THREE.Group();
    pusherGroup.rotation.y = angle;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.004, 16), matBezel);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(0.0222, 0.0005, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0022, 0.0022, 24), matBrass);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0.0246, 0.0005, 0);
    pusherGroup.add(stem, cap);
    watchGroup.add(pusherGroup);
  }

  // 4. NURBS Domed Optical Sapphire Crystal (weighted rational patch with 1.8mm thickness)
  const rC = 0.0178;
  const crystalGrid = [
    [[-rC * 0.72, 0, -rC * 0.72, 1.0], [0, 0.0008, -rC, 1.3], [rC * 0.72, 0, -rC * 0.72, 1.0]],
    [[-rC, 0.0008, 0, 1.3], [0, 0.0034, 0, 2.2], [rC, 0.0008, 0, 1.3]],
    [[-rC * 0.72, 0, rC * 0.72, 1.0], [0, 0.0008, rC, 1.3], [rC * 0.72, 0, rC * 0.72, 1.0]],
  ];
  const crystalGeo = toolkit.createNURBSSurface(crystalGrid, {
    degreeU: 2, degreeV: 2, uSegs: 36, vSegs: 36, thickness: 0.0014,
  });
  const crystalMesh = new THREE.Mesh(crystalGeo, matSapphire);
  crystalMesh.position.y = 0.0062;
  watchGroup.add(crystalMesh);

  // 5. Curved Leather Strap Loop with Sculpted Stitch Grooves (sculptCreasePath)
  const strapCurvePts = [];
  const strapSteps = 44;
  for (let i = 0; i <= strapSteps; i++) {
    const t = i / strapSteps;
    const ang = -Math.PI * 0.42 + t * Math.PI * 1.84;
    const z = Math.cos(ang) * 0.032;
    const y = -0.025 + Math.sin(ang) * 0.026;
    strapCurvePts.push(new THREE.Vector3(0, y, z));
  }
  const strapRings = [];
  for (let i = 0; i < strapCurvePts.length; i++) {
    const p = strapCurvePts[i];
    const pNext = strapCurvePts[Math.min(strapCurvePts.length - 1, i + 1)];
    const pPrev = strapCurvePts[Math.max(0, i - 1)];
    const tan = pNext.clone().sub(pPrev).normalize();
    const normal = new THREE.Vector3(0, -tan.z, tan.y).normalize();
    const halfW = 0.0096;
    const halfT = 0.0022;
    const ring = [];
    const nSeg = 16;
    for (let k = 0; k < nSeg; k++) {
      const a = (k / nSeg) * Math.PI * 2;
      const lx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.4) * halfW;
      const ln = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.4) * halfT;
      ring.push([p.x + lx, p.y + normal.y * ln, p.z + normal.z * ln]);
    }
    strapRings.push(ring);
  }
  const strapGeo = toolkit.createVariableLoft(strapRings, { subdivisionsPerSpan: 1, uvScale: 6.0 });
  // Carve left & right edge stitching grooves via procedural sculpting
  for (const sx of [-0.0072, 0.0072]) {
    const stitchPts = strapCurvePts.filter((_, idx) => idx % 2 === 0).map((p) => [sx, p.y, p.z]);
    toolkit.sculptCreasePath(strapGeo, stitchPts, { radius: 0.0018, depth: 0.00055, pinch: 0.28 });
  }
  watchGroup.add(new THREE.Mesh(strapGeo, matStrap));

  // Deployant clasp at bottom of strap
  const clasp = new THREE.Mesh(
    toolkit.createSuperquadric({ rx: 0.0115, ry: 0.0032, rz: 0.010, e1: 0.22, e2: 0.22, uSegs: 24, vSegs: 16 }),
    matBezel
  );
  clasp.position.set(0, -0.050, 0);
  watchGroup.add(clasp);

  // Subtle weighted display plinth so the chronograph stands cleanly on y = 0
  const standBase = new THREE.Mesh(
    toolkit.createSuperquadric({ rx: 0.036, ry: 0.006, rz: 0.036, e1: 0.25, e2: 0.25, uSegs: 36, vSegs: 18 }),
    matDial
  );
  standBase.position.set(0, 0.006, 0.002);
  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0062, 0.032, 24), matBezel);
  standStem.position.set(0, 0.022, -0.012);
  root.add(standBase, standStem);

  toolkit.groundObject(root, true);
  return { root, animations: [] };
}
