/**
 * Close-Up & Macro Fidelity Ergonomic Executive Office Chair (code23d v3.1)
 * Sculpted S-curve backrest, woven-sheen upholstery (KHR_materials_sheen),
 * brushed anisotropic aluminum 5-star base, twin-wheel hooded casters, weighted normals.
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'closeup_office_chair';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.0004);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 38, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) g = toolkit.applyCylindricalUVs(g, { scaleU: 2.0, scaleV: 1.5 });
    else if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 3.5 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  const fabricMat = toolkit.createMaterial('woven_sheen_velvet', {
    baseHex: '#2b3442',
    secondaryHex: '#1b222d',
    sheenHex: '#7d8fa8',
    texSize,
    name: 'ergonomic_woven_mesh',
  });
  const aluminumMat = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#cfd4dc',
    secondaryHex: '#9ba3b0',
    texSize,
    name: 'cast_aluminum_frame',
  });
  const polymerMat = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#22262e',
    secondaryHex: '#161920',
    texSize: Math.min(texSize, 512),
    name: 'molded_nylon_shell',
  });
  const rubberMat = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#181a1f',
    secondaryHex: '#101216',
    texSize: 256,
    name: 'caster_pu_tire',
  });

  // 1. 5-Star Cast Aluminum Base + Hooded Twin-Wheel Casters
  const hubY = 0.115;
  const hubSegs = toolkit.computeChordalSegments(0.046, { maxChordalError: chordErr, minSegments: 40, maxSegments: 80 });
  const centerHub = finishMesh(new THREE.CylinderGeometry(0.044, 0.048, 0.064, hubSegs), aluminumMat, { cylindrical: true, name: 'base_hub' });
  centerHub.position.y = hubY;
  root.add(centerHub);

  const armCount = 5;
  const baseR = 0.325;
  for (let i = 0; i < armCount; i++) {
    const a = (i / armCount) * Math.PI * 2;
    const armGroup = new THREE.Group();
    armGroup.rotation.y = a;

    // Tapered curved cast-aluminum leg via variable loft
    const legPts = [
      new THREE.Vector3(0.036, hubY + 0.008, 0),
      new THREE.Vector3(0.145, hubY - 0.004, 0),
      new THREE.Vector3(0.255, 0.088, 0),
      new THREE.Vector3(baseR, 0.072, 0),
    ];
    const legCurve = new THREE.CatmullRomCurve3(legPts);
    const legGeo = new THREE.TubeGeometry(legCurve, 24, 0.019, 16, false);
    legGeo.scale(1, 0.72, 1.15);
    armGroup.add(finishMesh(legGeo, aluminumMat, { crease: 42 }));

    // Caster socket boss
    const boss = finishMesh(new THREE.CylinderGeometry(0.017, 0.015, 0.030, 24), aluminumMat, { cylindrical: true });
    boss.position.set(baseR, 0.064, 0);
    armGroup.add(boss);

    // Twin-wheel caster with hood & axle
    const hood = finishMesh(new THREE.CylinderGeometry(0.029, 0.029, 0.044, 24, 1, false, -Math.PI * 0.1, Math.PI * 1.2), polymerMat, { crease: 35 });
    hood.rotation.x = Math.PI / 2;
    hood.position.set(baseR, 0.031, 0);
    armGroup.add(hood);

    for (const wz of [-0.014, 0.014]) {
      const wheel = finishMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 28), rubberMat, { cylindrical: true });
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(baseR, 0.028, wz);
      armGroup.add(wheel);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.013, 20), aluminumMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(baseR, 0.028, wz);
      armGroup.add(rim);
    }
    root.add(armGroup);
  }

  // 2. Pneumatic Gas Lift Cylinder with Telescopic Shroud
  const liftSegs = toolkit.computeChordalSegments(0.028, { maxChordalError: chordErr, minSegments: 32, maxSegments: 64 });
  const outerCyl = finishMesh(new THREE.CylinderGeometry(0.026, 0.029, 0.175, liftSegs), polymerMat, { cylindrical: true, name: 'gas_lift_shroud' });
  outerCyl.position.y = 0.215;
  root.add(outerCyl);

  const innerPiston = finishMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.145, liftSegs), aluminumMat, { cylindrical: true, name: 'gas_lift_piston' });
  innerPiston.position.y = 0.355;
  root.add(innerPiston);

  // 3. Under-Seat Synchronized Tilt Mechanism, Tension Knob & Height Lever
  const mechBox = finishMesh(toolkit.createRoundedBox(0.21, 0.068, 0.23, 0.012, 4), polymerMat, { crease: 36, name: 'tilt_mechanism' });
  mechBox.position.set(0, 0.425, 0.01);
  root.add(mechBox);

  const tensionKnob = finishMesh(new THREE.CylinderGeometry(0.026, 0.022, 0.055, 28), polymerMat, { cylindrical: true });
  tensionKnob.position.set(0, 0.372, 0.085);
  root.add(tensionKnob);

  const leverStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.13, 12), aluminumMat);
  leverStem.rotation.z = Math.PI / 2;
  leverStem.position.set(0.145, 0.412, 0.03);
  root.add(leverStem);
  const leverPaddle = finishMesh(toolkit.createRoundedBox(0.042, 0.010, 0.026, 0.003, 3), polymerMat);
  leverPaddle.position.set(0.215, 0.412, 0.03);
  root.add(leverPaddle);

  // 4. Sculpted Contoured Seat Pan (Waterfall Front Edge + Molded Shell + Upholstered Cushion)
  const seatPanShell = finishMesh(
    toolkit.createSuperquadric({ rx: 0.255, ry: 0.024, rz: 0.235, e1: 0.35, e2: 0.28, uSegs: 48, vSegs: 32 }),
    polymerMat,
    { crease: 42, name: 'seat_shell' }
  );
  seatPanShell.position.set(0, 0.468, 0.022);
  root.add(seatPanShell);

  const seatCushion = finishMesh(
    toolkit.createSuperquadric({ rx: 0.248, ry: 0.036, rz: 0.228, e1: 0.48, e2: 0.32, uSegs: 56, vSegs: 36 }),
    fabricMat,
    { crease: 48, name: 'seat_cushion' }
  );
  seatCushion.position.set(0, 0.495, 0.025);
  root.add(seatCushion);

  // 5. Cast Aluminum Spine Y-Frame + Ergonomic S-Curve Backrest + Lumbar Pad + Headrest
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.425, -0.05),
    new THREE.Vector3(0, 0.455, -0.215),
    new THREE.Vector3(0, 0.625, -0.255),
    new THREE.Vector3(0, 0.815, -0.235),
  ]);
  const spineGeo = new THREE.TubeGeometry(spineCurve, 32, 0.021, 18, false);
  spineGeo.scale(1.45, 1, 0.72);
  root.add(finishMesh(spineGeo, aluminumMat, { crease: 40, name: 'aluminum_spine' }));

  // Sculpted S-curve backrest cushion via superquadric + curvature bend
  const backGeo = toolkit.createSuperquadric({ rx: 0.235, ry: 0.255, rz: 0.032, e1: 0.38, e2: 0.36, uSegs: 56, vSegs: 44 });
  const bPos = backGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    // Lumbar forward curve & lateral bolster wrap
    const lumbar = Math.sin((y + 0.25) / 0.50 * Math.PI) * 0.034;
    const bolster = (x * x) * 0.72;
    bPos.setZ(i, z + lumbar + bolster);
  }
  const backMesh = finishMesh(backGeo, fabricMat, { crease: 48, name: 'ergonomic_backrest' });
  backMesh.position.set(0, 0.775, -0.222);
  backMesh.rotation.x = -0.09;
  root.add(backMesh);

  // Perimeter structural frame behind backrest
  const frameBack = finishMesh(toolkit.createRoundedBox(0.45, 0.49, 0.022, 0.010, 4), polymerMat, { crease: 38 });
  frameBack.position.set(0, 0.775, -0.246);
  frameBack.rotation.x = -0.09;
  root.add(frameBack);

  // Adjustable headrest
  const headNeck = finishMesh(toolkit.createRoundedBox(0.068, 0.085, 0.018, 0.005, 3), aluminumMat);
  headNeck.position.set(0, 1.045, -0.255);
  root.add(headNeck);
  const headPad = finishMesh(
    toolkit.createSuperquadric({ rx: 0.145, ry: 0.062, rz: 0.036, e1: 0.55, e2: 0.45, uSegs: 40, vSegs: 28 }),
    fabricMat,
    { crease: 48, name: 'headrest_pad' }
  );
  headPad.position.set(0, 1.115, -0.225);
  headPad.rotation.x = 0.14;
  root.add(headPad);

  // 6. Cast Aluminum T-Armrests with Molded Soft-Touch Pads
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.435, 0.01),
      new THREE.Vector3(side * 0.285, 0.445, 0.01),
      new THREE.Vector3(side * 0.295, 0.655, 0.01),
    ]);
    const armPost = finishMesh(new THREE.TubeGeometry(armCurve, 24, 0.015, 16, false), aluminumMat, { crease: 40 });
    root.add(armPost);

    const armPad = finishMesh(
      toolkit.createSuperquadric({ rx: 0.044, ry: 0.016, rz: 0.125, e1: 0.42, e2: 0.38, uSegs: 36, vSegs: 24 }),
      polymerMat,
      { crease: 44, name: side < 0 ? 'armpad_left' : 'armpad_right' }
    );
    armPad.position.set(side * 0.295, 0.672, 0.032);
    root.add(armPad);
  }

  toolkit.groundObject(root, 0);
  return { scene: root };
}
