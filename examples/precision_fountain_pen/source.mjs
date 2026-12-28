/**
 * Unseen Macro-Detail Showcase Asset: Precision Guilloche Fountain Pen on Walnut Cradle (code23d v3.1)
 * Engineered specifically for 4x and 8x macro inspection:
 * - 16-flute machined guilloche barrel with chordal-deviation accuracy
 * - Helical cap threads on the stepped grip section
 * - Sculpted 18k gold nib with curved wings, heart breather hole, capillary slit, and iridium tipping
 * - Ribbed ebonite ink feed with 12 physical micro-fins
 * - Stepped cap band with beveled grooves & sprung pocket clip with faceted jewel cabochon
 * - End-grain walnut & brushed brass display cradle
 */
export function buildScene(THREE, toolkit, spec = {}) {
  const root = new THREE.Group();
  root.name = 'precision_fountain_pen';

  const q = toolkit.quality || {};
  const texSize = Math.min(q.textureSize || 1024, 1024);
  const chordErr = (q.chordalErrorMm ? q.chordalErrorMm / 1000 : 0.00008);

  const finishMesh = (geo, mat, { cylindrical = false, crease = 34, name = '' } = {}) => {
    let g = geo;
    if (cylindrical) g = toolkit.applyCylindricalUVs(g, { scaleU: 2.0, scaleV: 1.5 });
    else if (!g.attributes.uv) g = toolkit.applyBoxTriplanarUVs(g, { scale: 12.0 });
    g = toolkit.computeWeightedNormals(g, { creaseAngleDeg: crease });
    g = toolkit.ensureConsistentTangents(g);
    const m = new THREE.Mesh(g, mat);
    if (name) m.name = name;
    return m;
  };

  // Materials
  const lacquerBlack = toolkit.createMaterial('polished_plastic', {
    color: 0x10131a,
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    name: 'urushi_black_lacquer',
  });
  const brushedRhodium = toolkit.createMaterial('brushed_anisotropic_steel', {
    baseHex: '#d5dbe3',
    secondaryHex: '#9ea6b2',
    texSize,
    name: 'rhodium_guilloche_barrel',
  });
  const gold18k = toolkit.createMaterial('brushed_brass', {
    baseHex: '#e0b354',
    texSize,
    metalness: 0.98,
    roughness: 0.12,
    name: 'nib_18k_gold',
  });
  const eboniteFeed = toolkit.createMaterial('molded_polymer_abs', {
    baseHex: '#191b20',
    secondaryHex: '#101114',
    texSize: Math.min(texSize, 512),
    name: 'ebonite_ink_feed',
  });
  const walnutCradle = toolkit.createMaterial('end_grain_walnut', {
    baseHex: '#6e472b',
    secondaryHex: '#3b2212',
    texSize,
    name: 'walnut_display_cradle',
  });
  const jewelCabochon = toolkit.createMaterial('iridescent_optical_coating', {
    baseHex: '#2563eb',
    iridescence: 0.9,
    name: 'sapphire_clip_jewel',
  });

  const macroBevelSegs = toolkit.computeMacroBevelSegments();
  const microRadSegs = toolkit.computeMacroRadialSegments(0.001);

  // 1. Sculpted End-Grain Walnut & Brass Display Cradle (y = 0)
  const cradleBase = finishMesh(toolkit.createRoundedBox(0.155, 0.018, 0.056, 0.004, macroBevelSegs), walnutCradle, { crease: 36, name: 'walnut_cradle_base' });
  cradleBase.position.set(0, 0.009, 0);
  root.add(cradleBase);

  // Two brass V-cradle saddles supporting the pen at a heroic 12-deg elevation
  for (const [cx, cy] of [[-0.044, 0.028], [0.036, 0.042]]) {
    const pillar = finishMesh(new THREE.CylinderGeometry(0.0055, 0.0075, cy - 0.014, 28), gold18k, { cylindrical: true });
    pillar.position.set(cx, 0.014 + (cy - 0.014) * 0.5, 0);
    root.add(pillar);

    const saddle = finishMesh(new THREE.TorusGeometry(0.0095, 0.0022, microRadSegs, 36, Math.PI), gold18k, { crease: 40 });
    saddle.rotation.z = Math.PI;
    saddle.rotation.y = Math.PI / 2;
    saddle.position.set(cx, cy + 0.007, 0);
    root.add(saddle);
  }

  // 2. Pen Assembly (axis along +X, nib pointing right & slightly upward)
  const pen = new THREE.Group();
  pen.name = 'fountain_pen_body';

  const barrelR = 0.0068;
  const barrelSegs = toolkit.computeChordalSegments(barrelR, { maxChordalError: chordErr, minSegments: 48, maxSegments: 120 });

  // Finial end-cap + tapered lacquer blind cap + main barrel lathe
  const barrelProfile = [
    [0.0, -0.072],
    [0.0028, -0.0716],
    [0.0052, -0.0695],
    [0.0064, -0.0650],
    [0.0068, -0.0520],
    [0.0068, 0.0160],
    [0.0065, 0.0175],
    [0.0054, 0.0185],
    [0.0054, 0.0245],
    [0.0049, 0.0255],
    [0.0044, 0.0360],
    [0.0049, 0.0435],
    [0.0045, 0.0450],
    [0.0, 0.0450],
  ];
  const bodyGeo = toolkit.createLatheFromProfile(barrelProfile, barrelSegs);
  bodyGeo.rotateZ(-Math.PI / 2);
  pen.add(finishMesh(bodyGeo, lacquerBlack, { cylindrical: true, crease: 34, name: 'pen_barrel_and_section' }));

  // 16-Flute Machined Guilloche Rhodium Sleeve over main barrel (12 radial segs per flute wave)
  const fluteCount = 16;
  const sleeveLen = 0.064;
  const sleeveGeo = new THREE.CylinderGeometry(barrelR + 0.00025, barrelR + 0.00025, sleeveLen, 192, 1);
  sleeveGeo.rotateZ(-Math.PI / 2);
  const sPos = sleeveGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(y, z);
    if (r > 0.001) {
      const ang = Math.atan2(z, y);
      const groove = 0.00028 * Math.cos(ang * fluteCount);
      const nr = r + groove;
      sPos.setY(i, Math.cos(ang) * nr);
      sPos.setZ(i, Math.sin(ang) * nr);
    }
  }
  const sleeveMesh = finishMesh(sleeveGeo, brushedRhodium, { cylindrical: true, crease: 32, name: 'guilloche_barrel_sleeve' });
  sleeveMesh.position.x = -0.018;
  pen.add(sleeveMesh);

  // Decorative stepped gold trim rings (finial ring, center cap band, section collar)
  const addTrimRing = (xPos, r, len) => {
    const ring = finishMesh(new THREE.CylinderGeometry(r, r, len, barrelSegs), gold18k, { cylindrical: true, crease: 30 });
    ring.rotation.z = -Math.PI / 2;
    ring.position.x = xPos;
    pen.add(ring);
  };
  addTrimRing(-0.052, 0.00715, 0.0024);
  addTrimRing(0.0155, 0.00725, 0.0042);
  addTrimRing(0.0132, 0.00705, 0.0011);
  addTrimRing(0.0442, 0.00505, 0.0016);

  // Precision Helical Cap Threads on Section Shoulder (true 3D helix!)
  const threadPts = [];
  const turns = 4;
  const tSteps = 128;
  for (let i = 0; i <= tSteps; i++) {
    const t = i / tSteps;
    const ang = t * turns * Math.PI * 2;
    const tx = 0.0188 + t * 0.0052;
    const tr = 0.00565;
    threadPts.push(new THREE.Vector3(tx, Math.cos(ang) * tr, Math.sin(ang) * tr));
  }
  const threadGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(threadPts), 128, 0.00032, microRadSegs, false);
  pen.add(finishMesh(threadGeo, gold18k, { crease: 40, name: 'helical_cap_threads' }));

  // 3. Sculpted 18k Gold Fountain Pen Nib (Curved Arch, Wings, Breather Hole, Slit, Iridium Tip)
  const nibLen = 0.0245;
  const uSegs = 28;
  const vSegs = 24;
  const nibPositions = [];
  const nibUvs = [];
  const nibIndices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = base in section, 1 = tip
    // Classic fountain pen nib half-width profile: flares at shoulders (v~0.38), tapers to point
    const halfW = v < 0.38
      ? 0.0034 + (v / 0.38) * 0.0013
      : 0.0047 * Math.pow(1.0 - (v - 0.38) / 0.62, 0.85) + 0.00032;
    const archR = 0.0044 * (1.0 - v * 0.45);
    const x = 0.044 + v * nibLen;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0..1 across width
      const s = (u - 0.5) * 2.0; // -1..1
      const z = s * halfW;
      const archY = Math.sqrt(Math.max(0, archR * archR - z * z * 0.65)) - archR * 0.62;
      // Subtle downward turn at tip
      const droop = -0.0012 * v * v;
      // Subtle engraved shoulder scroll relief
      const engrave = (v > 0.15 && v < 0.72 && Math.abs(Math.abs(s) - 0.55) < 0.08) ? -0.00012 : 0.0;
      nibPositions.push(x, archY + droop + engrave + 0.0022, z);
      nibUvs.push(u, v);
    }
  }
  const row = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = (iv + 1) * row + iu;
      const d = c + 1;
      nibIndices.push(a, c, b, b, c, d);
    }
  }
  const nibGeo = new THREE.BufferGeometry();
  nibGeo.setAttribute('position', new THREE.Float32BufferAttribute(nibPositions, 3));
  nibGeo.setAttribute('uv', new THREE.Float32BufferAttribute(nibUvs, 2));
  nibGeo.setIndex(nibIndices);
  const nibMat = gold18k.clone();
  nibMat.side = THREE.DoubleSide;
  pen.add(finishMesh(nibGeo, nibMat, { crease: 45, name: 'gold_18k_nib' }));

  // Breather hole collar + capillary ink slit + polished iridium tipping ball
  const breather = new THREE.Mesh(new THREE.CylinderGeometry(0.00065, 0.00065, 0.0009, microRadSegs), eboniteFeed);
  breather.position.set(0.0565, 0.00345, 0);
  pen.add(breather);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.0115, 0.00045, 0.00016), eboniteFeed);
  slit.position.set(0.0625, 0.0031, 0);
  slit.rotation.z = -0.08;
  pen.add(slit);

  const iridiumTip = new THREE.Mesh(new THREE.SphereGeometry(0.00052, microRadSegs, 18), brushedRhodium);
  iridiumTip.position.set(0.0686, 0.0022, 0);
  pen.add(iridiumTip);

  // 4. Ribbed Ebonite Ink Feed underneath Nib (12 Physical Micro-Fins)
  const feedCore = finishMesh(new THREE.CylinderGeometry(0.0034, 0.0014, 0.021, 24), eboniteFeed, { cylindrical: true, name: 'ebonite_feed_core' });
  feedCore.rotation.z = -Math.PI / 2;
  feedCore.position.set(0.0545, 0.0006, 0);
  pen.add(feedCore);

  for (let i = 0; i < 12; i++) {
    const fx = 0.0455 + i * 0.00145;
    const fr = 0.0036 - i * 0.00014;
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr, 0.00055, 24), eboniteFeed);
    fin.rotation.z = -Math.PI / 2;
    fin.position.set(fx, 0.0002, 0);
    pen.add(fin);
  }

  // 5. Sprung Pocket Clip with Faceted Sapphire Jewel Cabochon (mounted near finial)
  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, 0.0066, 0),
    new THREE.Vector3(-0.055, 0.0102, 0),
    new THREE.Vector3(-0.026, 0.0098, 0),
    new THREE.Vector3(-0.004, 0.0086, 0),
    new THREE.Vector3(0.004, 0.0074, 0),
  ]);
  const clipGeo = new THREE.TubeGeometry(clipCurve, 32, 0.0011, microRadSegs, false);
  toolkit.bakeNonUniformScale(clipGeo, 1, 0.68, 1.55, { creaseAngleDeg: 38 });
  pen.add(finishMesh(clipGeo, gold18k, { crease: 38, name: 'sprung_pocket_clip' }));

  const jewelGeo = new THREE.SphereGeometry(0.0018, microRadSegs, 18);
  toolkit.bakeNonUniformScale(jewelGeo, 1.2, 0.65, 1.0, { creaseAngleDeg: 55 });
  const jewel = finishMesh(jewelGeo, jewelCabochon, { crease: 55, name: 'clip_sapphire_cabochon' });
  jewel.position.set(-0.004, 0.0096, 0);
  pen.add(jewel);

  // Rest pen cleanly in the two brass cradle saddles
  pen.position.set(-0.004, 0.041, 0);
  pen.rotation.z = 0.17;
  root.add(pen);

  toolkit.groundObject(root, 0);
  return { scene: root };
}
