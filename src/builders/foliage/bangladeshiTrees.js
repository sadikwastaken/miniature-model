import * as THREE from 'three';
import { seededRandom } from '../../textures/noise.js';
import { getStandardMat, getCachedMaterial, createStrut } from '../../core/geometryPool.js';
import {
  createTaperedBranch,
  createArchedRibbonGeometry,
  SHARED_SPONGY_PAD_A,
  SHARED_SPONGY_PAD_B,
  SHARED_MICRO_TUFT_GEO,
} from './shared.js';
import { createGnarledBroadleafTree, createMossBush } from './trees.js';

// =========================================================================
// 1. JACKFRUIT TREE (Kathal Gach — National Fruit of Bangladesh!)
//    Broad gnarled canopy + unmistakable bumpy olive-green jackfruits
//    growing directly off the main trunk & thick lower boughs (cauliflory).
// =========================================================================
export function createJackfruitTree({ height = 0.62, spread = 0.21, seed = 201, mats }) {
  const rand = seededRandom(seed);
  const tree = createGnarledBroadleafTree({
    height,
    spread,
    style: 'dense_dome',
    seed,
    mats,
  });

  // Bumpy oval jackfruit geometry (sculpted organic skin texture via vertex displacement)
  const kathalGeo = new THREE.SphereGeometry(1, 10, 8);
  const pos = kathalGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + Math.sin(x * 18 + y * 16) * Math.cos(z * 18 - y * 14) * 0.065;
    pos.setXYZ(i, x * 0.72 * bump, y * 1.18 * bump, z * 0.72 * bump);
  }
  kathalGeo.computeVertexNormals();

  const kathalMat = getCachedMaterial('kathal_fruit_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x6f842b,
      roughness: 0.78,
      metalness: 0.0,
    })
  );
  const stalkMat = getStandardMat(0x4a3a22, 0.88, 0.0);

  // Place 6–7 iconic trunk-borne & lower-bough jackfruits facing outward toward viewer!
  const trunkH = height * 0.34;
  const baseR = height * 0.052;
  const fruitPlacements = [
    { ang: 0.35, yFrac: 0.62, rOff: baseR * 1.12, sc: height * 0.044 },
    { ang: -0.55, yFrac: 0.76, rOff: baseR * 1.05, sc: height * 0.04 },
    { ang: 1.25, yFrac: 0.85, rOff: baseR * 1.15, sc: height * 0.038 },
    { ang: 2.35, yFrac: 0.72, rOff: baseR * 1.08, sc: height * 0.042 },
    { ang: -1.45, yFrac: 0.92, rOff: baseR * 1.45, sc: height * 0.036 },
    { ang: 0.82, yFrac: 1.06, rOff: baseR * 1.65, sc: height * 0.035 },
    { ang: -0.18, yFrac: 1.14, rOff: baseR * 1.85, sc: height * 0.033 },
  ];

  fruitPlacements.forEach((fp) => {
    const fg = new THREE.Group();
    const fy = trunkH * fp.yFrac;
    const fx = Math.cos(fp.ang) * fp.rOff;
    const fz = Math.sin(fp.ang) * fp.rOff;

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.003, fp.sc * 0.65, 5), stalkMat);
    stalk.position.set(fx * 0.86, fy + fp.sc * 0.82, fz * 0.86);
    stalk.rotation.z = -Math.cos(fp.ang) * 0.32;
    stalk.rotation.x = Math.sin(fp.ang) * 0.32;

    const fruit = new THREE.Mesh(kathalGeo, kathalMat);
    fruit.position.set(fx, fy, fz);
    fruit.scale.setScalar(fp.sc);
    fruit.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    fruit.castShadow = true;
    fruit.receiveShadow = true;

    fg.add(stalk, fruit);
    tree.add(fg);
  });

  return tree;
}

