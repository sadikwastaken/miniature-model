import * as THREE from 'three';
import { seededRandom } from '../textures/noise.js';
import { createDioramaTerrainTextures } from '../textures/architectural.js';
import { createSculptedTerrainBlock } from '../core/terrain.js';
import { setShadows, createStrut, getStandardMat } from '../core/geometryPool.js';
import { createItemGroup } from '../core/itemRegistry.js';
import { createGnarledBroadleafTree, createMossBush } from '../builders/foliage/trees.js';
import { createRealisticBananaPlant } from '../builders/foliage/palms.js';
import {
  createJackfruitTree,
  createMangoTree,
  createBambooGrove,
  createPapayaTree,
  createFloweringShrub,
  createVillageEntranceGate,
} from '../builders/foliage/bangladeshiTrees.js';
import {
  createFibrousHaystack,
  createGrassTuftScatter,
  createRealisticVegetableClump,
  createMachaVineCanopy,
} from '../builders/foliage/crops.js';
import {
  createFullTinShedHouse,
  createCowShed,
  createPoultryCoop,
  createSanitaryToilet,
} from '../builders/buildings.js';
import {
  createOverheadWaterTankStation,
  createWaterDistributionNetwork,
} from '../builders/waterSystem.js';
import {
  createCourtyardFuelCluster,
  createMicroClutterScatter,
  createSatoTapStation,
} from '../builders/props.js';
import { createHumanFigure, createChildFigure } from '../builders/figures.js';

const W = 2.98;
const D = 1.98;
const TERRAIN_H = 0.058;

/**
 * Authentic Adarsha Gramin Bari (Ideal Bangladeshi Village Home) Master Spatial Layout:
 * - Unobstructed Front-Center Village Entrance Path & Rustic Bamboo Gate (Barir Probesh Poth)
 *   leading straight into the wide open central Uthan (Courtyard) and Main House veranda steps!
 * - West Livestock & Agro Wing: Cow Shed (Goyal Ghor) + Haystacks + Relocated Poultry Coop (Murgi Palon)
 *   logically adjacent to the Fenced Homestead Vegetable Garden (manure-to-garden cycle, away from entrance!).
 * - East WASH & Aquaculture Wing: Elevated Blue Water Tank + Sanitary Toilet + SATO Tap + Fish Pond (Pukur) & Ghat.
 * - 100% Authentic Bangladeshi Village Botany (ZERO generic palm trees!): Jackfruit (Kathal), Mango (Aam),
 *   Bamboo Grove (Bash Jhar), Banana Clumps (Kola), Papaya (Pepe), Guava/Neem, Lau Macha, Joba & Gada Phul!
 */
const ZONES = {
  mainHouse: {
    x: -0.02,
    z: -0.46,
    ao: { x: -0.02, z: -0.4, rx: 0.52, rz: 0.35, shape: 'box', feather: 0.35, darkness: 0.46 },
    labelY: 0.54,
    label: 'Full Tin-Shed Main House',
  },
  cowShed: {
    x: -1.04,
    z: -0.5,
    ao: { x: -1.04, z: -0.5, rx: 0.36, rz: 0.25, shape: 'box', feather: 0.38, darkness: 0.44 },
    labelY: 0.38,
    label: 'Cow Shed (Goyal Ghor) & Deshi Cows',
  },
  poultry: {
    x: -0.88,
    z: 0.03,
    ao: { x: -0.88, z: 0.03, rx: 0.22, rz: 0.16, shape: 'box', feather: 0.44, darkness: 0.34 },
    labelPos: [-0.88, 0.26, 0.03],
    label: 'Poultry Coop (Murgi Palon)',
  },
  garden: {
    x: -0.94,
    z: 0.62,
    rx: 0.41,
    rz: 0.27,
    labelY: 0.28,
    label: 'Homestead Vegetable Garden',
  },
  entrance: {
    x: 0.04,
    z: 0.9,
    labelPos: [0.04, 0.2, 0.88],
    label: 'Homestead Entrance (Probesh Poth)',
  },
  waterTank: {
    x: 0.78,
    z: -0.54,
    ao: { x: 0.78, z: -0.54, rx: 0.24, rz: 0.24, shape: 'box', feather: 0.38, darkness: 0.38 },
    labelY: 0.82,
    label: 'Elevated Blue Water Tank',
  },
  toilet: {
    x: 1.24,
    z: -0.56,
    ao: { x: 1.24, z: -0.56, rx: 0.17, rz: 0.18, shape: 'box', feather: 0.4, darkness: 0.4 },
    labelY: 0.44,
    label: 'Sanitary Toilet & SATO Tap',
  },
  pond: {
    x: 0.94,
    z: 0.46,
    rx: 0.38,
    rz: 0.34,
    labelY: 0.16,
    label: 'Fish Pond (Pukur) & Ghat',
  },
};

/**
 * MIDDLE MODEL: Ideal Bangladeshi Village Home (Full Homestead Overview)
 * Box Footprint: 3.0 ft (W) × 2.0 ft (D) × 1.0 ft (H) | Scale: ~1:40
 *
 * @param {{ mats: Record<string, any>, tex: Record<string, any>, models?: Record<string, any> }} assets
 */
