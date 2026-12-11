import * as THREE from 'three';
import { seededRandom } from '../textures/noise.js';
import { setShadows, createStrut, getStandardMat, getCachedGeometry, getCachedMaterial } from '../core/geometryPool.js';
import { createTaperedBranch } from './foliage/shared.js';

// =========================================================================
// 1. RUSTIC POTTERY (Hari / Kolshi) & DRAPED VERANDA CLOTHES (Gamcha)
// =========================================================================
export function createWaterPot({ radius = 0.02, material }) {
  const geo = getCachedGeometry(`water_pot_${radius.toFixed(4)}`, () => {
    const r = radius;
    const pts = [
      new THREE.Vector2(r * 0.45, 0),
      new THREE.Vector2(r * 0.96, r * 0.45),
      new THREE.Vector2(r * 1.0, r * 0.9),
      new THREE.Vector2(r * 0.72, r * 1.38),
      new THREE.Vector2(r * 0.46, r * 1.62),
      new THREE.Vector2(r * 0.62, r * 1.84),
      new THREE.Vector2(r * 0.52, r * 1.88),
      new THREE.Vector2(r * 0.36, r * 1.62),
    ];
    return new THREE.LatheGeometry(pts, 14);
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createDrapedCloth({ width, dropH, color, fabricNormal, seed = 1 }) {
  const segsX = 10;
  const segsY = 12;
  const geo = new THREE.PlaneGeometry(width, dropH, segsX, segsY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const tDown = 0.5 - y / dropH;
    const waveZ =
      Math.sin((x / Math.max(0.01, width)) * Math.PI * 4.0 + seed * 1.7) * 0.0042 * tDown +
      Math.sin(tDown * Math.PI) * 0.0045;
    pos.setZ(i, waveZ);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshPhysicalMaterial({
    color,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35),
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group();
  const front = new THREE.Mesh(geo, mat);
  front.position.set(0, -dropH * 0.5, 0.007);
  const back = new THREE.Mesh(geo, mat);
  back.position.set(0, -dropH * 0.42, -0.007);
  back.scale.y = 0.84;
  const topWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, width, 10, 1, false, 0, Math.PI), mat);
  topWrap.rotation.z = Math.PI / 2;
  topWrap.rotation.x = -Math.PI / 2;
  group.add(front, back, topWrap);
  return setShadows(group, true, true);
}

// =========================================================================
// 2. RUSTIC COURTYARD CLUTTER (Sun-Dried Fuel Clods + Instanced Pebbles & Leaves!)
// =========================================================================
export function createCourtyardFuelCluster({ radius = 0.1, seed = 81, mats }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const warmClodMat = getCachedMaterial('fuel_clod_warm', () =>
    new THREE.MeshStandardMaterial({
      map: mats.plinth.map,
      normalMap: mats.plinth.normalMap,
      color: 0x7a5c41,
      roughness: 0.96,
    })
  );
  const lighterClodMat = getCachedMaterial('fuel_clod_light', () =>
    new THREE.MeshStandardMaterial({
      map: mats.plinth.map,
      normalMap: mats.plinth.normalMap,
      color: 0x947454,
      roughness: 0.95,
    })
  );
  const clodGeo = getCachedGeometry('fuel_clod_geo', () => new THREE.DodecahedronGeometry(1.0, 1));
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.pow(rand(), 0.72) * radius;
    const r = 0.01 + rand() * 0.008;
    const c = new THREE.Mesh(clodGeo, i % 3 === 0 ? lighterClodMat : warmClodMat);
    c.scale.set(r * 1.25, r * (0.34 + rand() * 0.22), r * 1.05);
    c.position.set(Math.cos(a) * d, 0.003 + rand() * 0.003, Math.sin(a) * d);
    c.rotation.set(rand() * 0.5, rand() * 3, rand() * 0.5);
    g.add(c);
  }
  return setShadows(g, true, true);
}

export function createMicroClutterScatter({ pebbles = [], fallenLeaves = [], strawWisps = [], seed = 505 } = {}) {
  const g = new THREE.Group();
  const rand = seededRandom(seed);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  if (pebbles.length > 0) {
    const pebGeo = getCachedGeometry('clutter_pebble', () => new THREE.DodecahedronGeometry(1.0, 0));
    const pebMat = getCachedMaterial('clutter_pebble_mat', () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 })
    );
    const inst = new THREE.InstancedMesh(pebGeo, pebMat, pebbles.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    pebbles.forEach(([x, y, z, r = 0.006], i) => {
      dummy.position.set(x, y + r * 0.32, z);
      dummy.rotation.set(rand() * 3, rand() * 6, rand() * 3);
      dummy.scale.set(r * (0.9 + rand() * 0.5), r * (0.42 + rand() * 0.25), r * (0.8 + rand() * 0.45));
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      const tone = 0.44 + rand() * 0.26;
      col.setRGB(tone * 1.04, tone * 0.92, tone * 0.74);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);
  }

  if (fallenLeaves.length > 0) {
    const leafGeo = getCachedGeometry('clutter_dry_leaf', () => {
      const shape = new THREE.Shape();
      shape.moveTo(0, -1);
      shape.quadraticCurveTo(0.65, -0.2, 0, 1);
      shape.quadraticCurveTo(-0.65, -0.2, 0, -1);
      const geo = new THREE.ShapeGeometry(shape, 4);
      geo.rotateX(-Math.PI / 2);
      return geo;
    });
    const leafMat = getCachedMaterial('clutter_dry_leaf_mat', () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })
    );
    const inst = new THREE.InstancedMesh(leafGeo, leafMat, fallenLeaves.length);
    inst.receiveShadow = true;
    const palette = [0x8c642c, 0xa87a34, 0x6e4f22, 0x7a6c2e, 0x9c6e32];
    fallenLeaves.forEach(([x, y, z, s = 0.01], i) => {
      dummy.position.set(x, y + 0.0018, z);
      dummy.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
      dummy.scale.set(s * (0.75 + rand() * 0.45), 1, s * (0.9 + rand() * 0.5));
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.setHex(palette[Math.floor(rand() * palette.length)]);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);
  }

  if (strawWisps.length > 0) {
    const wispGeo = getCachedGeometry('clutter_straw_wisp', () => new THREE.CylinderGeometry(0.08, 0.04, 1.0, 4));
    const wispMat = getCachedMaterial('clutter_straw_wisp_mat', () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 })
    );
    const inst = new THREE.InstancedMesh(wispGeo, wispMat, strawWisps.length);
    inst.receiveShadow = true;
    strawWisps.forEach(([x, y, z, len = 0.032], i) => {
      dummy.position.set(x, y + 0.0022, z);
      dummy.rotation.set(Math.PI / 2 + (rand() - 0.5) * 0.14, rand() * Math.PI * 2, 0);
      dummy.scale.set(0.012, len * (0.7 + rand() * 0.6), 0.012);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      const shade = 0.72 + rand() * 0.26;
      col.setRGB(shade * 1.05, shade * 0.88, shade * 0.48);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);
  }

  return g;
}

// =========================================================================
// 3. HOLLOW CAST-CONCRETE CEMENT RING & REALISTIC TIED BURLAP COMPOST SACKS
// =========================================================================
export function createCementRing({ outerR = 0.118, innerR = 0.096, height = 0.145, material }) {
  const g = new THREE.Group();
  const segs = 28;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR * 1.015, height, segs, 1, true), material);
  outer.position.y = height * 0.5;
  g.add(outer);

  const innerGeo = new THREE.CylinderGeometry(innerR, innerR, height, segs, 1, true);
  innerGeo.scale(-1, 1, 1);
  const inner = new THREE.Mesh(innerGeo, material);
  inner.position.y = height * 0.5;
  g.add(inner);

  const topLip = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, segs), material);
  topLip.rotation.x = -Math.PI / 2;
  topLip.position.y = height;
  g.add(topLip);

  const bevel = new THREE.Mesh(
    new THREE.TorusGeometry((outerR + innerR) * 0.5, (outerR - innerR) * 0.52, 8, segs),
    material
  );
  bevel.rotation.x = Math.PI / 2;
  bevel.scale.set(1, 1, 0.35);
  bevel.position.y = height - 0.002;
  g.add(bevel);

  return setShadows(g, true, true);
}

/**
 * Realistic slumped, pillowed, rope-tied burlap sack (replaces flat pancake spheres!).
 */