// =========================================================================
// 2. MANGO TREE (Aam Gach — Classic Bangladeshi Homestead Shade Tree!)
//    Dense rounded dome canopy + hanging clusters of green & golden-blush mangoes.
// =========================================================================
export function createMangoTree({ height = 0.6, spread = 0.21, seed = 211, mats }) {
  const rand = seededRandom(seed);
  const tree = createGnarledBroadleafTree({
    height,
    spread,
    style: 'spreading',
    seed,
    mats,
  });

  const mangoGreenMat = getStandardMat(0x5d8d26, 0.42, 0.02);
  const mangoGoldMat = getStandardMat(0xd49b24, 0.4, 0.02);
  const stemMat = getStandardMat(0x4d5b24, 0.82, 0.0);
  const mangoGeo = new THREE.SphereGeometry(0.0095, 7, 6);

  // Dangling clusters of 2-3 mangoes peeking under the sunlit lower canopy rim
  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const rad = spread * (0.48 + rand() * 0.32);
    const cy = height * (0.54 + rand() * 0.18);
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.026, 4), stemMat);
    stalk.position.set(cx, cy + 0.012, cz);
    tree.add(stalk);

    const clusterCount = 2 + (c % 2);
    for (let m = 0; m < clusterCount; m++) {
      const ma = ang + m * 2.1;
      const mango = new THREE.Mesh(mangoGeo, (c + m) % 3 === 0 ? mangoGoldMat : mangoGreenMat);
      mango.scale.set(0.82, 1.24, 0.78);
      mango.position.set(cx + Math.cos(ma) * 0.008, cy - m * 0.004, cz + Math.sin(ma) * 0.008);
      mango.rotation.z = (rand() - 0.5) * 0.35;
      mango.castShadow = true;
      tree.add(mango);
    }
  }

  return tree;
}

// =========================================================================
// 3. BAMBOO GROVE (Bash Jhar — Iconic Bangladeshi Homestead Rear Windbreak!)
//    Dense arching clump of segmented olive/gold bamboo culms + feathery leaf sprays.
// =========================================================================
export function createBambooGrove({
  height = 0.68,
  culmCount = 10,
  leanDir = Math.PI * 0.25, // Arch gracefully inward away from acrylic walls!
  seed = 305,
  mats,
}) {
  const rand = seededRandom(seed);
  const grove = new THREE.Group();

  const culmMatGreen = getCachedMaterial('bamboo_culm_green', () =>
    new THREE.MeshStandardMaterial({
      map: mats.bamboo.map,
      normalMap: mats.bamboo.normalMap,
      color: 0x6b8c3b,
      roughness: 0.48,
      metalness: 0.02,
    })
  );
  const culmMatGold = getCachedMaterial('bamboo_culm_gold', () =>
    new THREE.MeshStandardMaterial({
      map: mats.bamboo.map,
      normalMap: mats.bamboo.normalMap,
      color: 0x9fa046,
      roughness: 0.52,
      metalness: 0.02,
    })
  );
  const leafMat = getCachedMaterial('bamboo_leaf_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x3b6b28,
      roughness: 0.68,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  // Subtle earthy root mound under the bamboo clump
  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.11, 0.026, 12),
    mats.plinth || getStandardMat(0x5c4a32, 0.94, 0.0)
  );
  mound.position.y = 0.011;
  mound.receiveShadow = true;
  grove.add(mound);

  // Slender lance-shaped bamboo leaf spray cluster (3 intersecting slender blades)
  const leafGeo = createArchedRibbonGeometry(0.068, 0.012, 0.012, 0.022, 5, 0.08);
  const sprays = [];

  for (let i = 0; i < culmCount; i++) {
    const a = (i / culmCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const baseDist = i === 0 ? 0.008 : 0.022 + rand() * 0.048;
    const bx = Math.cos(a) * baseDist;
    const bz = Math.sin(a) * baseDist;

    const ch = height * (0.72 + rand() * 0.28);
    // Gentle inward-biased graceful arch so bamboo bows naturally into the homestead
    const archAng = leanDir + (rand() - 0.5) * 1.45;
    const archReach = ch * (0.14 + rand() * 0.14);
    const dx = Math.cos(archAng) * archReach;
    const dz = Math.sin(archAng) * archReach;

    const p0 = new THREE.Vector3(bx, 0, bz);
    const p1 = new THREE.Vector3(bx + dx * 0.18, ch * 0.36, bz + dz * 0.18);
    const p2 = new THREE.Vector3(bx + dx * 0.56, ch * 0.72, bz + dz * 0.56);
    const p3 = new THREE.Vector3(bx + dx, ch * 0.96, bz + dz);

    const rBase = height * (0.013 + rand() * 0.004);
    const culm = createTaperedBranch([p0, p1, p2, p3], rBase, rBase * 0.34, 7, 14, i % 3 === 0 ? culmMatGold : culmMatGreen, {
      ringFreq: 9,
      ringAmp: 0.11,
      flareAmt: 0.15,
      gnarlAmp: 0.01,
    });
    grove.add(culm);

    // Collect upper-node twig anchor points for feathery bamboo leaf sprays
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    for (const t of [0.56, 0.72, 0.85, 0.96]) {
      const pt = curve.getPointAt(t);
      sprays.push({ pos: pt, scale: 0.75 + (1 - Math.abs(t - 0.82)) * 0.45 });
    }
  }

  // Instance delicate feathery leaf sprays + airy top foliage tufts
  const bladesPerSpray = 6;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, sprays.length * bladesPerSpray);
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  const tuftInst = new THREE.InstancedMesh(SHARED_MICRO_TUFT_GEO, mats.clumpFoliageDeep, sprays.length * 2);
  tuftInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let lIdx = 0;
  let tIdx = 0;

  for (const sp of sprays) {
    for (let b = 0; b < bladesPerSpray; b++) {
      const ba = (b / bladesPerSpray) * Math.PI * 2 + rand() * 0.55;
      dummy.position.set(
        sp.pos.x + (rand() - 0.5) * 0.018,
        sp.pos.y + (rand() - 0.5) * 0.014,
        sp.pos.z + (rand() - 0.5) * 0.018
      );
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set((rand() - 0.5) * 0.35, ba, 0.18 + rand() * 0.55);
      const sc = sp.scale * (0.78 + rand() * 0.45);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);
      const shade = 0.78 + rand() * 0.36;
      col.setRGB(shade * 0.9, shade * 1.06, shade * 0.76);
      leafInst.setColorAt(lIdx, col);
      lIdx++;
    }

    for (let k = 0; k < 2; k++) {
      dummy.position.set(
        sp.pos.x + (rand() - 0.5) * 0.04,
        sp.pos.y + (rand() - 0.5) * 0.024,
        sp.pos.z + (rand() - 0.5) * 0.04
      );
      dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
      const ts = 0.044 * sp.scale * (0.75 + rand() * 0.4);
      dummy.scale.set(ts * 1.15, ts * 0.65, ts * 1.15);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(tIdx++, dummy.matrix);
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  tuftInst.instanceMatrix.needsUpdate = true;
  grove.add(leafInst, tuftInst);

  return grove;
}

