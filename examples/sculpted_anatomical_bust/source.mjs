/**
 * Classical Sculpted Anatomical Bust — code23d v3.0 EXTREME Fidelity Reference Asset
 * Exercises:
 * - SDF Smooth Unions & Subtractions (cranial vault, facial planes, neck column, shoulder torso)
 * - Procedural Digital Sculpting (sculptMuscleRidge neck/clavicles, sculptBrush brow/cheekbones,
 *   sculptCreasePath collar/lips/orbital folds, sculptFabricWrinkles draped shoulder toga)
 * - Catmull-Clark Subdivision (neoclassical fluted socle pedestal from quad control cage)
 * - True Vertex Displacement + Volume-Preserving Taubin Smoothing
 * - 2K Sculpted Carrara Marble & Aged Bronze Plinth Ring PBR Materials
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'SculptedAnatomicalBust';

  const q = toolkit.quality || toolkit.getQualityProfile('EXTREME');
  const texSize = Math.min(2048, q.textureSize || 1024);
  const sdfRes = q.name === 'EXTREME' ? 56 : 42;

  // --- Materials ---
  const matMarble = toolkit.createMaterial('sculpted_marble', {
    baseHex: '#efeae1',
    veinHex: '#8d8b85',
    warmHex: '#dcd3c3',
    texSize,
    name: 'carrara_marble',
  });
  const matPlinthMarble = toolkit.createMaterial('sculpted_marble', {
    baseHex: '#d8d2c7',
    veinHex: '#6c6a65',
    warmHex: '#c2b9a8',
    texSize: Math.min(1024, texSize),
    seed: 419,
    name: 'plinth_marble',
  });
  const matBronzeCollar = toolkit.createMaterial('aged_patina_brass', {
    baseHex: '#9e7a3d',
    wearHex: '#cfa963',
    cavityHex: '#35483d',
    texSize: Math.min(1024, texSize),
    name: 'plinth_bronze_collar',
  });

  // 1. PRIMARY: SDF Blended Classical Anatomical Bust (Torso + Neck + Cranium + Jaw + Nose + Ears)
  const bustSDF = (x, y, z) => {
    // Upper torso & sculpted chest mass
    const chest = toolkit.sdEllipsoid(x, y - 0.175, z - 0.008, 0.165, 0.125, 0.095);
    const shL = toolkit.sdEllipsoid(x + 0.145, y - 0.19, z + 0.005, 0.072, 0.058, 0.068);
    const shR = toolkit.sdEllipsoid(x - 0.145, y - 0.19, z + 0.005, 0.072, 0.058, 0.068);
    let torso = toolkit.opSmoothUnion(chest, Math.min(shL, shR), 0.045);

    // Sculptural neoclassical diagonal bottom bust cut
    const cutPlane = -(y - 0.095 - Math.abs(x) * 0.22);
    torso = Math.max(torso, cutPlane);

    // Neck column slightly inclined forward with trapezius transition
    const neck = toolkit.sdCapsule(x, y, z, 0, 0.24, -0.005, 0, 0.35, 0.012, 0.052);
    let form = toolkit.opSmoothUnion(torso, neck, 0.036);

    // Cranial vault + facial jaw & chin
    const cranium = toolkit.sdEllipsoid(x, y - 0.425, z - 0.002, 0.078, 0.096, 0.092);
    const jaw = toolkit.sdEllipsoid(x, y - 0.365, z - 0.022, 0.056, 0.062, 0.068);
    const chin = toolkit.sdSphere(x, y - 0.322, z - 0.068, 0.025);
    let head = toolkit.opSmoothUnion(cranium, jaw, 0.028);
    head = toolkit.opSmoothUnion(head, chin, 0.018);

    // Classical nose bridge & nasal tip
    const noseBridge = toolkit.sdCapsule(x, y, z, 0, 0.425, 0.076, 0, 0.382, 0.094, 0.012);
    const noseWings = toolkit.sdEllipsoid(x, y - 0.378, z - 0.084, 0.018, 0.010, 0.011);
    head = toolkit.opSmoothUnion(head, Math.min(noseBridge, noseWings), 0.008);

    // Brow ridge & carved orbital eye sockets
    const brow = toolkit.sdCapsule(x, y, z, -0.044, 0.434, 0.074, 0.044, 0.434, 0.074, 0.014);
    head = toolkit.opSmoothUnion(head, brow, 0.012);
    const eyeSocketL = toolkit.sdEllipsoid(x + 0.031, y - 0.414, z - 0.084, 0.020, 0.014, 0.016);
    const eyeSocketR = toolkit.sdEllipsoid(x - 0.031, y - 0.414, z - 0.084, 0.020, 0.014, 0.016);
    head = toolkit.opSmoothSubtract(Math.min(eyeSocketL, eyeSocketR), head, 0.008);

    // Classical ears
    const earL = toolkit.sdEllipsoid(x + 0.078, y - 0.402, z + 0.008, 0.013, 0.028, 0.018);
    const earR = toolkit.sdEllipsoid(x - 0.078, y - 0.402, z + 0.008, 0.013, 0.028, 0.018);
    head = toolkit.opSmoothUnion(head, Math.min(earL, earR), 0.007);

    // Classical sculpted hair crown mass
    const hairCrown = toolkit.sdEllipsoid(x, y - 0.455, z + 0.012, 0.088, 0.082, 0.098);
    head = toolkit.opSmoothUnion(head, hairCrown, 0.016);

    form = toolkit.opSmoothUnion(form, head, 0.022);
    return form;
  };

  const bustGeo = toolkit.extractSDFMesh(
    bustSDF,
    { min: [-0.24, 0.08, -0.14], max: [0.24, 0.56, 0.14] },
    sdfRes,
    { smoothIterations: 2, uvScale: 2.5 }
  );

  // 2. SECONDARY & TERTIARY: Procedural Digital Sculpting (Anatomy + Hair Locks + Stone Micro-Relief)
  // Sternocleidomastoid neck muscles (V-shape toward suprasternal notch)
  toolkit.sculptMuscleRidge(bustGeo, [-0.044, 0.345, 0.010], [-0.010, 0.245, 0.056], { radius: 0.026, height: 0.0085 });
  toolkit.sculptMuscleRidge(bustGeo, [0.044, 0.345, 0.010], [0.010, 0.245, 0.056], { radius: 0.026, height: 0.0085 });

  // Clavicle ridges across upper chest
  toolkit.sculptMuscleRidge(bustGeo, [-0.018, 0.246, 0.064], [-0.125, 0.238, 0.036], { radius: 0.024, height: 0.008 });
  toolkit.sculptMuscleRidge(bustGeo, [0.018, 0.246, 0.064], [0.125, 0.238, 0.036], { radius: 0.024, height: 0.008 });

  // Cheekbone (zygomatic) definition & upper/lower lip planes
  toolkit.sculptBrush(bustGeo, { center: [-0.046, 0.388, 0.066], radius: 0.026, strength: 0.006, mode: 'inflate' });
  toolkit.sculptBrush(bustGeo, { center: [0.046, 0.388, 0.066], radius: 0.026, strength: 0.006, mode: 'inflate' });
  toolkit.sculptBrush(bustGeo, { center: [0, 0.354, 0.082], radius: 0.022, strength: 0.0065, mode: 'inflate' });

  // Carve mouth parting line & suprasternal hollow
  toolkit.sculptCreasePath(
    bustGeo,
    [[-0.022, 0.352, 0.078], [0, 0.350, 0.085], [0.022, 0.352, 0.078]],
    { radius: 0.010, depth: 0.0042, pinch: 0.35 }
  );
  toolkit.sculptBrush(bustGeo, { center: [0, 0.245, 0.064], radius: 0.020, strength: -0.005, mode: 'inflate' });

  // Sculpted classical wavy hair lock ridges across upper cranium
  for (let h = -3; h <= 3; h++) {
    const a = h * 0.36;
    const pts = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const y = 0.515 - t * 0.085;
      const r = 0.086 + Math.sin(t * Math.PI) * 0.008;
      pts.push([Math.sin(a + Math.sin(t * 4) * 0.12) * r, y, -Math.cos(a) * r * 0.95]);
    }
    toolkit.sculptCreasePath(bustGeo, pts, { radius: 0.018, depth: 0.0045, pinch: 0.32 });
  }

  // Subtle carved marble micro-chisel displacement + Taubin volume-preserving fairing
  toolkit.applyProceduralDisplacement(
    bustGeo,
    (x, y, z) => toolkit.fbm3D(x * 26, y * 26, z * 26, 3, 137),
    { scale: 0.0009 }
  );
  toolkit.sculptSmoothPass(bustGeo, { iterations: 1, lambda: 0.32, mu: -0.34 });

  const bustMesh = new THREE.Mesh(bustGeo, matMarble);
  bustMesh.position.y = 0.06;
  root.add(bustMesh);

  // 3. Draped Classical Shoulder Toga Sash with Physically Plausible Fabric Wrinkles (sculptFabricWrinkles)
  const sashGrid = [
    [[-0.185, 0.258, 0.045], [-0.075, 0.248, 0.095], [0.055, 0.198, 0.105], [0.165, 0.145, 0.065]],
    [[-0.195, 0.228, -0.005], [-0.085, 0.215, 0.098], [0.045, 0.165, 0.108], [0.160, 0.120, 0.042]],
    [[-0.182, 0.188, -0.045], [-0.080, 0.175, 0.082], [0.040, 0.132, 0.092], [0.148, 0.102, 0.005]],
    [[-0.155, 0.152, -0.078], [-0.065, 0.142, 0.045], [0.032, 0.112, 0.062], [0.125, 0.095, -0.045]],
  ];
  const sashGeo = toolkit.createBezierSurface(sashGrid, { uSegs: 40, vSegs: 28, thickness: 0.011, uvScale: 2.2 });
  toolkit.sculptFabricWrinkles(sashGeo, {
    origin: [-0.15, 0.23, 0.04],
    axis: [0.85, -0.45, 0.15],
    foldCount: 9,
    amplitude: 0.0075,
    wavelength: 0.09,
    tensionWarp: 0.28,
    seed: 223,
  });
  const sashMesh = new THREE.Mesh(sashGeo, matMarble);
  sashMesh.position.y = 0.06;
  root.add(sashMesh);

  // 4. Neoclassical Catmull-Clark Subdivided Square Plinth + Turned Marble Socle + Bronze Collar
  const plinthCage = {
    vertices: [
      [-0.115, 0.0, -0.115], [0.115, 0.0, -0.115], [0.115, 0.0, 0.115], [-0.115, 0.0, 0.115],
      [-0.110, 0.032, -0.110], [0.110, 0.032, -0.110], [0.110, 0.032, 0.110], [-0.110, 0.032, 0.110],
      [-0.095, 0.042, -0.095], [0.095, 0.042, -0.095], [0.095, 0.042, 0.095], [-0.095, 0.042, 0.095],
    ],
    faces: [
      [0, 3, 2, 1], [8, 9, 10, 11],
      [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7],
      [4, 5, 9, 8], [5, 6, 10, 9], [6, 7, 11, 10], [7, 4, 8, 11],
    ],
  };
  const plinthGeo = toolkit.subdivideCatmullClark(plinthCage, { iterations: 3, uvScale: 2.0 });
  root.add(new THREE.Mesh(plinthGeo, matPlinthMarble));

  // Turned neoclassical waisted socle stem connecting plinth to bust torso
  const socleProfile = [
    [0.082, 0.038], [0.084, 0.048], [0.072, 0.062],
    [0.052, 0.088], [0.048, 0.118], [0.064, 0.145],
    [0.076, 0.162], [0.055, 0.172],
  ];
  const socleGeo = toolkit.createLathe(socleProfile, 56);
  root.add(new THREE.Mesh(socleGeo, matPlinthMarble));

  // Aged patina bronze decorative collar ring at socle waist
  const bronzeRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0055, 16, 48), matBronzeCollar);
  bronzeRing.rotation.x = Math.PI / 2;
  bronzeRing.position.y = 0.102;
  root.add(bronzeRing);

  toolkit.groundObject(root, true);
  return { root, animations: [] };
}