export function createTiedBurlapSack({ width = 0.14, height = 0.056, depth = 0.095, mats, lying = true, seed = 11 } = {}) {
  const g = new THREE.Group();
  if (lying) {
    // Lying pillowed burlap sack with gathered pinched ends & rope tie
    const geo = new THREE.BoxGeometry(width, height, depth, 10, 6, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const nx = vx / (width * 0.5);
      const ny = vy / (height * 0.5);
      const nz = vz / (depth * 0.5);
      const radial = Math.min(1, Math.hypot(nx * 0.85, nz * 0.85));
      // Pillowed belly fullness with softly pinched corners and flattened bottom resting on ground
      const pillowY = Math.cos(radial * Math.PI * 0.44);
      const pinchX = 1 - Math.pow(Math.abs(nx), 3) * 0.22;
      const wrinkle = 1 + Math.sin(vx * 55 + vz * 45 + seed) * 0.045;
      vy = ny > 0 ? vy * (0.55 + 0.65 * pillowY) * wrinkle : vy * (0.72 + 0.28 * pillowY);
      vz *= (0.78 + 0.26 * Math.cos(nx * Math.PI * 0.46)) * wrinkle;
      vx *= pinchX;
      pos.setXYZ(i, vx, vy + height * 0.44, vz);
    }
    geo.computeVertexNormals();
    const sack = new THREE.Mesh(geo, mats.juteSack);
    g.add(sack);

    // Gathered tied sack mouth neck + twine tie at +X end
    const tie = new THREE.Mesh(new THREE.TorusGeometry(depth * 0.2, 0.0032, 6, 12), mats.rope);
    tie.rotation.y = Math.PI / 2;
    tie.position.set(width * 0.45, height * 0.45, 0);
    const ruffle = new THREE.Mesh(new THREE.ConeGeometry(depth * 0.24, width * 0.14, 10), mats.juteSack);
    ruffle.rotation.z = -Math.PI / 2;
    ruffle.position.set(width * 0.52, height * 0.46, 0);
    g.add(tie, ruffle);
  } else {
    // Upright slumped tied compost sack
    const pts = [
      new THREE.Vector2(width * 0.52, 0),
      new THREE.Vector2(width * 0.58, height * 0.28),
      new THREE.Vector2(width * 0.5, height * 0.64),
      new THREE.Vector2(width * 0.24, height * 0.84),
      new THREE.Vector2(width * 0.34, height),
    ];
    const geo = new THREE.LatheGeometry(pts, 16);
    geo.scale(1.0, 1.0, depth / Math.max(0.01, width));
    g.add(new THREE.Mesh(geo, mats.juteSack));
    const tie = new THREE.Mesh(new THREE.TorusGeometry(width * 0.24, 0.003, 6, 12), mats.rope);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = height * 0.84;
    g.add(tie);
  }
  return setShadows(g, true, true);
}

// =========================================================================
// 4. NAVY-BLUE ZIPPERED iDE PRODUCT CARRY BAG (Human-Proportioned ref-10 & ref-11!)
// =========================================================================
export function createNgoProductBag({ scale = 0.48, tex, catalogMeta = null }) {
  const bag = new THREE.Group();
  const s = scale;

  const bW = 0.165 * s;
  const bH = 0.118 * s;
  const bD = 0.092 * s;

  const bodyGeo = new THREE.BoxGeometry(bW, bH, bD, 8, 6, 6);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ty = (vy + bH * 0.5) / bH;
    const belly = 1 + Math.sin(ty * Math.PI) * 0.09 - Math.pow(ty, 2.2) * 0.18;
    const wrinkle = 1 + Math.sin(vx * 95 + vy * 65) * 0.022;
    pos.setXYZ(i, vx * (1 + (1 - ty) * 0.05) * wrinkle, vy, vz * belly * wrinkle);
  }
  bodyGeo.computeVertexNormals();

  const navyPlainMat = new THREE.MeshStandardMaterial({
    color: 0x1e3c6b,
    normalMap: tex.ngoBag.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.42,
    metalness: 0.08,
  });
  const navyLogoMat = new THREE.MeshStandardMaterial({
    map: tex.ngoBag.map,
    normalMap: tex.ngoBag.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.4,
    metalness: 0.08,
  });
  const webbingMat = new THREE.MeshStandardMaterial({
    color: 0x244a7d,
    normalMap: tex.fabricNormal,
    roughness: 0.68,
    metalness: 0.05,
  });
  const zipperMat = getStandardMat(0x14171c, 0.72, 0.0);
  const silverMat = getStandardMat(0xcbd4de, 0.24, 0.82);

  const bodyMesh = new THREE.Mesh(bodyGeo, [
    navyPlainMat,
    navyPlainMat,
    navyPlainMat,
    navyPlainMat,
    navyLogoMat,
    navyLogoMat,
  ]);
  bodyMesh.position.y = bH * 0.5;
  bag.add(bodyMesh);

  const zipMouth = new THREE.Mesh(
    new THREE.BoxGeometry(bW * 0.86, 0.011 * s, 0.024 * s),
    getStandardMat(0x0f1622, 0.95, 0.0)
  );
  zipMouth.position.set(0, bH - 0.002 * s, 0);
  bag.add(zipMouth);

  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.92, 0.005 * s, 0.0045 * s), zipperMat);
    rail.position.set(0, bH + 0.002 * s, sz * 0.014 * s);
    bag.add(rail);
  }
  const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.006 * s, 0.017 * s, 0.005 * s), silverMat);
  pullTab.position.set(bW * 0.48, bH - 0.013 * s, 0);
  pullTab.rotation.z = 0.25;
  bag.add(pullTab);

  // Real-photo NSA catalog packets peeking realistically out of the unzipped bag top!
  const atlasTex = tex.catalogAtlas || tex.catalog?.monimix;
  const peekItems = [
    { x: -0.036, z: 0.002, w: 0.036, h: 0.04, d: 0.014, rot: 0.14, key: 'monimix' },
    { x: 0.005, z: -0.003, w: 0.038, h: 0.044, d: 0.012, rot: -0.1, key: 'joyaBlue' },
    { x: 0.042, z: 0.004, w: 0.03, h: 0.038, d: 0.01, rot: -0.22, key: 'orsaline' },
  ];
  peekItems.forEach((p) => {
    const rect = catalogMeta?.[p.key] || null;
    const mesh = makeBoxProduct(
      p.w * s,
      p.h * s,
      p.d * s,
      atlasTex,
      rect,
      rect?.sideColor || '#e4e0d8',
      false
    );
    mesh.position.set(p.x * s, bH + 0.009 * s, p.z * s);
    mesh.rotation.z = p.rot;
    bag.add(mesh);
  });

  // Sleek proportional webbing carry handles
  for (const sz of [-1, 1]) {
    const handle = createTaperedBranch(
      [
        [-0.04 * s, bH * 0.74, sz * (bD * 0.5 + 0.003 * s)],
        [-0.032 * s, bH + 0.038 * s, sz * (bD * 0.42)],
        [0, bH + 0.046 * s, sz * (bD * 0.34)],
        [0.032 * s, bH + 0.038 * s, sz * (bD * 0.42)],
        [0.04 * s, bH * 0.74, sz * (bD * 0.5 + 0.003 * s)],
      ],
      0.0055 * s,
      0.0055 * s,
      6,
      10,
      webbingMat,
      { flareAmt: 0, gnarlAmp: 0 }
    );
    bag.add(handle);
  }

  // Relaxed shoulder strap coiled neatly on the mat beside the bag
  const strap = createTaperedBranch(
    [
      [-bW * 0.5, bH * 0.6, 0],
      [-bW * 0.58, bH * 0.24, bD * 0.44],
      [-bW * 0.22, 0.007 * s, bD * 0.78],
      [bW * 0.26, 0.007 * s, bD * 0.74],
      [bW * 0.56, bH * 0.26, bD * 0.4],
      [bW * 0.5, bH * 0.6, 0],
    ],
    0.0062 * s,
    0.0062 * s,
    6,
    14,
    webbingMat,
    { flareAmt: 0, gnarlAmp: 0 }
  );
  bag.add(strap);

  const strapPad = new THREE.Mesh(new THREE.BoxGeometry(0.044 * s, 0.01 * s, 0.018 * s), navyPlainMat);
  strapPad.position.set(0.02 * s, 0.007 * s, bD * 0.77);
  bag.add(strapPad);

  return setShadows(bag, true, true);
}

