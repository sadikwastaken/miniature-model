import * as THREE from 'three';
import { seededRandom } from '../textures/noise.js';
import { createDioramaTerrainTextures } from '../textures/architectural.js';
import { createSculptedTerrainBlock, createOrganicHeightFn } from '../core/terrain.js';
import { setShadows, createStrut, getStandardMat } from '../core/geometryPool.js';
import { createItemGroup } from '../core/itemRegistry.js';
import { createMossBush } from '../builders/foliage/trees.js';
import { createMangoTree, createJackfruitTree } from '../builders/foliage/bangladeshiTrees.js';
import { createRealisticBananaPlant } from '../builders/foliage/palms.js';
import { createGrassTuftScatter, createRealisticVegetableClump } from '../builders/foliage/crops.js';
import { createFullTinShedHouse } from '../builders/buildings.js';
import { createChicken } from '../builders/animals.js';
import {
  createNgoProductBag,
  createWovenPalmLeafMat,
  makeBoxProduct,
  createSatoTapMiniature,
  createLifebuoyPumpBottle,
  createFilterFunnelMiniature,
  createSandalPair,
  createMicroClutterScatter,
  createCounselingFlipchartEasel,
  createMeetingRegisterAndCashProps,
  createHospitalityTray,
  createPalmHandFan,
  createBuyerJholaBag,
  createCaneMoraStool,
  createRolledPatiMat,
  createBambooKula,
  createKeroseneLantern,
  createHandBroom,
  createTiedBurlapSack,
} from '../builders/props.js';
import { createHumanFigure, createChildFigure } from '../builders/figures.js';

const W = 1.98;
const D = 1.48;
const TERRAIN_H = 0.038;

/**
 * Single Source of Truth for Right Model (Uthan Boithok) landmarks, AO zones, and 3D labels.
 */
const ZONES = {
  house: {
    x: -0.06,
    z: -0.52,
    ao: { x: -0.06, z: -0.46, rx: 0.74, rz: 0.24, shape: 'box', feather: 0.3, darkness: 0.46 },
    labelY: 0.72,
    label: 'Ideal Tin-Shed Veranda & Meeting Banner',
  },
  mat: {
    x: -0.03,
    z: 0.25,
    w: 0.93,
    d: 0.58,
    ao: { x: -0.03, z: 0.25, rx: 0.48, rz: 0.31, shape: 'box', feather: 0.2, darkness: 0.26 },
  },
  carryBag: { x: -0.17, z: 0.04, labelY: 0.16, label: 'Navy iDE Product Carry Bag' },
  ngoWorker: { x: -0.02, z: 0.035, labelY: 0.28, label: 'Seated NGO Worker (Pink iDE Apron)' },
  products: { x: 0.0, z: 0.225, labelY: 0.15, label: 'NSA Nutrition, WASH & Seed Display' },
  groupCircle: { x: -0.02, z: 0.44, labelY: 0.24, label: 'All-Women Group & Kids on Coconut-Leaf Mat' },
  shadeTree: { x: 0.71, z: -0.34, ao: { x: 0.71, z: -0.34, rx: 0.24, rz: 0.22, feather: 0.65, darkness: 0.4 } },
};

/**
 * Declarative layout of real-photo NSA Catalog cartons & pouches neatly arranged on the compact central display cloth!
 * Proportioned harmoniously at true 1:20 miniature scale with the closely seated women and facilitator.
 */
const CATALOG_BOX_LAYOUT = [
  // (A) Maternal & Child Nutrition / SMC Health Cluster [Center-Left]
  { key: 'bolt', size: [0.025, 0.036, 0.016], pos: [-0.192, 0.018, 0.215], rotY: 0.26 },
  { key: 'tasteme', size: [0.024, 0.034, 0.016], pos: [-0.184, 0.017, 0.262], rotY: 0.18 },
  { key: 'fullcare', size: [0.034, 0.016, 0.024], pos: [-0.155, 0.008, 0.162], rotY: 0.12 },
  { key: 'zifday', size: [0.033, 0.019, 0.022], pos: [-0.114, 0.01, 0.158], rotY: -0.08 },
  { key: 'monimix', size: [0.034, 0.018, 0.024], pos: [-0.072, 0.009, 0.165], rotY: 0.05 },
  { key: 'monimix', size: [0.016, 0.0026, 0.02], pos: [-0.095, 0.002, 0.208], rotY: -0.22, glossy: true },
  { key: 'monimix', size: [0.016, 0.0026, 0.02], pos: [-0.083, 0.003, 0.21], rotY: 0.0, glossy: true },
  { key: 'monimix', size: [0.016, 0.0026, 0.02], pos: [-0.071, 0.004, 0.208], rotY: 0.22, glossy: true },
  { key: 'zinc', size: [0.03, 0.014, 0.02], pos: [-0.146, 0.007, 0.205], rotY: -0.1 },
  { key: 'forbon', size: [0.032, 0.015, 0.02], pos: [-0.142, 0.008, 0.244], rotY: 0.1 },
  { key: 'femicon', size: [0.027, 0.01, 0.018], pos: [-0.138, 0.005, 0.282], rotY: -0.14 },
  // 4 fanned golden-orange ORSaline-N foil sachets
  { key: 'orsaline', size: [0.02, 0.0028, 0.026], pos: [-0.098, 0.002, 0.264], rotY: -0.28, glossy: true },
  { key: 'orsaline', size: [0.02, 0.0028, 0.026], pos: [-0.084, 0.003, 0.27], rotY: -0.06, glossy: true },
  { key: 'orsaline', size: [0.02, 0.0028, 0.026], pos: [-0.07, 0.004, 0.264], rotY: 0.14, glossy: true },
  { key: 'orsaline', size: [0.02, 0.0028, 0.026], pos: [-0.056, 0.005, 0.27], rotY: 0.32, glossy: true },
  { key: 'vermicid', size: [0.03, 0.015, 0.02], pos: [-0.032, 0.008, 0.162], rotY: 0.08 },

  // (B) WASH, Menstrual Hygiene & Safe Water Cluster [Center]
  { key: 'joyaBlue', size: [0.038, 0.016, 0.028], pos: [0.012, 0.008, 0.164], rotY: -0.06 },
  { key: 'joyaGreen', size: [0.042, 0.014, 0.022], pos: [-0.014, 0.007, 0.212], rotY: 0.06 },
  { key: 'senora', size: [0.036, 0.013, 0.024], pos: [-0.012, 0.007, 0.258], rotY: -0.12 },
  { key: 'lifebuoySoap', size: [0.027, 0.01, 0.018], pos: [0.036, 0.005, 0.214], rotY: 0.12 },
  { key: 'lifebuoySoap', size: [0.027, 0.01, 0.018], pos: [0.038, 0.015, 0.212], rotY: -0.1 },
  { key: 'lifebuoyRefill', size: [0.024, 0.034, 0.01], pos: [0.078, 0.017, 0.162], rotY: -0.28, glossy: true },
  { key: 'aquatabs', size: [0.03, 0.01, 0.016], pos: [0.072, 0.005, 0.258], rotY: 0.18 },

  // (C) Safe Pest Control Traps [Center-Right]
  { key: 'pheroTrap', size: [0.032, 0.006, 0.022], pos: [0.122, 0.003, 0.158], rotY: -0.18, glossy: true },
  { key: 'yellowTrap', size: [0.026, 0.0024, 0.034], pos: [0.162, 0.002, 0.156], rotY: 0.16 },
  { key: 'whiteTrap', size: [0.026, 0.0024, 0.034], pos: [0.186, 0.003, 0.166], rotY: -0.14 },
];

