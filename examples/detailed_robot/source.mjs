/**
 * Close-Up & Macro Fidelity Precision Articulated Humanoid Robot (code23d v3.1)
 * Recessed chest core with wall thickness & shadow gap, multi-panel beveled armor,
 * real clevis/ball joints, hydraulic actuators, AR-coated optical visor, weighted normals.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_detailed_robot';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.0004);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 36, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) g = toolkit.applyCylindricalUVs(g, { scaleU: 2.0, scaleV: 1.0 });
    else if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 3.0 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  const ceramicArmor = toolkit.createMaterial('matte_ceramic', {
    baseHex: '#e4e8ee',
    texSize,
    roughness: 0.28,
    metalness: 0.06,
    name: 'white_ceramic_armor',
  });
  const titaniumFrame = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#596373',
    secondaryHex: '#39414d',
    texSize,
    name: 'titanium_endoskeleton',
  });
  const forgedCarbon = toolkit.createMaterial('forged_carbon', {
    texSize: Math.min(texSize, 512),
    name: 'carbon_subframe',
  });
  const actuatorBrass = toolkit.createMaterial('brushed_brass', {
    baseHex: '#c89b4b',
    texSize: Math.min(texSize, 512),
    name: 'hydraulic_piston_brass',
  });
  const visorOptic = toolkit.createMaterial('iridescent_optical_coating', {
    baseHex: '#1d4ed8',
    iridescence: 0.85,
    name: 'optical_visor_shield',
  });
  const coreGlow = toolkit.createMaterial('emissive_white', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.2,
    name: 'chest_core_emitter',
  });

  const jointSegs = toolkit.computeChordalSegments(0.055, { maxChordalError: chordErr, minSegments: 36, maxSegments: 72 });

  // 1. Torso Core + Recessed Chest Panel (real wall thickness + panel gap) + Clavicle Armor
  const spineCore = finishMesh(new THREE.CylinderGeometry(0.115, 0.095, 0.44, jointSegs), forgedCarbon, { cylindrical: true, name: 'torso_core' });
  spineCore.position.set(0, 1.18, 0);
  root.add(spineCore);

  const chestShell = finishMesh(
    toolkit.createSuperquadric({ rx: 0.195, ry: 0.175, rz: 0.135, e1: 0.36, e2: 0.34, uSegs: 48, vSegs: 36 }),
    ceramicArmor,
    { crease: 42, name: 'chest_armor' }
  );
  chestShell.position.set(0, 1.32, 0.015);
  root.add(chestShell);

  // Recessed chest core bezel using createRecessedPanel
  const chestRecess = toolkit.createRecessedPanel({
    width: 0.14,
    height: 0.10,
    depth: 0.022,
    wallThickness: 0.014,
    panelGap: 0.0025,
    bevelWidth: 0.004,
    bevelSegments: 3,
  });
  const recessBezel = finishMesh(chestRecess.frameGeometry, titaniumFrame, { crease: 34, name: 'chest_recess_frame' });
  recessBezel.position.set(0, 1.33, 0.138);
  root.add(recessBezel);

  const coreLens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 36), coreGlow);
  coreLens.rotation.x = Math.PI / 2;
  coreLens.position.set(0, 1.33, 0.136);
  root.add(coreLens);

  // Segmented abdominal armor plates (3 overlapping ribs)
  for (let i = 0; i < 3; i++) {
    const ab = finishMesh(toolkit.createRoundedBox(0.24 - i * 0.018, 0.048, 0.17 - i * 0.01, 0.012, 3), titaniumFrame, { crease: 36 });
    ab.position.set(0, 1.09 - i * 0.056, 0.01);
    root.add(ab);
  }

  // Pelvis assembly
  const pelvis = finishMesh(
    toolkit.createSuperquadric({ rx: 0.155, ry: 0.085, rz: 0.115, e1: 0.42, e2: 0.38, uSegs: 40, vSegs: 28 }),
    ceramicArmor,
    { crease: 40, name: 'pelvis_armor' }
  );
  pelvis.position.set(0, 0.90, 0);
  root.add(pelvis);

  // 2. Articulated Neck Hydraulic Pistons + Sculpted Head + AR Optical Visor + Twin Cameras
  const neckCol = finishMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.11, 32), titaniumFrame, { cylindrical: true });
  neckCol.position.set(0, 1.52, -0.005);
  root.add(neckCol);

  for (const side of [-1, 1]) {
    const piston = finishMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.105, 16), actuatorBrass, { cylindrical: true });
    piston.position.set(side * 0.048, 1.515, 0.018);
    piston.rotation.z = side * 0.16;
    root.add(piston);
  }

  const headShell = finishMesh(
    toolkit.createSuperquadric({ rx: 0.095, ry: 0.108, rz: 0.112, e1: 0.56, e2: 0.48, uSegs: 48, vSegs: 36 }),
    ceramicArmor,
    { crease: 46, name: 'head_cranium' }
  );
  headShell.position.set(0, 1.66, 0.005);
  root.add(headShell);

  const visor = finishMesh(
    toolkit.createSuperquadric({ rx: 0.086, ry: 0.046, rz: 0.055, e1: 0.62, e2: 0.52, uSegs: 40, vSegs: 24 }),
    visorOptic,
    { crease: 55, name: 'optical_visor' }
  );
  visor.position.set(0, 1.665, 0.072);
  root.add(visor);

  // Twin recessed depth-sensor eyes behind visor
  for (const side of [-1, 1]) {
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0028, 12, 28), coreGlow);
    eyeRing.position.set(side * 0.032, 1.668, 0.112);
    root.add(eyeRing);
    // Ear sensor pods
    const ear = finishMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 28), titaniumFrame, { cylindrical: true });
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.098, 1.66, 0.0);
    root.add(ear);
  }

  // 3. Articulated Arms (Shoulder Pauldrons, Ball/Clevis Joints, Forearms, 3-Finger Hands)
  for (const side of [-1, 1]) {
    const sx = side * 0.255;
    const shoulderJoint = finishMesh(new THREE.SphereGeometry(0.058, jointSegs, 28), titaniumFrame, { crease: 50 });
    shoulderJoint.position.set(sx, 1.38, 0);
    root.add(shoulderJoint);

    const pauldron = finishMesh(
      toolkit.createSuperquadric({ rx: 0.072, ry: 0.068, rz: 0.082, e1: 0.45, e2: 0.42, uSegs: 36, vSegs: 24 }),
      ceramicArmor,
      { crease: 42 }
    );
    pauldron.position.set(sx + side * 0.025, 1.41, 0);
    pauldron.rotation.z = -side * 0.28;
    root.add(pauldron);

    // Upper arm + hydraulic actuator
    const upperArm = finishMesh(new THREE.CylinderGeometry(0.044, 0.038, 0.28, 32), ceramicArmor, { cylindrical: true });
    upperArm.position.set(sx + side * 0.02, 1.21, 0);
    root.add(upperArm);

    const elbow = finishMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 28), titaniumFrame, { cylindrical: true });
    elbow.rotation.z = Math.PI / 2;
    elbow.position.set(sx + side * 0.02, 1.05, 0);
    root.add(elbow);

    // Forearm slightly angled forward
    const forearm = finishMesh(new THREE.CylinderGeometry(0.040, 0.032, 0.26, 32), ceramicArmor, { cylindrical: true });
    forearm.position.set(sx + side * 0.02, 0.91, 0.035);
    forearm.rotation.x = -0.22;
    root.add(forearm);

    const wrist = finishMesh(new THREE.SphereGeometry(0.028, 24, 18), titaniumFrame);
    wrist.position.set(sx + side * 0.02, 0.77, 0.065);
    root.add(wrist);

    const palm = finishMesh(toolkit.createRoundedBox(0.042, 0.072, 0.064, 0.008, 3), titaniumFrame);
    palm.position.set(sx + side * 0.02, 0.72, 0.072);
    root.add(palm);

    // 3 articulated fingers
    for (let f = -1; f <= 1; f++) {
      const finger = finishMesh(toolkit.createRoundedBox(0.011, 0.055, 0.013, 0.003, 2), actuatorBrass);
      finger.position.set(sx + side * 0.02, 0.66, 0.072 + f * 0.020);
      root.add(finger);
    }
  }

  // 4. Articulated Legs (Hip Clevis, Thigh Armor, Dual-Axis Knee, Shin Pistons, Machined Feet)
  for (const side of [-1, 1]) {
    const lx = side * 0.115;
    const hipBall = finishMesh(new THREE.SphereGeometry(0.058, jointSegs, 28), titaniumFrame);
    hipBall.position.set(lx, 0.85, 0);
    root.add(hipBall);

    const thigh = finishMesh(
      toolkit.createSuperquadric({ rx: 0.068, ry: 0.185, rz: 0.078, e1: 0.42, e2: 0.40, uSegs: 40, vSegs: 28 }),
      ceramicArmor,
      { crease: 44 }
    );
    thigh.position.set(lx, 0.65, 0.008);
    root.add(thigh);

    const kneeDrum = finishMesh(new THREE.CylinderGeometry(0.046, 0.046, 0.095, 32), titaniumFrame, { cylindrical: true });
    kneeDrum.rotation.z = Math.PI / 2;
    kneeDrum.position.set(lx, 0.46, 0.012);
    root.add(kneeDrum);

    const kneeCap = finishMesh(toolkit.createRoundedBox(0.078, 0.088, 0.036, 0.012, 3), forgedCarbon);
    kneeCap.position.set(lx, 0.465, 0.056);
    root.add(kneeCap);

    const shin = finishMesh(
      toolkit.createSuperquadric({ rx: 0.056, ry: 0.175, rz: 0.068, e1: 0.40, e2: 0.38, uSegs: 40, vSegs: 28 }),
      ceramicArmor,
      { crease: 44 }
    );
    shin.position.set(lx, 0.27, -0.005);
    root.add(shin);

    // Calf hydraulic damper
    const damper = finishMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 18), actuatorBrass, { cylindrical: true });
    damper.position.set(lx, 0.27, -0.068);
    root.add(damper);

    const ankle = finishMesh(new THREE.SphereGeometry(0.038, 24, 18), titaniumFrame);
    ankle.position.set(lx, 0.088, 0);
    root.add(ankle);

    // Split toe + heel machined foot
    const footMain = finishMesh(toolkit.createRoundedBox(0.105, 0.048, 0.215, 0.012, 4), titaniumFrame, { crease: 36 });
    footMain.position.set(lx, 0.032, 0.038);
    root.add(footMain);

    const toeCap = finishMesh(toolkit.createRoundedBox(0.096, 0.034, 0.075, 0.010, 3), ceramicArmor);
    toeCap.position.set(lx, 0.028, 0.135);
    root.add(toeCap);
  }

  toolkit.groundObject(root, 0);
  return { scene: root };
}
