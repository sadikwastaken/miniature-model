import * as THREE from 'three';
import { seededRandom } from '../textures/noise.js';
import { createDioramaTerrainTextures } from '../textures/architectural.js';
import { createSculptedTerrainBlock, createOrganicHeightFn } from '../core/terrain.js';
import { setShadows, createStrut, createBambooPole, getStandardMat } from '../core/geometryPool.js';
import { createCorrugatedSheetGeometry } from '../builders/corrugated.js';
import { createItemGroup } from '../core/itemRegistry.js';
import { createTaperedBranch } from '../builders/foliage/shared.js';
import {
  createGrassTuftScatter,
  createRealisticVegetableClump,
  createMachaVineCanopy,
  createTinRoofKumraVine,
} from '../builders/foliage/crops.js';
import {
  createCementRing,
  createTiedBurlapSack,
  createMicroClutterScatter,
  createSeedlingTrayRack,
  createBambooCropTag,
  createMarigoldCluster,
  createCraftedRaisedBed,
} from '../builders/props.js';
import { createChicken } from '../builders/animals.js';
import { createHumanFigure } from '../builders/figures.js';

const W = 1.98;
const D = 1.48;
const TERRAIN_H = 0.038;

/**
 * Single Source of Truth for Model 1 (Left — Vertical Gardening & Kecho Sar)
 * Authentic Rural Bangladeshi Homestead Demo Garden (1:20 Scale):
 *   - Handcrafted Slatted Split-Bamboo Perimeter Fence (Basher Bera) with jute lashings & framed open gate
 *   - 100% Natural Beaten Village Earth (Kacha Mati) Footpaths & Central Uthaan Courtyard (ZERO bricks!)
 *   - Thoughtfully Planned Natural Grass vs. Mati Transitions: soft durboghas grass along fence verges
 *     and quiet corners, flowing organically into warm trodden village earth and rich compost loam under beds
 *   - Zone 1 (Back-West): Overhead Bamboo Macha + Hanging Lau + Woven Raised Shak Bed + Marigolds
 *   - Zone 2 (Back-Center): Blank 2-Post Project Branding Signboard + Clean Low Ground-Planted Shak Bed (Matite)
 *   - Zone 3 (Back-East): Natural Rammed-Earth Matir Bhita under Lightly Weathered Tin Roof (Halka Purono Tin-er Chala) on Segmented Bamboo Khuti
 *       housing 2 Cast-Cement Kecho Sar Rings + 3-Tier Bij Theke Chara Seedling Nursery Rack;
 *       Compost Sacks & Sieve lean naturally OUTSIDE against the front-right bamboo shed post!
 *   - Zone 4 (Front-West / Left Side): Pure Vertical Gardening Bay (Tall Bamboo Jhangla & Conical Karola Teepee along West Fence + 1 White Grow-Bag at Front-Left Corner + 4 Lush Double-Sided 3-Tier Bamboo A-Frames in 2×2 Grid)
 *   - Zone 5 (Front-East / Right Side): Ground-Soil Vegetable Beds Only (Matite: Fulkopi, Bandhakopi, A-Staked Tomato & Begun — crops tough to grow vertically; zero vertical racks!)
 *   - Strictly zero overflow outside the 2.0 × 1.5 × 1.0 ft acrylic glass envelope!
 */
const ZONES = {
  macha: { x: -0.56, z: -0.40, rx: 0.34, rz: 0.22, labelY: 0.54, label: 'Bamboo Macha + Hanging Lau' },
  backVertical: { x: 0.045, z: -0.39, rx: 0.24, rz: 0.22, labelY: 0.56, label: 'Project Branding Signboard & Low Ground Shak Bed' },
  kechoStation: { x: 0.615, z: -0.365, rx: 0.29, rz: 0.27, labelY: 0.54, label: 'Kecho Sar & Seedling Shed (Matir Bhita)' },
  westVertical: { x: -0.54, z: 0.31, rx: 0.36, rz: 0.26, labelY: 0.42, label: 'Vertical Gardening Only (West Bay)' },
  eastBay: { x: 0.54, z: 0.31, rx: 0.36, rz: 0.27, labelY: 0.34, label: 'Ground-Soil Crops Only (Fulkopi, Bandhakopi, Tomato, Begun)' },
  farmers: { x: 0.0, z: 0.21, labelY: 0.35, label: 'Husband & Wife Courtyard (Uthaan)' },
  gateHen: { x: 0.04, z: 0.672, labelY: 0.20, label: 'Open Bamboo Gate & Deshi Murgi' },
};

/**
 * Clone a normalized PBR GLB asset and seat its exact bounding-box bottom flush at `y`.
 */
function placeGlb(asset, x, y, z, rotY = 0, scale = 1) {
  const clone = asset.clone(true);
  clone.scale.setScalar(scale);
  clone.rotation.set(0, rotY, 0);
  clone.position.set(0, 0, 0);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  clone.position.set(x, y - box.min.y, z);
  return clone;
}

/**
 * Build an authentic slatted split-bamboo fence span (Basher Bera) with main bamboo posts,
 * jute rope lashings, dual rails, and fine vertical split-bamboo slats for handcrafted detail.
 */
function addSlattedFenceSpan(parent, { x0, z0, x1, z1, fenceH, groundY, mats, rand, omitStartPost = false, omitEndPost = false }) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const dx = (x1 - x0) / len;
  const dz = (z1 - z0) / len;
  const angY = Math.atan2(dx, dz);

  const yLow = TERRAIN_H + 0.040;
  const yHigh = TERRAIN_H + 0.108;
  parent.add(createBambooPole([x0, yLow, z0], [x1, yLow, z1], 0.0050, mats, { radialSegments: 6, nodeSpacing: 0.14 }));
  parent.add(createBambooPole([x0, yHigh, z0], [x1, yHigh, z1], 0.0050, mats, { radialSegments: 6, nodeSpacing: 0.14 }));

  const postSteps = Math.max(1, Math.round(len / 0.185));
  const knotGeo = new THREE.TorusGeometry(0.0088, 0.0023, 5, 8);
  for (let i = 0; i <= postSteps; i++) {
    if (i === 0 && omitStartPost) continue;
    if (i === postSteps && omitEndPost) continue;
    const t = i / postSteps;
    const px = THREE.MathUtils.lerp(x0, x1, t);
    const pz = THREE.MathUtils.lerp(z0, z1, t);
    const topY = TERRAIN_H + fenceH + (rand() - 0.5) * 0.005;
    parent.add(createBambooPole([px, groundY(px, pz) - 0.004, pz], [px, topY, pz], 0.0074, mats, { radialSegments: 7, nodeSpacing: 0.056, openTop: true }));
    for (const ky of [yLow, yHigh]) {
      const knot = new THREE.Mesh(knotGeo, mats.rope);
      knot.position.set(px, ky, pz);
      knot.rotation.x = Math.PI * 0.5;
      parent.add(knot);
    }
  }

  const slatSpacing = 0.036;
  const slatCount = Math.max(2, Math.floor(len / slatSpacing));
  const slatGeo = new THREE.BoxGeometry(0.0036, fenceH - 0.012, 0.0082);
  for (let s = 1; s < slatCount; s++) {
    const t = s / slatCount;
    const sx = THREE.MathUtils.lerp(x0, x1, t);
    const sz = THREE.MathUtils.lerp(z0, z1, t);
    let nearPost = false;
    for (let i = 0; i <= postSteps; i++) {
      const pt = i / postSteps;
      if (Math.abs(t - pt) * len < 0.014) {
        nearPost = true;
        break;
      }
    }
    if (nearPost) continue;
    const slatHScale = 0.94 + rand() * 0.10;
    const slat = new THREE.Mesh(slatGeo, mats.bamboo);
    const gy = groundY(sx, sz);
    slat.scale.set(1, slatHScale, 1);
    slat.position.set(sx, gy + (fenceH - 0.012) * slatHScale * 0.5 + 0.004, sz);
    slat.rotation.y = angY;
    slat.rotation.z = (rand() - 0.5) * 0.025;
    parent.add(slat);
  }
}

/**
 * Build a rural Bangladeshi lightly weathered corrugated CI tin roof (Halka Purono Tin-er Chala)
 * with overlapping 3D sinusoidal corrugated tin sheets, segmented bamboo purlins underneath,
 * and subtle oxidized galvanized ridge/eave detailing.
 */