// =========================================================================
// 5. WOVEN PALM-LEAF MAT, SINGLE-ATLAS NSA CATALOG PRODUCTS & WASH HARDWARE
// =========================================================================
export function createWovenPalmLeafMat({ width = 0.96, depth = 0.58, matTex }) {
  const thickness = 0.0028;
  const geo = new THREE.BoxGeometry(width, thickness, depth, 36, 1, 24);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / halfW; // -1..1
    const nz = z / halfD; // -1..1
    const edgeX = Math.abs(nx);
    const edgeZ = Math.abs(nz);
    const edgeFactor = Math.max(0, Math.max(edgeX, edgeZ) - 0.78) / 0.22;

    // Subtle hand-plaited organic edge wobble so the mat never looks like a rigid laser-cut plastic board
    if (edgeX > 0.96) {
      x += Math.sin(z * 38 + (nx > 0 ? 1.1 : 3.4)) * 0.0014 + Math.cos(z * 67) * 0.0007;
    }
    if (edgeZ > 0.96) {
      z += Math.sin(x * 34 + (nz > 0 ? 2.2 : 0.6)) * 0.0014 + Math.cos(x * 61) * 0.0007;
    }

    // Gentle natural ground-hugging creases & tiny corner lift characteristic of dried coconut-palm pati
    const cornerBoost = Math.pow(edgeX * edgeZ, 2.2) * 0.0018;
    const ripple =
      Math.sin(x * 13 + z * 8.5) * 0.00075 +
      Math.cos(x * 9.5 - z * 12) * 0.0006 +
      Math.sin(x * 23 - z * 19) * 0.00028 +
      edgeFactor * edgeFactor * 0.0012 * (0.45 + 0.55 * Math.sin(x * 19 + z * 17)) +
      cornerBoost;

    // Softly pinch outer top rim slightly downward so the folded edge hugs the sandy courtyard naturally
    const rimBevel = y > 0 ? -Math.max(0, Math.max(edgeX, edgeZ) - 0.92) * 0.006 : 0;
    pos.setXYZ(i, x, y + ripple + rimBevel, z);
  }

  // Ensure uv1 exists for Three.js aoMap support
  if (!geo.attributes.uv1 && geo.attributes.uv) {
    geo.setAttribute('uv1', geo.attributes.uv);
  }
  geo.computeVertexNormals();

  const topMat = new THREE.MeshStandardMaterial({
    map: matTex.map,
    normalMap: matTex.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: matTex.roughnessMap || null,
    roughness: matTex.roughnessMap ? 1.0 : 0.94,
    aoMap: matTex.aoMap || null,
    aoMapIntensity: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });

  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x8f7748,
    map: matTex.map,
    normalMap: matTex.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Crisp miniature boxed or pouch catalog product using ONE shared WebP sprite atlas texture!
 * Remaps the BoxGeometry UV coordinates into `rect` so all 35+ products share only 2 GPU materials!
 */
export function makeBoxProduct(w, h, d, atlasTex, rect = null, sideColor = '#e8e6e0', glossy = false) {
  const faceMat = getCachedMaterial(`catalog_face_${glossy ? 'gloss' : 'matte'}`, () =>
    new THREE.MeshStandardMaterial({
      map: atlasTex,
      roughness: glossy ? 0.34 : 0.48,
      metalness: glossy ? 0.14 : 0.02,
    })
  );
  const sideHex = typeof sideColor === 'string' ? new THREE.Color(sideColor).getHex() : sideColor;
  const sideMat = getStandardMat(sideHex, 0.62, 0.02);
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rect) {
    const uv = geo.attributes.uv;
    const uSpan = rect.u1 - rect.u0;
    const vSpan = rect.v1 - rect.v0;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, rect.u0 + uv.getX(i) * uSpan, rect.v0 + uv.getY(i) * vSpan);
    }
    uv.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(geo, [sideMat, sideMat, faceMat, sideMat, faceMat, faceMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createSatoTapMiniature(s = 1.0) {
  const g = new THREE.Group();
  const blueMat = getStandardMat(0x1470eb, 0.26, 0.06);
  const darkBlueMat = getStandardMat(0x0c4ba6, 0.34, 0.06);
  const soapMat = getStandardMat(0xf296b4, 0.42, 0.0);
  const bottleLabelMat = getStandardMat(0x1b7fd4, 0.34, 0.04);
  const waterMat = getStandardMat(0xc4e6f8, 0.14, 0.02, {
    transparent: true,
    opacity: 0.54,
  });
  const petGlassMat = getStandardMat(0xf0f8ff, 0.1, 0.05, {
    transparent: true,
    opacity: 0.36,
  });

  // 1. Flared bottom mounting flange & tapered cobalt-blue molded SATO Tap base body
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.0185 * s, 0.0205 * s, 0.0026 * s, 16), blueMat);
  flange.position.y = 0.0013 * s;
  g.add(flange);

  const bodyH = 0.025 * s;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * s, 0.018 * s, bodyH, 16), blueMat);
  body.position.y = 0.0024 * s + bodyH * 0.5;
  g.add(body);

  // Recessed concave top funnel collar rim where the inverted water bottle seats
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0145 * s, 0.0022 * s, 8, 16), blueMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.0024 * s + bodyH;
  g.add(rim);

  const collarWell = new THREE.Mesh(new THREE.CylinderGeometry(0.0115 * s, 0.007 * s, 0.004 * s, 14), darkBlueMat);
  collarWell.position.y = 0.0024 * s + bodyH - 0.001 * s;
  g.add(collarWell);

  // Front arched nozzle cutout shadow recess + iconic projecting rounded blue toggle spout (+Z) & rear wing (-Z)
  const archRecess = new THREE.Mesh(new THREE.CylinderGeometry(0.0068 * s, 0.0068 * s, 0.014 * s, 10), darkBlueMat);
  archRecess.position.set(0, 0.009 * s, 0.0135 * s);
  g.add(archRecess);

  const spoutBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0052 * s, 0.0058 * s, 0.022 * s, 10), blueMat);
  spoutBarrel.rotation.x = Math.PI / 2;
  spoutBarrel.scale.set(1.05, 1.0, 0.88);
  spoutBarrel.position.set(0, 0.0095 * s, 0.018 * s);
  const spoutTip = new THREE.Mesh(new THREE.SphereGeometry(0.0053 * s, 10, 8), blueMat);
  spoutTip.scale.set(1.04, 0.88, 1.0);
  spoutTip.position.set(0, 0.0095 * s, 0.029 * s);
  g.add(spoutBarrel, spoutTip);

  // Matching short rear pivot wing protruding behind the main housing
  const rearKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.004 * s, 0.0045 * s, 0.011 * s, 8), blueMat);
  rearKnob.rotation.x = Math.PI / 2;
  rearKnob.position.set(0, 0.0125 * s, -0.0185 * s);
  g.add(rearKnob);

  // 2. Molded blue side soap dish tray (+X side, matching real SATO Tap!) + pastel-pink soap bar
  const trayX = 0.0245 * s;
  const trayZ = 0.003 * s;
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.021 * s, 0.0028 * s, 0.019 * s), blueMat);
  trayBase.position.set(trayX, 0.0018 * s, trayZ);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.0096 * s, 0.0017 * s, 7, 14), blueMat);
  trayRim.rotation.x = Math.PI / 2;
  trayRim.scale.set(1.12, 1.0, 1.0);
  trayRim.position.set(trayX, 0.0038 * s, trayZ);
  g.add(trayBase, trayRim);

  const soapBar = new THREE.Mesh(new THREE.SphereGeometry(0.0058 * s, 10, 8), soapMat);
  soapBar.scale.set(1.08, 0.56, 1.38);
  soapBar.position.set(trayX + 0.0008 * s, 0.0064 * s, trayZ);
  soapBar.rotation.y = -0.18;
  g.add(soapBar);

  // 3. Inverted Clear PET Water Bottle seated upside-down on top of the blue collar
  const bottleBaseY = 0.0024 * s + bodyH - 0.0015 * s;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0112 * s, 0.0055 * s, 0.009 * s, 14), petGlassMat);
  neck.position.y = bottleBaseY + 0.0045 * s;

  const labelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0116 * s, 0.0114 * s, 0.0085 * s, 14), bottleLabelMat);
  labelBand.position.y = bottleBaseY + 0.0135 * s;

  const waterFillH = 0.028 * s;
  const waterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.0102 * s, 0.0102 * s, waterFillH, 12), waterMat);
  waterCore.position.y = bottleBaseY + 0.011 * s + waterFillH * 0.5;

  const bottleH = 0.036 * s;
  const bottleWall = new THREE.Mesh(new THREE.CylinderGeometry(0.0116 * s, 0.0114 * s, bottleH, 14), petGlassMat);
  bottleWall.position.y = bottleBaseY + 0.009 * s + bottleH * 0.5;

  const bottleTopDome = new THREE.Mesh(new THREE.SphereGeometry(0.0114 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), petGlassMat);
  bottleTopDome.scale.set(1, 0.52, 1);
  bottleTopDome.position.y = bottleBaseY + 0.009 * s + bottleH;

  g.add(neck, labelBand, waterCore, bottleWall, bottleTopDome);

  return setShadows(g, true, true);
}

/**
 * Complete Village SATO Tap Handwashing Station:
 * Authentic blue SATO Tap + inverted clear PET bottle + pink soap bar mounted on a sturdy
 * village bamboo or wooden stand, paired with a catch basin beneath the front toggle spout!
 */
