import * as THREE from 'three';
import { seededRandom } from '../../textures/noise.js';
import { getStandardMat, getCachedMaterial } from '../../core/geometryPool.js';
import { createTaperedBranch, createArchedRibbonGeometry } from './shared.js';

// =========================================================================
// 2. ULTRA-REALISTIC COCONUT (Narikel) & BETEL-NUT (Supari) PALMS
//    Exact match to ref-01, ref-02, ref-03, ref-06, ref-08!
// =========================================================================
export function createRealisticPalmTree({
  type = 'coconut', // 'coconut' | 'betel'
  height = 0.72,
  seed = 202,
  leanAngle = null,
  mats,
}) {
  const rand = seededRandom(seed);
  const isBetel = type === 'betel';
  const palm = new THREE.Group();

  const trunkH = height * (isBetel ? 0.82 : 0.78);
  const rBase = height * (isBetel ? 0.019 : 0.036);
  const rTop = rBase * (isBetel ? 0.58 : 0.54);

  // Graceful gentle S-curve organic lean along ringed trunk
  const leanDir = leanAngle !== null ? leanAngle : rand() * Math.PI * 2;
  const leanAmt = height * (isBetel ? 0.055 : 0.11);
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(Math.cos(leanDir) * leanAmt * 0.25, trunkH * 0.34, Math.sin(leanDir) * leanAmt * 0.25),
    new THREE.Vector3(Math.cos(leanDir) * leanAmt * 0.78, trunkH * 0.7, Math.sin(leanDir) * leanAmt * 0.78),
    new THREE.Vector3(Math.cos(leanDir) * leanAmt, trunkH, Math.sin(leanDir) * leanAmt),
  ];
  const crownPos = pts[3];

  // Physical ringed trunk with subtle leaf-scar ridges sculpted into geometry!
  palm.add(
    createTaperedBranch(
      pts,
      rBase,
      rTop,
      10,
      20,
      isBetel ? mats.palmTrunkBetel : mats.palmTrunkCoconut,
      {
        ringFreq: isBetel ? 14 : 20,
        ringAmp: isBetel ? 0.04 : 0.065,
        flareAmt: isBetel ? 0.3 : 0.42,
        gnarlAmp: 0.025,
      }
    )
  );

  // Smooth vivid-green crownshaft (Supari) OR tight coconut fruit cluster (Narikel — ref-03, ref-08!)
  if (isBetel) {
    const shaftH = height * 0.115;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 1.04, rTop * 1.28, shaftH, 10),
      getStandardMat(0x26621c, 0.56, 0.04)
    );
    shaft.position.copy(crownPos).add(new THREE.Vector3(0, shaftH * 0.45, 0));
    shaft.castShadow = true;
    palm.add(shaft);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 1.32, rTop * 1.18, height * 0.022, 10),
      getStandardMat(0x7d5d38, 0.86, 0.0)
    );
    collar.position.copy(crownPos);
    palm.add(collar);
  } else {
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(rTop * 1.65, 10, 8),
      getStandardMat(0x5c4328, 0.92, 0.0)
    );
    heart.position.copy(crownPos);
    palm.add(heart);

    const nutBrown = getStandardMat(0x7d5c36, 0.58, 0.0);
    const nutGreen = getStandardMat(0x566e2c, 0.52, 0.0);
    for (let i = 0; i < 11; i++) {
      const ring = i < 6 ? 0 : 1;
      const countInRing = ring === 0 ? 6 : 5;
      const a = ((i % countInRing) / countInRing) * Math.PI * 2 + ring * 0.52 + rand() * 0.2;
      const nutR = height * (0.022 + rand() * 0.006);
      const nut = new THREE.Mesh(new THREE.SphereGeometry(nutR, 10, 8), i % 3 === 0 ? nutGreen : nutBrown);
      nut.scale.set(0.84, 1.24, 0.84);
      nut.position.set(
        crownPos.x + Math.cos(a) * rTop * (ring === 0 ? 1.55 : 1.35),
        crownPos.y - height * (ring === 0 ? 0.014 : 0.042),
        crownPos.z + Math.sin(a) * rTop * (ring === 0 ? 1.55 : 1.35)
      );
      nut.rotation.z = Math.cos(a) * 0.25;
      nut.rotation.x = Math.sin(a) * 0.25;
      nut.castShadow = true;
      palm.add(nut);
    }
  }

  const frondOrigin = crownPos.clone().add(new THREE.Vector3(0, isBetel ? height * 0.092 : height * 0.024, 0));
  const frondMat = isBetel ? mats.palmFrondBetel : mats.palmFrondGreen;

  // Full 360-degree multi-tier lush arching pinnate frond crown!
  const tiers = isBetel
    ? [
        { count: 4, len: height * 0.23, w: height * 0.11, arch: height * 0.095, droop: height * 0.045, pitch: 0.52 },
        { count: 7, len: height * 0.28, w: height * 0.125, arch: height * 0.075, droop: height * 0.125, pitch: 0.08 },
      ]
    : [
        { count: 5, len: height * 0.30, w: height * 0.145, arch: height * 0.115, droop: height * 0.06, pitch: 0.54 },
        { count: 7, len: height * 0.38, w: height * 0.165, arch: height * 0.095, droop: height * 0.135, pitch: 0.14 },
        { count: 7, len: height * 0.39, w: height * 0.16, arch: height * 0.055, droop: height * 0.21, pitch: -0.14 },
      ];

  tiers.forEach((tier, tIdx) => {
    const geo = createArchedRibbonGeometry(tier.len, tier.w, tier.arch, tier.droop, 12, 0.16);
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tIdx * 0.48 + (rand() - 0.5) * 0.18;
      const frond = new THREE.Mesh(geo, frondMat);
      frond.position.copy(frondOrigin);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = a;
      frond.rotation.z = tier.pitch + (rand() - 0.5) * 0.14;
      frond.rotation.x = (rand() - 0.5) * 0.22;
      frond.castShadow = true;
      frond.receiveShadow = true;
      palm.add(frond);
    }
  });

  // SIGNATURE DETAIL FROM ref-01, ref-02, ref-06, ref-08:
  // Vivid sun-dried golden-amber drooping dead fronds hanging steeply underneath the green crown!
  const driedCount = isBetel ? 2 : 1;
  const driedGeo = createArchedRibbonGeometry(
    height * (isBetel ? 0.24 : 0.32),
    height * (isBetel ? 0.11 : 0.14),
    height * 0.02,
    height * 0.18,
    10,
    0.18
  );
  for (let d = 0; d < driedCount; d++) {
    const da = (d === 0 ? 0.45 : 2.15) + rand() * 1.1;
    const dried = new THREE.Mesh(driedGeo, mats.palmFrondDried);
    dried.position.copy(frondOrigin).add(new THREE.Vector3(0, -height * 0.018, 0));
    dried.rotation.order = 'YXZ';
    dried.rotation.y = da;
    dried.rotation.z = -0.78 - rand() * 0.22;
    dried.rotation.x = (rand() - 0.5) * 0.28;
    dried.castShadow = true;
    palm.add(dried);
  }

  return palm;
}

