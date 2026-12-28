// code23d Procedural Three.js Template (requires `three` npm package when executed)
// Produces a clean hierarchical Three.js Group ready for web rendering or GLTFExporter.

export const PARAMS = {
  baseWidth: 0.4,
  baseDepth: 0.3,
  baseHeight: 0.04,
  columnRadius: 0.03,
  columnHeight: 0.32,
};

export function createAssetGroup(THREE) {
  const root = new THREE.Group();
  root.name = "Asset_Root";

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x2e3136,
    roughness: 0.48,
    metalness: 0.0,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc7ccd1,
    roughness: 0.28,
    metalness: 1.0,
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(PARAMS.baseWidth, PARAMS.baseHeight, PARAMS.baseDepth),
    baseMat
  );
  base.name = "Base_Plinth";
  base.position.y = PARAMS.baseHeight * 0.5;
  root.add(base);

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(PARAMS.columnRadius, PARAMS.columnRadius, PARAMS.columnHeight, 32),
    metalMat
  );
  column.name = "Support_Column";
  column.position.y = PARAMS.baseHeight + PARAMS.columnHeight * 0.5;
  root.add(column);

  return root;
}