// =========================================================================
// 4. PAPAYA TREE (Pepe Gach — Classic Rural Bangladeshi Nutrition Garden Tree!)
//    Straight ringed softwood stem, umbrella crown of palmate leaves & fruit collar.
// =========================================================================
export function createPapayaTree({ height = 0.3, seed = 415, mats }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();

  const trunkMat = getCachedMaterial('papaya_trunk_mat', () =>
    new THREE.MeshStandardMaterial({
      map: mats.bamboo.map,
      normalMap: mats.bamboo.normalMap,
      color: 0x7c7a56,
      roughness: 0.78,
    })
  );
  const petioleMat = getStandardMat(0x5f7d32, 0.72, 0.0);
  const leafMat = getCachedMaterial('papaya_leaf_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x3b7626,
      roughness: 0.56,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const papayaGreenMat = getStandardMat(0x528822, 0.44, 0.02);
  const papayaRipeMat = getStandardMat(0xd69322, 0.42, 0.02);

  const stemH = height * 0.74;
  const leanX = (rand() - 0.5) * 0.022;
  const leanZ = (rand() - 0.5) * 0.022;

  g.add(
    createTaperedBranch(
      [
        [0, 0, 0],
        [leanX * 0.45, stemH * 0.5, leanZ * 0.45],
        [leanX, stemH, leanZ],
      ],
      height * 0.056,
      height * 0.032,
      8,
      12,
      trunkMat,
      { ringFreq: 11, ringAmp: 0.085, flareAmt: 0.25, gnarlAmp: 0.02 }
    )
  );

  // Tight collar of green & ripening golden papayas tucked right under the crown!
  const fruitGeo = new THREE.SphereGeometry(height * 0.034, 8, 7);
  for (let f = 0; f < 8; f++) {
    const fa = (f / 8) * Math.PI * 2 + rand() * 0.25;
    const tier = f % 2;
    const fy = stemH * (0.85 - tier * 0.09);
    const rad = height * (0.044 + tier * 0.008);
    const fruit = new THREE.Mesh(fruitGeo, f % 4 === 0 ? papayaRipeMat : papayaGreenMat);
    fruit.scale.set(0.76, 1.32, 0.76);
    fruit.position.set(leanX + Math.cos(fa) * rad, fy, leanZ + Math.sin(fa) * rad);
    fruit.rotation.z = -Math.cos(fa) * 0.28;
    fruit.rotation.x = Math.sin(fa) * 0.28;
    fruit.castShadow = true;
    g.add(fruit);
  }

  // Umbrella crown of hollow arched petioles + deeply lobed palmate leaf fans
  const lobeGeo = createArchedRibbonGeometry(height * 0.14, height * 0.048, height * 0.022, height * 0.034, 5, 0.14);
  const leafCount = 11;
  for (let i = 0; i < leafCount; i++) {
    const tier = i < 6 ? 0 : 1;
    const ang = (i / (tier === 0 ? 6 : 5)) * Math.PI * 2 + tier * 0.52 + (rand() - 0.5) * 0.22;
    const petLen = height * (tier === 0 ? 0.22 : 0.16);
    const elev = tier === 0 ? height * 0.055 : height * 0.135;

    const pStart = new THREE.Vector3(leanX, stemH * (0.92 + tier * 0.06), leanZ);
    const pMid = new THREE.Vector3(
      leanX + Math.cos(ang) * petLen * 0.58,
      pStart.y + elev * 0.72,
      leanZ + Math.sin(ang) * petLen * 0.58
    );
    const pEnd = new THREE.Vector3(
      leanX + Math.cos(ang) * petLen,
      pStart.y + elev,
      leanZ + Math.sin(ang) * petLen
    );
    g.add(createTaperedBranch([pStart, pMid, pEnd], height * 0.008, height * 0.0045, 5, 5, petioleMat, { flareAmt: 0 }));

    // 5-lobe palmate papaya leaf fan at the end of each petiole
    const fan = new THREE.Group();
    fan.position.copy(pEnd);
    fan.rotation.y = ang;
    for (let lb = -2; lb <= 2; lb++) {
      const lobe = new THREE.Mesh(lobeGeo, leafMat);
      lobe.rotation.y = lb * 0.52;
      lobe.rotation.z = -0.18 - Math.abs(lb) * 0.08;
      const sc = 1.0 - Math.abs(lb) * 0.16;
      lobe.scale.set(sc, sc, sc);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      fan.add(lobe);
    }
    g.add(fan);
  }

  return g;
}

// =========================================================================
// 5. VILLAGE FLOWERING SHRUBS (Red Hibiscus 'Joba' & Golden Marigold 'Gada Phul')
//    Authentic colorful welcoming blooms flanking a clean Bangladeshi homestead gate!
// =========================================================================
export function createFloweringShrub({
  type = 'joba', // 'joba' (crimson hibiscus) | 'gada' (golden-orange marigold)
  radius = 0.068,
  height = 0.075,
  seed = 505,
  mats,
}) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();

  // Base dense green spongy foliage bush
  g.add(createMossBush({ radius, height, bright: type === 'gada', seed, mats }));

  const isJoba = type === 'joba';
  const bloomMat = getStandardMat(isJoba ? 0xc81e32 : 0xe88d14, 0.52, 0.0);
  const accentMat = getStandardMat(isJoba ? 0xf2c844 : 0xd9660c, 0.56, 0.0);
  const bloomGeo = isJoba
    ? new THREE.CylinderGeometry(0.011, 0.0035, 0.008, 5)
    : new THREE.DodecahedronGeometry(0.0085, 0);

  const count = isJoba ? 10 : 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.5;
    const d = radius * (0.35 + rand() * 0.58);
    const by = height * (0.46 + rand() * 0.48);

    const fl = new THREE.Mesh(bloomGeo, i % 4 === 0 && !isJoba ? accentMat : bloomMat);
    fl.position.set(Math.cos(a) * d, by, Math.sin(a) * d);
    fl.rotation.set((rand() - 0.5) * 0.85, rand() * Math.PI * 2, (rand() - 0.5) * 0.85);
    fl.scale.setScalar(0.85 + rand() * 0.35);
    g.add(fl);

    if (isJoba) {
      const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 5, 4), accentMat);
      stamen.position.set(Math.cos(a) * d, by + 0.004, Math.sin(a) * d);
      g.add(stamen);
    }
  }

  return g;
}

