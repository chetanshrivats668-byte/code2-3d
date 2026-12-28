/**
 * Close-Up & Macro Fidelity Futuristic Electric Superbike (code23d v3.1)
 * Chordal-tessellated forged rims, drilled floating brake rotors, USD forks with triple clamps,
 * helical monoshock coilover, sculpted aero fairing with recessed intakes, AR-coated visor.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_futuristic_motorcycle';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.0005);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 36, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) g = toolkit.applyCylindricalUVs(g, { scaleU: 2.0, scaleV: 1.0 });
    else if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 2.5 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  const aeroPaint = toolkit.createMaterial('car_paint', {
    color: 0xd92638,
    metalness: 0.45,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    name: 'crimson_aero_fairing',
  });
  const forgedCarbon = toolkit.createMaterial('forged_carbon', {
    texSize,
    name: 'forged_carbon_chassis',
  });
  const brushedAlloy = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#c6cdd8',
    secondaryHex: '#8d96a6',
    texSize,
    name: 'cnc_billet_alloy',
  });
  const goldFork = toolkit.createMaterial('brushed_brass', {
    baseHex: '#d4a33d',
    texSize: Math.min(texSize, 512),
    metalness: 0.94,
    roughness: 0.18,
    name: 'ohlins_anodized_gold',
  });
  const tireRubber = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#181a1f',
    secondaryHex: '#101216',
    texSize: Math.min(texSize, 512),
    name: 'sport_slick_rubber',
  });
  const seatLeather = toolkit.createMaterial('micro_perforated_leather', {
    texSize: Math.min(texSize, 512),
    name: 'perforated_saddle',
  });
  const visorGlass = toolkit.createMaterial('iridescent_optical_coating', {
    baseHex: '#7aa7e8',
    iridescence: 0.8,
    name: 'aero_windscreen',
  });
  const ledWhite = toolkit.createMaterial('emissive_white', {
    color: 0xf4f9ff,
    emissive: 0xd9eeff,
    emissiveIntensity: 2.2,
    name: 'drl_headlight',
  });
  const ledRed = toolkit.createMaterial('emissive_amber', {
    color: 0xff2233,
    emissive: 0xff1122,
    emissiveIntensity: 2.2,
    name: 'tail_light_bar',
  });

  const wheelBase = 1.42;
  const frontX = wheelBase * 0.5;
  const rearX = -wheelBase * 0.5;
  const wheelR = 0.31;
  const wheelSegs = toolkit.computeChordalSegments(wheelR, { maxChordalError: chordErr, minSegments: 56, maxSegments: 120 });
  const macroRadSegs = toolkit.computeMacroRadialSegments(0.015);
  const macroBevelSegs = toolkit.computeMacroBevelSegments();

  // Helper: Precision wheel with tire, forged rim, 7 Y-spokes, drilled floating rotor & caliper
  const buildWheel = (xPos, tireTubeR, isFront) => {
    const wg = new THREE.Group();
    wg.position.set(xPos, wheelR, 0);

    // Tire carcass
    const tireGeo = new THREE.TorusGeometry(wheelR - tireTubeR, tireTubeR, 28, wheelSegs);
    wg.add(finishMesh(tireGeo, tireRubber, { crease: 50, name: isFront ? 'front_tire' : 'rear_tire' }));

    // Forged alloy rim barrel
    const rimR = wheelR - tireTubeR * 1.42;
    const rimGeo = new THREE.TorusGeometry(rimR, 0.018, 28, wheelSegs);
    wg.add(finishMesh(rimGeo, forgedCarbon, { crease: 38 }));

    // Center axle hub
    const hub = finishMesh(new THREE.CylinderGeometry(0.048, 0.048, tireTubeR * 1.5, 36), brushedAlloy, { cylindrical: true });
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);

    // 7 Split Forged Spokes
    const spokeCount = 7;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      for (const spread of [-0.08, 0.08]) {
        const sp = finishMesh(toolkit.createRoundedBox(rimR - 0.04, 0.014, 0.018, 0.003, macroBevelSegs), brushedAlloy);
        const midR = (rimR + 0.04) * 0.5;
        sp.position.set(Math.cos(a + spread * 0.5) * midR, Math.sin(a + spread * 0.5) * midR, 0);
        sp.rotation.z = a + spread;
        wg.add(sp);
      }
    }

    // Floating Brake Rotors + Radial Calipers
    const rotorSides = isFront ? [-1, 1] : [1];
    for (const s of rotorSides) {
      const rz = s * (tireTubeR * 0.68);
      const rotor = finishMesh(new THREE.CylinderGeometry(0.162, 0.162, 0.0055, wheelSegs), brushedAlloy, { cylindrical: true });
      rotor.rotation.x = Math.PI / 2;
      rotor.position.z = rz;
      wg.add(rotor);

      // 8 floating bobbins
      for (let b = 0; b < 8; b++) {
        const ba = (b / 8) * Math.PI * 2;
        const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.009, macroRadSegs), goldFork);
        bob.rotation.x = Math.PI / 2;
        bob.position.set(Math.cos(ba) * 0.105, Math.sin(ba) * 0.105, rz);
        wg.add(bob);
      }

      // Radial monobloc brake caliper
      const caliper = finishMesh(toolkit.createRoundedBox(0.058, 0.092, 0.042, 0.009, macroBevelSegs), goldFork, { crease: 34 });
      caliper.position.set(isFront ? -0.135 : 0.125, isFront ? -0.04 : 0.08, rz);
      wg.add(caliper);
    }

    return wg;
  };

  root.add(buildWheel(frontX, 0.068, true));
  root.add(buildWheel(rearX, 0.092, false));

  // 2. Inverted USD Front Forks + CNC Triple Clamps + Clip-On Handlebars
  const forkTop = new THREE.Vector3(0.45, 0.90, 0);
  const forkBot = new THREE.Vector3(frontX, wheelR, 0);
  const forkVec = new THREE.Vector3().subVectors(forkTop, forkBot);
  const forkLen = forkVec.length();
  const forkAngle = Math.atan2(forkVec.x, forkVec.y);

  for (const side of [-1, 1]) {
    const fz = side * 0.105;
    const upperTube = finishMesh(new THREE.CylinderGeometry(0.026, 0.025, forkLen * 0.58, 28), goldFork, { cylindrical: true });
    upperTube.position.set(forkTop.x - Math.sin(forkAngle) * forkLen * 0.28, forkTop.y - Math.cos(forkAngle) * forkLen * 0.28, fz);
    upperTube.rotation.z = -forkAngle;
    root.add(upperTube);

    const lowerStanchion = finishMesh(new THREE.CylinderGeometry(0.019, 0.019, forkLen * 0.46, 28), brushedAlloy, { cylindrical: true });
    lowerStanchion.position.set(forkBot.x + Math.sin(forkAngle) * forkLen * 0.22, forkBot.y + Math.cos(forkAngle) * forkLen * 0.22, fz);
    lowerStanchion.rotation.z = -forkAngle;
    root.add(lowerStanchion);

    // Clip-on handlebar + grip + brake/clutch lever
    const bar = finishMesh(new THREE.CylinderGeometry(0.013, 0.013, 0.22, macroRadSegs), tireRubber, { cylindrical: true });
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0.42, 0.875, side * 0.21);
    bar.rotation.y = side * 0.22;
    root.add(bar);

    const lever = finishMesh(toolkit.createRoundedBox(0.014, 0.012, 0.12, 0.004, macroBevelSegs), brushedAlloy);
    lever.position.set(0.47, 0.872, side * 0.24);
    lever.rotation.y = side * 0.18;
    root.add(lever);
  }

  // Upper & lower CNC triple clamps
  for (const frac of [0.06, 0.26]) {
    const clamp = finishMesh(toolkit.createRoundedBox(0.065, 0.022, 0.245, 0.006, macroBevelSegs), brushedAlloy, { crease: 34 });
    clamp.position.set(forkTop.x - Math.sin(forkAngle) * forkLen * frac, forkTop.y - Math.cos(forkAngle) * forkLen * frac, 0);
    clamp.rotation.z = -forkAngle;
    root.add(clamp);
  }

  // 3. Twin-Spar Chassis, Electric Drive Core, Swingarm & Helical Coilover Monoshock
  const coreBlock = finishMesh(toolkit.createRoundedBox(0.56, 0.34, 0.24, 0.024, macroBevelSegs), forgedCarbon, { crease: 38, name: 'battery_drive_core' });
  coreBlock.position.set(-0.02, 0.47, 0);
  root.add(coreBlock);

  // Cooling fin ribs along lower electric motor housing
  for (let i = 0; i < 9; i++) {
    const fin = finishMesh(toolkit.createRoundedBox(0.46, 0.012, 0.268, 0.003, macroBevelSegs), brushedAlloy);
    fin.position.set(-0.02, 0.34 + i * 0.022, 0);
    root.add(fin);
  }

  // Twin perimeter frame spars
  for (const side of [-1, 1]) {
    const sparCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, 0.84, side * 0.085),
      new THREE.Vector3(0.18, 0.72, side * 0.135),
      new THREE.Vector3(-0.14, 0.56, side * 0.135),
      new THREE.Vector3(-0.28, 0.38, side * 0.125),
    ]);
    root.add(finishMesh(new THREE.TubeGeometry(sparCurve, 32, 0.024, macroRadSegs, false), brushedAlloy, { crease: 38 }));

    // Rear swingarm beams
    const swingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.38, side * 0.115),
      new THREE.Vector3(-0.50, 0.35, side * 0.132),
      new THREE.Vector3(rearX, wheelR, side * 0.128),
    ]);
    root.add(finishMesh(new THREE.TubeGeometry(swingCurve, 24, 0.022, macroRadSegs, false), brushedAlloy, { crease: 38 }));
  }

  // True Helical Coilover Monoshock Spring
  const helixPts = [];
  const coils = 7;
  const steps = 112;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * coils * Math.PI * 2;
    helixPts.push(new THREE.Vector3(Math.cos(ang) * 0.032, t * 0.24, Math.sin(ang) * 0.032));
  }
  const springGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 140, 0.0065, macroRadSegs, false);
  const springMesh = finishMesh(springGeo, aeroPaint, { crease: 45, name: 'coilover_spring' });
  springMesh.position.set(-0.34, 0.42, 0);
  springMesh.rotation.z = -0.62;
  root.add(springMesh);

  // 4. Sculpted Aero Bodywork (Nose Cowling, Tank, Side Fairings, Tail Section, Windscreen)
  const tankGeo = toolkit.createSuperquadric({ rx: 0.32, ry: 0.145, rz: 0.175, e1: 0.48, e2: 0.42, uSegs: 48, vSegs: 32 });
  const tankMesh = finishMesh(tankGeo, aeroPaint, { crease: 48, name: 'sculpted_tank' });
  tankMesh.position.set(0.14, 0.81, 0);
  tankMesh.rotation.z = -0.14;
  root.add(tankMesh);

  // Front aero nose & recessed LED DRL blades
  const noseGeo = toolkit.createSuperquadric({ rx: 0.24, ry: 0.125, rz: 0.165, e1: 0.52, e2: 0.45, uSegs: 44, vSegs: 28 });
  const noseMesh = finishMesh(noseGeo, aeroPaint, { crease: 48, name: 'aero_nose' });
  noseMesh.position.set(0.56, 0.78, 0);
  noseMesh.rotation.z = -0.34;
  root.add(noseMesh);

  const windscreen = finishMesh(
    toolkit.createSuperquadric({ rx: 0.18, ry: 0.095, rz: 0.135, e1: 0.65, e2: 0.55, uSegs: 36, vSegs: 24 }),
    visorGlass,
    { crease: 55, name: 'aero_windscreen' }
  );
  windscreen.position.set(0.51, 0.92, 0);
  windscreen.rotation.z = -0.52;
  root.add(windscreen);

  for (const side of [-1, 1]) {
    const drl = finishMesh(toolkit.createRoundedBox(0.06, 0.016, 0.085, 0.004, macroBevelSegs), ledWhite);
    drl.position.set(0.75, 0.74, side * 0.075);
    drl.rotation.y = side * 0.35;
    drl.rotation.z = -0.22;
    root.add(drl);

    // Side fairing winglets with panel gap
    const wing = finishMesh(toolkit.createRoundedBox(0.44, 0.23, 0.032, 0.010, macroBevelSegs), aeroPaint, { crease: 40 });
    wing.position.set(0.24, 0.61, side * 0.168);
    wing.rotation.z = -0.22;
    root.add(wing);

    const intake = finishMesh(toolkit.createRoundedBox(0.18, 0.06, 0.036, 0.006, macroBevelSegs), forgedCarbon);
    intake.position.set(0.32, 0.64, side * 0.175);
    intake.rotation.z = -0.22;
    root.add(intake);
  }

  // Perforated sculpted saddle + cantilevered tail cowl + LED taillight bar
  const saddle = finishMesh(
    toolkit.createSuperquadric({ rx: 0.22, ry: 0.048, rz: 0.135, e1: 0.45, e2: 0.42, uSegs: 36, vSegs: 24 }),
    seatLeather,
    { crease: 46, name: 'rider_saddle' }
  );
  saddle.position.set(-0.24, 0.76, 0);
  saddle.rotation.z = 0.08;
  root.add(saddle);

  const tailCowl = finishMesh(
    toolkit.createSuperquadric({ rx: 0.24, ry: 0.068, rz: 0.115, e1: 0.52, e2: 0.44, uSegs: 36, vSegs: 24 }),
    aeroPaint,
    { crease: 44, name: 'tail_cowl' }
  );
  tailCowl.position.set(-0.56, 0.85, 0);
  tailCowl.rotation.z = 0.22;
  root.add(tailCowl);

  const tailLed = finishMesh(toolkit.createRoundedBox(0.025, 0.018, 0.16, 0.004, macroBevelSegs), ledRed);
  tailLed.position.set(-0.77, 0.89, 0);
  root.add(tailLed);

  toolkit.groundObject(root, 0);
  return { scene: root };
}