export function createSatoTapStation({
  scale = 1.0,
  standHeight = 0.135,
  standStyle = 'bamboo',
  mats,
  satoGlb = null,
}) {
  const station = new THREE.Group();
  station.name = 'sato_tap_handwashing_station';

  const topW = 0.088 * scale;
  const topD = 0.072 * scale;
  const legSpreadX = topW * 0.44;
  const legSpreadZ = topD * 0.42;
  const footSpreadX = legSpreadX * 1.16;
  const footSpreadZ = legSpreadZ * 1.16;
  const legMat = standStyle === 'wood' ? mats.weatheredTimber : mats.bamboo;
  const legR = (standStyle === 'wood' ? 0.0052 : 0.0058) * scale;

  // Compact concrete/mud base pad under stand for grounded miniature presentation
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(topW * 0.85, topW * 0.9, 0.008 * scale, 14),
    mats.concreteRing
  );
  pad.position.set(0, 0.004 * scale, 0.012 * scale);
  station.add(pad);

  const baseY = 0.007 * scale;
  const topY = baseY + standHeight;

  // 4 tapered legs + mid horizontal tie braces
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  corners.forEach(([sx, sz]) => {
    station.add(
      createStrut(
        [sx * footSpreadX, baseY, sz * footSpreadZ],
        [sx * legSpreadX, topY, sz * legSpreadZ],
        legR,
        legMat,
        standStyle === 'wood' ? 4 : 7
      )
    );
  });

  const midY = baseY + standHeight * 0.44;
  const midX = THREE.MathUtils.lerp(footSpreadX, legSpreadX, 0.44);
  const midZ = THREE.MathUtils.lerp(footSpreadZ, legSpreadZ, 0.44);
  for (let i = 0; i < 4; i++) {
    const [sx1, sz1] = corners[i];
    const [sx2, sz2] = corners[(i + 1) % 4];
    station.add(createStrut([sx1 * midX, midY, sz1 * midZ], [sx2 * midX, midY, sz2 * midZ], legR * 0.72, legMat, 6));
  }

  // Slatted wooden/bamboo tabletop shelf
  const slatCount = 4;
  const slatD = (topD / slatCount) * 0.84;
  for (let i = 0; i < slatCount; i++) {
    const sz = -topD * 0.5 + (i + 0.5) * (topD / slatCount);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(topW, 0.007 * scale, slatD), mats.weatheredTimber);
    slat.position.set(0, topY + 0.0035 * scale, sz);
    station.add(slat);
  }

  // Mount the authentic SATO Tap slightly forward so its blue spout projects cleanly past the front edge!
  if (satoGlb) {
    const sato = satoGlb.clone(true);
    const box = new THREE.Box3().setFromObject(sato);
    const satoScale = (0.072 * scale) / Math.max(0.01, box.max.y - box.min.y);
    sato.scale.setScalar(satoScale);
    sato.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(sato);
    sato.position.set(0, topY + 0.007 * scale - scaledBox.min.y, topD * 0.1);
    station.add(sato);
  } else {
    const sato = createSatoTapMiniature(scale * 1.05);
    sato.position.set(-0.009 * scale, topY + 0.007 * scale, topD * 0.14);
    station.add(sato);
  }

  // Small runoff catch bucket/bowl on the ground directly beneath the projecting toggle spout
  const catchMat = getStandardMat(0x5a6872, 0.55, 0.15);
  const catchBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022 * scale, 0.016 * scale, 0.02 * scale, 12),
    catchMat
  );
  catchBowl.position.set(-0.009 * scale, baseY + 0.01 * scale, topD * 0.56);
  const catchWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.019 * scale, 12),
    getStandardMat(0x52889c, 0.18, 0.05)
  );
  catchWater.rotation.x = -Math.PI / 2;
  catchWater.position.set(-0.009 * scale, baseY + 0.016 * scale, topD * 0.56);
  station.add(catchBowl, catchWater);

  return setShadows(station, true, true);
}

export function createLifebuoyPumpBottle(s = 1.0) {
  const g = new THREE.Group();
  const whiteMat = getStandardMat(0xf4f6f8, 0.3, 0.02);
  const blueMat = getStandardMat(0x1f5098, 0.32, 0.04);
  const redMat = getStandardMat(0xd41c24, 0.4, 0.0);

  // Sculpted curved bottle profile
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.0135 * s, 0),
    new THREE.Vector2(0.0145 * s, 0.014 * s),
    new THREE.Vector2(0.012 * s, 0.032 * s),
    new THREE.Vector2(0.006 * s, 0.039 * s),
  ];
  const bottleGeo = new THREE.LatheGeometry(pts, 14);
  bottleGeo.scale(1.12, 1.0, 0.72);
  const bottle = new THREE.Mesh(bottleGeo, whiteMat);
  g.add(bottle);

  // Iconic curved red Lifebuoy cross emblem badge on front
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.017 * s, 0.015 * s, 0.002 * s), redMat);
  label.position.set(0, 0.019 * s, 0.0102 * s);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.009 * s, 0.0026 * s, 0.0024 * s), whiteMat);
  crossH.position.set(0, 0.02 * s, 0.0106 * s);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.0026 * s, 0.009 * s, 0.0024 * s), whiteMat);
  crossV.position.set(0, 0.02 * s, 0.0106 * s);
  g.add(label, crossH, crossV);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0062 * s, 0.0072 * s, 0.007 * s, 10), blueMat);
  collar.position.y = 0.041 * s;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0026 * s, 0.0026 * s, 0.008 * s, 8), blueMat);
  neck.position.y = 0.048 * s;
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.004 * s, 0.0038 * s, 0.015 * s), blueMat);
  nozzle.position.set(0, 0.052 * s, 0.0055 * s);
  g.add(collar, neck, nozzle);

  return setShadows(g, true, true);
}

export function createFilterFunnelMiniature(s = 1.0) {
  const g = new THREE.Group();
  const indigoMat = getStandardMat(0x283068, 0.38, 0.06);
  const paperMat = getStandardMat(0xb88b54, 0.9, 0.0, { side: THREE.DoubleSide });

  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * s, 0.004 * s, 0.022 * s, 14, 1, true), indigoMat);
  cone.position.y = 0.017 * s;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.0036 * s, 0.003 * s, 0.008 * s, 8), indigoMat);
  spout.position.y = 0.004 * s;
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.0138 * s, 0.0055 * s, 0.017 * s, 12, 1, true), paperMat);
  paper.position.y = 0.024 * s;
  g.add(cone, spout, paper);
  return setShadows(g, true, true);
}

export function createSandalPair({ soleColor = 0x224b7a, strapColor = 0xe8e4dc, scale = 1.0 } = {}) {
  const pair = new THREE.Group();
  const soleMat = getStandardMat(soleColor, 0.85, 0.0);
  const strapMat = getStandardMat(strapColor, 0.75, 0.0);

  const soleGeo = getCachedGeometry('sandal_sole_geo', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.006, -0.017);
    shape.quadraticCurveTo(-0.0085, 0.0, -0.0075, 0.014);
    shape.quadraticCurveTo(0, 0.019, 0.0075, 0.014);
    shape.quadraticCurveTo(0.0085, 0.0, 0.006, -0.017);
    shape.quadraticCurveTo(0, -0.0195, -0.006, -0.017);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0008,
      bevelSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  });

  const strapGeo = getCachedGeometry('sandal_strap_geo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.006, 0.0045, -0.002),
      new THREE.Vector3(0, 0.009, 0.008),
      new THREE.Vector3(0.006, 0.0045, -0.002),
    ]);
    return new THREE.TubeGeometry(curve, 8, 0.0014, 5, false);
  });

  for (const side of [-1, 1]) {
    const slipper = new THREE.Group();
    const sole = new THREE.Mesh(soleGeo, soleMat);
    const strap = new THREE.Mesh(strapGeo, strapMat);
    slipper.add(sole, strap);
    slipper.position.set(side * 0.012 * scale, 0, side * 0.002 * scale);
    slipper.rotation.y = side * -0.08;
    slipper.scale.setScalar(scale);
    pair.add(slipper);
  }
  return setShadows(pair, true, true);
}

// =========================================================================
// 6. RICH AUTHENTIC NGO UTHAN BOITHOK & BANGLADESHI VERANDA DETAIL PROPS!
// =========================================================================

/**
 * Tabletop/mat-top A-Frame NSA Counseling Flipchart Easel with spiral rings!
 */