const SEED_TRAY_KEYS = [
  'seedAciPumpkin',
  'seedLalChili',
  'seedRedLady',
  'seedLalBrinjal',
  'seedAciLau',
  'seedLalCucumber',
  'seedDiana',
  'seedBorboti',
  'seedWaxGourd',
];

// Intimately gathered Bangladeshi uthan boithok seated circle (tight & natural with ZERO limb/skirt clipping!)
// Optional GLB override fields per member: glbKey (key in assets.models), glbPos ([x, z]), glbRot (rotation.y), glbYMode ('ground' | 'mat', default 'mat')
const COMMUNITY_MEMBERS = [
  { x: -0.365, z: 0.195, rot: Math.PI * 0.42, seatedStyle: 'side', armPose: 'listening', col: 0x91262b, acc: 0xd4a234, motif: 'jamdani', skin: 0x9c6a4a, hasGhomta: true, hasBindi: true, headTurn: -0.12, glbKey: 'womanCrimsonSideLean', glbPos: [-0.365, 0.195], glbRot: 1.35 },
  { x: -0.34, z: 0.395, rot: Math.PI * 0.68, seatedStyle: 'cross', armPose: 'inspecting', col: 0x1e5c3a, acc: 0xc47228, motif: 'dots', skin: 0x8f5f40, hasGhomta: false, hasBindi: true, propKey: 'orsaline', torsoLean: 0.08, glbKey: 'girlTeenSanitaryPad', glbPos: [-0.34, 0.395], glbRot: 1.05 },
  { x: -0.145, z: 0.44, rot: Math.PI * 0.94, seatedStyle: 'side', armPose: 'mother', col: 0xb87420, acc: 0x701e22, motif: 'stripes', skin: 0xa17150, hasGhomta: false, hasBindi: true, headTurn: 0.08, glbKey: 'womanTealRaisedKnee', glbPos: [-0.145, 0.44], glbRot: 2.86 },
  { x: 0.055, z: 0.435, rot: -Math.PI * 0.92, seatedStyle: 'cross', armPose: 'reaching', col: 0x244270, acc: 0xd4bc6a, motif: 'checks', skin: 0x8d5d3d, hasGhomta: true, hasBindi: false, torsoLean: 0.1, glbKey: 'womanPeachKneelingTaka', glbPos: [0.055, 0.435], glbRot: -2.96 },
  { x: 0.245, z: 0.405, rot: -Math.PI * 0.74, seatedStyle: 'side', armPose: 'inspecting', col: 0x7a2452, acc: 0xd4a038, motif: 'jamdani', skin: 0x986848, hasGhomta: false, hasBindi: true, propKey: 'seedAciPumpkin', torsoLean: 0.08, glbKey: 'womanMotherBabyLap', glbPos: [0.245, 0.405], glbRot: -2.35 },
  { x: 0.325, z: 0.22, rot: -Math.PI * 0.48, seatedStyle: 'cross', armPose: 'mother', col: 0xa64424, acc: 0xe2cc86, motif: 'dots', skin: 0x946444, hasGhomta: false, hasBindi: true, headTurn: -0.1, glbKey: 'womanGreenSquatting', glbPos: [0.325, 0.22], glbRot: -1.62 },
  { x: 0.495, z: 0.075, rot: -Math.PI * 0.36, seatedStyle: 'side', armPose: 'listening', col: 0x165e5c, acc: 0xcf942a, motif: 'stripes', skin: 0x9b6b4a, hasGhomta: true, hasBindi: true, headTurn: 0.12, glbKey: 'womanIndigoStandingJhola', glbPos: [0.495, 0.075], glbRot: -1.18, glbYMode: 'ground' },
];

/**
 * RIGHT MODEL: NGO Group Sales & Advisory Meeting (Authentic Bangladeshi Uthan Boithok)
 * Box Footprint: 2.0 ft (W) × 1.5 ft (D) × 1.0 ft (H) | Scale: ~1:20
 *
 * @param {{ mats: Record<string, any>, tex: Record<string, any>, catalogMeta: Record<string, any>, models?: Record<string, any> }} assets
 */