function createWeatheredTinShedRoof({ x0, x1, z0, z1, yFront, yBack, mats }) {
  const roof = new THREE.Group();
  roof.name = 'weathered_tin_shed_roof';

  const spanX = x1 - x0 + 0.14;
  const spanZ = z1 - z0 + 0.12;
  const slopeLen = Math.hypot(spanX, yFront - yBack);
  const slopeAngle = Math.atan2(yFront - yBack, x1 - x0);
  const midX = (x0 + x1) * 0.5 + 0.006;
  const midY = (yFront + yBack) * 0.5 + 0.017;
  const midZ = (z0 + z1) * 0.5;

  const tinHolder = new THREE.Group();
  tinHolder.position.set(midX, midY, midZ);
  tinHolder.rotation.z = -slopeAngle;

  // Underside segmented bamboo purlins supporting the corrugated tin sheets
  const purlinXs = [-slopeLen * 0.40, -slopeLen * 0.13, slopeLen * 0.14, slopeLen * 0.40];
  for (const px of purlinXs) {
    tinHolder.add(
      createBambooPole([px, -0.010, -spanZ * 0.47], [px, -0.010, spanZ * 0.47], 0.0054, mats, {
        radialSegments: 7,
        nodeSpacing: 0.11,
      })
    );
  }

  // Two slightly overlapped 3D sinusoidal corrugated CI tin sheet tiers (authentic rural Bangladesh tin roof!)
  const tinMat = mats.tinRoofLightWeathered || mats.tinRoof;
  const overlap = 0.032;
  const upperLen = slopeLen * 0.52 + overlap * 0.5;
  const lowerLen = slopeLen * 0.48 + overlap * 0.5;

  const upperGeo = createCorrugatedSheetGeometry({
    width: spanZ,
    height: upperLen,
    wavePitch: 0.018,
    amp: 0.0034,
    axis: 'x',
    thickness: 0.0022,
  });
  const upperSheet = new THREE.Mesh(upperGeo, tinMat);
  upperSheet.rotation.order = 'YXZ';
  upperSheet.rotation.x = -Math.PI * 0.5;
  upperSheet.rotation.y = Math.PI * 0.5;
  upperSheet.position.set(-slopeLen * 0.5 + upperLen * 0.5, 0.0046, 0);
  tinHolder.add(upperSheet);

  const lowerGeo = createCorrugatedSheetGeometry({
    width: spanZ,
    height: lowerLen,
    wavePitch: 0.018,
    amp: 0.0034,
    axis: 'x',
    thickness: 0.0022,
  });
  const lowerSheet = new THREE.Mesh(lowerGeo, tinMat);
  lowerSheet.rotation.order = 'YXZ';
  lowerSheet.rotation.x = -Math.PI * 0.5;
  lowerSheet.rotation.y = Math.PI * 0.5;
  lowerSheet.position.set(slopeLen * 0.5 - lowerLen * 0.5, 0.0014, 0);
  tinHolder.add(lowerSheet);

  // Subtle folded galvanized tin eave cap along the high front edge + roofing nail-washer heads along purlins
  const eaveCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.010, 0.0055, spanZ + 0.006),
    mats.tinFlashing
  );
  eaveCap.position.set(-slopeLen * 0.5 + 0.003, 0.0052, 0);
  tinHolder.add(eaveCap);

  const nailGeo = new THREE.CylinderGeometry(0.0020, 0.0024, 0.0022, 6);
  for (const px of purlinXs) {
    const isUpper = px < 0.01;
    const ny = isUpper ? 0.0092 : 0.0060;
    for (let nz = -spanZ * 0.42; nz <= spanZ * 0.42 + 0.001; nz += 0.09) {
      const nail = new THREE.Mesh(nailGeo, mats.tinFlashing);
      nail.position.set(px, ny, nz);
      tinHolder.add(nail);
    }
  }

  roof.add(tinHolder);
  return setShadows(roof, true, true);
}

/**
 * LEFT MODEL: Bangladeshi Homestead Vertical Gardening & Kecho Sar (Vermicompost)
 * Box Footprint: 2.0 ft (W) × 1.5 ft (D) × 1.0 ft (H) | Scale: ~1:20
 *
 * @param {{ mats: Record<string, any>, tex: Record<string, any>, models?: Record<string, any> }} assets
 */