export function createCounselingFlipchartEasel({ flipchartTex }) {
  const g = new THREE.Group();
  const boardMat = getStandardMat(0x22385c, 0.65, 0.05);
  const pageMat = new THREE.MeshStandardMaterial({ map: flipchartTex, roughness: 0.56 });
  const ringMat = getStandardMat(0xc4ccd4, 0.28, 0.78);

  const w = 0.095;
  const h = 0.115;

  // Front leaning display board + back cardboard A-frame prop leg
  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), [
    boardMat,
    boardMat,
    boardMat,
    boardMat,
    pageMat,
    boardMat,
  ]);
  frontBoard.position.set(0, h * 0.46, 0.018);
  frontBoard.rotation.x = -0.34;
  g.add(frontBoard);

  const backLeg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.94, 0.004), boardMat);
  backLeg.position.set(0, h * 0.44, -0.022);
  backLeg.rotation.x = 0.34;
  g.add(backLeg);

  // Spiral binding rings along top ridge
  for (let i = -3; i <= 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.001, 5, 10), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(i * 0.012, h * 0.91, -0.002);
    g.add(ring);
  }
  return setShadows(g, true, true);
}

/**
 * Open Attendance & Sales Register Notebook + Ballpoint Pen + Zippered Cash Pouch!
 */
export function createMeetingRegisterAndCashProps() {
  const g = new THREE.Group();
  const coverMat = getStandardMat(0x284e7c, 0.65, 0.04);
  const pageMat = getStandardMat(0xf4efe2, 0.85, 0.0);
  const ruleMat = getStandardMat(0x7c8ea4, 0.8, 0.0);
  const penMat = getStandardMat(0x1a5cb8, 0.35, 0.15);
  const pouchMat = getStandardMat(0x7d2638, 0.72, 0.04);
  const zipMat = getStandardMat(0xd4b24c, 0.3, 0.7);

  // Open ledger book
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.003, 0.062), coverMat);
  cover.position.y = 0.0015;
  g.add(cover);

  for (const side of [-1, 1]) {
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.004, 0.056), pageMat);
    page.position.set(side * 0.021, 0.004, 0);
    page.rotation.z = side * -0.04;
    g.add(page);
    for (let r = 0; r < 4; r++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0008, 0.0015), ruleMat);
      line.position.set(side * 0.021, 0.0063, -0.018 + r * 0.012);
      g.add(line);
    }
  }

  // Ballpoint pen resting diagonally on right page
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0014, 0.048, 6), penMat);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.42;
  pen.position.set(0.02, 0.0082, 0.006);
  g.add(pen);

  // Small zippered cash/coin pouch beside ledger
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.026), pouchMat);
  pouch.position.set(-0.072, 0.007, 0.008);
  pouch.rotation.y = 0.28;
  const pZip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0025, 0.003), zipMat);
  pZip.position.set(-0.072, 0.0145, 0.008);
  pZip.rotation.y = 0.28;
  g.add(pouch, pZip);

  return setShadows(g, true, true);
}

/**
 * Rural Bangladeshi Hospitality Tray: Stainless/Aluminum Water Pitcher (Jog) + 3 Steel Tumblers!
 */
export function createHospitalityTray() {
  const g = new THREE.Group();
  const steelMat = getStandardMat(0xc5cdd2, 0.26, 0.78);
  const lidMat = getStandardMat(0x215b99, 0.36, 0.08);
  const trayMat = getStandardMat(0x9ca4aa, 0.34, 0.68);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.005, 18), trayMat);
  tray.position.y = 0.0025;
  g.add(tray);

  // Water jug (Jog)
  const jugPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.015, 0),
    new THREE.Vector2(0.018, 0.018),
    new THREE.Vector2(0.015, 0.042),
    new THREE.Vector2(0.013, 0.056),
    new THREE.Vector2(0.016, 0.062),
  ];
  const jug = new THREE.Mesh(new THREE.LatheGeometry(jugPts, 14), steelMat);
  jug.position.set(-0.012, 0.005, -0.006);
  const jugLid = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.005, 12), lidMat);
  jugLid.position.set(-0.012, 0.067, -0.006);
  const jugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 6, 12, Math.PI), steelMat);
  jugHandle.position.set(-0.026, 0.034, -0.006);
  jugHandle.rotation.z = Math.PI / 2;
  g.add(jug, jugLid, jugHandle);

  // 3 small steel drinking glasses (tumblers)
  [
    [0.022, -0.016],
    [0.024, 0.012],
    [-0.002, 0.024],
  ].forEach(([gx, gz]) => {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0066, 0.022, 10), steelMat);
    glass.position.set(gx, 0.016, gz);
    g.add(glass);
  });

  return setShadows(g, true, true);
}

/**
 * Traditional Bengali Woven Palm-Leaf Hand Fan (Haat Pakha) with crimson cloth edge!
 */
export function createPalmHandFan() {
  const g = new THREE.Group();
  const leafMat = getStandardMat(0xcbb070, 0.88, 0.0);
  const trimMat = getStandardMat(0x9e242c, 0.84, 0.0);
  const stemMat = getStandardMat(0x8c6d3e, 0.82, 0.0);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.0024, 16), leafMat);
  disc.scale.set(1.08, 1.0, 0.92);
  disc.position.y = 0.002;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0024, 5, 18), trimMat);
  trim.rotation.x = Math.PI / 2;
  trim.scale.set(1.08, 0.92, 1.0);
  trim.position.y = 0.0022;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0026, 0.072, 6), stemMat);
  stem.rotation.z = Math.PI / 2;
  stem.position.set(-0.044, 0.0025, 0);
  g.add(disc, trim, stem);
  return setShadows(g, true, true);
}

/**
 * Slumped Rural Cloth/Jute Shopping Bag (Jhola) sitting beside a community member!
 */
export function createBuyerJholaBag({ color = 0x8f3a2a, fabricNormal = null } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    normalMap: fabricNormal,
    roughness: 0.9,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.034, 0.032, 4, 3, 3), mat);
  body.scale.set(1.04, 0.92, 1.0);
  body.position.y = 0.017;
  g.add(body);
  for (const sz of [-0.012, 0.012]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 5, 10, Math.PI), mat);
    loop.position.set(0, 0.032, sz);
    g.add(loop);
  }
  return setShadows(g, true, true);
}

/**
 * Iconic Bangladeshi Woven Hourglass Cane Stool (Mora) for veranda!
 */
export function createCaneMoraStool({ mats }) {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.031, 0.022),
    new THREE.Vector2(0.025, 0.042),
    new THREE.Vector2(0.032, 0.064),
    new THREE.Vector2(0.038, 0.082),
    new THREE.Vector2(0.036, 0.085),
    new THREE.Vector2(0.001, 0.086),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mats.bambooMat);
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0036, 6, 16), mats.bamboo);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 0.082;
  const rimBot = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0036, 6, 16), mats.bamboo);
  rimBot.rotation.x = Math.PI / 2;
  rimBot.position.y = 0.0036;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.003, 6, 16), mats.rope);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.042;
  g.add(body, rimTop, rimBot, band);
  return setShadows(g, true, true);
}

/**
 * Rolled Spare Palm-Leaf Mat (Pati) tied with jute rope leaning in veranda corner!
 */
export function createRolledPatiMat({ mats }) {
  const g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.24, 14), mats.bambooMat);
  roll.position.y = 0.12;
  g.add(roll);
  for (const ry of [0.07, 0.17]) {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0022, 5, 12), mats.rope);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = ry;
    g.add(tie);
  }
  return setShadows(g, true, true);
}

/**
 * Classic Bangladeshi Woven Bamboo Winnowing Tray (Kula)!
 */
export function createBambooKula({ mats }) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.004, 0.095), mats.bambooMat);
  g.add(base);
  const backLip = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.014, 0.005), mats.bamboo);
  backLip.position.set(0, 0.007, -0.046);
  const leftLip = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.011, 0.088), mats.bamboo);
  leftLip.position.set(-0.038, 0.0055, -0.004);
  const rightLip = leftLip.clone();
  rightLip.position.x = 0.038;
  g.add(backLip, leftLip, rightLip);
  return setShadows(g, true, true);
}

/**
 * Traditional Miniature Rural Kerosene Hurricane Lantern (Hariken)!
 */
export function createKeroseneLantern() {
  const g = new THREE.Group();
  const tinMat = getStandardMat(0x8e2420, 0.42, 0.55);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff4d6,
    transparent: true,
    opacity: 0.48,
    roughness: 0.12,
    metalness: 0.0,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.013, 12), tinMat);
  base.position.y = 0.0065;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), glassMat);
  globe.scale.set(0.95, 1.35, 0.95);
  globe.position.y = 0.025;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.01, 10), tinMat);
  cap.position.y = 0.042;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0014, 5, 10, Math.PI), getStandardMat(0x4a4e54, 0.4, 0.7));
  handle.position.y = 0.045;
  g.add(base, globe, cap, handle);
  return setShadows(g, true, true);
}

/**
 * Traditional Rural Coconut-Rib Hand Broom (Sholar Jharu)!
 */