export function buildRightNgoMeetingModel({ mats, tex, catalogMeta, models }) {
  const group = new THREE.Group();
  group.name = 'model_right_ngo_meeting';

  // 1. SCULPTED MICRO-RELIEF SANDY UTHAN TERRAIN
  const heightFn = createOrganicHeightFn({
    amplitude: 0.004,
    seed: 311,
    flatZones: [
      { x: ZONES.mat.x, z: ZONES.mat.z, rx: 0.62, rz: 0.4 },
      { x: ZONES.house.x, z: ZONES.house.z, rx: 0.82, rz: 0.34 },
    ],
  });
  const groundY = (x, z) => TERRAIN_H + heightFn(x, z);

  const terrainTex = createDioramaTerrainTextures({
    width: W,
    depth: D,
    seed: 311,
    baseType: 'grass',
    zones: [
      { type: 'sand', x: 0.0, z: 0.16, rx: 0.86, rz: 0.56, feather: 0.26, strength: 1.0 },
      { type: 'sand', x: -0.04, z: -0.42, rx: 0.78, rz: 0.32, feather: 0.28, strength: 0.96 },
      { type: 'ao', ...ZONES.house.ao },
      { type: 'ao', ...ZONES.mat.ao },
      { type: 'ao', ...ZONES.shadeTree.ao },
    ],
  });

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex.map,
    normalMap: terrainTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: terrainTex.roughnessMap,
    roughness: 1.0,
  });

  const terrainItem = createItemGroup({
    id: 'right-terrain',
    modelKey: 'right',
    name: 'Sculpted Sandy Courtyard (Uthan) Terrain',
    category: 'Terrain',
    description:
      'Warm swept-earth village courtyard (uthan) framed by lush perimeter grass where neighbors gather for community meetings.',
    materials: 'Sculpted diorama terrain base coated with sandy clay earth finish, grass flocking, and matte sealer.',
    craftNotes:
      '1:20 flat-zone courtyard plinth prepared for seamless placement of the veranda facade and woven palm-leaf mat. Prints flat with zero supports.',
    scaleRatio: 20,
    printable: true,
  });
  terrainItem.add(
    createSculptedTerrainBlock({
      width: W,
      depth: D,
      baseThickness: TERRAIN_H,
      heightFn,
      terrainMat,
      segsX: 54,
      segsZ: 42,
    })
  );
  group.add(terrainItem);

  // 2. IDEAL FULL TIN-SHED VILLAGE HOME FACADE, VERANDA LIFE & iDE MEETING BANNER!
  const houseVerandaItem = createItemGroup({
    id: 'right-house-veranda',
    modelKey: 'right',
    name: 'Ideal Tin-Shed Veranda & iDE Banner',
    category: 'Structure',
    description:
      'Welcoming corrugated tin-shed rural home facade and shaded front veranda displaying the colorful iDE community nutrition meeting banner.',
    materials: 'Corrugated tin siding and roof, raised mud-plaster veranda, timber posts, printed woven cloth banner, and rope tie cords.',
    craftNotes:
      '1:20 architectural backdrop facade with suspended meeting banner. Print house shell and corrugated roof separately; apply matte printed fabric or decal for crisp banner text.',
    scaleRatio: 20,
    printable: true,
  });
  const houseWidth = 1.3;
  const houseDepth = 0.2;
  const houseWallH = 0.31;
  const verandaDepth = 0.16;
  const backdropHouse = createFullTinShedHouse({
    width: houseWidth,
    depth: houseDepth,
    wallH: houseWallH,
    verandaDepth,
    mats,
    fabricNormal: tex.fabricNormal,
    showClothesline: false,
    wavePitch: 0.014,
    seed: 73,
  });
  backdropHouse.position.set(ZONES.house.x, TERRAIN_H, ZONES.house.z);
  houseVerandaItem.add(backdropHouse);

  // Authentic Horizontal Cloth iDE / Uthan Boithok Banner hung neatly right beneath the veranda top beam (clear doorway!)
  const verandaPostZ = ZONES.house.z + houseDepth * 0.5 + verandaDepth - 0.012;
  const verandaBeamY = TERRAIN_H + 0.056 + houseWallH * 0.76 * 0.94;
  const verandaFrontZ = verandaPostZ + 0.011;
  const bannerW = 0.96;
  const bannerH = 0.086;
  const bannerY = TERRAIN_H + 0.234;
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH, 12, 4);
  const bPos = bannerGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const by = bPos.getY(i);
    const sag = (1 - Math.pow(bx / (bannerW * 0.5), 2)) * 0.0045;
    const ripple = Math.sin(bx * 18 + by * 12) * 0.0022;
    bPos.setXYZ(i, bx, by - sag, ripple);
  }
  bannerGeo.computeVertexNormals();
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.ngoBanner,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
  bannerMesh.position.set(ZONES.house.x, bannerY, verandaFrontZ);
  houseVerandaItem.add(bannerMesh);

  // Rope ties physically anchored to the exact outer veranda posts & top horizontal veranda beam!
  const outerPostOffset = houseWidth * 0.46;
  const innerPostOffset = houseWidth * 0.16;
  for (const sx of [-1, 1]) {
    const outerPostX = ZONES.house.x + sx * outerPostOffset;
    const innerPostX = ZONES.house.x + sx * innerPostOffset;
    houseVerandaItem.add(
      createStrut(
        [ZONES.house.x + sx * (bannerW * 0.49), bannerY + bannerH * 0.42, verandaFrontZ],
        [outerPostX, Math.min(verandaBeamY, bannerY + bannerH * 0.48), verandaPostZ],
        0.0018,
        mats.rope,
        4
      )
    );
    houseVerandaItem.add(
      createStrut(
        [ZONES.house.x + sx * (bannerW * 0.49), bannerY - bannerH * 0.42, verandaFrontZ],
        [outerPostX, bannerY - bannerH * 0.45, verandaPostZ],
        0.0018,
        mats.rope,
        4
      )
    );
    // Neat top-edge loop anchored to veranda horizontal beam at inner posts
    houseVerandaItem.add(
      createStrut(
        [innerPostX, bannerY + bannerH * 0.44, verandaFrontZ],
        [innerPostX, verandaBeamY, verandaPostZ],
        0.0016,
        mats.rope,
        4
      )
    );
  }
  group.add(houseVerandaItem);

  // Authentic Bangladeshi Veranda Life Details (Mora cane stool, rolled Pati mat, Kula tray, Hariken lantern, Broom!)
  const verandaPropsItem = createItemGroup({
    id: 'right-veranda-props',
    modelKey: 'right',
    name: 'Veranda Household Props (Mora, Kula, Lantern, Sacks)',
    category: 'Props',
    description:
      'Everyday Bangladeshi rural veranda touches including a cane mora stool, rolled pati mat, bamboo kula winnowing tray, kerosene lantern, hand broom, terracotta marigold pots, hospitality water tray, low bamboo accents, and pecking village hens.',
    materials: 'Woven cane and bamboo props, painted glass-globe lantern, terracotta clay pots, metallic water tray, split bamboo fencing, and sculpted hens.',
    craftNotes:
      '1:20 household prop set. Recommend SLA resin printing for delicate lantern frame, steel glasses, marigold pots, and pecking hens.',
    scaleRatio: 20,
    printable: true,
  });
  const verandaFloorY = TERRAIN_H + 0.056;
  const moraStool = createCaneMoraStool({ mats });
  moraStool.position.set(-0.54, verandaFloorY, ZONES.house.z + 0.19);
  verandaPropsItem.add(moraStool);

  const rolledMat = createRolledPatiMat({ mats });
  rolledMat.position.set(-0.64, verandaFloorY, ZONES.house.z + 0.14);
  rolledMat.rotation.z = -0.14;
  rolledMat.rotation.x = 0.08;
  verandaPropsItem.add(rolledMat);

  // Lean bamboo kula cleanly against the solid tin wall to the right of the right window (X = 0.50, clear of window!)
  const kulaTray = createBambooKula({ mats });
  kulaTray.position.set(0.5, verandaFloorY + 0.048, ZONES.house.z + 0.125);
  kulaTray.rotation.x = Math.PI * 0.42;
  kulaTray.rotation.z = -0.06;
  verandaPropsItem.add(kulaTray);

  const lantern = createKeroseneLantern();
  lantern.position.set(0.42, verandaFloorY, ZONES.house.z + 0.22);
  verandaPropsItem.add(lantern);

  const broom = createHandBroom({ mats });
  broom.position.set(-0.46, verandaFloorY, ZONES.house.z + 0.13);
  broom.rotation.z = 0.22;
  broom.rotation.x = 0.12;
  verandaPropsItem.add(broom);

  // Terracotta flower & tulsi pots with soil + lush herbs flanking the veranda front
  const potPts = [
    new THREE.Vector2(0.022, 0),
    new THREE.Vector2(0.032, 0.044),
    new THREE.Vector2(0.036, 0.048),
    new THREE.Vector2(0.036, 0.056),
    new THREE.Vector2(0.031, 0.056),
  ];
  const potGeo = new THREE.LatheGeometry(potPts, 12);
  const potSoilGeo = new THREE.CylinderGeometry(0.031, 0.026, 0.012, 10);
  const marigoldMat = getStandardMat(0xe88c1a, 0.72, 0.0);
  for (const [px, sd] of [
    [-0.75, 701],
    [0.58, 709],
  ]) {
    const py = groundY(px, -0.2);
    const pot = new THREE.Mesh(potGeo, mats.clayPot);
    pot.position.set(px, py, -0.2);
    const pSoil = new THREE.Mesh(potSoilGeo, mats.gardenSoil);
    pSoil.position.set(px, py + 0.046, -0.2);
    const shrub = createRealisticVegetableClump('greens', 0.9, mats, sd);
    shrub.position.set(px, py + 0.052, -0.2);
    verandaPropsItem.add(pot, pSoil, shrub);
    // Tiny marigold blossoms accenting courtyard hospitality
    for (let f = 0; f < 3; f++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), marigoldMat);
      fl.position.set(px + (f - 1) * 0.014, py + 0.088 + (f % 2) * 0.008, -0.2 + (f % 2 ? 0.01 : -0.008));
      verandaPropsItem.add(fl);
    }
  }

  // Low rustic split-bamboo courtyard boundary fence accents at far-left & far-right corners
  for (const fSide of [-1, 1]) {
    const fx = fSide * 0.9;
    for (let fz = -0.32; fz <= 0.12; fz += 0.14) {
      verandaPropsItem.add(createStrut([fx, groundY(fx, fz) - 0.003, fz], [fx, TERRAIN_H + 0.12, fz], 0.006, mats.bamboo, 6));
    }
    verandaPropsItem.add(createStrut([fx, TERRAIN_H + 0.045, -0.32], [fx, TERRAIN_H + 0.045, 0.12], 0.0045, mats.bamboo, 5));
    verandaPropsItem.add(createStrut([fx, TERRAIN_H + 0.098, -0.32], [fx, TERRAIN_H + 0.098, 0.12], 0.0045, mats.bamboo, 5));
  }

  // Authentic Native Bangladeshi Courtyard Flora (Aam Gach, Kathal Gach, Lush Kola Clump — 100% palm-free & tucked inside glass!)
  const foliageItem = createItemGroup({
    id: 'right-foliage',
    modelKey: 'right',
    name: 'Courtyard Mango Tree (Aam), Jackfruit & Banana Clump',
    category: 'Foliage',
    description:
      'Authentic native Bangladeshi homestead greenery providing natural shade around the meeting courtyard: a fruiting Mango tree (Aam Gach), young Jackfruit tree (Kathal Gach), lush twin Kola (banana) clump, and corner shrub.',
    materials: 'Sculpted trunks and branches, flocked canopy leaves, miniature mangoes and trunk-borne jackfruits, ribbed banana fronds, and moss shrub.',
    craftNotes:
      '1:20 native courtyard botanicals engineered cleanly within the enclosure envelope. Print trunks and fruits in tough resin or hand-assemble wired foliage.',
    scaleRatio: 20,
    printable: true,
  });
  const mangoTree = createMangoTree({
    height: 0.62,
    spread: 0.19,
    seed: 721,
    mats,
  });
  mangoTree.position.set(ZONES.shadeTree.x, groundY(ZONES.shadeTree.x, ZONES.shadeTree.z) - 0.002, ZONES.shadeTree.z);
  mangoTree.rotation.y = -0.5;
  foliageItem.add(mangoTree);

  const jackfruitTree = createJackfruitTree({
    height: 0.46,
    spread: 0.14,
    seed: 733,
    mats,
  });
  jackfruitTree.position.set(0.77, groundY(0.77, -0.54) - 0.002, -0.54);
  jackfruitTree.rotation.y = 0.7;
  foliageItem.add(jackfruitTree);

  const leftBanana = createRealisticBananaPlant({ height: 0.39, seed: 745, mats });
  leftBanana.position.set(-0.79, groundY(-0.79, -0.26) - 0.002, -0.26);
  foliageItem.add(leftBanana);

  const backBanana = createRealisticBananaPlant({ height: 0.3, seed: 748, mats });
  backBanana.position.set(-0.76, groundY(-0.76, -0.46) - 0.002, -0.46);
  backBanana.rotation.y = 1.1;
  foliageItem.add(backBanana);

  const cornerBush = createMossBush({ radius: 0.072, height: 0.06, bright: true, seed: 751, mats });
  cornerBush.position.set(0.8, groundY(0.8, -0.14) - 0.002, -0.14);
  foliageItem.add(cornerBush);
  group.add(foliageItem);

  // 2 cute village Deshi Murgi hens pecking near the sunny grass edge beside the courtyard!
  const placeRightGlb = (asset, x, y, z, rotY = 0, scale = 1.0) => {
    const clone = asset.clone(true);
    clone.scale.setScalar(scale);
    clone.rotation.set(0, rotY, 0);
    clone.position.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(x, y - box.min.y, z);
    return clone;
  };
  const hen1 = models?.deshiHenPecking
    ? placeRightGlb(models.deshiHenPecking, 0.79, groundY(0.79, 0.18), 0.18, -2.2, 1.0)
    : (() => {
        const c = createChicken({ scale: 1.5, color: 0x9c421d });
        c.position.set(0.79, groundY(0.79, 0.18), 0.18);
        c.rotation.y = -2.2;
        return c;
      })();
  const hen2 = models?.deshiHenPecking
    ? placeRightGlb(models.deshiHenPecking, 0.84, groundY(0.84, 0.34), 0.34, -1.5, 0.92)
    : (() => {
        const c = createChicken({ scale: 1.38, color: 0xded5c4 });
        c.position.set(0.84, groundY(0.84, 0.34), 0.34);
        c.rotation.y = -1.5;
        return c;
      })();
  verandaPropsItem.add(hen1, hen2);

  // 3. AUTHENTIC HAND-WOVEN COCONUT / PALM-LEAF MAT (Narikel / Khejur Patar Pati) + COMPACT DISPLAY RUNNER CLOTH!
  const palmMatItem = createItemGroup({
    id: 'right-palm-mat',
    modelKey: 'right',
    name: 'Hand-Woven Coconut Palm-Leaf Mat (Pati)',
    category: 'Meeting Setup',
    description:
      'Authentic village hand-woven coconut & date palm-leaf courtyard mat (narikel/khejur patar pati) laid across the swept sandy uthan for an intimate community circle, topped with a tidy handloom cotton display runner.',
    materials: 'Natural matte diagonal-twill dried coconut palm-leaf weave with stitched band seams, folded selvage edges, and unbleached cotton showcase runner with navy trim.',
    craftNotes:
      '1:20 supple flat seating mat and central runner. Prints flat directly on build plate or can be crafted from fine woven natural straw/palm-leaf paper.',
    scaleRatio: 20,
    printable: true,
  });
  const matTopY = TERRAIN_H + 0.0036;
  const palmMatMesh = createWovenPalmLeafMat({
    width: ZONES.mat.w,
    depth: ZONES.mat.d,
    matTex: tex.palmLeafMat,
  });
  palmMatMesh.position.set(ZONES.mat.x, TERRAIN_H + 0.0018, ZONES.mat.z);
  palmMatMesh.rotation.y = 0.015;
  palmMatItem.add(palmMatMesh);

  // Compact natural unbleached handloom cotton product showcase runner cloth centered on the mat
  const runnerW = 0.43;
  const runnerD = 0.185;
  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0xede5d4,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  const runnerBorderMat = getStandardMat(0x28476e, 0.9, 0.0);
  const runnerCloth = new THREE.Mesh(new THREE.BoxGeometry(runnerW, 0.0018, runnerD), runnerMat);
  runnerCloth.position.set(0.0, matTopY + 0.0009, 0.225);
  const runnerEdge = new THREE.Mesh(new THREE.BoxGeometry(runnerW + 0.01, 0.0013, runnerD + 0.01), runnerBorderMat);
  runnerEdge.position.set(0.0, matTopY + 0.00065, 0.225);
  palmMatItem.add(runnerCloth, runnerEdge);
  group.add(palmMatItem);
  const displayTopY = matTopY + 0.0018;

  // 4. SEATED NGO / NSA WOMAN FACILITATOR (Exact Pastel Rose-Pink 3-Button Collared iDE Apron!)
  const ngoWorkerItem = createItemGroup({
    id: 'right-ngo-worker',
    modelKey: 'right',
    name: 'Seated NGO/NSA Worker & Flipchart Easel',
    category: 'Figures',
    description:
      'Community NGO/NSA facilitator wearing her pastel rose-pink collared iDE apron, seated with an illustrated counseling flipchart easel and her attendance register as she leads the meeting.',
    materials: 'Hand-painted sculpted facilitator figure, printed A-frame counseling flipchart easel, open ledger notebook, pen, and cash pouch.',
    craftNotes:
      '1:20 seated presenter assembly. Recommend SLA resin printing (0.03-0.05 mm layers) to capture apron buttons, hand gesture, and thin easel legs cleanly.',
    scaleRatio: 20,
    printable: true,
  });
  const ngoWorker = models?.ngoWomanFacilitator
    ? models.ngoWomanFacilitator.clone(true)
    : createHumanFigure({
        role: 'ngo_woman',
        pose: 'seated',
        seatedStyle: 'cross',
        armPose: 'presenting',
        height: 0.275,
        primaryColor: 0xe49aa2,
        accentColor: 0xf4efe6,
        skinColor: 0x9b6b4a,
        hasBindi: false,
        hasGhomta: false,
        headTurn: 0.08,
        headTilt: 0.05,
        torsoLean: 0.05,
        propTex: tex.catalogAtlas,
        propRect: catalogMeta.monimix,
        fabricNormal: tex.fabricNormal,
        pinkApronTex: tex.pinkApron,
      });
  ngoWorker.position.set(ZONES.ngoWorker.x, matTopY, ZONES.ngoWorker.z);
  ngoWorker.rotation.y = 0.06;
  ngoWorkerItem.add(ngoWorker);

  // 5. HUMAN-SCALED NAVY-BLUE ZIPPERED iDE PRODUCT CARRY BAG (Fixed: scale 0.48 matches real 1:20 proportions!)
  const carryBagItem = createItemGroup({
    id: 'right-carry-bag',
    modelKey: 'right',
    name: 'Navy iDE Product Carry Bag',
    category: 'Products',
    description:
      'Signature navy-blue zippered iDE product carry bag resting beside the facilitator, packed with essential maternal nutrition, WASH, and seed supplies.',
    materials: 'Molded glossy navy waterproof-style carry bag with webbing straps, zipper hardware, and crisp white iDE logo print.',
    craftNotes:
      '1:20 branded carry bag. Solid pouch body prints cleanly upright with light supports beneath arched carry straps.',
    scaleRatio: 20,
    printable: true,
  });
  const carryBag = models?.ngoCarryBag
    ? models.ngoCarryBag.clone(true)
    : createNgoProductBag({ scale: 0.48, tex, catalogMeta });
  carryBag.position.set(ZONES.carryBag.x, matTopY, ZONES.carryBag.z);
  carryBag.rotation.y = 0.42;
  carryBagItem.add(carryBag);
  group.add(carryBagItem);

  // Propped A-Frame Counseling Flipchart Easel + Attendance/Sales Register Notebook + Pen + Cash Pouch!
  const flipchartEasel = createCounselingFlipchartEasel({ flipchartTex: tex.ngoFlipchart });
  flipchartEasel.position.set(0.145, matTopY, 0.035);
  flipchartEasel.rotation.y = -0.36;
  ngoWorkerItem.add(flipchartEasel);

  const registerProps = createMeetingRegisterAndCashProps();
  registerProps.position.set(-0.105, matTopY, 0.105);
  registerProps.rotation.y = 0.14;
  ngoWorkerItem.add(registerProps);
  group.add(ngoWorkerItem);

  // Bangladeshi Rural Hospitality Tray (Water Jug & 3 Steel Glasses) placed visibly & accessibly beside facilitator!
  const hospitalityTray = createHospitalityTray();
  hospitalityTray.position.set(-0.305, matTopY, 0.03);
  hospitalityTray.rotation.y = 0.26;
  verandaPropsItem.add(hospitalityTray);
  group.add(verandaPropsItem);

  const womenGroupItem = createItemGroup({
    id: 'right-women-group',
    modelKey: 'right',
    name: 'All-Women Rural Group & Children',
    category: 'Figures',
    description:
      'Intimate community circle of nine rural Bangladeshi women (including the meeting facilitator) in vibrant patterned handloom sarees and borka accompanied by three village children playing right beside the mat, along with their palm hand fan, woven shopping bags, and sandals lined neatly along the mat edge.',
    materials: 'Hand-painted sculpted seated women and children figurines, patterned cotton saree finishes, palm fan, cloth jhola bags, and miniature sandals.',
    craftNotes:
      '1:20 seated community circle. Recommend SLA resin printing at 0.03-0.05 mm layers for crisp sarees, expressions, hands, and tiny sandals.',
    scaleRatio: 20,
    printable: true,
  });

  const handFan = createPalmHandFan();
  handFan.position.set(-0.245, matTopY, 0.34);
  handFan.rotation.y = 0.65;
  womenGroupItem.add(handFan);

  const jhola1 = createBuyerJholaBag({ color: 0x8d3a2c, fabricNormal: tex.fabricNormal });
  jhola1.position.set(-0.445, matTopY, 0.31);
  jhola1.rotation.y = 0.55;
  const jhola2 = createBuyerJholaBag({ color: 0x2a5a44, fabricNormal: tex.fabricNormal });
  jhola2.position.set(0.375, matTopY, 0.44);
  jhola2.rotation.y = -0.45;
  womenGroupItem.add(jhola1, jhola2);

  // 6. REAL-PHOTO NSA PRODUCT CATALOG ORGANIZED NEATLY ON THE CENTRAL DISPLAY RUNNER!
  const productSpreadItem = createItemGroup({
    id: 'right-product-spread',
    modelKey: 'right',
    name: 'NSA Nutrition, WASH & Seed Display',
    category: 'Products',
    description:
      'Curated showcase of maternal and child nutrition cartons, oral rehydration sachets, hygiene and safe water hardware, eco-friendly pest traps, hybrid vegetable seed packets in a bamboo tray, and retail Kecho Sar compost pouches.',
    materials: 'Printed miniature product cartons, glossy foil sachets, sculpted WASH pump bottle, SATO Tap, filter funnel, woven bamboo seed tray, and tied jute pouches.',
    craftNotes:
      '1:20 retail catalog spread. Print sculpted WASH hardware, seed tray, and cartons in high-resolution SLA resin and wrap tiny boxes with printed graphic decals.',
    scaleRatio: 20,
    printable: true,
  });
  const productsGroup = new THREE.Group();
  productsGroup.position.set(0, displayTopY, 0);

  for (const item of CATALOG_BOX_LAYOUT) {
    const rect = catalogMeta[item.key];
    const sideColor = rect?.sideColor || '#e8e6e0';
    const mesh = makeBoxProduct(
      item.size[0],
      item.size[1],
      item.size[2],
      tex.catalogAtlas,
      rect,
      sideColor,
      item.glossy
    );
    mesh.position.set(item.pos[0], item.pos[1], item.pos[2]);
    mesh.rotation.y = item.rotY || 0;
    productsGroup.add(mesh);
  }

  // Sculpted 3D WASH & Filtration Hardware Products (Lifebuoy Pump Bottle, Blue SATO Tap, Filter Funnel, Aquatabs foil)
  const handwashBottle = createLifebuoyPumpBottle(0.82);
  handwashBottle.position.set(0.048, 0, 0.164);
  handwashBottle.rotation.y = -0.22;
  productsGroup.add(handwashBottle);

  const satoTap = models?.satoTapUnit
    ? placeRightGlb(models.satoTapUnit, 0.028, 0, 0.268, 0.3, 0.86)
    : (() => {
        const m = createSatoTapMiniature(0.84);
        m.position.set(0.028, 0, 0.268);
        m.rotation.y = 0.3;
        return m;
      })();
  productsGroup.add(satoTap);

  // Live Handwashing Demo Bucket (balti) catching water right beside the SATO Tap
  const demoBucketGroup = new THREE.Group();
  const bucketMat = getStandardMat(0xc93b2b, 0.38, 0.04);
  const bucketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.019, 0.038, 16, 1, true), bucketMat);
  bucketBody.position.y = 0.019;
  const bucketBase = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), bucketMat);
  bucketBase.rotation.x = -Math.PI / 2;
  bucketBase.position.y = 0.001;
  const bucketRim = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.002, 6, 16), bucketMat);
  bucketRim.rotation.x = Math.PI / 2;
  bucketRim.position.y = 0.038;
  const bucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.022, 14),
    getStandardMat(0x8ec8e8, 0.12, 0.05, { transparent: true, opacity: 0.78 })
  );
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.y = 0.028;
  const bucketHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.025, 0.0012, 5, 14, Math.PI),
    getStandardMat(0xc2cad2, 0.28, 0.8)
  );
  bucketHandle.position.y = 0.038;
  bucketHandle.rotation.x = 0.45;
  demoBucketGroup.add(bucketBody, bucketBase, bucketRim, bucketWater, bucketHandle);
  demoBucketGroup.scale.setScalar(0.82);
  demoBucketGroup.position.set(0.064, 0, 0.292);
  demoBucketGroup.rotation.y = -0.35;
  productsGroup.add(demoBucketGroup);

  const filterFunnel = createFilterFunnelMiniature(0.82);
  filterFunnel.position.set(0.088, 0, 0.214);
  productsGroup.add(filterFunnel);

  const foilStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.021, 0.0026, 0.01),
    getStandardMat(0xd8e0e6, 0.24, 0.78)
  );
  foilStrip.position.set(0.095, 0.0018, 0.286);
  foilStrip.rotation.y = -0.4;
  productsGroup.add(foilStrip);

  // Woven Bamboo Seed Tray (Dala) with raised rim holding real-photo ACI, Lal Teer & Known-You hybrid vegetable seeds!
  const seedTray = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.01, 18), mats.bambooMat);
  seedTray.position.set(0.152, 0.005, 0.238);
  const seedTrayRim = new THREE.Mesh(new THREE.TorusGeometry(0.059, 0.0032, 6, 18), mats.bamboo);
  seedTrayRim.rotation.x = Math.PI / 2;
  seedTrayRim.position.set(0.152, 0.01, 0.238);
  productsGroup.add(seedTray, seedTrayRim);

  SEED_TRAY_KEYS.forEach((key, i) => {
    const a = (i / SEED_TRAY_KEYS.length) * Math.PI * 2 + 0.3;
    const rad = i === 0 ? 0.0 : 0.03;
    const rect = catalogMeta[key];
    const pouch = makeBoxProduct(
      0.021,
      0.0028,
      0.028,
      tex.catalogAtlas,
      rect,
      rect?.sideColor || '#d8dce0',
      true
    );
    pouch.position.set(0.152 + Math.cos(a) * rad, 0.0115 + i * 0.0008, 0.238 + Math.sin(a) * rad);
    pouch.rotation.y = a + 0.5;
    pouch.rotation.x = 0.08;
    productsGroup.add(pouch);
  });

  // Two realistic pillowed retail Kecho Sar organic vermicompost pouches beside seed basket!
  for (let i = 0; i < 2; i++) {
    const ksBag = createTiedBurlapSack({ width: 0.046, height: 0.017, depth: 0.035, mats, lying: true, seed: 31 + i });
    ksBag.position.set(0.172 - i * 0.044, i * 0.004, 0.304);
    ksBag.rotation.y = -0.28 + i * 0.42;
    productsGroup.add(ksBag);
  }

  productSpreadItem.add(setShadows(productsGroup, true, true));
  group.add(productSpreadItem);

  // 7. ALL-WOMEN RURAL COMMUNITY GROUP (9 Women in Circle + 3 Village Children Playing/Running on Mat — ZERO clipping!)
  COMMUNITY_MEMBERS.forEach((m) => {
    const glbAsset = m.glbKey ? models?.[m.glbKey] : null;
    const person = glbAsset
      ? glbAsset.clone(true)
      : createHumanFigure({
          role: 'woman',
          pose: 'seated',
          seatedStyle: m.seatedStyle,
          armPose: m.armPose,
          height: 0.264,
          primaryColor: m.col,
          accentColor: m.acc,
          motifStyle: m.motif,
          skinColor: m.skin,
          hasGhomta: m.hasGhomta,
          hasBindi: m.hasBindi,
          headTurn: m.headTurn || 0,
          torsoLean: m.torsoLean || 0,
          propTex: m.propKey ? tex.catalogAtlas : null,
          propRect: m.propKey ? catalogMeta[m.propKey] : null,
          fabricNormal: tex.fabricNormal,
        });
    const [px, pz] = glbAsset && m.glbPos ? m.glbPos : [m.x, m.z];
    const py = glbAsset && m.glbYMode === 'ground' ? groundY(px, pz) : matTopY;
    person.position.set(px, py, pz);
    person.rotation.y = glbAsset ? (m.glbRot ?? m.rot) : m.rot;
    womenGroupItem.add(person);
  });

  // Additional seated-on-mora community member (borka woman GLB + scaled woven cane mora stool right beside mat edge!)
  if (models?.womanBorkaMoraStool) {
    const moraMemberGroup = new THREE.Group();
    moraMemberGroup.name = 'woman_borka_on_mora_stool';
    const borkaWoman = models.womanBorkaMoraStool.clone(true);
    const seatMora = createCaneMoraStool({ mats });
    // Unscaled mora top is 0.086; scale 0.70 -> 0.0602 high, offset back to z=-0.05 under hips (zero calf clipping)
    seatMora.scale.setScalar(0.7);
    seatMora.position.set(0, 0, -0.05);
    moraMemberGroup.add(seatMora, borkaWoman);
    moraMemberGroup.position.set(-0.56, groundY(-0.56, 0.06), 0.06);
    moraMemberGroup.rotation.y = 1.18;
    womenGroupItem.add(moraMemberGroup);
  }

  // Child Girl seated playing guti khela on the warm sandy uthan right beside the front-left mat edge!
  const childGirl = models?.kidGirlPlaying
    ? models.kidGirlPlaying.clone(true)
    : createChildFigure({
        gender: 'girl',
        pose: 'seated',
        height: 0.148,
        topColor: 0xd94e6a,
        bottomColor: 0x8f2438,
        skinColor: 0xa27252,
        headTurn: 0.14,
        fabricNormal: tex.fabricNormal,
      });
  childGirl.position.set(-0.39, groundY(-0.39, 0.595), 0.595);
  childGirl.rotation.y = 1.25;
  womenGroupItem.add(childGirl);

  // Child Boy crouching playing guti khela across from kid_girl_playing right beside the front mat edge!
  const childBoy = models?.kidBoyPlayingCrouching
    ? models.kidBoyPlayingCrouching.clone(true)
    : createChildFigure({
        gender: 'boy',
        pose: 'seated',
        height: 0.154,
        topColor: 0x2c8576,
        bottomColor: 0x253852,
        skinColor: 0x936243,
        headTurn: -0.16,
        fabricNormal: tex.fabricNormal,
      });
  childBoy.position.set(-0.255, groundY(-0.255, 0.595), 0.595);
  childBoy.rotation.y = -1.65;
  womenGroupItem.add(childBoy);

  // Child Toddler running happily from near his mother (0.26, 0.415) toward the two playing kids along the sandy courtyard
  if (models?.kidRunningToPlay) {
    const childRunning = models.kidRunningToPlay.clone(true);
    childRunning.position.set(0.17, groundY(0.17, 0.595), 0.595);
    childRunning.rotation.y = -1.58;
    womenGroupItem.add(childRunning);
  }

  // Small pebble cluster (guti khela stones!) on the sandy earth centered between kid_girl_playing and kid_boy_playing_crouching
  const gutiY = groundY(-0.32, 0.595) + 0.002;
  const gutiPebbles = [
    [-0.324, gutiY, 0.585, 0.0042],
    [-0.312, gutiY, 0.596, 0.0036],
    [-0.335, gutiY, 0.6, 0.004],
    [-0.322, gutiY, 0.606, 0.0034],
    [-0.311, gutiY, 0.584, 0.0038],
  ];
  womenGroupItem.add(createMicroClutterScatter({ pebbles: gutiPebbles, fallenLeaves: [], seed: 795 }));

  // 8. CONTOURED VILLAGE SLIPPERS (Choti Sandals) casually stepped out of right around the compact mat perimeter!
  const sandalSpots = [
    [-0.545, 0.45, 0.62, 0x224b7a, 0xe8e4dc],
    [-0.555, 0.24, 1.38, 0x7d3250, 0xf2dce4],
    [-0.14, 0.578, 0.16, 0x7c2832, 0xf0d6c8],
    [0.04, 0.582, -0.22, 0x2c563a, 0xe2e4d8],
    [0.31, 0.575, -0.52, 0x4b3524, 0xd4b68c],
    [0.485, 0.43, -0.96, 0x6b2f4a, 0xeed5c5],
    [0.48, 0.25, -1.42, 0x1e5c52, 0xd8ebe6],
    [-0.525, -0.02, 1.88, 0x2f3b52, 0xdce4ee],
  ];
  sandalSpots.forEach(([sx, sz, rot, soleColor, strapColor], idx) => {
    const pair = createSandalPair({ soleColor, strapColor, scale: 1.0 });
    pair.position.set(sx, groundY(sx, sz) + 0.001, sz);
    pair.rotation.y = rot;
    // Slight natural skew on one sandal inside each pair so pairs look genuinely worn & kicked off!
    if (pair.children.length >= 2) {
      pair.children[1].rotation.y += (idx % 2 === 0 ? 1 : -1) * 0.22;
      pair.children[1].position.z += (idx % 3 - 1) * 0.005;
    }
    womenGroupItem.add(pair);
  });
  group.add(womenGroupItem);

  // Static grass tufts along perimeter (strictly inside glass!)
  const grassSpots = [];
  const gRand = seededRandom(777);
  for (let i = 0; i < 86; i++) {
    const edge = i % 4;
    let gx, gz;
    if (edge === 0) {
      gx = (gRand() - 0.5) * (W - 0.16);
      gz = -D * 0.45 + gRand() * 0.08;
    } else if (edge === 1) {
      gx = (gRand() - 0.5) * (W - 0.16);
      gz = D * 0.45 - gRand() * 0.06;
    } else if (edge === 2) {
      gx = -W * 0.45 + gRand() * 0.07;
      gz = (gRand() - 0.5) * (D - 0.16);
    } else {
      gx = W * 0.45 - gRand() * 0.07;
      gz = (gRand() - 0.5) * (D - 0.16);
    }
    grassSpots.push([gx, groundY(gx, gz) - 0.002, gz, 0.74 + gRand() * 0.4]);
  }
  terrainItem.add(createGrassTuftScatter({ positions: grassSpots, scale: 0.028, mats, seed: 787 }));

  // Fallen dry leaves beneath shade tree + subtle courtyard pebbles
  const cRand = seededRandom(791);
  const fallenLeaves = [];
  const pebbles = [];
  for (let i = 0; i < 24; i++) {
    const a = cRand() * Math.PI * 2;
    const d = 0.05 + cRand() * 0.22;
    const lx = ZONES.shadeTree.x + Math.cos(a) * d;
    const lz = ZONES.shadeTree.z + Math.sin(a) * d;
    if (Math.abs(lx) < W * 0.45 && Math.abs(lz) < D * 0.45) {
      fallenLeaves.push([lx, groundY(lx, lz), lz, 0.008 + cRand() * 0.005]);
    }
  }
  for (let i = 0; i < 18; i++) {
    const px = -0.82 + cRand() * 1.64;
    const pz = 0.67 + cRand() * 0.04;
    pebbles.push([px, groundY(px, pz), pz, 0.003 + cRand() * 0.004]);
  }
  terrainItem.add(createMicroClutterScatter({ pebbles, fallenLeaves, seed: 792 }));

  const items = [
    terrainItem,
    houseVerandaItem,
    palmMatItem,
    ngoWorkerItem,
    carryBagItem,
    productSpreadItem,
    womenGroupItem,
    verandaPropsItem,
    foliageItem,
  ];

  const annotations = [
    { cls: '', text: ZONES.house.label, pos: [ZONES.house.x, ZONES.house.labelY, ZONES.house.z] },
    { cls: '', text: ZONES.carryBag.label, pos: [ZONES.carryBag.x, ZONES.carryBag.labelY, ZONES.carryBag.z] },
    { cls: '', text: ZONES.ngoWorker.label, pos: [ZONES.ngoWorker.x, ZONES.ngoWorker.labelY, ZONES.ngoWorker.z] },
    { cls: '', text: ZONES.products.label, pos: [ZONES.products.x, ZONES.products.labelY, ZONES.products.z] },
    { cls: '', text: ZONES.groupCircle.label, pos: [ZONES.groupCircle.x, ZONES.groupCircle.labelY, ZONES.groupCircle.z] },
    { cls: 'tag-dim', text: '2 ft (W) × 1.5 ft (D) × 1 ft (H)', pos: [0, -0.06, 0.92] },
  ];

  return { group: setShadows(group, true, true), annotations, items };
}