export function buildLeftGardeningModel({ mats, tex, models = {} }) {
  const group = new THREE.Group();
  group.name = 'model_left_gardening';

  // =========================================================================
  // 1. NATURAL RURAL BANGLADESHI TERRAIN: ORGANIC MATI FOOTPATHS, DURBOGHAS
  //    GRASS VERGES, RICH BED LOAM & SOFT RAMMED-EARTH MATIR BHITA (NO BRICKS!)
  // =========================================================================
  const shedX0 = 0.34;
  const shedX1 = 0.89;
  const shedZ0 = -0.63;
  const shedZ1 = -0.10;
  const bhitaCx = (shedX0 + shedX1) * 0.5; // 0.615
  const bhitaCz = (shedZ0 + shedZ1) * 0.5; // -0.365

  const baseHeightFn = createOrganicHeightFn({
    amplitude: 0.0026,
    seed: 211,
    flatZones: [
      { x: bhitaCx, z: bhitaCz, rx: 0.31, rz: 0.29 },
      { x: ZONES.macha.x, z: ZONES.macha.z, rx: 0.37, rz: 0.25 },
      { x: ZONES.westVertical.x, z: ZONES.westVertical.z, rx: 0.38, rz: 0.28 },
      { x: ZONES.backVertical.x, z: ZONES.backVertical.z, rx: 0.25, rz: 0.25 },
      { x: 0.0, z: 0.24, rx: 0.17, rz: 0.45 },
      { x: ZONES.eastBay.x, z: ZONES.eastBay.z, rx: 0.38, rz: 0.28 },
    ],
  });

  // Sculpt a gentle, organic hand-beaten mud mound (matir bhita, +0.011ft) directly into the terrain under Choner Chala!
  // Zero sharp slab corners, zero cement look — slopes naturally into the surrounding village earth!
  const heightFn = (x, z) => {
    let h = baseHeightFn(x, z);
    const dx = Math.abs(x - bhitaCx) / 0.315;
    const dz = Math.abs(z - bhitaCz) / 0.295;
    const dBox = Math.max(dx, dz);
    if (dBox < 1.14) {
      // Flat plateau inside the shed (dBox <= 0.88), gentle earthen slope outside (0.88..1.14)
      const t = dBox <= 0.88 ? 1.0 : Math.max(0, 1 - (dBox - 0.88) / 0.26);
      const smooth = t * t * (3 - 2 * t);
      h += smooth * 0.0105;
    }
    return h;
  };
  const groundY = (x, z) => TERRAIN_H + heightFn(x, z);

  const terrainTex = createDioramaTerrainTextures({
    width: W,
    depth: D,
    seed: 211,
    baseType: 'grass',
    res: 512,
    style: 'natural',
    zones: [
      // --- NATURAL TRODDEN VILLAGE MATI (KACHA POTH & UTHAAN) — ZERO RULER-STRAIGHT BOXES! ---
      // Softly flared earthen entry apron through the open gate
      { type: 'sand', x: 0.01, z: 0.62, rx: 0.14, rz: 0.15, shape: 'ellipse', feather: 0.48, noiseScale: 1.25, strength: 0.94 },
      // Organic beaten-earth entry footpath curving subtly into the courtyard
      { type: 'sand', x: 0.005, z: 0.44, rx: 0.105, rz: 0.17, shape: 'ellipse', feather: 0.46, noiseScale: 1.20, strength: 0.95 },
      // Central working courtyard (Uthaan) where Husband & Wife interact naturally
      { type: 'sand', x: 0.0, z: 0.21, rx: 0.185, rz: 0.175, shape: 'ellipse', feather: 0.46, noiseScale: 1.22, strength: 0.96 },
      // North courtyard junction leading toward Back Climber Terrace & branching east/west
      { type: 'sand', x: 0.0, z: -0.02, rx: 0.15, rz: 0.12, shape: 'ellipse', feather: 0.48, noiseScale: 1.22, strength: 0.93 },
      // Purposeful West earthen foot-trail toward Macha & West Vertical Bay (fades naturally into grass before fence!)
      { type: 'sand', x: -0.32, z: -0.045, rx: 0.28, rz: 0.088, shape: 'ellipse', feather: 0.54, noiseScale: 1.28, strength: 0.88 },
      // Purposeful East earthen foot-trail leading up to Choner Chala matir bhita & leaning compost sacks
      { type: 'sand', x: 0.34, z: -0.04, rx: 0.32, rz: 0.098, shape: 'ellipse', feather: 0.52, noiseScale: 1.26, strength: 0.91 },
      // Subtle trodden earth apron right outside front-right shed post where compost sacks lean
      { type: 'sand', x: 0.83, z: -0.03, rx: 0.115, rz: 0.095, shape: 'ellipse', feather: 0.52, noiseScale: 1.20, strength: 0.86 },
      // Subtle worn walking aisles around the East Ground-Soil Kitchen Beds
      { type: 'sand', x: 0.54, z: 0.31, rx: 0.35, rz: 0.28, shape: 'ellipse', feather: 0.55, noiseScale: 1.30, strength: 0.68 },
      // Subtle worn working earth inside the West Vertical Bay aisles (leaves natural grass near west & front fence!)
      { type: 'sand', x: -0.52, z: 0.31, rx: 0.32, rz: 0.23, shape: 'ellipse', feather: 0.55, noiseScale: 1.30, strength: 0.78 },

      // --- AUTHENTIC RAMMED-EARTH MATIR BHITA UNDER CHONER CHALA (WARM LEPA MATI — ZERO CEMENT LOOK!) ---
      { type: 'bhita', x: bhitaCx, z: bhitaCz, rx: 0.315, rz: 0.295, shape: 'box', feather: 0.34, noiseScale: 1.15, strength: 0.96 },

      // --- WARM ORGANIC DARK COMPOST LOAM CONCENTRATED NATURALLY UNDER BEDS & PLANTERS ---
      // Under Macha raised bed
      { type: 'garden', x: -0.56, z: -0.40, rx: 0.30, rz: 0.19, shape: 'ellipse', feather: 0.44, noiseScale: 1.20, strength: 0.86 },
      // Under Back-Center clean low ground shak bed below blank branding signboard
      { type: 'garden', x: 0.045, z: -0.36, rx: 0.23, rz: 0.14, shape: 'box', feather: 0.36, noiseScale: 1.16, strength: 0.84 },
      // Under West Vertical Bay planters & west fence climbers/white bag
      { type: 'garden', x: -0.62, z: 0.31, rx: 0.30, rz: 0.26, shape: 'ellipse', feather: 0.48, noiseScale: 1.22, strength: 0.74 },
      // Under East Ground-Soil Kitchen Beds (warm dark soil hugging the 4 ground crop beds!)
      { type: 'garden', x: 0.54, z: 0.31, rx: 0.31, rz: 0.25, shape: 'box', feather: 0.38, noiseScale: 1.18, strength: 0.78 },
      // Subtle spilled vermicompost dark loam rings right around the 2 Kecho Sar cement rings on the matir bhita!
      { type: 'garden', x: 0.495, z: -0.255, rx: 0.105, rz: 0.105, shape: 'ellipse', feather: 0.55, noiseScale: 1.30, strength: 0.48 },
      { type: 'garden', x: 0.725, z: -0.255, rx: 0.105, rz: 0.105, shape: 'ellipse', feather: 0.55, noiseScale: 1.30, strength: 0.48 },

      // --- SUBTLE NATURAL GROUNDED AO SHADOWS BENEATH HERO STRUCTURES ---
      { type: 'ao', x: bhitaCx, z: bhitaCz, rx: 0.30, rz: 0.28, shape: 'box', feather: 0.32, darkness: 0.30 },
      { type: 'ao', x: ZONES.macha.x, z: ZONES.macha.z, rx: 0.32, rz: 0.21, shape: 'box', feather: 0.34, darkness: 0.26 },
      { type: 'ao', x: ZONES.westVertical.x, z: ZONES.westVertical.z, rx: 0.30, rz: 0.20, shape: 'ellipse', feather: 0.42, darkness: 0.18 },
    ],
  });

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex.map,
    normalMap: terrainTex.normalMap,
    normalScale: new THREE.Vector2(1.08, 1.08),
    roughnessMap: terrainTex.roughnessMap,
    roughness: 1.0,
  });

  const terrainItem = createItemGroup({
    id: 'left-terrain',
    modelKey: 'left',
    name: 'Natural Village Homestead Terrain (Kacha Mati Paths, Durboghas Grass & Matir Bhita)',
    category: 'Terrain',
    description:
      'Authentic rural Bangladeshi homestead ground with natural trodden kacha mati walking paths and central uthaan courtyard (zero bricks), soft fine-textured durboghas grass along fence verges and quiet corners, warm organic compost loam beneath cultivated beds, and a softly sculpted hand-plastered rammed-earth matir bhita under the thatched Choner Chala.',
    materials: 'High-resolution 512px natural village clay-earth, durboghas grass flocking, warm tilled compost loam, and sculpted earthen matir bhita relief.',
    craftNotes:
      '1:20 organic micro-relief plinth engineered with leveled garden zones and a gently mounded earthen bhita. Prints flat directly on the build plate.',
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
      segsX: 60,
      segsZ: 46,
    })
  );
  group.add(terrainItem);

  // =========================================================================
  // 2. HANDCRAFTED SLATTED SPLIT-BAMBOO FENCE (BASHER BERA), GATE, MATHAL & HEN
  // =========================================================================
  const fenceGateItem = createItemGroup({
    id: 'left-fence-gate',
    modelKey: 'left',
    name: 'Handcrafted Slatted Split-Bamboo Fence (Basher Bera), Open Gate & Deshi Murgi',
    category: 'Enclosure',
    description:
      'Authentic handcrafted rural Bangladeshi split-bamboo homestead perimeter fence (basher bera) with fine vertical bamboo slats, dual rails, and jute rope lashings at every post, featuring taller framed gateposts, an inward-swung slatted gate, a woven mathal sun hat, a rustic garden sign, and a speckled Deshi Murgi hen pecking outside the gate.',
    materials: 'Split-bamboo vertical slats, structural bamboo posts and rails, dark jute rope lashings, woven mathal sun hat, and hand-painted 3D Deshi Murgi figurine.',
    craftNotes:
      '1:20 slatted split-bamboo perimeter fence staying strictly inside the 2.0 × 1.5 ft acrylic enclosure.',
    scaleRatio: 20,
    printable: true,
  });

  const fxMin = -0.93;
  const fxMax = 0.93;
  const fzMin = -0.68;
  const fzMax = 0.62;
  const fenceH = 0.142;
  const fenceTopY = TERRAIN_H + fenceH;
  const gateX0 = -0.11;
  const gateX1 = 0.11;
  const fRand = seededRandom(519);

  addSlattedFenceSpan(fenceGateItem, { x0: fxMin, z0: fzMin, x1: fxMax, z1: fzMin, fenceH, groundY, mats, rand: fRand });
  addSlattedFenceSpan(fenceGateItem, { x0: fxMin, z0: fzMin, x1: fxMin, z1: fzMax, fenceH, groundY, mats, rand: fRand, omitStartPost: true });
  addSlattedFenceSpan(fenceGateItem, { x0: fxMax, z0: fzMin, x1: fxMax, z1: fzMax, fenceH, groundY, mats, rand: fRand, omitStartPost: true });
  addSlattedFenceSpan(fenceGateItem, { x0: fxMin, z0: fzMax, x1: gateX0, z1: fzMax, fenceH, groundY, mats, rand: fRand, omitStartPost: true, omitEndPost: true });
  addSlattedFenceSpan(fenceGateItem, { x0: gateX1, z0: fzMax, x1: fxMax, z1: fzMax, fenceH, groundY, mats, rand: fRand, omitStartPost: true, omitEndPost: true });

  const gatePostH = fenceTopY + 0.036;
  const gateKnotGeo = new THREE.TorusGeometry(0.0118, 0.0027, 6, 10);
  for (const gx of [gateX0, gateX1]) {
    fenceGateItem.add(createBambooPole([gx, groundY(gx, fzMax) - 0.004, fzMax], [gx, gatePostH, fzMax], 0.0098, mats, { radialSegments: 8, nodeSpacing: 0.062, openTop: true }));
    for (const ky of [TERRAIN_H + 0.042, TERRAIN_H + 0.108, gatePostH - 0.012]) {
      const k = new THREE.Mesh(gateKnotGeo, mats.rope);
      k.position.set(gx, ky, fzMax);
      k.rotation.x = Math.PI * 0.5;
      fenceGateItem.add(k);
    }
  }

  const gateLeaf = new THREE.Group();
  gateLeaf.position.set(gateX1, TERRAIN_H, fzMax);
  gateLeaf.rotation.y = 1.48;
  const gateW = 0.20;
  gateLeaf.add(createStrut([0, 0.014, 0], [0, fenceH - 0.006, 0], 0.0064, mats.bamboo, 6));
  gateLeaf.add(createStrut([gateW, 0.014, 0], [gateW, fenceH - 0.006, 0], 0.0064, mats.bamboo, 6));
  gateLeaf.add(createStrut([0, 0.038, 0], [gateW, 0.038, 0], 0.0048, mats.bamboo, 6));
  gateLeaf.add(createStrut([0, 0.106, 0], [gateW, 0.106, 0], 0.0048, mats.bamboo, 6));
  gateLeaf.add(createStrut([0, 0.038, 0], [gateW, 0.106, 0], 0.0042, mats.bamboo, 6));
  for (let gx = 0.034; gx < gateW - 0.016; gx += 0.034) {
    gateLeaf.add(createStrut([gx, 0.018, 0], [gx, fenceH - 0.010, 0], 0.0036, mats.bamboo, 5));
  }
  fenceGateItem.add(gateLeaf);

  // Tiny rustic bamboo entrance plaque right beside the right gatepost
  const gateSign = createBambooCropTag({ label: 'SHOBJI BAGAN', height: 0.072, mats });
  gateSign.position.set(0.20, groundY(0.20, fzMax + 0.022), fzMax + 0.022);
  gateSign.rotation.y = -0.10;
  fenceGateItem.add(gateSign);

  // #14 Woven Bamboo Mathal Sun Hat resting naturally on the left gatepost
  if (models?.farmerMathalHat) {
    const mathal = placeGlb(models.farmerMathalHat, gateX0 - 0.004, gatePostH - 0.006, fzMax, 0.24, 0.58);
    mathal.rotation.z = 0.24;
    mathal.rotation.x = 0.10;
    fenceGateItem.add(mathal);
  }

  // #03 Curious Speckled Deshi Murgi (Village Hen) peeking outside the open gate
  const henX = 0.055;
  const henZ = 0.672;
  const deshiHen = models?.deshiHenPecking
    ? placeGlb(models.deshiHenPecking, henX, groundY(henX, henZ) - 0.001, henZ, -2.35, 1.0)
    : (() => {
        const fallback = createChicken({ scale: 1.0, seed: 303 });
        fallback.position.set(henX, groundY(henX, henZ), henZ);
        fallback.rotation.y = -2.35;
        return fallback;
      })();
  fenceGateItem.add(deshiHen);
  group.add(fenceGateItem);

  // =========================================================================
  // 3. ZONE 1 (BACK-WEST): BAMBOO MACHA + HANGING LAU + RAISED SHAK BED
  // =========================================================================
  const machaItem = createItemGroup({
    id: 'left-bamboo-macha',
    modelKey: 'left',
    name: 'Bamboo Macha Trellis, Hanging Lau & Raised Shak Bed',
    category: 'Vertical Garden',
    description:
      'Back-west overhead bamboo macha trellis draped with lush bottle gourd (lau) vines and hanging gourds cleanly centered over a woven split-bamboo raised shak bed framed by companion marigold (gada phul) corners and a bamboo variety tag.',
    materials: 'Weathered bamboo poles, jute rope lashings, sculpted climbing vine canopy, 3D hanging lau gourds, woven split-bamboo raised bed, and companion marigolds.',
    craftNotes:
      '1:20 back-west trellis aligned squarely to the perimeter fence grid.',
    scaleRatio: 20,
    printable: true,
  });

  const machaX0 = -0.87;
  const machaX1 = -0.25;
  const machaZ0 = -0.61;
  const machaZ1 = -0.20;
  const machaH = 0.42;
  const machaTopY = TERRAIN_H + machaH;

  if (models?.bambooRaisedBedShak) {
    machaItem.add(
      placeGlb(models.bambooRaisedBedShak, -0.56, groundY(-0.56, -0.405) - 0.001, -0.405, 0, 1.08)
    );
  } else {
    const bed = createCraftedRaisedBed({ lenX: 0.44, lenZ: 0.24, height: 0.032, label: 'LAU & SHAK', mats, seed: 311 });
    bed.position.set(-0.56, groundY(-0.56, -0.405), -0.405);
    machaItem.add(bed);
  }

  for (const [mx, mz, sd] of [
    [-0.81, -0.175, 411],
    [-0.29, -0.175, 419],
  ]) {
    const mg = createMarigoldCluster({ scale: 1.02, mats, seed: sd });
    mg.position.set(mx, groundY(mx, mz), mz);
    machaItem.add(mg);
  }
  const machaTag = createBambooCropTag({ label: 'LAU & SHAK', height: 0.056, mats });
  machaTag.position.set(-0.56, groundY(-0.56, -0.17), -0.17);
  machaItem.add(machaTag);

  const lashGeo = new THREE.TorusGeometry(0.0145, 0.0038, 6, 10);
  const postXs = [machaX0, machaX1];
  const postZs = [machaZ0, machaZ1];
  for (const px of postXs) {
    for (const pz of postZs) {
      machaItem.add(
        createBambooPole([px, groundY(px, pz) - 0.003, pz], [px, machaTopY + 0.018, pz], 0.0124, mats, {
          radialSegments: 9,
          nodeSpacing: 0.086,
          openTop: true,
        })
      );
      for (const dy of [-0.007, 0.001]) {
        const lash = new THREE.Mesh(lashGeo, mats.rope);
        lash.rotation.x = Math.PI / 2;
        lash.position.set(px, machaTopY + dy, pz);
        machaItem.add(lash);
      }
    }
  }
  machaItem.add(createBambooPole([machaX0, TERRAIN_H + 0.30, machaZ1], [machaX0 + 0.11, machaTopY, machaZ1], 0.0072, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  machaItem.add(createBambooPole([machaX1, TERRAIN_H + 0.30, machaZ1], [machaX1 - 0.11, machaTopY, machaZ1], 0.0072, mats, { radialSegments: 7, nodeSpacing: 0.068 }));

  for (let i = 0; i <= 3; i++) {
    const z = machaZ0 + (i / 3) * (machaZ1 - machaZ0);
    machaItem.add(createBambooPole([machaX0 - 0.028, machaTopY, z], [machaX1 + 0.028, machaTopY, z], 0.0080, mats, { radialSegments: 7, nodeSpacing: 0.11 }));
  }
  for (let i = 0; i <= 5; i++) {
    const x = machaX0 + (i / 5) * (machaX1 - machaX0);
    machaItem.add(createBambooPole([x, machaTopY + 0.008, machaZ0 - 0.028], [x, machaTopY + 0.008, machaZ1 + 0.028], 0.0056, mats, { radialSegments: 6, nodeSpacing: 0.10 }));
  }

  const stemMat = getStandardMat(0x355e22, 0.8, 0.0);
  for (const px of [machaX0, machaX1]) {
    for (const pz of [machaZ0 + 0.02, machaZ1 - 0.02]) {
      const spiralPts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const ang = t * Math.PI * 5;
        spiralPts.push([px + Math.cos(ang) * 0.016, TERRAIN_H + 0.02 + t * machaH, pz + Math.sin(ang) * 0.016]);
      }
      machaItem.add(createTaperedBranch(spiralPts, 0.0038, 0.0022, 5, 14, stemMat));
    }
  }

  machaItem.add(
    createMachaVineCanopy({
      x0: machaX0,
      x1: machaX1,
      z0: machaZ0,
      z1: machaZ1,
      y: machaTopY,
      mats,
      seed: 313,
    })
  );

  if (models?.hangingLauGourdCluster) {
    machaItem.add(
      placeGlb(models.hangingLauGourdCluster, -0.71, machaTopY - 0.095, -0.35, 0.15, 0.96),
      placeGlb(models.hangingLauGourdCluster, -0.41, machaTopY - 0.098, -0.43, Math.PI - 0.2, 0.94)
    );
  }
  group.add(machaItem);

  // =========================================================================
  // 4. BACK-CENTER PROJECT BRANDING SIGNBOARD + 2 WHITE GROW-BAGS + CURATED VERTICAL BAY
  // =========================================================================
  const signboardItem = createItemGroup({
    id: 'left-project-signboard',
    modelKey: 'left',
    name: 'Project Branding Signboard (Blank Display Board)',
    category: 'Signage',
    description:
      'Clean freestanding 2-post rectangular project branding signboard standing along the rear garden edge between the Bamboo Macha and Vermicompost Shed, intentionally left blank and unobstructed for custom project branding artwork.',
    materials: 'Matte off-white PVC/acrylic blank display panel, thin dark backing trim, and twin segmented bamboo support posts with rear cross-braces.',
    craftNotes:
      '1:20 blank display signboard with completely unobstructed front face; ready for custom sticker or print branding.',
    scaleRatio: 20,
    printable: true,
  });

  // Freestanding blank rectangular signboard on twin vertical bamboo khuti posts (matches reference proportions)
  const boardCx = 0.045;
  const boardZ = -0.595;
  const boardW = 0.36;
  const boardH = 0.27;
  const boardThick = 0.011;
  const boardBottomY = TERRAIN_H + 0.225;
  const boardCenterY = boardBottomY + boardH * 0.5;
  const boardPostSpread = 0.12;

  for (const dx of [-boardPostSpread, boardPostSpread]) {
    const px = boardCx + dx;
    signboardItem.add(
      createBambooPole(
        [px, groundY(px, boardZ) - 0.004, boardZ - 0.008],
        [px, boardBottomY + boardH - 0.014, boardZ - 0.008],
        0.0084,
        mats,
        { radialSegments: 8, nodeSpacing: 0.082 }
      )
    );
  }
  // Subtle rear horizontal mounting rails tying the two posts cleanly behind the board
  for (const ry of [boardBottomY + 0.045, boardBottomY + boardH - 0.045]) {
    signboardItem.add(
      createBambooPole(
        [boardCx - boardPostSpread - 0.016, ry, boardZ - 0.009],
        [boardCx + boardPostSpread + 0.016, ry, boardZ - 0.009],
        0.0052,
        mats,
        { radialSegments: 6, nodeSpacing: 0.12 }
      )
    );
  }

  // Clean blank matte white front panel + crisp subtle dark frame backing
  const blankBoardMat = getStandardMat(0xf7f8f5, 0.46, 0.02);
  const boardEdgeMat = getStandardMat(0xd8dcd6, 0.62, 0.04);
  const boardBacking = new THREE.Mesh(
    new THREE.BoxGeometry(boardW + 0.008, boardH + 0.008, boardThick),
    boardEdgeMat
  );
  boardBacking.position.set(boardCx, boardCenterY, boardZ);
  boardBacking.castShadow = true;
  boardBacking.receiveShadow = true;
  signboardItem.add(boardBacking);

  const boardFace = new THREE.Mesh(
    new THREE.BoxGeometry(boardW, boardH, 0.003),
    blankBoardMat
  );
  boardFace.position.set(boardCx, boardCenterY, boardZ + boardThick * 0.5 + 0.0008);
  boardFace.castShadow = false;
  boardFace.receiveShadow = true;
  signboardItem.add(boardFace);
  group.add(signboardItem);

  const verticalTowersItem = createItemGroup({
    id: 'left-vertical-towers',
    modelKey: 'left',
    name: 'West Bay Vertical Gardening Showcase (A-Frames, Jhangla, Karola Teepee & White Bags)',
    category: 'Vertical Garden',
    description:
      'Complete, height-graded Left-Side vertical gardening showcase: tall Bamboo Jhangla and Conical Karola Teepee along the west fence stepping cleanly down to one white grow-bag right at the front-left corner, paired with four lush Double-Sided 3-Tier Bamboo A-Frames in a clean 2×2 grid with wide breathing aisles — while a low, unobstructed ground shak bed grows cleanly on soil directly beneath the back-center branding signboard.',
    materials: 'Double-sided 3-tier bamboo gutter A-frames, split-bamboo jhangla trellis, conical karola teepee, white vertical bosta grow-bags, and lush leafy greens.',
    craftNotes:
      '1:20 uncluttered height-graded vertical gardening showcase on the west side with generous walking aisles.',
    scaleRatio: 20,
    printable: true,
  });

  // ZONE 2 (BACK-CENTER UNDER BLANK SIGNBOARD): Clean, low ground-planted shak bed (Matite) — 100% unobstructed below board!
  const signBedY = groundY(0.045, -0.36);
  const signGroundBed = createCraftedRaisedBed({
    lenX: 0.40,
    lenZ: 0.21,
    height: 0.018,
    label: '',
    mats,
    seed: 529,
  });
  signGroundBed.position.set(0.045, signBedY, -0.36);
  verticalTowersItem.add(signGroundBed);

  const signBedCrops = [
    // Back row (emerald palong shak)
    [-0.105, -0.41, 'greens', 0.92],
    [-0.005, -0.415, 'greens', 0.96],
    [0.095, -0.41, 'greens', 0.94],
    [0.195, -0.415, 'greens', 0.90],
    // Front row (crimson lal shak)
    [-0.095, -0.305, 'lal_shak', 0.94],
    [0.005, -0.31, 'lal_shak', 0.98],
    [0.105, -0.305, 'lal_shak', 0.96],
    [0.195, -0.31, 'lal_shak', 0.90],
  ];
  signBedCrops.forEach(([cx, cz, type, sc], idx) => {
    const clump = createRealisticVegetableClump(type, sc, mats, 540 + idx * 17);
    clump.position.set(cx, signBedY + 0.016, cz);
    clump.rotation.y = idx * 1.15;
    verticalTowersItem.add(clump);
  });
  for (const [mx, mz, sd] of [
    [-0.135, -0.275, 571],
    [0.225, -0.275, 579],
  ]) {
    const mg = createMarigoldCluster({ scale: 0.96, mats, seed: sd });
    mg.position.set(mx, signBedY + 0.015, mz);
    verticalTowersItem.add(mg);
  }

  // ZONE 4 (FRONT-WEST / LEFT SIDE): Height-Graded Vertical Gardening Showcase!
  // Along West Fence (Back -> Front): Tall Bamboo Jhangla -> Conical Karola Teepee -> 1 White Grow-Bag right at the Front-Left corner!
  if (models?.verticalBambooJhangla) {
    verticalTowersItem.add(
      placeGlb(models.verticalBambooJhangla, -0.84, groundY(-0.84, -0.035) - 0.001, -0.035, Math.PI * 0.5, 0.78)
    );
  }
  if (models?.bambooTeepeeKarolaTrellis) {
    verticalTowersItem.add(
      placeGlb(models.bambooTeepeeKarolaTrellis, -0.825, groundY(-0.825, 0.23) - 0.001, 0.23, 0.25, 0.76)
    );
  }
  if (models?.bostaSackTower) {
    verticalTowersItem.add(
      placeGlb(models.bostaSackTower, -0.815, groundY(-0.815, 0.485) - 0.001, 0.485, 0.38, 0.78)
    );
  } else {
    const bagFallback = createTiedBurlapSack({ width: 0.12, height: 0.18, depth: 0.12, mats, lying: false, seed: 47 });
    bagFallback.position.set(-0.815, groundY(-0.815, 0.485), 0.485);
    verticalTowersItem.add(bagFallback);
  }

  // Front-Center West Bay: ALL 4 Lush Double-Sided 3-Tier Bamboo A-Frames (2×2 grid) with crisp 3D emerald & crimson rosettes!
  if (models?.bambooGutterAframe) {
    // Exact local trough coordinates measured from bamboo-gutter-aframe.glb (height = 0.30):
    // 3 tiers × 2 sloped sides (front +Z and back -Z), preserving the crisp open air gap between tiers!
    const aframeTiers = [
      { y: 0.068, z: 0.097 },
      { y: 0.142, z: 0.070 },
      { y: 0.214, z: 0.049 },
    ];
    const troughXs = [-0.060, -0.030, 0.0, 0.030, 0.060];
    const troughSoilGeo = new THREE.BoxGeometry(0.146, 0.007, 0.022);

    const westAframes = [
      [-0.59, 0.185, 0.03, [0.90, 0.88, 0.84], 611],
      [-0.355, 0.185, -0.02, [0.90, 0.88, 0.84], 623],
      [-0.59, 0.455, -0.03, [0.90, 0.88, 0.84], 637],
      [-0.355, 0.455, 0.02, [0.90, 0.88, 0.84], 651],
    ];
    for (const [ax, az, arot, [sx, sy, sz], aSeed] of westAframes) {
      const unit = new THREE.Group();
      const baseGlb = models.bambooGutterAframe.clone(true);
      baseGlb.position.set(0, 0, 0);
      baseGlb.rotation.set(0, 0, 0);
      baseGlb.scale.setScalar(1);
      unit.add(baseGlb);

      // Seat rich dark compost soil & crisp vibrant 3D palong/lal shak rosettes into all 6 troughs (3 front + 3 back)
      aframeTiers.forEach((tier, tIdx) => {
        for (const side of [1, -1]) {
          const tz = tier.z * side;
          const soilStrip = new THREE.Mesh(troughSoilGeo, mats.compost);
          soilStrip.position.set(0, tier.y - 0.001, tz);
          soilStrip.receiveShadow = true;
          unit.add(soilStrip);

          troughXs.forEach((tx, xIdx) => {
            // Vibrant alternating emerald palong shak & crimson lal shak pattern
            const isLal = (tIdx + xIdx + (side < 0 ? 1 : 0)) % 3 === 1;
            const clump = createRealisticVegetableClump(
              isLal ? 'lal_shak' : 'greens',
              0.56,
              mats,
              aSeed + tIdx * 31 + xIdx * 7 + (side < 0 ? 101 : 0)
            );
            clump.position.set(tx, tier.y + 0.001, tz + side * 0.002);
            clump.rotation.order = 'YXZ';
            clump.rotation.y = (xIdx * 1.15 + tIdx * 0.8 + aSeed) % (Math.PI * 2);
            // Gentle outward tilt toward sunlight so both front & back slopes pop clearly!
            clump.rotation.x = side * 0.16;
            unit.add(clump);
          });
        }
      });

      unit.scale.set(sx, sy, sz);
      unit.rotation.set(0, arot, 0);
      unit.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(unit);
      unit.position.set(ax, groundY(ax, az) - 0.001 - box.min.y, az);
      verticalTowersItem.add(unit);
    }
  }
  for (const [mx, mz, sd] of [
    [-0.22, 0.085, 601],
    [-0.22, 0.535, 607],
  ]) {
    const mg = createMarigoldCluster({ scale: 1.04, mats, seed: sd });
    mg.position.set(mx, groundY(mx, mz), mz);
    verticalTowersItem.add(mg);
  }
  const westTag = createBambooCropTag({ label: 'VERTICAL BAY', height: 0.054, mats });
  westTag.position.set(-0.22, groundY(-0.22, 0.31), 0.31);
  westTag.rotation.y = Math.PI * 0.45;
  verticalTowersItem.add(westTag);
  group.add(verticalTowersItem);

  // =========================================================================
  // 5. ZONE 5 (FRONT-EAST / RIGHT SIDE): GROUND-SOIL VEGETABLE BEDS ONLY ("MATITE")
  //    Crops tough to grow vertically: Fulkopi (Cauliflower), Bandhakopi (Cabbage),
  //    A-Staked Bush Tomato & Begun (Brinjal) — ZERO vertical racks on this side!
  // =========================================================================
  const rowCropsItem = createItemGroup({
    id: 'left-ground-crops',
    modelKey: 'left',
    name: 'East Ground-Soil Kitchen Beds (Fulkopi, Bandhakopi, Tomato & Begun — Matite)',
    category: 'Ground Crops',
    description:
      'Dedicated front-east Bangladeshi ground-soil kitchen garden (zero vertical racks) showcasing deep-rooted, heavy head, and fruiting bush vegetables that are difficult to grow vertically: Cauliflower (Fulkopi), Cabbage (Bandhakopi), bamboo A-staked Tomato, and Brinjal (Begun) planted directly in neat tilled earthen beds framed with split bamboo and companion marigolds.',
    materials: 'Beveled furrowed dark compost soil beds, split-bamboo retaining curbs with corner pegs & jute ties, bamboo crop tags, bamboo tomato A-stakes, companion marigolds, and sculpted ground vegetable plants.',
    craftNotes:
      '1:20 ground-only vegetable beds occupying the entire east bay with clean footpaths and zero vertical structures.',
    scaleRatio: 20,
    printable: true,
  });

  const addCraftedCropBed = ({ cx, cz, lenX, lenZ, label, tagSide = 'front-left', crops, marigolds = [], tomatoAStakes = false, bedSeed }) => {
    const gy = groundY(cx, cz);
    const bed = createCraftedRaisedBed({
      lenX,
      lenZ,
      height: 0.022,
      label,
      tagSide,
      mats,
      seed: bedSeed,
    });
    bed.position.set(cx, gy, cz);
    rowCropsItem.add(bed);

    const topY = gy + 0.019;
    crops.forEach(([px, pz, type, sc, rotY = 0], idx) => {
      const clump = createRealisticVegetableClump(type, sc, mats, bedSeed + idx * 19);
      clump.position.set(px, topY, pz);
      clump.rotation.y = rotY;
      rowCropsItem.add(clump);
    });

    if (tomatoAStakes) {
      const stakeXs = [cx - lenX * 0.36, cx - lenX * 0.12, cx + lenX * 0.12, cx + lenX * 0.36];
      const stakeH = 0.098;
      for (const sx of stakeXs) {
        rowCropsItem.add(createStrut([sx, topY - 0.004, cz - 0.026], [sx, topY + stakeH, cz], 0.0023, mats.bamboo, 5));
        rowCropsItem.add(createStrut([sx, topY - 0.004, cz + 0.026], [sx, topY + stakeH, cz], 0.0023, mats.bamboo, 5));
      }
      rowCropsItem.add(
        createStrut([stakeXs[0] - 0.014, topY + stakeH - 0.006, cz], [stakeXs[stakeXs.length - 1] + 0.014, topY + stakeH - 0.006, cz], 0.0025, mats.bamboo, 5)
      );
    }

    for (const [mx, mz, msc, msd] of marigolds) {
      const mg = createMarigoldCluster({ scale: msc, mats, seed: msd });
      mg.position.set(mx, topY, mz);
      rowCropsItem.add(mg);
    }
  };

  // Row 1: FULKOPI (Cauliflower — heavy broad-leaved head crop grown directly in soil!)
  addCraftedCropBed({
    cx: 0.54,
    cz: 0.108,
    lenX: 0.54,
    lenZ: 0.100,
    label: 'FULKOPI',
    tagSide: 'front-right',
    crops: [
      [0.36, 0.106, 'cauliflower', 0.96, 0.4],
      [0.45, 0.110, 'cauliflower', 1.04, 1.6],
      [0.54, 0.105, 'cauliflower', 1.00, 2.7],
      [0.63, 0.111, 'cauliflower', 1.02, 0.9],
      [0.72, 0.106, 'cauliflower', 0.95, 2.1],
    ],
    marigolds: [[0.295, 0.108, 1.00, 811]],
    bedSeed: 811,
  });

  // Row 2: BANDHAKOPI (Cabbage — broad-leaved round head crop grown in ground soil!)
  addCraftedCropBed({
    cx: 0.54,
    cz: 0.250,
    lenX: 0.54,
    lenZ: 0.100,
    label: 'BANDHAKOPI',
    tagSide: 'front-left',
    crops: [
      [0.36, 0.252, 'cabbage', 0.98, 0.6],
      [0.45, 0.247, 'cabbage', 1.04, 1.9],
      [0.54, 0.253, 'cabbage', 1.00, 2.8],
      [0.63, 0.248, 'cabbage', 1.03, 1.1],
      [0.72, 0.252, 'cabbage', 0.96, 2.3],
    ],
    marigolds: [[0.785, 0.250, 1.00, 823]],
    bedSeed: 823,
  });

  // Row 3: TOMATO (Heavy fruiting bush tomatoes supported on rustic bamboo A-stakes!)
  addCraftedCropBed({
    cx: 0.54,
    cz: 0.395,
    lenX: 0.54,
    lenZ: 0.108,
    label: 'TOMATO',
    tagSide: 'front-left',
    crops: [
      [0.355, 0.395, 'tomato', 0.98, 0.3],
      [0.448, 0.398, 'tomato', 1.04, 1.7],
      [0.540, 0.392, 'tomato', 1.00, 2.9],
      [0.632, 0.397, 'tomato', 1.04, 0.8],
      [0.725, 0.394, 'tomato', 0.96, 2.1],
    ],
    marigolds: [[0.785, 0.395, 1.00, 839]],
    tomatoAStakes: true,
    bedSeed: 839,
  });

  // Row 4: BEGUN (Brinjal / Eggplant — sturdy woody fruiting bushes in ground soil!)
  addCraftedCropBed({
    cx: 0.54,
    cz: 0.528,
    lenX: 0.54,
    lenZ: 0.100,
    label: 'BEGUN',
    tagSide: 'front-right',
    crops: [
      [0.375, 0.528, 'brinjal', 0.98, 0.5],
      [0.485, 0.530, 'brinjal', 1.05, 1.8],
      [0.595, 0.526, 'brinjal', 1.00, 2.7],
      [0.705, 0.529, 'brinjal', 1.02, 1.1],
    ],
    marigolds: [[0.295, 0.528, 1.00, 853]],
    bedSeed: 853,
  });

  for (const [mx, mz, sd] of [
    [0.85, 0.535, 869],
    [0.85, 0.105, 877],
  ]) {
    const mg = createMarigoldCluster({ scale: 1.02, mats, seed: sd });
    mg.position.set(mx, groundY(mx, mz), mz);
    rowCropsItem.add(mg);
  }
  group.add(rowCropsItem);

  // =========================================================================
  // 6. ZONE 3 (BACK-EAST): NATURAL MATIR BHITA WEATHERSHED (HALKA PURONO TIN + BAMBOO KHUTI)
  //    (2 SPACIOUS KECHO SAR RINGS + 3-TIER SEEDLING NURSERY — ZERO CEMENT LOOK!)
  // =========================================================================
  const kechoStationItem = createItemGroup({
    id: 'left-kecho-station',
    modelKey: 'left',
    name: 'Kecho Sar Shed (Bamboo Khuti, Lightly Weathered Tin Roof & Chaler Mishti Kumra Vine)',
    category: 'Composting',
    description:
      'Authentic rural Bangladeshi vermicompost and shaded nursery shed built directly on a gently raised rammed-earth matir bhita: two cast-cement Kecho Sar rings centered cleanly side-by-side in front of the 3-tier Bij Theke Chara seedling nursery rack beneath a lightly weathered corrugated CI tin roof naturally shaded by a creeping Mishti Kumra (sweet pumpkin) vine climbing up the rear bamboo khuti.',
    materials: 'Hand-beaten earthen matir bhita floor, cast concrete vermicompost rings, segmented braced bamboo khuti posts, lightly weathered corrugated tin sheets, and roof-climbing Mishti Kumra vine with sculpted pumpkins and golden blossoms.',
    craftNotes:
      '1:20 authentic kacha rural vermicompost shed with bamboo posts, lightly aged corrugated tin roof, and natural earthen floor.',
    scaleRatio: 20,
    printable: true,
  });

  const bhitaFloorY = groundY(bhitaCx, bhitaCz);
  const ringZ = -0.255;

  // #05 Open Cast-Cement Kecho Sar Ring (Centered Front-Left inside shed)
  if (models?.kechoSarRingOpen) {
    kechoStationItem.add(
      placeGlb(models.kechoSarRingOpen, 0.495, groundY(0.495, ringZ) - 0.001, ringZ, 0.15, 0.96)
    );
  } else {
    const r1 = createCementRing({ outerR: 0.078, innerR: 0.062, height: 0.088, material: mats.concreteRing });
    r1.position.set(0.495, groundY(0.495, ringZ), ringZ);
    kechoStationItem.add(r1);
  }

  // #06 Half-Jute-Covered Cast-Cement Kecho Sar Ring (Centered Front-Right inside shed)
  if (models?.kechoSarRingCovered) {
    kechoStationItem.add(
      placeGlb(models.kechoSarRingCovered, 0.725, groundY(0.725, ringZ) - 0.001, ringZ, -0.24, 0.94)
    );
  } else {
    const r2 = createCementRing({ outerR: 0.078, innerR: 0.062, height: 0.088, material: mats.concreteRing });
    r2.position.set(0.725, groundY(0.725, ringZ), ringZ);
    kechoStationItem.add(r2);
  }

  // Scattered organic dry straw wisps on the natural matir bhita around the rings (authentic rural detail!)
  const sRand = seededRandom(733);
  const shedStrawGeo = new THREE.CylinderGeometry(0.0009, 0.0011, 0.028, 4);
  for (let i = 0; i < 24; i++) {
    const wx = shedX0 + 0.04 + sRand() * (shedX1 - shedX0 - 0.08);
    const wz = shedZ0 + 0.04 + sRand() * (shedZ1 - shedZ0 - 0.08);
    const wisp = new THREE.Mesh(shedStrawGeo, mats.straw);
    wisp.position.set(wx, groundY(wx, wz) + 0.0014, wz);
    wisp.rotation.set(Math.PI * 0.5 + (sRand() - 0.5) * 0.15, sRand() * Math.PI, (sRand() - 0.5) * 0.15);
    kechoStationItem.add(wisp);
  }

  // Tiny authentic bamboo station tag tucked at the front-left shed shoulder
  const kechoTag = createBambooCropTag({ label: 'KECHO SAR', height: 0.056, mats });
  kechoTag.position.set(0.39, groundY(0.39, -0.115), -0.115);
  kechoTag.rotation.y = 0.22;
  kechoStationItem.add(kechoTag);

  // Structural Segmented Bamboo Khuti Shed Frame + Lightly Weathered Corrugated Tin Roof (Halka Purono Tin)
  const postHFront = 0.428;
  const postHBack = 0.348;

  kechoStationItem.add(createBambooPole([shedX0, groundY(shedX0, shedZ0) - 0.004, shedZ0], [shedX0, bhitaFloorY + postHFront, shedZ0], 0.0124, mats, { radialSegments: 9, nodeSpacing: 0.086 }));
  kechoStationItem.add(createBambooPole([shedX0, groundY(shedX0, shedZ1) - 0.004, shedZ1], [shedX0, bhitaFloorY + postHFront, shedZ1], 0.0124, mats, { radialSegments: 9, nodeSpacing: 0.086 }));
  kechoStationItem.add(createBambooPole([shedX1, groundY(shedX1, shedZ0) - 0.004, shedZ0], [shedX1, bhitaFloorY + postHBack, shedZ0], 0.0124, mats, { radialSegments: 9, nodeSpacing: 0.086 }));
  kechoStationItem.add(createBambooPole([shedX1, groundY(shedX1, shedZ1) - 0.004, shedZ1], [shedX1, bhitaFloorY + postHBack, shedZ1], 0.0124, mats, { radialSegments: 9, nodeSpacing: 0.086 }));

  // Diagonal segmented bamboo knee-braces on all 4 posts
  kechoStationItem.add(createBambooPole([shedX0, bhitaFloorY + postHFront - 0.11, shedZ1], [shedX0, bhitaFloorY + postHFront, shedZ1 - 0.10], 0.0068, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  kechoStationItem.add(createBambooPole([shedX0, bhitaFloorY + postHFront - 0.11, shedZ0], [shedX0, bhitaFloorY + postHFront, shedZ0 + 0.10], 0.0068, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  kechoStationItem.add(createBambooPole([shedX1, bhitaFloorY + postHBack - 0.095, shedZ1], [shedX1, bhitaFloorY + postHBack, shedZ1 - 0.095], 0.0068, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  kechoStationItem.add(createBambooPole([shedX1, bhitaFloorY + postHBack - 0.095, shedZ0], [shedX1, bhitaFloorY + postHBack, shedZ0 + 0.095], 0.0068, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  kechoStationItem.add(createBambooPole([shedX0, bhitaFloorY + postHFront - 0.095, shedZ1], [shedX0 + 0.10, bhitaFloorY + postHFront - 0.015, shedZ1], 0.0066, mats, { radialSegments: 7, nodeSpacing: 0.068 }));
  kechoStationItem.add(createBambooPole([shedX1, bhitaFloorY + postHBack - 0.085, shedZ1], [shedX1 - 0.095, bhitaFloorY + postHBack + 0.012, shedZ1], 0.0066, mats, { radialSegments: 7, nodeSpacing: 0.068 }));

  const knotGeo = new THREE.TorusGeometry(0.0144, 0.0036, 6, 10);
  for (const [rx, ry, rz] of [
    [shedX0, bhitaFloorY + postHFront, shedZ0],
    [shedX0, bhitaFloorY + postHFront, shedZ1],
    [shedX1, bhitaFloorY + postHBack, shedZ0],
    [shedX1, bhitaFloorY + postHBack, shedZ1],
  ]) {
    for (const dy of [-0.009, -0.001]) {
      const knot = new THREE.Mesh(knotGeo, mats.rope);
      knot.position.set(rx, ry + dy, rz);
      knot.rotation.x = Math.PI / 2;
      kechoStationItem.add(knot);
    }
  }

  kechoStationItem.add(createBambooPole([shedX0, bhitaFloorY + postHFront, shedZ0], [shedX0, bhitaFloorY + postHFront, shedZ1], 0.0092, mats, { radialSegments: 7, nodeSpacing: 0.10 }));
  kechoStationItem.add(createBambooPole([shedX1, bhitaFloorY + postHBack, shedZ0], [shedX1, bhitaFloorY + postHBack, shedZ1], 0.0092, mats, { radialSegments: 7, nodeSpacing: 0.10 }));
  for (const rz of [shedZ0, (shedZ0 + shedZ1) * 0.5, shedZ1]) {
    kechoStationItem.add(
      createBambooPole([shedX0 - 0.028, bhitaFloorY + postHFront + 0.008, rz], [shedX1 + 0.036, bhitaFloorY + postHBack + 0.008, rz], 0.0080, mats, { radialSegments: 7, nodeSpacing: 0.10 })
    );
  }

  kechoStationItem.add(
    createWeatheredTinShedRoof({
      x0: shedX0,
      x1: shedX1,
      z0: shedZ0,
      z1: shedZ1,
      yFront: bhitaFloorY + postHFront,
      yBack: bhitaFloorY + postHBack,
      mats,
    })
  );
  // Iconic rural Bangladeshi Chaler Mishti Kumra (Sweet Pumpkin vine climbing the rear bamboo khuti onto the tin roof — naturally cools the vermicompost shed!)
  kechoStationItem.add(
    createTinRoofKumraVine({
      x0: shedX0,
      x1: shedX1,
      z0: shedZ0,
      z1: shedZ1,
      yFront: bhitaFloorY + postHFront,
      yBack: bhitaFloorY + postHBack,
      groundYFn: groundY,
      mats,
      seed: 941,
    })
  );
  group.add(kechoStationItem);

  // 6B. 3-TIER BAMBOO SEEDLING NURSERY TRAY RACK (BIJ THEKE CHARA) INSIDE THE SHED
  const seedlingNurseryItem = createItemGroup({
    id: 'left-seedling-nursery',
    modelKey: 'left',
    name: '3-Tier Bamboo Seedling Nursery Tray Rack (Bij Theke Chara)',
    category: 'Vertical Garden',
    description:
      'Authentic rural Bangladeshi shaded seedling nursery rack positioned cleanly on the natural matir bhita directly behind the two spaciously centered Kecho Sar rings under the Choner Chala: three lashed bamboo tiers holding six multi-cell black plastic pro-trays across three growth stages plus spare trays and misting sprayer underneath.',
    materials: 'Lashed split-bamboo 3-tier frame with jute rope joints, matte charcoal multi-cell seedling pro-trays, dark vermicompost-cocopeat fill, bamboo variety tags, and sculpted miniature vegetable seedlings.',
    craftNotes:
      '1:20 shaded seedling nursery rack with generous headroom and working aisle inside the vermicompost shed.',
    scaleRatio: 20,
    printable: true,
  });
  const seedlingRack = createSeedlingTrayRack({
    mats,
    tiers: 3,
    width: 0.37,
    depth: 0.108,
    height: 0.244,
    seed: 707,
  });
  seedlingRack.position.set(0.615, groundY(0.615, -0.52) - 0.001, -0.52);
  seedlingNurseryItem.add(seedlingRack);
  group.add(seedlingNurseryItem);

  // =========================================================================
  // 7. VERMICOMPOST SACKS & SIEVE LEANING OUTSIDE AGAINST SHED BAMBOO POST
  //    (KHUTIR SATHE HELAN DEYA) + GARDEN TOOLS BESIDE HUSBAND!
  // =========================================================================
  const compostHarvestItem = createItemGroup({
    id: 'left-compost-sacks',
    modelKey: 'left',
    name: 'Vermicompost Sacks Leaning on Shed Post & Garden Tools',
    category: 'Composting',
    description:
      'Authentic rural Bangladeshi staging: finished Kecho Sar burlap sacks and bamboo sieve resting outside right against the front-right bamboo post (khuti) of the Choner Chala shed so the interior remains airy, paired with a garden watering bucket and khurpi trowel beside the husband on the earthen courtyard.',
    materials: 'Woven burlap vermicompost sacks, split-bamboo sieve, and plastic garden bucket with steel khurpi trowel.',
    craftNotes:
      '1:20 storytelling props leaning naturally against the shed khuti with zero overlaps.',
    scaleRatio: 20,
    printable: true,
  });

  // #15 Vermicompost Sacks & Bamboo Sieve leaning OUTSIDE against the front-right shed post (shedX1=0.89, shedZ1=-0.10)!
  const sackX = 0.838;
  const sackZ = -0.028;
  if (models?.compostSacksAndSieve) {
    const leanedGroup = placeGlb(models.compostSacksAndSieve, sackX, groundY(sackX, sackZ) - 0.002, sackZ, -0.45, 0.88);
    // Gentle authentic lean back-right toward the bamboo post (khuti)
    leanedGroup.rotation.x = -0.10;
    leanedGroup.rotation.z = -0.07;
    compostHarvestItem.add(leanedGroup);
  } else {
    const sackFallback = createTiedBurlapSack({ width: 0.11, height: 0.14, depth: 0.09, mats, lying: false, seed: 11 });
    sackFallback.position.set(sackX, groundY(sackX, sackZ), sackZ);
    sackFallback.rotation.x = -0.14;
    sackFallback.rotation.z = -0.10;
    compostHarvestItem.add(sackFallback);
  }

  // Companion tied burlap vermicompost sack propped leaning directly against the outer front-right bamboo khuti!
  const leanSack2 = createTiedBurlapSack({ width: 0.078, height: 0.118, depth: 0.068, mats, lying: false, seed: 29 });
  leanSack2.position.set(0.878, groundY(0.878, -0.052) - 0.002, -0.052);
  leanSack2.rotation.set(-0.18, 0.35, 0.06);
  compostHarvestItem.add(leanSack2);

  // #17 Garden Bucket (Balti), Mog & Khurpi Trowel tucked naturally beside Husband on the earthen Uthaan
  if (models?.gardenBucketAndTools) {
    compostHarvestItem.add(
      placeGlb(models.gardenBucketAndTools, -0.105, groundY(-0.105, 0.345) - 0.001, 0.345, 0.42, 0.82)
    );
  }
  group.add(compostHarvestItem);

  // =========================================================================
  // 8. CENTRAL COURTYARD STORYTELLING PAIR — HUSBAND & WIFE ON KACHA UTHAAN
  // =========================================================================
  const farmersItem = createItemGroup({
    id: 'left-farmers',
    modelKey: 'left',
    name: 'Bangladeshi Husband & Wife Tending Vertical Garden',
    category: 'Figures',
    description:
      'Heartwarming rural Bangladeshi couple framed cleanly on the natural swept-earth central uthaan courtyard: the husband squats naturally with his kachi smiling upward toward his wife, who stands opposite him in a matte floral chhapa cotton saree and relaxed ghomta holding her brimming harvest basket.',
    materials: 'Hand-painted 3D sculpted SLA resin figures in checked lungi, cotton shirt, matte chhapa cotton saree with ghomta, kachi sickle, and woven bamboo shobji-r jhuri.',
    craftNotes:
      '1:20 hero storytelling figures seated flush on the beaten village earth.',
    scaleRatio: 20,
    printable: true,
  });

  const husbX = -0.072;
  const husbZ = 0.22;
  const husband = models?.leftHusbandWeeding
    ? placeGlb(models.leftHusbandWeeding, husbX, groundY(husbX, husbZ) - 0.001, husbZ, 0.58, 1.0)
    : (() => {
        const fallback = createHumanFigure({
          role: 'man',
          pose: 'working',
          height: 0.22,
          primaryColor: 0x203c59,
          accentColor: 0xe0d8c6,
          skinColor: 0x8c5d3d,
          headTurn: 0.25,
          prop: 'basket',
          fabricNormal: tex.fabricNormal,
        });
        fallback.position.set(husbX, groundY(husbX, husbZ), husbZ);
        fallback.rotation.y = 0.58;
        return fallback;
      })();
  farmersItem.add(husband);

  const wifeX = 0.078;
  const wifeZ = 0.19;
  const wife = models?.leftWifeHarvestBasket
    ? placeGlb(models.leftWifeHarvestBasket, wifeX, groundY(wifeX, wifeZ) - 0.001, wifeZ, -0.95, 1.0)
    : (() => {
        const fallback = createHumanFigure({
          role: 'woman',
          pose: 'working',
          height: 0.268,
          primaryColor: 0x6f8b74,
          accentColor: 0xd4c7aa,
          motifStyle: 'dots',
          skinColor: 0x996847,
          hasGhomta: true,
          hasBindi: false,
          headTurn: -0.22,
          prop: 'basket',
          fabricNormal: tex.fabricNormal,
        });
        fallback.position.set(wifeX, groundY(wifeX, wifeZ), wifeZ);
        fallback.rotation.y = -0.95;
        return fallback;
      })();
  farmersItem.add(wife);
  group.add(farmersItem);

  // =========================================================================
  // 9. NATURAL 3D DURBOGHAS GRASS TUFTS (FENCE VERGES, CORNERS & PATH EDGES)
  //    + SUBTLE EARTHEN PEBBLES AROUND SHED & FOOTPATH
  // =========================================================================
  const grassSpots = [];
  const gRand = seededRandom(666);

  // A. Outer perimeter grass verge outside the slatted Basher Bera fence
  for (let i = 0; i < 84; i++) {
    const edge = i % 4;
    let gx, gz;
    if (edge === 0) {
      gx = (gRand() - 0.5) * (W - 0.08);
      gz = -D * 0.480 + gRand() * 0.032;
    } else if (edge === 1) {
      gx = (gRand() - 0.5) * (W - 0.08);
      gz = D * 0.468 - gRand() * 0.048;
    } else if (edge === 2) {
      gx = -W * 0.482 + gRand() * 0.026;
      gz = (gRand() - 0.5) * (D - 0.08);
    } else {
      gx = W * 0.482 - gRand() * 0.026;
      gz = (gRand() - 0.5) * (D - 0.08);
    }
    if (Math.abs(gx) < 0.16 && gz > 0.55) continue; // Keep earthen gate entry natural & open
    grassSpots.push([gx, groundY(gx, gz) - 0.002, gz, 0.72 + gRand() * 0.38]);
  }

  // B. Organic interior grass tufts creeping gently along untrodden fence bases & quiet garden corners
  const interiorGrassPatches = [
    // Front fence inner grass edging (left & right wings)
    [-0.86, 0.58], [-0.70, 0.59], [-0.46, 0.59], [-0.21, 0.585],
    [0.19, 0.585], [0.46, 0.59], [0.72, 0.59], [0.87, 0.57],
    // East fence inner grass verge behind ladder rack & south of shed
    [0.89, 0.44], [0.895, 0.30], [0.89, 0.16], [0.885, 0.06],
    // West fence inner grass verge near vertical wall & macha corner
    [-0.89, 0.48], [-0.89, 0.10], [-0.88, -0.04], [-0.89, -0.24],
    // Quiet inner corners framing the earthen path softly
    [-0.18, 0.46], [0.18, 0.46], [-0.22, -0.10], [0.29, -0.10],
    [-0.78, -0.06], [0.70, 0.04],
  ];
  for (const [ix, iz] of interiorGrassPatches) {
    grassSpots.push([
      ix + (gRand() - 0.5) * 0.025,
      groundY(ix, iz) - 0.002,
      iz + (gRand() - 0.5) * 0.025,
      0.58 + gRand() * 0.32,
    ]);
  }
  terrainItem.add(createGrassTuftScatter({ positions: grassSpots, scale: 0.022, mats, seed: 677 }));

  // Subtle tiny village pebbles scattered sparsely along the earthen path edges & matir bhita skirt
  const cRand = seededRandom(688);
  const pebbles = [];
  for (let i = 0; i < 20; i++) {
    const px = 0.36 + cRand() * 0.52;
    const pz = -0.58 + cRand() * 0.50;
    pebbles.push([px, groundY(px, pz) + 0.0005, pz, 0.0032 + cRand() * 0.0030]);
  }
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const px = side * (0.07 + cRand() * 0.045);
    const pz = 0.02 + cRand() * 0.56;
    pebbles.push([px, groundY(px, pz) + 0.0005, pz, 0.0028 + cRand() * 0.0026]);
  }
  terrainItem.add(createMicroClutterScatter({ pebbles, fallenLeaves: [], seed: 689 }));

  const items = [
    terrainItem,
    fenceGateItem,
    machaItem,
    signboardItem,
    verticalTowersItem,
    rowCropsItem,
    kechoStationItem,
    seedlingNurseryItem,
    compostHarvestItem,
    farmersItem,
  ];

  const annotations = [
    { cls: '', text: ZONES.macha.label, pos: [ZONES.macha.x, ZONES.macha.labelY, ZONES.macha.z] },
    { cls: '', text: ZONES.backVertical.label, pos: [ZONES.backVertical.x, ZONES.backVertical.labelY, ZONES.backVertical.z] },
    { cls: '', text: ZONES.kechoStation.label, pos: [ZONES.kechoStation.x, ZONES.kechoStation.labelY, ZONES.kechoStation.z] },
    { cls: '', text: ZONES.westVertical.label, pos: [ZONES.westVertical.x, ZONES.westVertical.labelY, ZONES.westVertical.z] },
    { cls: '', text: ZONES.eastBay.label, pos: [ZONES.eastBay.x, ZONES.eastBay.labelY, ZONES.eastBay.z] },
    { cls: '', text: ZONES.farmers.label, pos: [ZONES.farmers.x, ZONES.farmers.labelY, ZONES.farmers.z] },
    { cls: '', text: ZONES.gateHen.label, pos: [ZONES.gateHen.x, ZONES.gateHen.labelY, ZONES.gateHen.z] },
    { cls: 'tag-dim', text: '2 ft (W) × 1.5 ft (D) × 1 ft (H)', pos: [0, -0.06, 0.92] },
  ];

  return { group: setShadows(group, true, true), annotations, items };
}