// =========================================================================
// 6. RUSTIC BANGLADESHI HOMESTEAD ENTRANCE GATE & PATH EDGING (Barir Probesh Dwar)
//    Low split-bamboo perimeter fence flanking an open welcoming bamboo gateway
//    with jute-lashed posts, open swing picket leaf, and aged brick path borders!
// =========================================================================
export function createVillageEntranceGate({
  gateCenterX = 0.04,
  gateZ = 0.9,
  gateWidth = 0.42,
  leftFenceStart = -0.53,
  rightFenceEnd = 0.54,
  mats,
}) {
  const g = new THREE.Group();

  const postLeftX = gateCenterX - gateWidth * 0.5;
  const postRightX = gateCenterX + gateWidth * 0.5;
  const postH = 0.125;
  const fenceH = 0.078;
  const ropeMat = getStandardMat(0x8e7246, 0.94, 0.0);
  const brickMat = getStandardMat(0x9a4d34, 0.9, 0.0);

  // Twin sturdy natural bamboo/wood entrance gateposts with rustic jute-rope bands
  for (const px of [postLeftX, postRightX]) {
    g.add(createStrut([px, 0, gateZ], [px, postH, gateZ], 0.0095, mats.wood, 8));
    // Slight angled side brace post
    const dir = px < gateCenterX ? -1 : 1;
    g.add(createStrut([px + dir * 0.042, 0, gateZ], [px, postH * 0.68, gateZ], 0.0055, mats.bamboo, 6));
    // Jute rope lashing wrap at top & mid rail
    for (const ry of [postH * 0.78, fenceH * 0.72]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0026, 5, 10), ropeMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(px, ry, gateZ);
      g.add(wrap);
    }
  }

  // Welcoming open bamboo swing-gate leaf propped gently inward on the left post!
  const leafGroup = new THREE.Group();
  leafGroup.position.set(postLeftX + 0.008, 0, gateZ);
  leafGroup.rotation.y = 1.18; // Swung gracefully open into the homestead!
  const leafW = gateWidth * 0.46;
  leafGroup.add(createStrut([0, 0.018, 0], [leafW, 0.018, 0], 0.0042, mats.bamboo, 5));
  leafGroup.add(createStrut([0, fenceH * 0.85, 0], [leafW, fenceH * 0.85, 0], 0.0042, mats.bamboo, 5));
  leafGroup.add(createStrut([0, 0.018, 0], [leafW, fenceH * 0.85, 0], 0.0036, mats.bamboo, 5));
  for (let s = 0; s <= 4; s++) {
    const sx = (s / 4) * leafW;
    leafGroup.add(createStrut([sx, 0.01, 0], [sx, fenceH * 0.96, 0], 0.0035, mats.bamboo, 5));
  }
  g.add(leafGroup);

  // Low rustic split-bamboo front boundary fence wings flanking the gateway
  const addFenceSegment = (x0, x1) => {
    const span = x1 - x0;
    if (span < 0.06) return;
    const count = Math.max(2, Math.round(span / 0.075));
    for (let i = 0; i <= count; i++) {
      const fx = x0 + (i / count) * span;
      g.add(createStrut([fx, 0, gateZ], [fx, fenceH, gateZ], 0.0044, mats.bamboo, 5));
    }
    g.add(createStrut([x0, fenceH * 0.78, gateZ], [x1, fenceH * 0.78, gateZ], 0.004, mats.bamboo, 5));
    g.add(createStrut([x0, fenceH * 0.34, gateZ], [x1, fenceH * 0.34, gateZ], 0.0036, mats.bamboo, 5));
  };
  addFenceSegment(leftFenceStart, postLeftX - 0.01);
  addFenceSegment(postRightX + 0.01, rightFenceEnd);

  // Hand-laid weathered red-brick border edging lining the earthen entrance footpath!
  const brickGeo = new THREE.BoxGeometry(0.022, 0.01, 0.044);
  const pathStartZ = 0.96;
  const pathEndZ = 0.5;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const bz = THREE.MathUtils.lerp(pathStartZ, pathEndZ, t);
    // Gentle organic flare widening as path opens into the central uthan
    const halfW = THREE.MathUtils.lerp(gateWidth * 0.38, gateWidth * 0.56, t);
    for (const side of [-1, 1]) {
      const br = new THREE.Mesh(brickGeo, brickMat);
      br.position.set(gateCenterX + side * halfW, 0.0045, bz);
      br.rotation.y = side * -0.06 + Math.sin(i * 1.9 + side) * 0.04;
      br.castShadow = true;
      br.receiveShadow = true;
      g.add(br);
    }
  }

  return g;
}