export function createHandBroom({ mats }) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.007, 0.045, 7), mats.rope);
  handle.position.y = 0.095;
  const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.095, 10), mats.straw);
  bristles.position.y = 0.048;
  g.add(handle, bristles);
  return setShadows(g, true, true);
}

/**
 * 3-Tier Rustic Bamboo Seedling Nursery Tray Rack (Bij Theke Chara Bananor Pro-Tray System)
 * Authentic rural Bangladeshi homestead nursery stand built from lashed split bamboo
 * holding 6 multi-cell dark charcoal plastic seedling pro-trays filled with Kecho Sar
 * vermicompost + cocopeat across 3 realistic growth stages:
 *   - Bottom Tier: Freshly sown compost cells & tiny emerging cotyledon sprouts (Lau/Kumra)
 *   - Middle Tier: Young slender Kacha Morich (chili) & Tomato seedlings (chara)
 *   - Top Tier: Transplant-ready broad-leaf Begun (brinjal) & Kopi seedlings (chara)
 * Plus 2 spare empty pro-trays tucked cleanly on the ground beneath the bottom shelf.
 */
export function createSeedlingTrayRack({
  mats,
  tiers = 3,
  width = 0.30,
  depth = 0.108,
  height = 0.236,
  seed = 707,
}) {
  const g = new THREE.Group();
  g.name = 'bamboo_seedling_tray_rack';
  const rand = seededRandom(seed);

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const postR = 0.0068;

  // Materials — realistic matte charcoal plastic pro-trays, moist dark kecho sar soil, & lively fresh greens
  const trayPlasticMat = getStandardMat(0x202328, 0.54, 0.06);
  const trayGridMat = getStandardMat(0x16191d, 0.62, 0.04);
  const compostSoilMat = getStandardMat(0x2d2017, 0.96, 0.0);
  const stemLightMat = getStandardMat(0x7cb342, 0.72, 0.0);
  const stemMidMat = getStandardMat(0x558b2f, 0.70, 0.0);
  const stemPurpleTintMat = getStandardMat(0x4c6b32, 0.72, 0.0);
  const sproutMat = getStandardMat(0x95cf44, 0.62, 0.02);
  const morichLeafMat = getStandardMat(0x4f9c2d, 0.58, 0.02);
  const tomatoLeafMat = getStandardMat(0x3f8828, 0.64, 0.02);
  const begunLeafMat = getStandardMat(0x387a26, 0.60, 0.02);
  const kopiLeafMat = getStandardMat(0x5da93a, 0.55, 0.02);
  const tagMat = getStandardMat(0xe5d3a8, 0.82, 0.0);
  const seedSpeckMat = getStandardMat(0xd9c28c, 0.85, 0.0);

  // 1. FOUR VERTICAL BAMBOO CORNER POSTS + BACK X-BRACE + SIDE BRACES
  const corners = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];
  for (const [cx, cz] of corners) {
    g.add(createStrut([cx, 0, cz], [cx, height, cz], postR, mats.bamboo, 7));
  }
  // Center back vertical stabilizer post so the 30cm span looks structurally sturdy
  g.add(createStrut([0, 0, -halfD], [0, height - 0.012, -halfD], postR * 0.78, mats.bamboo, 6));

  // Diagonal bamboo X-brace on the back face (classic rural bamboo joinery)
  g.add(createStrut([-halfW, 0.035, -halfD - 0.002], [halfW, height - 0.030, -halfD - 0.002], 0.0044, mats.bamboo, 6));
  g.add(createStrut([halfW, 0.035, -halfD - 0.002], [-halfW, height - 0.030, -halfD - 0.002], 0.0044, mats.bamboo, 6));

  // Shelf elevations (generous vertical clearance so every tier's green seedlings read clearly)
  const tierYs = tiers === 2 ? [0.068, 0.162] : [0.052, 0.128, 0.204];

  // Shared geometries for pro-tray micro-details (watertight closed volumes for 3D printing!)
  const knotGeo = new THREE.TorusGeometry(postR * 1.28, 0.0023, 5, 8);
  const stemGeo = new THREE.CylinderGeometry(0.0011, 0.0015, 1.0, 5);
  const leafGeo = new THREE.SphereGeometry(0.0042, 6, 5);
  leafGeo.scale(1.35, 0.24, 0.72);
  const roundLeafGeo = new THREE.SphereGeometry(0.0052, 6, 5);
  roundLeafGeo.scale(1.15, 0.22, 0.96);
  const sproutLeafGeo = new THREE.SphereGeometry(0.0028, 5, 4);
  sproutLeafGeo.scale(1.3, 0.28, 0.65);

  const trayW = (width - 0.044) * 0.5; // ~0.128 per tray (2 trays per shelf)
  const trayD = depth - 0.018;         // ~0.090 deep
  const trayH = 0.0125;
  const cols = 5;
  const rows = 3;

  // Helper: build one multi-cell black plastic seedling pro-tray with rich soil & baby chara
  function buildProTray(stageIndex, isRight) {
    const tray = new THREE.Group();

    // Outer tapered black plastic tray body (solid closed hull)
    const body = new THREE.Mesh(new THREE.BoxGeometry(trayW, trayH, trayD), trayPlasticMat);
    body.position.y = trayH * 0.5;
    tray.add(body);

    // Crisp molded overhanging top lip around all 4 edges
    const lipThick = 0.0032;
    const lipH = 0.0036;
    const lipTopY = trayH + 0.0005;
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(trayW + 0.004, lipH, lipThick), trayPlasticMat);
    frontLip.position.set(0, lipTopY, trayD * 0.5);
    const backLip = frontLip.clone();
    backLip.position.z = -trayD * 0.5;
    const leftLip = new THREE.Mesh(new THREE.BoxGeometry(lipThick, lipH, trayD + 0.004), trayPlasticMat);
    leftLip.position.set(-trayW * 0.5, lipTopY, 0);
    const rightLip = leftLip.clone();
    rightLip.position.x = trayW * 0.5;
    tray.add(frontLip, backLip, leftLip, rightLip);

    // Rich dark moist vermicompost + cocopeat fill sitting slightly recessed inside the rim
    const soilW = trayW - 0.006;
    const soilD = trayD - 0.006;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(soilW, 0.004, soilD), compostSoilMat);
    soil.position.y = trayH - 0.0004;
    tray.add(soil);

    // Crisp charcoal cell divider matrix (5 cols × 3 rows = 15 cells per tray!)
    const cellW = soilW / cols;
    const cellD = soilD / rows;
    for (let c = 1; c < cols; c++) {
      const divX = -soilW * 0.5 + c * cellW;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0032, soilD), trayGridMat);
      bar.position.set(divX, trayH + 0.0012, 0);
      tray.add(bar);
    }
    for (let r = 1; r < rows; r++) {
      const divZ = -soilD * 0.5 + r * cellD;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(soilW, 0.0032, 0.0018), trayGridMat);
      bar.position.set(0, trayH + 0.0012, divZ);
      tray.add(bar);
    }

    // Tiny bamboo variety marker label tucked into one back corner of every tray
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.018, 0.0014), tagMat);
    tag.position.set(isRight ? soilW * 0.42 : -soilW * 0.42, trayH + 0.008, -soilD * 0.36);
    tag.rotation.z = (isRight ? -1 : 1) * 0.14;
    tray.add(tag);

    // Populate every cell with authentic stage-specific baby vegetable seedlings (chara)!
    const soilTopY = trayH + 0.0015;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = -soilW * 0.5 + (c + 0.5) * cellW + (rand() - 0.5) * 0.003;
        const cz = -soilD * 0.5 + (r + 0.5) * cellD + (rand() - 0.5) * 0.003;

        if (stageIndex === 0) {
          // BOTTOM TIER: Freshly sown & newly emerging cotyledon sprouts (Bij Bopon / Lau-Kumra)
          if (!isRight && rand() < 0.24) {
            // Freshly sown cell with tiny cream seed / compost mound
            const speck = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 5, 4), seedSpeckMat);
            speck.position.set(cx, soilTopY + 0.0008, cz);
            tray.add(speck);
            continue;
          }
          const sh = (isRight ? 0.011 : 0.007) + rand() * 0.005;
          const stem = new THREE.Mesh(stemGeo, stemLightMat);
          stem.scale.set(0.85, sh, 0.85);
          stem.position.set(cx, soilTopY + sh * 0.5, cz);
          stem.rotation.z = (rand() - 0.5) * 0.22;
          tray.add(stem);

          const baseYaw = rand() * Math.PI * 2;
          const pairCount = isRight ? 2 : 2;
          for (let l = 0; l < pairCount; l++) {
            const ang = baseYaw + l * Math.PI + (rand() - 0.5) * 0.3;
            const lf = new THREE.Mesh(isRight ? leafGeo : sproutLeafGeo, sproutMat);
            const ls = isRight ? 0.85 + rand() * 0.25 : 0.75 + rand() * 0.25;
            lf.scale.multiplyScalar(ls);
            lf.position.set(
              cx + Math.cos(ang) * 0.0028 * ls,
              soilTopY + sh + 0.0005,
              cz + Math.sin(ang) * 0.0028 * ls
            );
            lf.rotation.set(0.22, -ang, 0.25);
            tray.add(lf);
          }
        } else if (stageIndex === 1) {
          // MIDDLE TIER: Young Kacha Morich (left) & Tomato (right) seedlings (chara)
          const sh = 0.016 + rand() * 0.009;
          const stem = new THREE.Mesh(stemGeo, stemMidMat);
          stem.scale.set(1.0, sh, 1.0);
          stem.position.set(cx, soilTopY + sh * 0.5, cz);
          stem.rotation.set((rand() - 0.5) * 0.16, 0, (rand() - 0.5) * 0.16);
          tray.add(stem);

          const lMat = isRight ? tomatoLeafMat : morichLeafMat;
          const leafCount = isRight ? 4 : 3;
          const baseYaw = rand() * Math.PI * 2;
          for (let l = 0; l < leafCount; l++) {
            const ang = baseYaw + (l / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
            const lf = new THREE.Mesh(leafGeo, lMat);
            const ls = (isRight ? 0.95 : 1.02) + rand() * 0.28;
            lf.scale.multiplyScalar(ls);
            const hOff = l === 0 ? sh * 0.72 : sh;
            lf.position.set(
              cx + Math.cos(ang) * 0.0042 * ls,
              soilTopY + hOff + 0.001,
              cz + Math.sin(ang) * 0.0042 * ls
            );
            lf.rotation.set(0.28 + rand() * 0.16, -ang, 0.22);
            tray.add(lf);
          }
        } else {
          // TOP TIER: Lush transplant-ready Begun (left) & Kopi/Shak (right) chara!
          const sh = 0.018 + rand() * 0.010;
          const stem = new THREE.Mesh(stemGeo, isRight ? stemMidMat : stemPurpleTintMat);
          stem.scale.set(1.25, sh, 1.25);
          stem.position.set(cx, soilTopY + sh * 0.5, cz);
          stem.rotation.set((rand() - 0.5) * 0.14, 0, (rand() - 0.5) * 0.14);
          tray.add(stem);

          const lMat = isRight ? kopiLeafMat : begunLeafMat;
          const leafCount = isRight ? 5 : 4;
          const baseYaw = rand() * Math.PI * 2;
          for (let l = 0; l < leafCount; l++) {
            const ang = baseYaw + (l / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.3;
            const lf = new THREE.Mesh(roundLeafGeo, lMat);
            const ls = 0.96 + rand() * 0.32;
            lf.scale.multiplyScalar(ls);
            const ly = soilTopY + sh * (0.68 + (l % 2) * 0.34);
            lf.position.set(
              cx + Math.cos(ang) * 0.0048 * ls,
              ly,
              cz + Math.sin(ang) * 0.0048 * ls
            );
            lf.rotation.set(0.25 + rand() * 0.18, -ang, 0.20);
            tray.add(lf);
          }
        }
      }
    }

    return tray;
  }

  // 2. BUILD ALL SLATTED BAMBOO SHELVES + ROPE LASHINGS + 2 PRO-TRAYS PER TIER
  const slatGeo = new THREE.BoxGeometry(width - 0.012, 0.0038, 0.014);
  tierYs.forEach((ty, tierIdx) => {
    // Front & back lengthwise bamboo bearer rails
    g.add(createStrut([-halfW - 0.008, ty, halfD], [halfW + 0.008, ty, halfD], 0.0052, mats.bamboo, 6));
    g.add(createStrut([-halfW - 0.008, ty, -halfD], [halfW + 0.008, ty, -halfD], 0.0052, mats.bamboo, 6));
    // Left, middle, & right crosswise bamboo rails
    for (const sx of [-halfW, 0, halfW]) {
      g.add(createStrut([sx, ty + 0.002, -halfD - 0.006], [sx, ty + 0.002, halfD + 0.006], 0.0046, mats.bamboo, 6));
    }
    // 4 split-bamboo slats forming each airy nursery shelf deck
    for (const sz of [-halfD * 0.68, -halfD * 0.22, halfD * 0.22, halfD * 0.68]) {
      const slat = new THREE.Mesh(slatGeo, mats.bamboo);
      slat.position.set(0, ty + 0.006, sz);
      g.add(slat);
    }
    // Jute rope lashings around every corner post joint
    for (const [cx, cz] of corners) {
      const knot = new THREE.Mesh(knotGeo, mats.rope);
      knot.position.set(cx, ty, cz);
      knot.rotation.x = Math.PI * 0.5;
      g.add(knot);
    }

    // Seat 2 multi-cell seedling pro-trays neatly side-by-side on the slatted shelf
    const shelfTopY = ty + 0.008;
    const leftTray = buildProTray(tierIdx, false);
    leftTray.position.set(-trayW * 0.5 - 0.007, shelfTopY, 0);
    leftTray.rotation.y = (rand() - 0.5) * 0.03;

    const rightTray = buildProTray(tierIdx, true);
    rightTray.position.set(trayW * 0.5 + 0.007, shelfTopY, 0);
    rightTray.rotation.y = (rand() - 0.5) * 0.03;

    g.add(leftTray, rightTray);
  });

  // 3. MICRO-STORYTELLING BONUS: 2 SPARE EMPTY BLACK PRO-TRAYS NESTED NEATLY UNDER THE BOTTOM SHELF!
  for (let s = 0; s < 2; s++) {
    const spare = new THREE.Mesh(new THREE.BoxGeometry(trayW * 0.94, 0.009, trayD * 0.92), trayPlasticMat);
    spare.position.set(-0.04, 0.0045 + s * 0.0085, 0.004);
    spare.rotation.y = 0.06 - s * 0.09;
    g.add(spare);
  }
  // Small hand water-mist bottle / green nursery sprayer sitting beside the spare trays under shelf 1
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.028, 10), getStandardMat(0x2e8b57, 0.36, 0.04));
  bottleBody.position.set(0.082, 0.014, 0.012);
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.009, 0.010, 8), getStandardMat(0x2e8b57, 0.36, 0.04));
  bottleNeck.position.set(0.082, 0.032, 0.012);
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.006), getStandardMat(0xf1f3f5, 0.42, 0.02));
  nozzle.position.set(0.086, 0.039, 0.012);
  g.add(bottleBody, bottleNeck, nozzle);

  return setShadows(g, true, true);
}