export function buildMiddleIdealHomeModel({ mats, tex, models = null }) {
  const group = new THREE.Group();
  group.name = 'model_middle_ideal_home';

  const { x: pondX, z: pondZ, rx: pondRX, rz: pondRZ } = ZONES.pond;

  const pondFactorAt = (x, z) => {
    const nx = (x - pondX) / pondRX;
    const nz = (z - pondZ) / pondRZ;
    const ang = Math.atan2(nz, nx);
    const wobble = Math.sin(ang * 2.0 + 0.6) * 0.08 + Math.cos(ang * 3.0) * 0.04;
    return Math.hypot(nx, nz) + wobble;
  };

  const heightFn = (x, z) => {
    const pd = pondFactorAt(x, z);
    let dy = 0;
    if (pd < 1.15) {
      const t = Math.max(0, Math.min(1, (1.15 - pd) / 0.58));
      const smooth = t * t * (3 - 2 * t);
      dy -= smooth * 0.048;
      dy += Math.exp(-Math.pow((pd - 1.08) * 5.2, 2)) * 0.008;
    }
    const micro = Math.sin(x * 3.4 + z * 2.1) * 0.0022 + Math.cos(x * 5.1 - z * 4.3) * 0.0016;
    const flatFade = Math.min(1, Math.hypot(x, z + 0.06) * 0.78);
    return dy + micro * flatFade;
  };
  const groundY = (x, z) => TERRAIN_H + heightFn(x, z);

  // 1. SCULPTED TERRAIN + AUTO-DERIVED AO ZONES + NATURAL COURTYARD FOOTPATHS
  const autoAoZones = Object.values(ZONES)
    .filter((z) => z.ao)
    .map((z) => ({ type: 'ao', ...z.ao }));

  const terrainTex = createDioramaTerrainTextures({
    width: W,
    depth: D,
    seed: 142,
    baseType: 'grass',
    zones: [
      // Spacious central swept-earth courtyard (uthan)
      { type: 'sand', x: -0.02, z: 0.18, rx: 0.66, rz: 0.46, feather: 0.36, strength: 1.0 },
      // Welcoming Village Entrance Footpath (Barir Probesh Poth) extending cleanly to front board edge!
      { type: 'sand', x: ZONES.entrance.x, z: 0.74, rx: 0.24, rz: 0.32, shape: 'box', feather: 0.34, strength: 0.96 },
      // Main house perimeter earth pad
      { type: 'sand', x: ZONES.mainHouse.x, z: -0.38, rx: 0.62, rz: 0.42, feather: 0.3, strength: 0.98 },
      // West Livestock Wing (Cow shed + Haystacks + Poultry yard connected cleanly to central uthan)
      { type: 'sand', x: -0.96, z: -0.22, rx: 0.46, rz: 0.46, feather: 0.36, strength: 0.9 },
      // Path to Fish Pond ghat steps
      { type: 'sand', x: 0.44, z: 0.38, rx: 0.26, rz: 0.15, feather: 0.42, strength: 0.88 },
      // Path to Water Tank, SATO Tap & Sanitary Toilet
      { type: 'sand', x: 0.86, z: -0.26, rx: 0.48, rz: 0.24, feather: 0.42, strength: 0.84 },
      // Vegetable garden tilled soil plot
      {
        type: 'garden',
        x: ZONES.garden.x,
        z: ZONES.garden.z,
        rx: ZONES.garden.rx,
        rz: ZONES.garden.rz,
        shape: 'box',
        feather: 0.18,
        strength: 0.92,
      },
      // Pond basin & wet mud rim
      { type: 'pond', x: pondX, z: pondZ, rx: pondRX * 1.08, rz: pondRZ * 1.08, feather: 0.3, strength: 1.0 },
      ...autoAoZones,
      // Subtle haystack & tree canopy contact shadows
      { type: 'ao', x: -1.32, z: -0.08, rx: 0.15, rz: 0.2, feather: 0.55, darkness: 0.34 },
      { type: 'ao', x: -0.58, z: -0.74, rx: 0.24, rz: 0.2, feather: 0.65, darkness: 0.32 },
      { type: 'ao', x: 0.46, z: -0.74, rx: 0.24, rz: 0.2, feather: 0.65, darkness: 0.32 },
      { type: 'ao', x: -1.32, z: -0.78, rx: 0.2, rz: 0.18, feather: 0.6, darkness: 0.32 },
    ],
  });

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex.map,
    normalMap: terrainTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: terrainTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
  });

  const terrainItem = createItemGroup({
    id: 'middle-terrain',
    modelKey: 'middle',
    name: 'Sculpted Homestead Terrain & Pond Basin',
    category: 'Terrain',
    description:
      'Contoured village homestead ground featuring a wide swept-earth courtyard, connecting footpaths, tilled vegetable garden soil, and a sculpted pond basin.',
    materials: 'Sculpted multi-level diorama plinth with static grass flocking, swept-earth texture, muddy pond bank, and matte finish.',
    craftNotes:
      '1:40 full homestead terrain plate with sunken pond basin for epoxy resin water. Prints flat on build plate (split into modular tiles for standard FDM printers).',
    scaleRatio: 40,
    printable: true,
  });
  terrainItem.add(
    createSculptedTerrainBlock({
      width: W,
      depth: D,
      baseThickness: TERRAIN_H,
      heightFn,
      terrainMat,
      segsX: 80,
      segsZ: 54,
    })
  );
  group.add(terrainItem);

  // 2. FISH POND (PUKUR) — Poured Resin Water, Animated Swimming Fish, Lotus & Brick Ghat
  const fishPondItem = createItemGroup({
    id: 'middle-fish-pond',
    modelKey: 'middle',
    name: 'Fish Pond (Pukur), Resin Water, Fish & Brick Ghat',
    category: 'Water & WASH',
    description:
      'Homestead aquaculture fish pond stocked with swimming carp and tilapia beneath clear shimmering water, accented with floating Shapla lotus blossoms and brick ghat steps.',
    materials: 'Clear tinted poured epoxy resin water, painted miniature fish, sculpted lotus pads and blossoms, and weathered cement-brick ghat stairs.',
    craftNotes:
      '1:40 water feature; for physical fabrication pour two-part clear epoxy resin over the painted pond cavity after placing fish, then bond printed ghat steps and lotus pads.',
    scaleRatio: 40,
    printable: true,
  });
  const waterY = TERRAIN_H - 0.015;
  const waterGeo = new THREE.CircleGeometry(1, 38);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vx = wPos.getX(i);
    const vz = wPos.getZ(i);
    const a = Math.atan2(vz, vx);
    const scaleR = 1 / (1 + Math.sin(a * 2.0 + 0.6) * 0.08 + Math.cos(a * 3.0) * 0.04);
    wPos.setXYZ(i, vx * pondRX * 0.98 * scaleR, 0, vz * pondRZ * 0.98 * scaleR);
  }
  waterGeo.computeVertexNormals();
  const waterMesh = new THREE.Mesh(waterGeo, mats.pondWater);
  waterMesh.position.set(pondX, waterY, pondZ);
  waterMesh.receiveShadow = true;
  waterMesh.userData.skipAO = true;
  waterMesh.userData.noMerge = true;
  fishPondItem.add(waterMesh);

  // Subtle translucent shoreline water-meniscus foam ring
  const rimPts = [];
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const scaleR = 1 / (1 + Math.sin(a * 2.0 + 0.6) * 0.08 + Math.cos(a * 3.0) * 0.04);
    rimPts.push(new THREE.Vector3(pondX + Math.cos(a) * pondRX * 0.95 * scaleR, waterY + 0.001, pondZ + Math.sin(a) * pondRZ * 0.95 * scaleR));
  }
  const meniscusCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const meniscusMesh = new THREE.Mesh(
    new THREE.TubeGeometry(meniscusCurve, 56, 0.0042, 5, true),
    new THREE.MeshStandardMaterial({
      color: 0xa6c4b8,
      transparent: true,
      opacity: 0.24,
      roughness: 0.22,
      depthWrite: false,
    })
  );
  meniscusMesh.scale.y = 0.25;
  meniscusMesh.position.y = waterY * 0.75;
  meniscusMesh.userData.skipAO = true;
  meniscusMesh.userData.noMerge = true;
  fishPondItem.add(meniscusMesh);

  // Swimming Carp / Rohu / Tilapia beneath translucent resin water (dynamic group — skipped by static batching!)
  const fishContainer = new THREE.Group();
  fishContainer.name = 'dynamic_swimming_fish';
  fishContainer.userData.noMerge = true;
  fishPondItem.add(fishContainer);

  const fishColors = [0xc2ccd0, 0xd47638, 0xa8bcc4, 0xd99244, 0xb6c4c8];
  const fishBodyGeo = new THREE.SphereGeometry(0.015, 8, 7);
  const fishTailGeo = new THREE.ConeGeometry(0.011, 0.02, 4);
  const swimmingFish = [];
  const fishOrbits = [
    { cx: -0.09, cz: -0.06, r: 0.085, speed: 0.34, phase: 0.4, depth: 0.014 },
    { cx: 0.07, cz: -0.1, r: 0.075, speed: -0.28, phase: 2.1, depth: 0.018 },
    { cx: 0.11, cz: 0.06, r: 0.09, speed: 0.26, phase: 3.7, depth: 0.015 },
    { cx: -0.06, cz: 0.09, r: 0.075, speed: -0.32, phase: 1.2, depth: 0.019 },
    { cx: 0.05, cz: 0.11, r: 0.07, speed: 0.3, phase: 5.0, depth: 0.015 },
    { cx: -0.13, cz: 0.03, r: 0.06, speed: 0.36, phase: 0.9, depth: 0.017 },
    { cx: 0.0, cz: -0.01, r: 0.105, speed: -0.24, phase: 2.8, depth: 0.016 },
  ];
  fishOrbits.forEach((fo, idx) => {
    const fg = new THREE.Group();
    const fMat = getStandardMat(fishColors[idx % fishColors.length], 0.32, 0.36);
    const body = new THREE.Mesh(fishBodyGeo, fMat);
    body.scale.set(2.15, 0.52, 0.68);
    body.castShadow = false;
    fg.add(body);
    const tail = new THREE.Mesh(fishTailGeo, fMat);
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -0.032;
    tail.castShadow = false;
    fg.add(tail);
    fishContainer.add(fg);
    swimmingFish.push({ group: fg, tail, ...fo });
  });

  // Floating Water Lily / Lotus Pads & Pink Shapla Blossoms
  const padMat = getStandardMat(0x356426, 0.52, 0.02);
  const lotusMat = getStandardMat(0xde7a9e, 0.55, 0.0);
  [
    [0.18, -0.16, 0.028],
    [0.12, -0.2, 0.023],
    [0.22, -0.1, 0.021],
    [-0.18, 0.17, 0.027],
    [-0.12, 0.21, 0.02],
  ].forEach(([lx, lz, r], idx) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0028, 12, 1, false, 0.25, Math.PI * 1.85), padMat);
    pad.position.set(pondX + lx, waterY + 0.002, pondZ + lz);
    pad.rotation.y = idx * 1.3;
    fishPondItem.add(pad);
    if (idx === 0 || idx === 3) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.013, 6), lotusMat);
      fl.position.set(pondX + lx, waterY + 0.008, pondZ + lz);
      fishPondItem.add(fl);
    }
  });

  // Brick/Cement Pond Steps (Pukur Ghat)
  const ghatMat = new THREE.MeshStandardMaterial({
    map: mats.concreteRing.map,
    normalMap: mats.concreteRing.normalMap,
    color: 0xa27e68,
    roughness: 0.88,
  });
  const stepGeo = new THREE.BoxGeometry(0.044, 0.013, 0.13);
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(stepGeo, ghatMat);
    step.position.set(pondX - pondRX + 0.02 + s * 0.032, TERRAIN_H - 0.001 - s * 0.0095, pondZ - 0.04);
    fishPondItem.add(step);
  }
  group.add(fishPondItem);

  // 3. MAIN FULL TIN-SHED VILLAGE HOME + COURTYARD FUEL CLODS (NO Kitchen Shed!)
  const mainHouseItem = createItemGroup({
    id: 'middle-main-house',
    modelKey: 'middle',
    name: 'Full Tin-Shed Main House',
    category: 'Structure',
    description:
      'Traditional full corrugated tin-shed rural Bangladeshi main house with a raised earthen plinth, shaded front veranda, shuttered windows, and a courtyard clothesline.',
    materials: 'Corrugated tin siding and pitched roof panels, timber framing, mud-plaster plinth, painted shutters, and draped fabric accents.',
    craftNotes:
      '1:40 centerpiece residence. Recommend printing the pitched corrugated roof separately from the wall/plinth shell for crisp ridge detail and easy painting.',
    scaleRatio: 40,
    printable: true,
  });
  const mainHouse = models?.tinerGhorMiddle
    ? models.tinerGhorMiddle.clone(true)
    : createFullTinShedHouse({
        width: 0.84,
        depth: 0.38,
        wallH: 0.24,
        verandaDepth: 0.15,
        mats,
        fabricNormal: tex.fabricNormal,
        showClothesline: true,
        wavePitch: 0.0125,
        seed: 17,
      });
  mainHouse.position.set(ZONES.mainHouse.x, TERRAIN_H, ZONES.mainHouse.z);
  mainHouseItem.add(mainHouse);
  group.add(mainHouseItem);

  const familyPropsItem = createItemGroup({
    id: 'middle-family-props',
    modelKey: 'middle',
    name: 'Courtyard Family & Household Props',
    category: 'Figures',
    description:
      'Village household family gathered in the open courtyard — a mother in a jamdani saree, a father tending livestock and crops, two children, and stacked courtyard cooking fuel.',
    materials: 'Hand-painted sculpted figurines in rural attire alongside natural dried courtyard fuel stacks.',
    craftNotes:
      '1:40 miniature family figures and fuel cluster. Use high-resolution SLA resin printing (0.03 mm layers) for crisp garment and facial detail.',
    scaleRatio: 40,
    printable: true,
  });
  const fuelCluster = createCourtyardFuelCluster({ radius: 0.07, seed: 44, mats });
  fuelCluster.position.set(-0.46, TERRAIN_H + 0.001, 0.08);
  familyPropsItem.add(fuelCluster);

  // 3B. WELCOMING VILLAGE ENTRANCE GATEWAY & BRICK-EDGED FOOTPATH (Barir Probesh Dwar)
  const entranceItem = createItemGroup({
    id: 'middle-entrance-gate',
    modelKey: 'middle',
    name: 'Village Entrance Gate, Footpath & Flower Shrubs',
    category: 'Structure',
    description:
      'Welcoming Bangladeshi village homestead entrance featuring a low split-bamboo perimeter fence, rope-lashed bamboo gateposts with an open swing leaf, aged red-brick path borders, and red hibiscus (Joba) & golden marigold (Gada Phul) shrubs.',
    materials: 'Split bamboo fencing and gateposts, jute rope lashings, weathered red brick edging, and sculpted flowering shrubs.',
    craftNotes:
      '1:40 homestead front entrance gateway guiding visitors cleanly from the village lane into the open central courtyard (uthan).',
    scaleRatio: 40,
    printable: true,
  });
  const entranceGate = createVillageEntranceGate({
    gateCenterX: ZONES.entrance.x,
    gateZ: ZONES.entrance.z,
    gateWidth: 0.42,
    leftFenceStart: -0.53,
    rightFenceEnd: 0.54,
    mats,
  });
  entranceGate.position.y = TERRAIN_H;
  entranceItem.add(entranceGate);

  const jobaBush = createFloweringShrub({ type: 'joba', radius: 0.068, height: 0.078, seed: 511, mats });
  jobaBush.position.set(-0.25, TERRAIN_H - 0.002, 0.83);
  const gadaBush = createFloweringShrub({ type: 'gada', radius: 0.064, height: 0.068, seed: 519, mats });
  gadaBush.position.set(0.33, TERRAIN_H - 0.002, 0.83);
  const verandaGada = createFloweringShrub({ type: 'gada', radius: 0.044, height: 0.048, seed: 527, mats });
  verandaGada.position.set(0.45, TERRAIN_H - 0.002, -0.15);
  entranceItem.add(jobaBush, gadaBush, verandaGada);
  group.add(entranceItem);

  // 4. PROMINENT OPEN-SIDED COW SHED (Goyal Ghor) + 2 DESHI COWS + CALF + GOLDEN HAYSTACKS
  const cowShedItem = createItemGroup({
    id: 'middle-cow-shed',
    modelKey: 'middle',
    name: 'Cow Shed (Goyal Ghor), Deshi Cows & Haystacks',
    category: 'Livestock',
    description:
      'Open-sided village cow shed sheltering indigenous Deshi cows and a young calf in the west livestock wing, paired with two golden paddy-straw haystacks for livestock fodder.',
    materials: 'Bamboo and timber shelter framing, corrugated roof, sculpted Deshi cattle figurines, feeding trough, and fibrous straw haystacks.',
    craftNotes:
      '1:40 livestock shelter and fodder stacks. Haystacks print solid without supports; print cows and shed roof in SLA resin or fine-nozzle FDM with tree supports.',
    scaleRatio: 40,
    printable: true,
  });
  const cowShed = createCowShed({ mats });
  cowShed.position.set(ZONES.cowShed.x, TERRAIN_H, ZONES.cowShed.z);
  cowShed.rotation.y = 0.22;
  cowShedItem.add(cowShed);

  // Golden Paddy Haystacks (Khorer Gada) tucked cleanly along the west livestock margin beside Cow Shed!
  const haystack1 = createFibrousHaystack({ radius: 0.088, height: 0.12, seed: 61, mats });
  haystack1.position.set(-1.33, TERRAIN_H - 0.002, -0.14);
  const haystack2 = createFibrousHaystack({ radius: 0.065, height: 0.084, seed: 67, mats });
  haystack2.position.set(-1.31, TERRAIN_H - 0.002, 0.05);
  cowShedItem.add(haystack1, haystack2);
  group.add(cowShedItem);

  // 5. HOMESTEAD VEGETABLE GARDEN (Shobji Bagan) — Macha on far-left so Livestock Wing stays 100% visible!
  const vegGardenItem = createItemGroup({
    id: 'middle-veg-garden',
    modelKey: 'middle',
    name: 'Homestead Vegetable Garden & Macha',
    category: 'Garden',
    description:
      'Fenced homestead kitchen garden with four raised rows of seasonal Bangladeshi vegetables and a bamboo trellis supporting climbing bottle gourd (lau) vines.',
    materials: 'Split bamboo perimeter fencing, dark tilled soil beds, miniature leafy vegetable tufts, and trellis vine canopy.',
    craftNotes:
      '1:40 kitchen garden plot. Print soil beds flat and resin-print or hand-assemble fine bamboo fence rails and overhead vine trellis.',
    scaleRatio: 40,
    printable: true,
  });
  const gardenGroup = new THREE.Group();
  gardenGroup.position.set(ZONES.garden.x, TERRAIN_H, ZONES.garden.z);
  const gw = 0.78;
  const gd = 0.5;

  for (let fx = -gw / 2; fx <= gw / 2; fx += 0.155) {
    gardenGroup.add(createStrut([fx, 0, gd / 2], [fx, 0.082, gd / 2], 0.0048, mats.bamboo, 5));
    gardenGroup.add(createStrut([fx, 0, -gd / 2], [fx, 0.082, -gd / 2], 0.0048, mats.bamboo, 5));
  }
  for (let fz = -gd / 2; fz <= gd / 2; fz += 0.145) {
    gardenGroup.add(createStrut([-gw / 2, 0, fz], [-gw / 2, 0.082, fz], 0.0048, mats.bamboo, 5));
    if (fz > -0.05) gardenGroup.add(createStrut([gw / 2, 0, fz], [gw / 2, 0.082, fz], 0.0048, mats.bamboo, 5));
  }
  gardenGroup.add(createStrut([-gw / 2, 0.058, gd / 2], [gw / 2, 0.058, gd / 2], 0.004, mats.bamboo, 5));
  gardenGroup.add(createStrut([-gw / 2, 0.058, -gd / 2], [gw / 2, 0.058, -gd / 2], 0.004, mats.bamboo, 5));
  gardenGroup.add(createStrut([-gw / 2, 0.058, -gd / 2], [-gw / 2, 0.058, gd / 2], 0.004, mats.bamboo, 5));

  const placeMiniGlb = (asset, x, y, z, rotY = 0, scale = 0.5) => {
    const clone = asset.clone(true);
    clone.scale.setScalar(scale);
    clone.rotation.set(0, rotY, 0);
    clone.position.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(x, y - box.min.y, z);
    return clone;
  };

  if (models?.bambooRaisedBedShak) {
    // 1:40 realistic 3D kitchen-garden beds, vertical towers & harvest props inside fenced plot!
    gardenGroup.add(placeMiniGlb(models.bambooRaisedBedShak, 0.06, 0, -0.14, 0.02, 0.52));
    gardenGroup.add(placeMiniGlb(models.bambooRaisedBedShak, 0.06, 0, 0.02, -0.02, 0.52));
    if (models.matirTobChiliCluster) {
      gardenGroup.add(placeMiniGlb(models.matirTobChiliCluster, 0.06, 0, 0.16, 0.35, 0.48));
    }
    if (models.bostaSackTower) {
      gardenGroup.add(placeMiniGlb(models.bostaSackTower, 0.28, 0, -0.14, -0.4, 0.48));
    }
    if (models.basherVegetableTower) {
      gardenGroup.add(placeMiniGlb(models.basherVegetableTower, 0.28, 0, 0.02, 0.5, 0.46));
    }
    if (models.halfBlueDrumBrinjal) {
      gardenGroup.add(placeMiniGlb(models.halfBlueDrumBrinjal, 0.25, 0, 0.16, -0.25, 0.46));
    }
    if (models.freshHarvestBasket) {
      gardenGroup.add(placeMiniGlb(models.freshHarvestBasket, -0.24, 0, 0.08, 0.4, 0.54));
    }
    if (models.gardenBucketAndTools) {
      gardenGroup.add(placeMiniGlb(models.gardenBucketAndTools, -0.24, 0, -0.06, -0.3, 0.54));
    }
  } else {
    const rowCrops = ['greens', 'lal_shak', 'tomato', 'brinjal'];
    for (let r = 0; r < 4; r++) {
      const rz = -0.175 + r * 0.116;
      const bedGeo = new THREE.BoxGeometry(0.44, 0.022, 0.082, 10, 2, 4);
      const bp = bedGeo.attributes.position;
      for (let k = 0; k < bp.count; k++) {
        const bx = bp.getX(k);
        const by = bp.getY(k);
        const bz = bp.getZ(k);
        if (by > 0) {
          const edgeFade = 1 - Math.pow(Math.abs(bz) / 0.046, 2) * 0.55;
          const clod = Math.sin(bx * 38 + r * 3) * 0.0028;
          bp.setY(k, by * edgeFade + clod);
        }
      }
      bedGeo.computeVertexNormals();
      const bed = new THREE.Mesh(bedGeo, mats.gardenSoil);
      bed.position.set(0.12, 0.01, rz);
      gardenGroup.add(bed);
      for (let c = 0; c < 5; c++) {
        const veg = createRealisticVegetableClump(rowCrops[r], 0.74, mats, 400 + r * 20 + c);
        veg.position.set(-0.06 + c * 0.09, 0.02, rz);
        gardenGroup.add(veg);
      }
    }
  }

  // Climbing Bottle Gourd (Lau) Bamboo Macha framed cleanly on the far-west edge of the garden!
  const mmX0 = -0.35;
  const mmX1 = -0.13;
  const mmZ0 = -0.19;
  const mmZ1 = 0.19;
  const mmH = 0.21;
  for (const mx of [mmX0, mmX1]) {
    for (const mz of [mmZ0, mmZ1]) {
      gardenGroup.add(createStrut([mx, 0, mz], [mx, mmH, mz], 0.0058, mats.bamboo, 6));
    }
  }
  gardenGroup.add(createStrut([mmX0, mmH, mmZ0], [mmX1, mmH, mmZ0], 0.0048, mats.bamboo, 5));
  gardenGroup.add(createStrut([mmX0, mmH, mmZ1], [mmX1, mmH, mmZ1], 0.0048, mats.bamboo, 5));
  gardenGroup.add(createStrut([mmX0, mmH, mmZ0], [mmX0, mmH, mmZ1], 0.0048, mats.bamboo, 5));
  gardenGroup.add(createStrut([mmX1, mmH, mmZ0], [mmX1, mmH, mmZ1], 0.0048, mats.bamboo, 5));
  gardenGroup.add(createMachaVineCanopy({ x0: mmX0, x1: mmX1, z0: mmZ0, z1: mmZ1, y: mmH, mats, scale: 0.44, seed: 512 }));
  if (models?.hangingLauGourdCluster) {
    gardenGroup.add(placeMiniGlb(models.hangingLauGourdCluster, -0.24, mmH - 0.052, -0.07, 0.4, 0.48));
    gardenGroup.add(placeMiniGlb(models.hangingLauGourdCluster, -0.24, mmH - 0.054, 0.08, -0.6, 0.46));
  }
  vegGardenItem.add(setShadows(gardenGroup, true, true));
  group.add(vegGardenItem);

  // 6. POULTRY COOP (Murgi Palon — Relocated to Mid-West Livestock Wing!) & 7. SANITARY TOILET
  const poultryItem = createItemGroup({
    id: 'middle-poultry',
    modelKey: 'middle',
    name: 'Elevated Poultry Coop & Chickens',
    category: 'Livestock',
    description:
      'Raised slatted bamboo poultry shelter with a sloped corrugated roof and free-range village chickens situated hygienically in the west livestock wing between the cow shed and vegetable garden.',
    materials: 'Split bamboo coop housing and stilts, corrugated roof, feed dish, and painted miniature chickens.',
    craftNotes:
      '1:40 poultry coop and flock. Recommend SLA resin printing for slender stilts and tiny free-range chickens.',
    scaleRatio: 40,
    printable: true,
  });
  const poultry = createPoultryCoop({ mats, henGlb: models?.deshiHenPecking || null });
  poultry.position.set(ZONES.poultry.x, TERRAIN_H, ZONES.poultry.z);
  poultry.rotation.y = 0.42;
  poultryItem.add(poultry);
  group.add(poultryItem);

  const toiletItem = createItemGroup({
    id: 'middle-toilet',
    modelKey: 'middle',
    name: 'Sanitary Toilet',
    category: 'Water & WASH',
    description:
      'Hygienic rural sanitary latrine equipped with a ventilation pipe, corrugated tin walls and roof, septic ring, and concrete slab.',
    materials: 'Corrugated tin enclosure and roof, PVC vent stack, concrete ring, and concrete base slab.',
    craftNotes:
      '1:40 WASH structure. Compact cuboid geometry prints cleanly in one piece with minor supports under the roof overhang.',
    scaleRatio: 40,
    printable: true,
  });
  const toilet = createSanitaryToilet({ mats });
  toilet.position.set(ZONES.toilet.x, TERRAIN_H, ZONES.toilet.z);
  toiletItem.add(toilet);
  group.add(toiletItem);

  const satoTapItem = createItemGroup({
    id: 'middle-sato-tap',
    modelKey: 'middle',
    name: 'SATO Tap Handwashing Station',
    category: 'Water & WASH',
    description:
      'Portable blue SATO Tap handwashing device mounted on a village wooden stand beside the sanitary toilet, complete with an inverted clear water bottle, front toggle spout, integrated side soap dish with bar soap, and catch basin.',
    materials: 'Cobalt-blue molded SATO Tap housing, inverted clear PET water bottle, pink soap bar, slatted timber stand, and wastewater catch bowl.',
    craftNotes:
      '1:40 WASH handwashing station. Recommend SLA resin printing for crisp toggle spout, soap dish, and inverted bottle detail.',
    scaleRatio: 40,
    printable: true,
  });
  const middleSatoStation = createSatoTapStation({
    scale: 1.38,
    standHeight: 0.115,
    standStyle: 'wood',
    mats,
    satoGlb: models?.satoTapUnit || null,
  });
  middleSatoStation.position.set(1.04, TERRAIN_H, -0.29);
  middleSatoStation.rotation.y = -0.36;
  satoTapItem.add(middleSatoStation);
  group.add(satoTapItem);

  // 8. ELEVATED BLUE WATER TANK + BLUE-PAINTED STEEL FRAME TOWER (NO Tube-well!) + PVC PIPES
  const waterTankItem = createItemGroup({
    id: 'middle-water-tank',
    modelKey: 'middle',
    name: 'Elevated Blue Water Tank & Blue Steel Tower',
    category: 'Water & WASH',
    description:
      'Elevated ribbed blue overhead water storage tank mounted on a braced blue-painted structural steel frame tower above a compact submersible borewell pump pad.',
    materials: 'Ribbed blue polymer tank, blue-painted steel angle-iron truss frame with maintenance ladder, cast concrete footing pads, and submersible pump housing.',
    craftNotes:
      '1:40 overhead water tower on a blue-painted structural steel frame. Print the tank and braced steel truss separately for clean slicing.',
    scaleRatio: 40,
    printable: true,
  });
  const waterStation = createOverheadWaterTankStation({ mats });
  waterStation.group.position.set(ZONES.waterTank.x, TERRAIN_H, ZONES.waterTank.z);
  waterTankItem.add(waterStation.group);
  group.add(waterTankItem);

  const waterPipesItem = createItemGroup({
    id: 'middle-water-pipes',
    modelKey: 'middle',
    name: 'Concealed Water Distribution Pipe Network',
    category: 'Water & WASH',
    description:
      'Clean household water supply piping delivering gravity-fed fresh water from the overhead tank to the sanitary toilet, main house tap, and vegetable garden standpipe.',
    materials: 'Miniature rigid PVC pipe runs, rounded elbow fittings, and brass-finished bibcock faucets.',
    craftNotes:
      '1:40 fine supply piping network. For physical model assembly, form from painted brass/copper wire or resin-print thickened onto the terrain base.',
    scaleRatio: 40,
    printable: true,
  });
  waterPipesItem.add(
    createWaterDistributionNetwork({
      tankX: ZONES.waterTank.x,
      tankZ: ZONES.waterTank.z,
      terrainH: TERRAIN_H,
      tankBaseY: waterStation.tankBaseY,
      tankH: waterStation.tankH,
      toiletBasinPos: [ZONES.toilet.x - 0.12, ZONES.toilet.z - 0.02],
      houseTapPos: [ZONES.mainHouse.x + 0.46, ZONES.mainHouse.z + 0.08],
      gardenTapPos: [ZONES.garden.x + 0.41, ZONES.garden.z - 0.24],
    })
  );
  group.add(waterPipesItem);

  // 9. AUTHENTIC BANGLADESHI VILLAGE FLORA (ZERO generic palms! Strictly inside 3 × 2 × 1 ft acrylic case!)
  const treesItem = createItemGroup({
    id: 'middle-trees',
    modelKey: 'middle',
    name: 'Native Bangladeshi Trees (Kathal, Aam, Bamboo, Banana & Papaya)',
    category: 'Foliage',
    description:
      'Authentic rural Bangladeshi homestead agroforestry: a Jackfruit tree (Kathal) bearing trunk fruits, a broad Mango shade tree (Aam), a rear Bamboo grove (Bash Jhar), moist-bank Banana clumps (Kola), kitchen-garden Papaya trees (Pepe), and a pondside Guava/Neem tree.',
    materials: 'Sculpted gnarled trunks with trunk-borne jackfruits and mangoes, segmented bamboo culms with feathery sprays, lush banana clumps, papaya trees, and mossy bushes.',
    craftNotes:
      '1:40 authentic Bangladeshi botanical perimeter engineered to stay cleanly beneath the 1 ft acrylic display lid with zero generic beach palms.',
    scaleRatio: 40,
    printable: true,
  });

  // 1) National Fruit Jackfruit Tree (Kathal Gach) — Back-Left between Cow Shed & Main House!
  const kathalTree = createJackfruitTree({ height: 0.62, spread: 0.21, seed: 201, mats });
  kathalTree.position.set(-0.58, TERRAIN_H - 0.002, -0.74);
  kathalTree.rotation.y = 0.35;
  treesItem.add(kathalTree);

  // 2) Broad Shade Mango Tree (Aam Gach) — Back-Right between Main House & Water Tower!
  const mangoTree = createMangoTree({ height: 0.6, spread: 0.21, seed: 211, mats });
  mangoTree.position.set(0.46, TERRAIN_H - 0.002, -0.74);
  mangoTree.rotation.y = -0.25;
  treesItem.add(mangoTree);

  // 3) Iconic Bangladeshi Bamboo Grove (Bash Jhar) — Far Back-Left Windbreak Corner!
  const bambooGrove = createBambooGrove({
    height: 0.68,
    culmCount: 10,
    leanDir: Math.PI * 0.22, // Arches gracefully inward away from back-left acrylic walls!
    seed: 305,
    mats,
  });
  bambooGrove.position.set(-1.32, TERRAIN_H - 0.002, -0.78);
  treesItem.add(bambooGrove);

  // 4) Graceful Pondside Guava / Neem Shade Tree — leaning gently over the East pond bank!
  const pondTree = createGnarledBroadleafTree({ height: 0.44, spread: 0.16, style: 'spreading', seed: 317, mats });
  pondTree.position.set(1.3, TERRAIN_H - 0.002, 0.46);
  pondTree.rotation.y = -2.2;
  treesItem.add(pondTree);

  // 5) Lush Multi-Stem Banana Clumps (Kola Gach) along moist pond embankment & toilet corner!
  const banana1 = createRealisticBananaPlant({ height: 0.32, seed: 401, mats });
  banana1.position.set(1.32, TERRAIN_H - 0.002, 0.06);
  banana1.rotation.y = -1.6;
  const banana2 = createRealisticBananaPlant({ height: 0.3, seed: 409, mats });
  banana2.position.set(1.28, TERRAIN_H - 0.002, 0.8);
  banana2.rotation.y = -2.35;
  const banana3 = createRealisticBananaPlant({ height: 0.3, seed: 417, mats });
  banana3.position.set(1.32, TERRAIN_H - 0.002, -0.78);
  banana3.rotation.y = -0.75;
  treesItem.add(banana1, banana2, banana3);

  // 6) Kitchen-Garden Papaya Trees (Pepe Gach) with green & ripening fruit collars!
  const papaya1 = createPapayaTree({ height: 0.31, seed: 431, mats });
  papaya1.position.set(-1.36, TERRAIN_H - 0.002, 0.44);
  const papaya2 = createPapayaTree({ height: 0.27, seed: 439, mats });
  papaya2.position.set(-1.32, TERRAIN_H - 0.002, 0.85);
  papaya2.rotation.y = 1.4;
  treesItem.add(papaya1, papaya2);

  // Soft mossy ground shrubs softening perimeter corners
  [
    [0.54, 0.82, 0.056, 0.048, true, 817],
    [-1.36, 0.24, 0.056, 0.048, false, 823],
    [0.98, -0.78, 0.062, 0.052, false, 829],
    [-0.82, -0.82, 0.058, 0.05, true, 835],
  ].forEach(([mx, mz, mr, mh, br, sd]) => {
    const bush = createMossBush({ radius: mr, height: mh, bright: br, seed: sd, mats });
    bush.position.set(mx, groundY(mx, mz) - 0.002, mz);
    treesItem.add(bush);
  });
  group.add(treesItem);

  const grassSpots = [];
  const gRand = seededRandom(999);
  for (let i = 0; i < 62; i++) {
    const a = (i / 62) * Math.PI * 2 + (gRand() - 0.5) * 0.15;
    if (a > 2.8 && a < 3.45) continue;
    const radMul = 1.04 + gRand() * 0.18;
    const gx = pondX + Math.cos(a) * pondRX * radMul;
    const gz = pondZ + Math.sin(a) * pondRZ * radMul;
    if (Math.abs(gx) < W * 0.47 && Math.abs(gz) < D * 0.47) {
      grassSpots.push([gx, groundY(gx, gz) - 0.002, gz, 0.85 + gRand() * 0.45]);
    }
  }
  for (let i = 0; i < 100; i++) {
    const edge = i % 4;
    let gx, gz;
    if (edge === 0) {
      gx = (gRand() - 0.5) * (W - 0.16);
      gz = -D * 0.45 + gRand() * 0.14;
    } else if (edge === 1) {
      gx = (gRand() - 0.5) * (W - 0.16);
      gz = D * 0.45 - gRand() * 0.13;
    } else if (edge === 2) {
      gx = -W * 0.45 + gRand() * 0.13;
      gz = (gRand() - 0.5) * (D - 0.16);
    } else {
      gx = W * 0.45 - gRand() * 0.13;
      gz = (gRand() - 0.5) * (D - 0.16);
    }
    if (pondFactorAt(gx, gz) < 1.0) continue;
    // Keep front village entrance lane completely clear of random grass tufts!
    if (gz > 0.52 && Math.abs(gx - ZONES.entrance.x) < 0.26) continue;
    grassSpots.push([gx, groundY(gx, gz) - 0.002, gz, 0.78 + gRand() * 0.42]);
  }
  terrainItem.add(createGrassTuftScatter({ positions: grassSpots, scale: 0.03, mats, seed: 707 }));

  // Authentic rural micro-clutter: stray straw around haystacks, dry leaves under trees, pebbles near ghat!
  const cRand = seededRandom(884);
  const strawWisps = [];
  const fallenLeaves = [];
  const pebbles = [];
  for (let i = 0; i < 36; i++) {
    const a = cRand() * Math.PI * 2;
    const d = 0.07 + cRand() * 0.16;
    const sx = -1.28 + Math.cos(a) * d;
    const sz = -0.05 + Math.sin(a) * d;
    if (Math.abs(sx) < W * 0.47 && Math.abs(sz) < D * 0.47) {
      strawWisps.push([sx, groundY(sx, sz), sz, 0.024 + cRand() * 0.02]);
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = cRand() * Math.PI * 2;
    const d = 0.05 + cRand() * 0.2;
    const srcX = i % 2 === 0 ? -0.58 : 0.46;
    const lx = srcX + Math.cos(a) * d;
    const lz = -0.74 + Math.sin(a) * d;
    if (Math.abs(lx) < W * 0.47 && Math.abs(lz) < D * 0.47) {
      fallenLeaves.push([lx, groundY(lx, lz), lz, 0.007 + cRand() * 0.005]);
    }
  }
  for (let i = 0; i < 22; i++) {
    const px = 0.32 + cRand() * 0.24;
    const pz = 0.24 + cRand() * 0.28;
    if (pondFactorAt(px, pz) > 1.04) pebbles.push([px, groundY(px, pz), pz, 0.0035 + cRand() * 0.004]);
  }
  terrainItem.add(createMicroClutterScatter({ pebbles, fallenLeaves, strawWisps, seed: 885 }));

  // 10. SCALE-MATCHED 1:40 REALISTIC VILLAGE FAMILY + 2 CHILDREN (Spacious open courtyard, zero clipping!)
  const fWoman = createHumanFigure({
    role: 'woman',
    pose: 'standing',
    height: 0.142,
    primaryColor: 0x165e55,
    accentColor: 0xd49c2a,
    motifStyle: 'jamdani',
    skinColor: 0x996948,
    hasGhomta: true,
    hasBindi: true,
    prop: 'basket',
    fabricNormal: tex.fabricNormal,
  });
  fWoman.position.set(-0.08, TERRAIN_H + 0.001, 0.2);
  fWoman.rotation.y = 0.38;
  familyPropsItem.add(fWoman);

  // Farmer standing cleanly in the open west livestock corridor tending cattle & poultry
  const fMan = createHumanFigure({
    role: 'man',
    pose: 'working',
    height: 0.152,
    primaryColor: 0x243f66,
    accentColor: 0xdcd5c6,
    skinColor: 0x8a5b3c,
    prop: 'basket',
    fabricNormal: tex.fabricNormal,
  });
  fMan.position.set(-0.62, TERRAIN_H + 0.001, -0.18);
  fMan.rotation.y = -Math.PI * 0.65;
  familyPropsItem.add(fMan);

  const kid1 = createChildFigure({
    gender: 'girl',
    pose: 'standing',
    height: 0.086,
    topColor: 0xd84c6c,
    bottomColor: 0x8f2238,
    skinColor: 0xa0704e,
    headTurn: -0.2,
    fabricNormal: tex.fabricNormal,
  });
  kid1.position.set(0.12, TERRAIN_H + 0.001, 0.27);
  kid1.rotation.y = -0.45;
  familyPropsItem.add(kid1);

  const kid2 = createChildFigure({
    gender: 'boy',
    pose: 'standing',
    height: 0.092,
    topColor: 0x2c7ea6,
    bottomColor: 0x25374f,
    skinColor: 0x926142,
    headTurn: 0.25,
    fabricNormal: tex.fabricNormal,
  });
  kid2.position.set(0.25, TERRAIN_H + 0.001, 0.34);
  kid2.rotation.y = -1.1;
  familyPropsItem.add(kid2);
  group.add(familyPropsItem);

  const items = [
    terrainItem,
    mainHouseItem,
    entranceItem,
    cowShedItem,
    waterTankItem,
    waterPipesItem,
    toiletItem,
    satoTapItem,
    fishPondItem,
    poultryItem,
    vegGardenItem,
    familyPropsItem,
    treesItem,
  ];

  // Living swimming motion for pond carp/tilapia
  function update(_dt, elapsed) {
    for (let i = 0; i < swimmingFish.length; i++) {
      const f = swimmingFish[i];
      const ang = f.phase + elapsed * f.speed;
      const fx = pondX + f.cx + Math.cos(ang) * f.r;
      const fz = pondZ + f.cz + Math.sin(ang) * f.r * 0.82;
      f.group.position.set(fx, waterY - f.depth, fz);
      const dx = -Math.sin(ang) * f.r * f.speed;
      const dz = Math.cos(ang) * f.r * 0.82 * f.speed;
      f.group.rotation.y = Math.atan2(-dz, dx);
      f.tail.rotation.y = Math.sin(elapsed * 7.5 + f.phase * 3) * 0.28;
    }
  }
  update(0, 0);

  const annotations = [
    { cls: '', text: ZONES.mainHouse.label, pos: [ZONES.mainHouse.x, ZONES.mainHouse.labelY, ZONES.mainHouse.z] },
    { cls: '', text: ZONES.entrance.label, pos: ZONES.entrance.labelPos },
    { cls: '', text: ZONES.cowShed.label, pos: [ZONES.cowShed.x, ZONES.cowShed.labelY, ZONES.cowShed.z] },
    { cls: '', text: ZONES.waterTank.label, pos: [ZONES.waterTank.x, ZONES.waterTank.labelY, ZONES.waterTank.z] },
    { cls: '', text: ZONES.toilet.label, pos: [ZONES.toilet.x, ZONES.toilet.labelY, ZONES.toilet.z] },
    { cls: '', text: ZONES.garden.label, pos: [ZONES.garden.x, ZONES.garden.labelY, ZONES.garden.z] },
    { cls: '', text: ZONES.poultry.label, pos: ZONES.poultry.labelPos },
    { cls: '', text: ZONES.pond.label, pos: [ZONES.pond.x, ZONES.pond.labelY, ZONES.pond.z] },
    { cls: 'tag-dim', text: '3 ft (W) × 2 ft (D) × 1 ft (H)', pos: [0, -0.06, 1.18] },
  ];

  return {
    group: setShadows(group, true, true),
    annotations,
    items,
    actions: { setTowerMaterial: waterStation.setTowerMaterial },
    update,
  };
}