// =========================================================================
// 3. LUSH MULTI-STEM TROPICAL BANANA CLUMP (Kola Gach)
//    Main mature fruiting stem + 1-2 side sucker shoots + glossy arched wind-split leaves!
// =========================================================================
export function createRealisticBananaPlant({ height = 0.48, seed = 303, mats }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();

  const stemMat = getCachedMaterial('banana_stem_mat', () =>
    new THREE.MeshStandardMaterial({
      map: mats.bamboo.map,
      normalMap: mats.bamboo.normalMap,
      color: 0x627c3a,
      roughness: 0.72,
    })
  );

  const buildSingleStem = (ox, oz, sh, hasFruit, sSeed) => {
    const sr = seededRandom(sSeed);
    const sg = new THREE.Group();
    sg.position.set(ox, 0, oz);
    const stemH = sh * 0.56;

    sg.add(
      createTaperedBranch(
        [
          [0, 0, 0],
          [(sr() - 0.5) * 0.016, stemH * 0.5, (sr() - 0.5) * 0.016],
          [(sr() - 0.5) * 0.028, stemH, (sr() - 0.5) * 0.028],
        ],
        sh * 0.072,
        sh * 0.044,
        9,
        7,
        stemMat,
        { flareAmt: 0.25, gnarlAmp: 0.03 }
      )
    );

    const leafLen = sh * 0.56;
    const leafW = sh * 0.21;
    const leafGeo = createArchedRibbonGeometry(leafLen, leafW, sh * 0.14, sh * 0.18, 10, 0.15);
    const leafCount = hasFruit ? 10 : 6;
    for (let i = 0; i < leafCount; i++) {
      const tier = i < leafCount * 0.5 ? 0 : 1;
      const a = (i / leafCount) * Math.PI * 2 + tier * 0.35 + (sr() - 0.5) * 0.22;
      const leaf = new THREE.Mesh(leafGeo, mats.bananaLeaf);
      leaf.position.set(0, stemH * (0.82 + tier * 0.14), 0);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.z = (tier === 0 ? 0.08 : 0.42) + (sr() - 0.5) * 0.16;
      leaf.rotation.x = (sr() - 0.5) * 0.2;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      sg.add(leaf);
    }

    if (hasFruit) {
      const stalkMat = getStandardMat(0x3d5c1c, 0.72, 0.0);
      sg.add(
        createTaperedBranch(
          [
            [0, stemH * 0.94, 0],
            [sh * 0.058, stemH * 1.03, 0],
            [sh * 0.102, stemH * 0.86, 0],
            [sh * 0.102, stemH * 0.52, 0],
          ],
          sh * 0.012,
          sh * 0.006,
          6,
          8,
          stalkMat,
          { flareAmt: 0 }
        )
      );
      const bunchGroup = new THREE.Group();
      bunchGroup.position.set(sh * 0.102, stemH * 0.82, 0);
      const bananaMat = getStandardMat(0x628c24, 0.52, 0.0);
      for (let tier = 0; tier < 4; tier++) {
        const ty = -tier * sh * 0.033;
        const rad = sh * (0.032 - tier * 0.0035);
        for (let f = 0; f < 7; f++) {
          const fa = (f / 7) * Math.PI * 2;
          const finger = new THREE.Mesh(new THREE.CapsuleGeometry(sh * 0.0065, sh * 0.024, 3, 5), bananaMat);
          finger.position.set(Math.cos(fa) * rad, ty, Math.sin(fa) * rad);
          finger.rotation.z = Math.cos(fa) * 0.45;
          finger.rotation.x = Math.sin(fa) * 0.45;
          bunchGroup.add(finger);
        }
      }
      const mocha = new THREE.Mesh(
        new THREE.ConeGeometry(sh * 0.019, sh * 0.052, 8),
        getStandardMat(0x5c182e, 0.65, 0.0)
      );
      mocha.rotation.x = Math.PI;
      mocha.position.y = -sh * 0.175;
      bunchGroup.add(mocha);
      sg.add(bunchGroup);
    }

    return sg;
  };

  // Main tall mature stem + natural side sucker shoot for authentic village banana clump!
  g.add(buildSingleStem(0, 0, height, true, seed));
  const ang1 = rand() * Math.PI * 2;
  g.add(buildSingleStem(Math.cos(ang1) * height * 0.11, Math.sin(ang1) * height * 0.11, height * 0.64, false, seed + 17));

  return g;
}