const _cropTagMatCache = new Map();

function getCropTagFaceMaterial(label) {
  const key = String(label || '').trim().toUpperCase();
  if (_cropTagMatCache.has(key)) return _cropTagMatCache.get(key);
  let mat;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Warm weathered split-bamboo plaque background with subtle grain
      ctx.fillStyle = '#d9bf8e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(130, 96, 52, 0.14)';
      for (let y = 6; y < canvas.height; y += 9) {
        ctx.fillRect(0, y, canvas.width, 2);
      }
      // Subtle burnt-bamboo frame border
      ctx.strokeStyle = '#6e4e2a';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
      // Crisp hand-painted dark sepia lettering
      ctx.fillStyle = '#2b1d10';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key, canvas.width / 2, canvas.height / 2 + 2);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.84,
        metalness: 0.0,
      });
    }
  }
  if (!mat) mat = getStandardMat(0xd6bc8c, 0.84, 0.0);
  _cropTagMatCache.set(key, mat);
  return mat;
}

/**
 * Tiny rustic rural bamboo demo-plot crop nameplate stake (e.g., "LAL SHAK", "PALONG", "TOMATO").
 * Built as closed watertight geometry for crisp 1:20 3D printing and readable close-ups.
 */
export function createBambooCropTag({ label = 'SHAK', height = 0.056, mats }) {
  const g = new THREE.Group();
  g.name = `bamboo_crop_tag_${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

  // Slender split-bamboo stake driven into the bed corner
  g.add(createStrut([0, -0.004, 0], [0, height, 0], 0.0024, mats.bamboo, 6));

  // Angled mini bamboo placard face
  const plaqueW = 0.048;
  const plaqueH = 0.019;
  const plaqueD = 0.0036;
  const faceMat = getCropTagFaceMaterial(label);
  const sideMat = mats.bamboo;
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(plaqueW, plaqueH, plaqueD),
    [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]
  );
  plaque.position.set(0, height - 0.005, 0.0022);
  plaque.rotation.x = -0.32;
  g.add(plaque);

  return setShadows(g, true, true);
}

/**
 * Companion Bangladeshi Marigold (Gada Phul) cluster for authentic organic pest-repellent borders.
 * Layered dark-green foliage rosette topped with ruffled golden-orange & marigold-yellow pom-pom blooms.
 */
export function createMarigoldCluster({ scale = 1.0, mats, seed = 909 }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  g.name = 'marigold_gada_phul_cluster';

  const stemMat = getStandardMat(0x315c22, 0.78, 0.0);
  const leafMat = mats.leafGreens || getStandardMat(0x3b6e28, 0.72, 0.0);
  const deepOrangeMat = getStandardMat(0xe86c10, 0.62, 0.02);
  const warmGoldMat = getStandardMat(0xf5a618, 0.58, 0.02);
  const brightYellowMat = getStandardMat(0xfbc826, 0.55, 0.02);

  // Leafy basal rosette (compact sculpted foliage blades)
  const leafGeo = new THREE.SphereGeometry(0.0082 * scale, 6, 5);
  leafGeo.scale(1.55, 0.30, 0.72);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399 + rand() * 0.35;
    const r = (0.008 + (i % 3) * 0.005) * scale;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(a) * r, (0.006 + (i % 3) * 0.006) * scale, Math.sin(a) * r);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a + Math.PI * 0.5;
    leaf.rotation.x = -0.22 - (i % 3) * 0.16;
    g.add(leaf);
  }

  // 5–6 ruffled marigold pom-pom flower heads at staggered heights
  const petalOuterGeo = new THREE.DodecahedronGeometry(0.0072 * scale, 0);
  petalOuterGeo.scale(1.08, 0.74, 1.08);
  const petalInnerGeo = new THREE.DodecahedronGeometry(0.0046 * scale, 0);
  petalInnerGeo.scale(1.0, 0.85, 1.0);

  const bloomSpots = [
    [0.0, 0.036, 0.0, 1.06, deepOrangeMat, warmGoldMat],
    [0.013, 0.029, 0.009, 0.94, warmGoldMat, brightYellowMat],
    [-0.013, 0.031, 0.007, 0.96, deepOrangeMat, warmGoldMat],
    [0.008, 0.026, -0.012, 0.88, brightYellowMat, warmGoldMat],
    [-0.009, 0.027, -0.011, 0.90, warmGoldMat, deepOrangeMat],
    [0.002, 0.022, 0.015, 0.80, deepOrangeMat, brightYellowMat],
  ];

  for (const [bx, by, bz, bs, outerM, innerM] of bloomSpots) {
    const px = (bx + (rand() - 0.5) * 0.004) * scale;
    const py = (by + (rand() - 0.5) * 0.004) * scale;
    const pz = (bz + (rand() - 0.5) * 0.004) * scale;
    g.add(createStrut([px * 0.35, 0.003, pz * 0.35], [px, py - 0.004 * scale, pz], 0.0014 * scale, stemMat, 5));

    const outer = new THREE.Mesh(petalOuterGeo, outerM);
    outer.position.set(px, py, pz);
    outer.scale.setScalar(bs);
    outer.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    g.add(outer);

    const inner = new THREE.Mesh(petalInnerGeo, innerM);
    inner.position.set(px, py + 0.0025 * scale, pz);
    inner.scale.setScalar(bs);
    inner.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    g.add(inner);
  }

  return setShadows(g, true, true);
}

/**
 * Handcrafted Rural Bangladeshi Split-Bamboo Framed Raised Vegetable Bed:
 * Replaces sharp raw BoxGeometry soil blocks with a softly beveled, furrowed organic
 * compost mound wrapped in lashed split-bamboo retaining rails, driven corner pegs,
 * dry straw mulch accents, and an optional notched bamboo crop nameplate tag.
 */
export function createCraftedRaisedBed({
  lenX = 0.44,
  lenZ = 0.095,
  height = 0.022,
  label = '',
  tagSide = 'front-left',
  mats,
  seed = 717,
}) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  g.name = `crafted_raised_bed_${String(label || 'plot').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

  const halfX = lenX * 0.5;
  const halfZ = lenZ * 0.5;

  // 1. ORGANIC BEVELED & FURROWED SOIL PILLOW (no sharp box corners!)
  const segX = Math.max(12, Math.round(lenX * 42));
  const segZ = Math.max(6, Math.round(lenZ * 56));
  const soilGeo = new THREE.BoxGeometry(lenX - 0.008, height, lenZ - 0.008, segX, 2, segZ);
  const pos = soilGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const nx = Math.abs(vx) / Math.max(0.001, (lenX - 0.008) * 0.5);
    const nz = Math.abs(vz) / Math.max(0.001, (lenZ - 0.008) * 0.5);
    if (vy > 0) {
      // Soft pillow crown + gentle lengthwise tilled soil furrows + micro clod roughness
      const edgeTaper = Math.pow(Math.max(0, 1 - Math.max(nx * nx, nz * nz) * 0.55), 0.55);
      const furrow = Math.sin(vz * 130 + seed) * 0.0018 * (1 - nz * 0.7);
      const clod = (Math.sin(vx * 85 + vz * 63 + seed) + Math.cos(vx * 47 - vz * 91)) * 0.0011;
      pos.setY(i, vy * (0.42 + 0.68 * edgeTaper) + furrow + clod);
    } else {
      // Slightly flare bottom skirt outward so bed roots naturally into terrain
      pos.setX(i, vx * 1.02);
      pos.setZ(i, vz * 1.02);
    }
  }
  soilGeo.computeVertexNormals();
  const soilMesh = new THREE.Mesh(soilGeo, mats.gardenSoil);
  soilMesh.position.y = height * 0.5;
  g.add(soilMesh);

  // 2. FOUR-SIDED SPLIT-BAMBOO RETAINING CURB (double stacked thin rails + corner/side stakes + rope ties)
  const railH1 = height * 0.34;
  const railH2 = height * 0.82;
  const railR = 0.0044;
  const borderEdges = [
    [[-halfX, -halfZ], [halfX, -halfZ]],
    [[-halfX, halfZ], [halfX, halfZ]],
    [[-halfX, -halfZ], [-halfX, halfZ]],
    [[halfX, -halfZ], [halfX, halfZ]],
  ];
  for (const [[x0, z0], [x1, z1]] of borderEdges) {
    g.add(createStrut([x0, railH1, z0], [x1, railH1, z1], railR, mats.bamboo, 6));
    g.add(createStrut([x0, railH2, z0], [x1, railH2, z1], railR * 0.96, mats.bamboo, 6));
    const edgeLen = Math.hypot(x1 - x0, z1 - z0);
    const pegs = Math.max(2, Math.round(edgeLen / 0.14) + 1);
    for (let p = 0; p < pegs; p++) {
      const t = p / (pegs - 1);
      const px = THREE.MathUtils.lerp(x0, x1, t);
      const pz = THREE.MathUtils.lerp(z0, z1, t);
      const isCorner = p === 0 || p === pegs - 1;
      g.add(createStrut([px, -0.003, pz], [px, height + (isCorner ? 0.011 : 0.006), pz], isCorner ? 0.0046 : 0.0036, mats.bamboo, 5));
    }
  }

  // Jute rope corner lashings
  const cornerKnotGeo = new THREE.TorusGeometry(0.0058, 0.0018, 5, 8);
  for (const [cx, cz] of [
    [-halfX, -halfZ],
    [halfX, -halfZ],
    [-halfX, halfZ],
    [halfX, halfZ],
  ]) {
    const knot = new THREE.Mesh(cornerKnotGeo, mats.rope);
    knot.position.set(cx, railH2, cz);
    knot.rotation.x = Math.PI * 0.5;
    g.add(knot);
  }

  // 3. SUBTLE GOLDEN STRAW MULCH WISPS ALONG THE SOIL SURFACE
  const wispCount = Math.min(18, Math.max(8, Math.round((lenX * lenZ) * 280)));
  const wispGeo = new THREE.CylinderGeometry(0.0009, 0.0011, 0.022, 4);
  for (let w = 0; w < wispCount; w++) {
    const wisp = new THREE.Mesh(wispGeo, mats.straw);
    wisp.position.set(
      (rand() - 0.5) * (lenX - 0.03),
      height * 0.94 + rand() * 0.003,
      (rand() - 0.5) * (lenZ - 0.024)
    );
    wisp.rotation.set(Math.PI * 0.5 + (rand() - 0.5) * 0.18, rand() * Math.PI, (rand() - 0.5) * 0.2);
    g.add(wisp);
  }

  // 4. OPTIONAL NOTCHED BAMBOO CROP TAG AT FRONT CORNER
  if (label) {
    const tag = createBambooCropTag({ label, height: 0.052, mats });
    const tx = tagSide === 'front-right' ? halfX - 0.038 : -halfX + 0.038;
    tag.position.set(tx, height * 0.72, halfZ - 0.012);
    tag.rotation.y = tagSide === 'front-right' ? -0.18 : 0.18;
    g.add(tag);
  }

  return setShadows(g, true, true);
}
