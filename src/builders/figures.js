import * as THREE from 'three';
import {
  createCheckedLungiTexture,
  createFaceTexture,
  createPatternedSareeTexture,
} from '../textures/apparel.js';
import { setShadows, createStrut, getStandardMat, getCachedGeometry, getCachedMaterial } from '../core/geometryPool.js';
import { createTaperedBranch } from './foliage/shared.js';

/** Soft woven cotton physical material with realistic grazing sheen! */
function createCottonMat({
  map = null,
  color = 0xffffff,
  fabricNormal = null,
  normalStrength = 0.45,
  roughness = 0.88,
  side = THREE.FrontSide,
}) {
  const sheenCol = new THREE.Color(map ? 0xf2ece2 : color).lerp(new THREE.Color(0xffffff), 0.32);
  return new THREE.MeshPhysicalMaterial({
    map,
    color,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    roughness,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.82,
    sheenColor: sheenCol,
    side,
  });
}

/** Lifelike warm skin material with subtle natural subsurface-like grazing sheen. */
function createSkinMat(skinColor, map = null) {
  return new THREE.MeshPhysicalMaterial({
    map,
    color: map ? 0xffffff : skinColor,
    roughness: 0.66,
    metalness: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xe69878),
  });
}

// =========================================================================
// REALISTIC ANATOMICAL SCULPTED HUMAN FIGURINES & VILLAGE CHILDREN
// - True ~7.3-head adult & ~5.5-head child anatomical proportions
// - Sculpted cranium (brow, cheekbones, nose bridge, jaw, chin, ears) + natural hair & draped ghomta
// - Real seated knees, folded thighs/calves & organic draped saree lap (ZERO cone/cupcake skirts!)
// - Seamless sloped shoulders, anatomical arms, wrists, sculpted hands & hand-anchored props
// =========================================================================
const lungiTexCache = new Map();
function getLungiTexture(primaryHex) {
  if (!lungiTexCache.has(primaryHex)) {
    lungiTexCache.set(primaryHex, createCheckedLungiTexture(primaryHex, '#cfc6b2'));
  }
  return lungiTexCache.get(primaryHex);
}

/**
 * Shared sculpted anatomical human head geometry.
 * Face front is +Z (matching Three.js SphereGeometry u=0.25!).
 */
function createAnatomicalHeadGeometry() {
  const geo = new THREE.SphereGeometry(1.0, 22, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Authentic natural human cranium proportions
    x *= 0.89;
    y *= 1.07;
    z *= 0.96;

    // Slight fullness at back cranium (occiput)
    if (z < -0.2 && y > -0.15) {
      z -= 0.06 * Math.exp(-Math.pow((y - 0.25) * 2.2, 2));
    }

    // Gentle anatomical jaw & chin taper on lower half
    if (y < -0.06) {
      const tJaw = Math.min(1, (-y - 0.06) / 1.0);
      x *= 1 - tJaw * 0.26;
      if (z > 0) z *= 1 - tJaw * 0.06;
    }

    // Subtle brow ridge & eye-socket recess
    if (z > 0.45 && y > -0.05 && y < 0.35) {
      const brow = Math.exp(-Math.pow((y - 0.2) * 6.5, 2) - Math.pow(x * 1.9, 2)) * 0.045;
      const socket = Math.exp(-Math.pow((y - 0.04) * 8.0, 2) - Math.pow((Math.abs(x) - 0.34) * 5.2, 2)) * 0.055;
      z += brow - socket;
    }

    // Soft cheekbone fullness
    if (z > 0.3 && y > -0.38 && y < 0.02) {
      const cheek = Math.exp(-Math.pow((y + 0.16) * 5.2, 2) - Math.pow((Math.abs(x) - 0.46) * 3.8, 2)) * 0.05;
      z += cheek;
    }

    // Delicate anatomical nose bridge & tip right at front centerline (+Z)
    if (z > 0.55 && y > -0.32 && y < 0.22 && Math.abs(x) < 0.22) {
      const noseBump = Math.exp(-Math.pow((y + 0.09) * 5.4, 2) - Math.pow(x * 9.0, 2)) * 0.145;
      z += noseBump;
    }

    // Gentle lip fullness & chin contour
    if (z > 0.35 && y < -0.28 && y > -0.98 && Math.abs(x) < 0.36) {
      const lips = Math.exp(-Math.pow((y + 0.44) * 9.0, 2) - Math.pow(x * 4.5, 2)) * 0.045;
      const chin = Math.exp(-Math.pow((y + 0.78) * 5.2, 2) - Math.pow(x * 4.2, 2)) * 0.085;
      z += lips + chin;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

const ANATOMICAL_HEAD_GEO = createAnatomicalHeadGeometry();

function createSculptedHead({ s, role, skinHex, hairMat, hasBindi = false, hasGhomta = false, ghomtaMat = null, isChild = false }) {
  const hg = new THREE.Group();
  const headR = (isChild ? 0.021 : 0.0176) * s;

  const faceTex = createFaceTexture({
    skinHex,
    hasBindi,
    isChild,
    isMale: role === 'man' || role === 'boy',
  });
  const faceMat = createSkinMat(skinHex, faceTex);
  const skinMat = createSkinMat(skinHex);

  const cranium = new THREE.Mesh(ANATOMICAL_HEAD_GEO, faceMat);
  cranium.scale.setScalar(headR);
  hg.add(cranium);

  // Subtle sculpted ears on left & right sides
  const earGeo = getCachedGeometry('human_ear', () => new THREE.SphereGeometry(1, 7, 7));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(headR * 0.09, headR * 0.22, headR * 0.15);
    ear.position.set(side * headR * 0.88, -headR * 0.05, -headR * 0.03);
    hg.add(ear);
  }

  // Smoothly fitted hair volume hugging crown, temples & back (lifts cleanly off forehead so eyebrows show!)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.04, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairCrown.scale.set(0.92, 1.07, 0.99);
  hairCrown.position.set(0, headR * 0.13, -headR * 0.12);
  hairCrown.rotation.x = -0.35;
  hg.add(hairCrown);

  // Full back & side hair coverage behind the ears (+Z is phi=PI/2, so start at 0.80*PI, sweep 1.40*PI)
  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.03, 16, 12, Math.PI * 0.82, Math.PI * 1.36, Math.PI * 0.16, Math.PI * 0.72),
    hairMat
  );
  backHair.scale.set(0.92, 1.06, 1.0);
  backHair.position.set(0, headR * 0.02, -headR * 0.05);
  hg.add(backHair);

  if (role === 'woman' || role === 'ngo_woman' || role === 'girl') {
    // Soft parted side hair waves framing forehead & temples cleanly
    for (const side of [-1, 1]) {
      const wave = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.39, 9, 8), hairMat);
      wave.scale.set(0.46, 1.24, 1.02);
      wave.position.set(side * headR * 0.76, headR * 0.34, headR * 0.02);
      wave.rotation.z = side * 0.32;
      wave.rotation.x = -0.18;
      hg.add(wave);
    }

    if (isChild) {
      // Cute side puffs/pigtails with colorful tiny hair-ties
      const tieMat = getStandardMat(0xd4384e, 0.65, 0.0);
      for (const side of [-1, 1]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.36, 8, 8), hairMat);
        puff.position.set(side * headR * 0.84, headR * 0.36, -headR * 0.48);
        hg.add(puff);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.16, headR * 0.045, 5, 10), tieMat);
        tie.position.set(side * headR * 0.72, headR * 0.34, -headR * 0.38);
        tie.rotation.y = side * 0.8;
        hg.add(tie);
      }
    } else if (!hasGhomta) {
      // Traditional Bangladeshi braided low khopa hair bun at nape of neck (exposed when no ghomta)
      const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.56, 12, 10), hairMat);
      bun.scale.set(1.06, 0.88, 0.85);
      bun.position.set(0, -headR * 0.28, -headR * 1.04);
      hg.add(bun);
      const bunCoil = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.42, headR * 0.12, 6, 12), hairMat);
      bunCoil.position.set(0, -headR * 0.28, -headR * 0.94);
      hg.add(bunCoil);
    }
  } else {
    // Neat short parted hair framing male temples & sideburns
    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.12, headR * 0.42, headR * 0.22), hairMat);
      sideburn.position.set(side * headR * 0.84, headR * 0.12, headR * 0.12);
      hg.add(sideburn);
    }
  }

  // Authentic Close-Fitting Draped Bengali Saree Ghomta (Head Veil) — completely encloses crown & khopa bun with ZERO hair poke-through!
  if (hasGhomta && ghomtaMat && !isChild) {
    const veilMat = ghomtaMat.clone();
    veilMat.side = THREE.DoubleSide;

    const veilHood = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.13, 18, 14, Math.PI * 0.74, Math.PI * 1.52, 0, Math.PI * 0.78),
      veilMat
    );
    veilHood.scale.set(0.96, 1.12, 1.06);
    veilHood.position.set(0, headR * 0.08, -headR * 0.07);
    hg.add(veilHood);

    // Soft fabric-draped khopa silhouette inside the rear veil (no dark hair clipping!)
    const veiledBun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.54, 10, 8), veilMat);
    veiledBun.scale.set(1.04, 0.9, 0.86);
    veiledBun.position.set(0, -headR * 0.26, -headR * 1.02);
    hg.add(veiledBun);

    // Soft draped cloth sides flowing down around the neck onto shoulders
    const drapePts = [
      new THREE.Vector2(headR * 1.4, -headR * 1.44),
      new THREE.Vector2(headR * 1.19, -headR * 0.82),
      new THREE.Vector2(headR * 1.08, -headR * 0.22),
      new THREE.Vector2(headR * 1.04, headR * 0.18),
    ];
    const drapeGeo = new THREE.LatheGeometry(drapePts, 16, Math.PI * 0.36, Math.PI * 1.28);
    const dPos = drapeGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      const vx = dPos.getX(i);
      const vy = dPos.getY(i);
      const vz = dPos.getZ(i);
      const fold = 1 + Math.sin(Math.atan2(vz, vx) * 7 + vy * 120) * 0.032;
      dPos.setXYZ(i, vx * fold, vy, vz * fold);
    }
    drapeGeo.computeVertexNormals();
    const veilDrape = new THREE.Mesh(drapeGeo, veilMat);
    veilDrape.position.set(0, 0, -headR * 0.09);
    hg.add(veilDrape);
  }

  return hg;
}

/**
 * Sculpted miniature human hand (anatomical palm, curved fingers & thumb).
 */
function createSculptedHand(s, skinMat, side = 1) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.0056 * s, 8, 7), skinMat);
  palm.scale.set(0.84, 0.5, 1.26);
  hand.add(palm);

  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.0036 * s, 0.0064 * s, 4, 6), skinMat);
  fingers.rotation.x = Math.PI / 2 + 0.26;
  fingers.scale.set(1.14, 1.0, 0.62);
  fingers.position.set(0, -0.0012 * s, 0.0078 * s);
  hand.add(fingers);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0021 * s, 0.0046 * s, 3, 5), skinMat);
  thumb.position.set(-side * 0.0042 * s, -0.0004 * s, 0.0036 * s);
  thumb.rotation.set(0.75, 0, side * 0.52);
  hand.add(thumb);

  return hand;
}

/**
 * Sculpted bare human foot (anatomical heel, arch/instep & softly rounded forefoot).
 */
function createSculptedFoot(s, skinMat, side = 1) {
  const foot = new THREE.Group();
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.0062 * s, 7, 7), skinMat);
  heel.scale.set(0.86, 0.72, 1.05);
  heel.position.set(0, 0.0046 * s, -0.004 * s);
  foot.add(heel);

  const instep = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052 * s, 0.011 * s, 4, 7), skinMat);
  instep.rotation.x = Math.PI / 2;
  instep.scale.set(1.06, 1.0, 0.62);
  instep.position.set(side * 0.0005 * s, 0.004 * s, 0.004 * s);
  foot.add(instep);

  return foot;
}

/**
 * Anatomical standing pleated skirt / wrapped lungi geometry (contours hips, gentle stride pleats, NOT a stiff bell cone!).
 */
function createStandingLowerWrap(s, { isMale = false, isApronCoat = false } = {}) {
  let pts;
  if (isApronCoat) {
    // Tailored pink coat lower hem flaring softly over hips/knees
    pts = [
      new THREE.Vector2(0.032 * s, 0.0),
      new THREE.Vector2(0.03 * s, 0.032 * s),
      new THREE.Vector2(0.028 * s, 0.064 * s),
      new THREE.Vector2(0.023 * s, 0.088 * s),
    ];
  } else if (isMale) {
    // Authentic Bangladeshi straight-draped cotton lungi (natural tubular wrap with hip fullness)
    pts = [
      new THREE.Vector2(0.0275 * s, 0.0),
      new THREE.Vector2(0.0265 * s, 0.038 * s),
      new THREE.Vector2(0.028 * s, 0.078 * s),
      new THREE.Vector2(0.029 * s, 0.106 * s),
      new THREE.Vector2(0.0255 * s, 0.122 * s),
    ];
  } else {
    // Graceful Bangladeshi cotton saree lower drape (tapers at waist, fullness over hips, soft vertical pleats down to ankles!)
    pts = [
      new THREE.Vector2(0.033 * s, 0.0),
      new THREE.Vector2(0.0305 * s, 0.035 * s),
      new THREE.Vector2(0.0315 * s, 0.076 * s),
      new THREE.Vector2(0.032 * s, 0.105 * s),
      new THREE.Vector2(0.0235 * s, 0.126 * s),
    ];
  }

  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  const maxY = pts[pts.length - 1].y;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const tY = y / Math.max(0.001, maxY);

    // Realistic anatomical oval cross-section (wider across hips X, flatter front-to-back Z)
    x *= 1.06;
    z *= isMale ? 0.84 : 0.86;

    // Subtle leg/stride shaping (left/right thigh separation impression on front & back!)
    const strideIndent = (1 - Math.abs(Math.cos(ang))) * (1 - tY) * 0.08;
    z *= 1 - strideIndent;

    // Crisp authentic front center saree pleats (kuchi) or soft vertical lungi folds
    const frontFactor = z > 0 ? Math.pow(Math.max(0, Math.sin(ang)), 2.5) : 0.25;
    const pleatDepth = isApronCoat ? 0.025 : isMale ? 0.042 : 0.055 + frontFactor * 0.04;
    const foldCount = isMale ? 9 : 13;
    const foldMul = 1 + Math.sin(ang * foldCount + tY * 2.5) * pleatDepth * (1 - tY * 0.45);
    pos.setXYZ(i, x * foldMul, y, z * foldMul);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Anatomical contoured human torso (true ribcage, waist, bust/chest, sloped trapezius shoulders).
 * LatheGeometry UV: u=0 and u=1 is +Z (chest front), u=0.05..0.2 is +X (wearer's left chest!).
 */
function createSculptedTorsoGeometry(s, { isFemale = true, isApronCoat = false } = {}) {
  const pts = isApronCoat
    ? [
        new THREE.Vector2(0.0305 * s, -0.016 * s), // Tailored hip-flare of pink apron coat
        new THREE.Vector2(0.0255 * s, 0.004 * s),
        new THREE.Vector2(0.0245 * s, 0.026 * s),
        new THREE.Vector2(0.0278 * s, 0.052 * s),
        new THREE.Vector2(0.029 * s, 0.072 * s), // Natural shoulder shelf
        new THREE.Vector2(0.0205 * s, 0.083 * s), // Sloped trapezius
        new THREE.Vector2(0.0125 * s, 0.090 * s), // Neck collar root
      ]
    : isFemale
      ? [
          new THREE.Vector2(0.026 * s, -0.008 * s), // Pelvis/hip blend
          new THREE.Vector2(0.0205 * s, 0.016 * s), // Natural waist
          new THREE.Vector2(0.0245 * s, 0.036 * s), // Lower ribcage
          new THREE.Vector2(0.0275 * s, 0.055 * s), // Bust/chest contour
          new THREE.Vector2(0.028 * s, 0.072 * s), // Natural shoulder line
          new THREE.Vector2(0.019 * s, 0.083 * s), // Trapezius slope
          new THREE.Vector2(0.0115 * s, 0.089 * s), // Neck base
        ]
      : [
          new THREE.Vector2(0.0265 * s, -0.006 * s), // Waist/hip tuck
          new THREE.Vector2(0.026 * s, 0.022 * s), // Waist
          new THREE.Vector2(0.0295 * s, 0.052 * s), // Broad male ribcage/chest
          new THREE.Vector2(0.0335 * s, 0.075 * s), // Masculine shoulders
          new THREE.Vector2(0.0225 * s, 0.086 * s), // Trapezius slope
          new THREE.Vector2(0.0135 * s, 0.092 * s), // Collar root
        ];

  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    // Real human torso is oval (broader side-to-side X, slenderer front-to-back Z)
    x *= isFemale ? 1.12 : 1.16;
    z *= isFemale ? 0.74 : 0.76;

    // Natural chest/bust forward fullness on front (+Z) & slight lumbar hollow on lower back (-Z)
    if (z > 0 && y > 0.032 * s && y < 0.072 * s) {
      const chestCurve = Math.exp(-Math.pow((y - 0.053 * s) / (0.016 * s), 2));
      const bustPair = isFemale && !isApronCoat ? 0.85 + 0.3 * Math.exp(-Math.pow((Math.abs(x) - 0.012 * s) / (0.009 * s), 2)) : 1.0;
      z += (isFemale ? 0.0052 : 0.0036) * s * chestCurve * bustPair;
    }
    if (z < 0 && y > 0.008 * s && y < 0.044 * s) {
      const lumbar = Math.exp(-Math.pow((y - 0.024 * s) / (0.016 * s), 2));
      z += 0.0032 * s * lumbar;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom sculpted contoured seated saree lap hammock — hugs real folded thighs & knees (NO giant circular bell!).
 */
function createSeatedLapDrape(s, style = 'cross') {
  const segsU = 16;
  const segsV = 12;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = waist/hips, 1 = front shins/mat edge
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0..1 left-to-right across lap
      const sU = u * 2 - 1; // -1..+1

      let x, y, z;
      if (style === 'side') {
        // Flows gracefully from waist over stacked side-tucked thighs (+X/+Z) down to mat
        const spanW = THREE.MathUtils.lerp(0.029, 0.048, Math.sin(v * Math.PI * 0.72));
        x = sU * spanW * s + v * 0.018 * s;
        z = THREE.MathUtils.lerp(0.01, 0.052, v) * s - sU * sU * 0.012 * s;
        const arch = Math.cos(sU * Math.PI * 0.48) * 0.008 * s * (1 - v * 0.5);
        const pleat = Math.sin(u * Math.PI * 7 + v * 3) * 0.0018 * s;
        y = THREE.MathUtils.lerp(0.036, 0.006, Math.pow(v, 0.85)) * s + arch + pleat;
      } else {
        // Cross-legged lap hammock bridging smoothly between left & right knees and draping over crossed shins!
        const kneeSpread = THREE.MathUtils.lerp(0.028, 0.05, Math.sin(v * Math.PI * 0.75));
        x = sU * kneeSpread * s;
        z = THREE.MathUtils.lerp(0.012, 0.058, v) * s - Math.abs(sU) * 0.014 * s;
        // Soft natural gravity dip in the middle of the lap, rising gently over the two outer thighs!
        const thighRise = Math.pow(Math.abs(sU), 1.6) * 0.009 * s * (1 - v * 0.65);
        const lapDip = (1 - sU * sU) * 0.004 * s * Math.sin(v * Math.PI);
        const pleat = Math.sin(u * Math.PI * 9) * 0.0016 * s * v;
        y = THREE.MathUtils.lerp(0.034, 0.005, Math.pow(v, 0.92)) * s + thighRise - lapDip + pleat;
      }

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  const cols = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tailored pink apron coat seated lap skirt — covers hips & upper thighs organically while revealing dark salwar knees!
 */
function createSeatedApronSkirt(s) {
  const pts = [
    new THREE.Vector2(0.042 * s, 0.004 * s),
    new THREE.Vector2(0.039 * s, 0.018 * s),
    new THREE.Vector2(0.034 * s, 0.032 * s),
    new THREE.Vector2(0.028 * s, 0.044 * s),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const tLow = 1 - y / (0.044 * s);
    // Elongate gently forward over lap/upper thighs, narrower at sides so real knees emerge naturally!
    x *= 1.08;
    if (z > 0) z *= 1.15 + tLow * 0.25;
    else z *= 0.82;
    const wave = 1 + Math.sin(Math.atan2(z, x) * 6) * 0.025 * tLow;
    pos.setXYZ(i, x * wave, y, z * wave);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Body-hugging pleated Saree Anchol / Pallu draping cleanly from right waist across chest over left shoulder & down back.
 */
function createDrapedSareeAnchol(s, sareeMat) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022 * s, 0.005 * s, 0.015 * s),
    new THREE.Vector3(-0.005 * s, 0.032 * s, 0.0235 * s),
    new THREE.Vector3(0.012 * s, 0.058 * s, 0.022 * s),
    new THREE.Vector3(0.02 * s, 0.076 * s, 0.002 * s),
    new THREE.Vector3(0.018 * s, 0.065 * s, -0.0175 * s),
    new THREE.Vector3(0.014 * s, 0.014 * s, -0.0195 * s),
  ]);

  const segs = 18;
  const halfW = 0.0175 * s;
  const positions = [];
  const uvs = [];
  const indices = [];
  const frames = curve.computeFrenetFrames(segs, false);
  const pt = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    // Pleated narrower at shoulder pin, gently fuller across chest & back cascade
    const wMul = 1.0 - Math.exp(-Math.pow((t - 0.56) * 4.6, 2)) * 0.36;
    const hw = halfW * wMul;
    const bin = frames.binormals[i];
    const norm = frames.normals[i];
    for (let k = -2; k <= 2; k++) {
      const frac = k / 2;
      const off = frac * hw;
      // Subtle cloth curvature hugging the body surface instead of a flat ribbon!
      const hug = -frac * frac * 0.0032 * s;
      positions.push(
        pt.x + bin.x * off + norm.x * hug,
        pt.y + bin.y * off + norm.y * hug,
        pt.z + bin.z * off + norm.z * hug
      );
      uvs.push((frac + 1) * 0.5, t);
    }
  }
  const cols = 5;
  for (let i = 0; i < segs; i++) {
    const r = i * cols;
    const n = (i + 1) * cols;
    for (let c = 0; c < cols - 1; c++) {
      indices.push(r + c, n + c, r + c + 1, r + c + 1, n + c, n + c + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = sareeMat.clone();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Seamless anatomically blended arm: deltoid cap tucked cleanly into shoulder -> sleeve -> upper arm -> elbow -> forearm -> wrist bangles -> hand!
 */
function addArticulatedArm(parent, { pts, s, sleeveLen = 0.46, sleeveMat, skinMat, side = 1, hasBangles = false, isMale = false }) {
  const vecs = pts.map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const p0 = vecs[0];
  const p1 = vecs[1];
  const p2 = vecs[vecs.length - 1];

  // Smooth anatomical deltoid fillet blending shoulder into torso (no separate protruding ball!)
  const sh = new THREE.Mesh(new THREE.SphereGeometry((isMale ? 0.0094 : 0.0082) * s, 9, 8), sleeveMat);
  sh.scale.set(0.92, 1.02, 0.9);
  sh.position.copy(p0);
  parent.add(sh);

  // Continuous anatomically tapered bare arm along the exact CatmullRom path
  const rUpper = (isMale ? 0.0086 : 0.0074) * s;
  const rWrist = (isMale ? 0.0052 : 0.0045) * s;
  parent.add(createTaperedBranch(vecs, rUpper, rWrist, 8, 12, skinMat, { flareAmt: 0, gnarlAmp: 0 }));

  // Tailored sleeve sampled along the EXACT SAME CatmullRom curve (t = 0 .. sleeveLen * 0.5) so it NEVER diverges!
  const tEnd = Math.min(0.48, sleeveLen * 0.52);
  const sleevePts = [
    curve.getPoint(0),
    curve.getPoint(tEnd * 0.35),
    curve.getPoint(tEnd * 0.7),
    curve.getPoint(tEnd),
  ];
  parent.add(
    createTaperedBranch(sleevePts, rUpper * 1.24, rUpper * 1.14, 9, 7, sleeveMat, {
      flareAmt: 0,
      gnarlAmp: 0,
    })
  );

  // Subtle elbow blend & forearm orientation
  const dir = new THREE.Vector3().subVectors(p2, p1).normalize();

  // Delicate Bangladeshi gold/glass wrist bangles (churi) for village women
  if (hasBangles) {
    const bangleMat = getStandardMat(0xd4a438, 0.28, 0.78);
    const wristPos = p2.clone().addScaledVector(dir, -0.0068 * s);
    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.0052 * s, 0.0012 * s, 6, 12), bangleMat);
    bangle.position.copy(wristPos);
    bangle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    parent.add(bangle);
  }

  const hand = createSculptedHand(s, skinMat, side);
  hand.position.copy(p2);
  hand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  parent.add(hand);
}

/**
 * Helper to build a realistic woven bamboo harvest basket with optional produce inside.
 */
function createHeldHarvestBasket(s, withGreens = true) {
  const g = new THREE.Group();
  const basketMat = getStandardMat(0xa07b48, 0.9, 0.0);
  const rimMat = getStandardMat(0x7c5b2f, 0.88, 0.0);

  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.018 * s, 0),
    new THREE.Vector2(0.028 * s, 0.012 * s),
    new THREE.Vector2(0.032 * s, 0.022 * s),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), basketMat);
  g.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.032 * s, 0.0024 * s, 6, 14), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.022 * s;
  g.add(rim);

  if (withGreens) {
    const vegMat1 = getStandardMat(0x2f6822, 0.82, 0.0);
    const vegMat2 = getStandardMat(0x8c2432, 0.82, 0.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const clump = new THREE.Mesh(new THREE.SphereGeometry(0.009 * s, 6, 6), i % 3 === 0 ? vegMat2 : vegMat1);
      clump.scale.set(1.2, 0.72, 1.0);
      clump.position.set(Math.cos(a) * 0.012 * s, 0.022 * s, Math.sin(a) * 0.012 * s);
      g.add(clump);
    }
  } else {
    // Rich dark vermicompost fill for Kecho Sar farmer
    const comp = new THREE.Mesh(new THREE.SphereGeometry(0.026 * s, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), getStandardMat(0x2b1d12, 0.96, 0.0));
    comp.scale.set(1.0, 0.35, 1.0);
    comp.position.y = 0.018 * s;
    g.add(comp);
  }
  return g;
}

export function createHumanFigure({
  role = 'woman', // 'woman' | 'ngo_woman' | 'man'
  pose = 'standing', // 'standing' | 'working' | 'pointing' | 'seated'
  seatedStyle = 'cross', // 'cross' | 'side'
  armPose = 'listening', // 'listening' | 'presenting' | 'inspecting' | 'reaching' | 'mother'
  height = 0.27,
  primaryColor = 0x9b2c36,
  accentColor = 0xc9962c,
  skinColor = 0x9b6b49,
  motifStyle = 'jamdani',
  hasBindi = true,
  hasGhomta = false,
  headTurn = 0,
  headTilt = 0,
  torsoLean = 0,
  prop = null,
  propTex = null,
  propRect = null,
  fabricNormal = null,
  pinkApronTex = null,
}) {
  const fig = new THREE.Group();
  const s = height / 0.27;

  const skinHex = '#' + new THREE.Color(skinColor).getHexString();
  const priHex = '#' + new THREE.Color(primaryColor).getHexString();
  const accHex = '#' + new THREE.Color(accentColor).getHexString();

  const skinMat = createSkinMat(skinColor);
  const hairMat = getStandardMat(0x16120f, 0.76, 0.04);

  const sareeMat =
    role === 'woman'
      ? createCottonMat({
          map: createPatternedSareeTexture(priHex, accHex, motifStyle),
          fabricNormal,
          normalStrength: 0.5,
          roughness: 0.86,
        })
      : createCottonMat({ color: primaryColor, fabricNormal, normalStrength: 0.45, roughness: 0.88 });

  const accentMat = createCottonMat({ color: accentColor, fabricNormal, normalStrength: 0.45, roughness: 0.88 });

  // Exact Pastel Rose-Pink Collared 3-Button iDE Apron Material (ref-09!)
  const pinkApronMat = createCottonMat({
    map: pinkApronTex || null,
    color: pinkApronTex ? 0xffffff : 0xe49aa2,
    fabricNormal,
    normalStrength: 0.14,
    roughness: 0.8,
  });
  const pinkPlainMat = createCottonMat({
    color: 0xe49aa2,
    fabricNormal,
    normalStrength: 0.14,
    roughness: 0.8,
  });

  const blouseColor = new THREE.Color(accentColor).lerp(new THREE.Color(primaryColor), 0.45);
  const blouseMat = createCottonMat({ color: blouseColor, fabricNormal, normalStrength: 0.46, roughness: 0.86 });
  const sandalMat = getStandardMat(0x2b2017, 0.88, 0.0);
  const hasBangles = role === 'woman';
  const isMale = role === 'man';

  const body = new THREE.Group();
  fig.add(body);

  if (pose === 'seated') {
    const isNgo = role === 'ngo_woman';
    const legMat = isNgo
      ? createCottonMat({ color: 0x2a3038, fabricNormal, normalStrength: 0.4, roughness: 0.9 })
      : isMale
        ? createCottonMat({ map: getLungiTexture(priHex), fabricNormal, normalStrength: 0.45, roughness: 0.9 })
        : sareeMat;

    // 1. REALISTIC ANATOMICAL SEATED PELVIS, THIGHS, KNEES, FOLDED SHINS & BARE FEET
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.031 * s, 14, 10), isNgo ? pinkPlainMat : legMat);
    pelvis.scale.set(1.12, 0.62, 0.92);
    pelvis.position.set(0, 0.019 * s, -0.002 * s);
    body.add(pelvis);

    if (seatedStyle === 'side' && role === 'woman') {
      // Graceful Bengali side-seated posture: both thighs tucked organically toward +X/+Z
      // Lower thigh & folded shin resting on mat
      const lowerThigh = createTaperedBranch(
        [
          [0.014 * s, 0.016 * s, 0.004 * s],
          [0.044 * s, 0.015 * s, 0.032 * s],
          [0.056 * s, 0.013 * s, 0.022 * s],
        ],
        0.017 * s,
        0.0135 * s,
        9,
        7,
        sareeMat,
        { flareAmt: 0 }
      );
      const lowerShin = createTaperedBranch(
        [
          [0.055 * s, 0.013 * s, 0.022 * s],
          [0.048 * s, 0.011 * s, -0.016 * s],
        ],
        0.0125 * s,
        0.0085 * s,
        8,
        5,
        sareeMat,
        { flareAmt: 0 }
      );
      // Upper thigh & shin resting softly above lower leg
      const upperThigh = createTaperedBranch(
        [
          [-0.016 * s, 0.023 * s, 0.006 * s],
          [0.026 * s, 0.024 * s, 0.044 * s],
          [0.048 * s, 0.018 * s, 0.036 * s],
        ],
        0.0175 * s,
        0.0135 * s,
        9,
        8,
        sareeMat,
        { flareAmt: 0 }
      );
      const upperShin = createTaperedBranch(
        [
          [0.048 * s, 0.018 * s, 0.036 * s],
          [0.056 * s, 0.011 * s, 0.004 * s],
        ],
        0.0125 * s,
        0.008 * s,
        8,
        5,
        sareeMat,
        { flareAmt: 0 }
      );
      body.add(lowerThigh, lowerShin, upperThigh, upperShin);

      // Draped contoured saree lap fabric flowing smoothly over the side-tucked thighs
      const drapeMat = sareeMat.clone();
      drapeMat.side = THREE.DoubleSide;
      const sideDrape = new THREE.Mesh(createSeatedLapDrape(s, 'side'), drapeMat);
      body.add(sideDrape);

      // Realistic sculpted bare foot peeking neatly near tucked ankle
      const foot = createSculptedFoot(s, skinMat, 1);
      foot.position.set(0.052 * s, 0.001 * s, -0.016 * s);
      foot.rotation.y = Math.PI * 0.85;
      body.add(foot);
    } else {
      // Authentic Cross-Legged (Babu hoye bosha): ONE smooth continuous anatomical leg curve (hip -> thigh -> bent knee -> folded shin -> ankle, ZERO separate knee balls!)
      for (const side of [-1, 1]) {
        const frontOffset = side === 1 ? 0.005 * s : -0.003 * s;
        const anklePos = [-side * 0.014 * s, 0.01 * s, 0.045 * s + frontOffset];

        const leg = createTaperedBranch(
          [
            [side * 0.018 * s, 0.02 * s, 0.004 * s],
            [side * 0.038 * s, 0.019 * s, 0.024 * s],
            [side * 0.047 * s, 0.018 * s, 0.039 * s + frontOffset * 0.4],
            [side * 0.02 * s, 0.013 * s, 0.048 * s + frontOffset],
            anklePos,
          ],
          0.0172 * s,
          0.0082 * s,
          10,
          14,
          legMat,
          { flareAmt: 0, gnarlAmp: 0 }
        );
        body.add(leg);

        // Sculpted bare foot tucked cleanly beneath the opposite knee/thigh
        const foot = createSculptedFoot(s, skinMat, side);
        foot.position.set(anklePos[0] - side * 0.006 * s, 0.001 * s, anklePos[2] - 0.004 * s);
        foot.rotation.y = side * -1.05;
        body.add(foot);
      }

      if (isNgo) {
        // Tailored rose-pink apron coat flaring cleanly over hips & upper thighs (revealing dark salwar knees!)
        const apronLap = new THREE.Mesh(createSeatedApronSkirt(s), pinkPlainMat);
        body.add(apronLap);
      } else {
        // Natural draped saree/lungi hammock bridging between the knees (ZERO stiff cupcake cone!)
        const drapeMat = legMat.clone();
        drapeMat.side = THREE.DoubleSide;
        const lapDrape = new THREE.Mesh(createSeatedLapDrape(s, 'cross'), drapeMat);
        body.add(lapDrape);
      }
    }

    // 2. Sculpted Anatomical Upper Torso Group
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.032 * s, 0);
    torsoGroup.rotation.x = torsoLean;
    body.add(torsoGroup);

    const torsoMat = isNgo ? pinkApronMat : isMale ? accentMat : blouseMat;
    const torso = new THREE.Mesh(
      createSculptedTorsoGeometry(s, { isFemale: !isMale, isApronCoat: isNgo }),
      torsoMat
    );
    torsoGroup.add(torso);

    if (role === 'woman') {
      torsoGroup.add(createDrapedSareeAnchol(s, sareeMat));
    } else if (isNgo) {
      // Exact Mandarin/Stand Collar & V-neck from ref-09-ngo-pink-apron.jpg
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0138 * s, 0.0156 * s, 0.014 * s, 14, 1, true, Math.PI * 0.16, Math.PI * 1.68),
        new THREE.MeshStandardMaterial({ color: 0xe69ea6, roughness: 0.84, side: THREE.DoubleSide })
      );
      collar.position.set(0, 0.091 * s, -0.001 * s);
      torsoGroup.add(collar);

      // Cream salwar kameez collar peeking softly inside the pink apron's V-opening
      const innerNeck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0112 * s, 0.0132 * s, 0.014 * s, 10),
        new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88 })
      );
      innerNeck.position.set(0, 0.085 * s, 0.002 * s);
      torsoGroup.add(innerNeck);
    }

    // 3. Natural Neck & Anatomical Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0072 * s, 0.009 * s, 0.018 * s, 10), skinMat);
    neck.position.set(0, 0.094 * s, -0.001 * s);
    torsoGroup.add(neck);

    const head = createSculptedHead({
      s,
      role,
      skinHex,
      hairMat,
      hasBindi,
      hasGhomta,
      ghomtaMat: sareeMat,
    });
    head.position.set(0, 0.116 * s, 0.001 * s);
    head.rotation.y = headTurn;
    head.rotation.x = headTilt;
    torsoGroup.add(head);

    // 4. Expressive Seamless Articulated Arms & Hand-Anchored Props
    const sleeveMat = isNgo ? pinkPlainMat : isMale ? accentMat : blouseMat;
    const shX = (isMale ? 0.032 : 0.027) * s;
    const shY = 0.072 * s;

    if (armPose === 'presenting') {
      // Seated NGO worker holding a product packet cleanly in her right hand & gesturing warmly with her left
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.041 * s, 0.046 * s, 0.022 * s],
          [-0.024 * s, 0.056 * s, 0.054 * s],
        ],
        s,
        sleeveLen: 0.62,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.042 * s, 0.048 * s, 0.024 * s],
          [0.032 * s, 0.058 * s, 0.058 * s],
        ],
        s,
        sleeveLen: 0.62,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
      });
      const heldGeo = new THREE.BoxGeometry(0.022 * s, 0.028 * s, 0.007 * s);
      if (propRect) remapBoxFrontUVs(heldGeo, propRect);
      const heldMat = new THREE.MeshStandardMaterial({
        map: propTex || null,
        color: propTex ? 0xffffff : 0xf7d41e,
        roughness: 0.5,
      });
      const heldPkt = new THREE.Mesh(heldGeo, heldMat);
      heldPkt.position.set(-0.023 * s, 0.062 * s, 0.061 * s);
      heldPkt.rotation.set(-0.18, 0.22, 0.1);
      torsoGroup.add(heldPkt);
    } else if (armPose === 'inspecting') {
      // Village member leaning slightly forward holding a product/seed pouch neatly with both hands!
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.038 * s, 0.043 * s, 0.024 * s],
          [-0.013 * s, 0.043 * s, 0.054 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.038 * s, 0.043 * s, 0.024 * s],
          [0.013 * s, 0.043 * s, 0.054 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
      });
      const pktGeo = new THREE.BoxGeometry(0.022 * s, 0.028 * s, 0.005 * s);
      if (propRect) remapBoxFrontUVs(pktGeo, propRect);
      const inspectMat = new THREE.MeshStandardMaterial({
        map: propTex || null,
        color: propTex ? 0xffffff : 0xe67817,
        roughness: 0.5,
      });
      const pkt = new THREE.Mesh(pktGeo, inspectMat);
      pkt.position.set(0, 0.047 * s, 0.059 * s);
      pkt.rotation.x = -0.46;
      torsoGroup.add(pkt);
    } else if (armPose === 'reaching') {
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.037 * s, 0.046 * s, 0.032 * s],
          [0.02 * s, 0.026 * s, 0.068 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.038 * s, 0.038 * s, 0.014 * s],
          [-0.025 * s, 0.012 * s, 0.038 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
      });
    } else if (armPose === 'mother') {
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.044 * s, 0.042 * s, 0.014 * s],
          [0.05 * s, 0.02 * s, 0.03 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.036 * s, 0.038 * s, 0.014 * s],
          [-0.018 * s, 0.015 * s, 0.038 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
      });
    } else {
      // Natural attentive listening pose with hands resting gracefully on lap/knees
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.038 * s, 0.038 * s, 0.014 * s],
          [0.022 * s, 0.012 * s, 0.038 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.037 * s, 0.038 * s, 0.015 * s],
          [-0.016 * s, 0.014 * s, 0.04 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
      });
    }
  } else {
    // =========================================================================
    // STANDING / WORKING FIGURINE (Left Gardening & Middle Homestead!)
    // =========================================================================
    const isNgo = role === 'ngo_woman';
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.128 * s, 0);
    torsoGroup.rotation.x = pose === 'working' ? 0.14 + torsoLean : torsoLean;
    body.add(torsoGroup);

    if (role === 'woman') {
      const skirt = new THREE.Mesh(createStandingLowerWrap(s, { isMale: false }), sareeMat);
      skirt.position.y = 0.008 * s;
      body.add(skirt);
    } else if (isNgo) {
      const salwarMat = createCottonMat({ color: 0x2a3038, fabricNormal, roughness: 0.9 });
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * s, 0.0082 * s, 0.108 * s, 9), salwarMat);
        leg.position.set(side * 0.0135 * s, 0.056 * s, side * 0.003 * s);
        body.add(leg);
      }
      const coatSkirt = new THREE.Mesh(createStandingLowerWrap(s, { isApronCoat: true }), pinkPlainMat);
      coatSkirt.position.y = 0.054 * s;
      body.add(coatSkirt);
    } else {
      // Realistic straight-draped checked Bangladeshi cotton lungi + waist fold band
      const lungiMat = createCottonMat({
        map: getLungiTexture(priHex),
        fabricNormal,
        normalStrength: 0.45,
        roughness: 0.9,
      });
      const lungi = new THREE.Mesh(createStandingLowerWrap(s, { isMale: true }), lungiMat);
      lungi.position.y = 0.016 * s;
      body.add(lungi);

      // Authentic folded lungi waist tuck band
      const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.0255 * s, 0.0044 * s, 6, 16), lungiMat);
      waistBand.rotation.x = Math.PI / 2;
      waistBand.scale.set(1.06, 0.84, 1.0);
      waistBand.position.y = 0.132 * s;
      body.add(waistBand);
    }

    // Realistic lower shins, ankles, sculpted feet & village choti sandals (subtle natural stance!)
    for (const side of [-1, 1]) {
      const zStep = side === 1 ? 0.005 * s : -0.004 * s;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.0068 * s, 0.0054 * s, 0.024 * s, 8), skinMat);
      shin.position.set(side * 0.0135 * s, 0.016 * s, zStep);
      body.add(shin);

      const foot = createSculptedFoot(s, skinMat, side);
      foot.position.set(side * 0.0135 * s, 0.003 * s, zStep + 0.003 * s);
      body.add(foot);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.0125 * s, 0.0036 * s, 0.026 * s), sandalMat);
      sole.position.set(side * 0.0135 * s, 0.0018 * s, zStep + 0.005 * s);
      body.add(sole);
    }

    const upperMat = isNgo ? pinkApronMat : isMale ? accentMat : blouseMat;
    const chest = new THREE.Mesh(
      createSculptedTorsoGeometry(s, { isFemale: !isMale, isApronCoat: isNgo }),
      upperMat
    );
    torsoGroup.add(chest);

    if (role === 'woman') {
      torsoGroup.add(createDrapedSareeAnchol(s, sareeMat));
    } else if (isMale) {
      // Crisp shirt collar & subtle front placket on village man's cotton shirt
      const shirtCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0145 * s, 0.016 * s, 0.012 * s, 12, 1, true, Math.PI * 0.18, Math.PI * 1.64),
        accentMat
      );
      shirtCollar.position.set(0, 0.091 * s, -0.001 * s);
      torsoGroup.add(shirtCollar);
    } else if (isNgo) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0138 * s, 0.0156 * s, 0.014 * s, 14, 1, true, Math.PI * 0.16, Math.PI * 1.68),
        new THREE.MeshStandardMaterial({ color: 0xe69ea6, roughness: 0.84, side: THREE.DoubleSide })
      );
      collar.position.set(0, 0.091 * s, -0.001 * s);
      torsoGroup.add(collar);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0072 * s, 0.009 * s, 0.018 * s, 10), skinMat);
    neck.position.set(0, 0.094 * s, -0.001 * s);
    torsoGroup.add(neck);

    const head = createSculptedHead({
      s,
      role,
      skinHex,
      hairMat,
      hasBindi,
      hasGhomta,
      ghomtaMat: sareeMat,
    });
    head.position.set(0, 0.116 * s, 0.001 * s);
    head.rotation.y = headTurn;
    head.rotation.x = headTilt;
    torsoGroup.add(head);

    const sleeveMat = isNgo ? pinkPlainMat : isMale ? accentMat : blouseMat;
    const shX = (isMale ? 0.032 : 0.027) * s;
    const shY = 0.072 * s;

    if (pose === 'working' && prop === 'watering_can') {
      // Right hand holds watering can handle forward; left arm balances naturally
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.036 * s, 0.044 * s, 0.022 * s],
          [0.028 * s, 0.03 * s, 0.056 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
        isMale,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.035 * s, 0.042 * s, 0.01 * s],
          [-0.028 * s, 0.016 * s, 0.024 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
        isMale,
      });

      // Hand-anchored green metal watering can (handle directly inside right hand!)
      const canMat = getStandardMat(0x2f6840, 0.46, 0.28);
      const canGroup = new THREE.Group();
      canGroup.position.set(0.028 * s, 0.018 * s, 0.068 * s);
      canGroup.rotation.x = 0.42;
      const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * s, 0.018 * s, 0.028 * s, 12), canMat);
      canGroup.add(canBody);
      const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.013 * s, 0.0022 * s, 6, 12, Math.PI), canMat);
      canHandle.position.set(0, 0.012 * s, -0.004 * s);
      canHandle.rotation.y = Math.PI / 2;
      canGroup.add(canHandle);
      canGroup.add(createStrut([0, -0.006 * s, 0.014 * s], [0, 0.012 * s, 0.048 * s], 0.003 * s, canMat, 6));
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.0068 * s, 0.0035 * s, 0.0055 * s, 8), canMat);
      rose.rotation.x = Math.PI / 2;
      rose.position.set(0, 0.014 * s, 0.051 * s);
      canGroup.add(rose);
      torsoGroup.add(canGroup);
    } else if (prop === 'basket' && pose === 'working') {
      // Both hands cradling the woven bamboo basket firmly in front (ZERO floating basket!)
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.04 * s, 0.042 * s, 0.02 * s],
          [0.029 * s, 0.032 * s, 0.048 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
        isMale,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.04 * s, 0.042 * s, 0.02 * s],
          [-0.029 * s, 0.032 * s, 0.048 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
        isMale,
      });
      const basket = createHeldHarvestBasket(s, !isMale);
      basket.position.set(0, 0.02 * s, 0.052 * s);
      torsoGroup.add(basket);
    } else if (prop === 'basket') {
      // Standing woman cradling harvest basket naturally on her left hip!
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.035 * s, 0.04 * s, 0.008 * s],
          [0.03 * s, 0.012 * s, 0.018 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
        isMale,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.044 * s, 0.042 * s, 0.012 * s],
          [-0.034 * s, 0.028 * s, 0.038 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
        isMale,
      });
      const basket = createHeldHarvestBasket(s, true);
      basket.position.set(-0.036 * s, 0.016 * s, 0.022 * s);
      basket.rotation.z = 0.14;
      torsoGroup.add(basket);
    } else if (pose === 'working') {
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.038 * s, 0.042 * s, 0.022 * s],
          [0.028 * s, 0.028 * s, 0.052 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
        isMale,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.038 * s, 0.042 * s, 0.018 * s],
          [-0.026 * s, 0.03 * s, 0.046 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
        isMale,
      });
    } else {
      addArticulatedArm(torsoGroup, {
        pts: [
          [shX, shY, 0],
          [0.035 * s, 0.042 * s, 0.008 * s],
          [0.028 * s, 0.014 * s, 0.02 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: 1,
        isMale,
      });
      addArticulatedArm(torsoGroup, {
        pts: [
          [-shX, shY, 0],
          [-0.035 * s, 0.042 * s, 0.008 * s],
          [-0.028 * s, 0.014 * s, 0.018 * s],
        ],
        s,
        sleeveMat,
        skinMat,
        hasBangles,
        side: -1,
        isMale,
      });
    }
  }

  return setShadows(fig, true, true);
}

/**
 * Remaps the +Z / -Z / +Y face UVs of a BoxGeometry onto an atlas sub-rectangle.
 */
function remapBoxFrontUVs(geo, rect) {
  const uv = geo.attributes.uv;
  const uSpan = rect.u1 - rect.u0;
  const vSpan = rect.v1 - rect.v0;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, rect.u0 + uv.getX(i) * uSpan, rect.v0 + uv.getY(i) * vSpan);
  }
  uv.needsUpdate = true;
}

/**
 * LIFELIKE BANGLADESHI VILLAGE CHILD FIGURINE (Seated next to mother OR standing/playing!)
 * True child proportions (~5.5 heads tall, natural folded legs, soft frock or t-shirt & shorts).
 */
export function createChildFigure({
  gender = 'girl', // 'girl' | 'boy'
  pose = 'seated', // 'seated' | 'standing'
  height = 0.155,
  topColor = 0xe0607e,
  bottomColor = 0x2b4d78,
  skinColor = 0x9e6e4e,
  headTurn = 0,
  fabricNormal = null,
}) {
  const child = new THREE.Group();
  const s = height / 0.16;
  const skinHex = '#' + new THREE.Color(skinColor).getHexString();

  const skinMat = createSkinMat(skinColor);
  const hairMat = getStandardMat(0x16120f, 0.78, 0.04);
  const topMat = createCottonMat({ color: topColor, fabricNormal, normalStrength: 0.4, roughness: 0.85 });
  const botMat = createCottonMat({ color: bottomColor, fabricNormal, normalStrength: 0.4, roughness: 0.88 });

  if (pose === 'seated') {
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.02 * s, 10, 8), gender === 'girl' ? topMat : botMat);
    hip.scale.set(1.08, 0.65, 0.95);
    hip.position.set(0, 0.013 * s, 0);
    child.add(hip);

    // Natural folded seated child thighs, knees, shins & tiny bare feet
    for (const side of [-1, 1]) {
      const fOff = side === 1 ? 0.003 * s : -0.002 * s;
      const knee = [side * 0.028 * s, 0.013 * s, 0.023 * s];
      const ankle = [-side * 0.008 * s, 0.008 * s, 0.029 * s + fOff];
      child.add(
        createTaperedBranch(
          [[side * 0.011 * s, 0.014 * s, 0.003 * s], knee],
          0.0105 * s,
          0.0085 * s,
          8,
          5,
          gender === 'girl' ? topMat : botMat,
          { flareAmt: 0 }
        ),
        createTaperedBranch(
          [knee, ankle],
          0.008 * s,
          0.0056 * s,
          7,
          5,
          skinMat,
          { flareAmt: 0 }
        )
      );
      const foot = createSculptedFoot(s * 0.62, skinMat, side);
      foot.position.set(ankle[0] - side * 0.003 * s, 0.001 * s, ankle[2] - 0.002 * s);
      foot.rotation.y = side * -1.0;
      child.add(foot);
    }

    if (gender === 'girl') {
      const frockLap = new THREE.Mesh(createSeatedLapDrape(s * 0.58, 'cross'), topMat);
      frockLap.position.y = 0.004 * s;
      child.add(frockLap);
    }

    const torso = new THREE.Mesh(
      createSculptedTorsoGeometry(s * 0.62, { isFemale: gender === 'girl' }),
      topMat
    );
    torso.position.y = 0.022 * s;
    child.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.005 * s, 0.006 * s, 0.011 * s, 8), skinMat);
    neck.position.y = 0.078 * s;
    child.add(neck);

    const head = createSculptedHead({
      s: s * 0.72,
      role: gender,
      skinHex,
      hairMat,
      isChild: true,
    });
    head.position.y = 0.098 * s;
    head.rotation.y = headTurn;
    child.add(head);

    addArticulatedArm(child, {
      pts: [
        [0.018 * s, 0.068 * s, 0],
        [0.026 * s, 0.048 * s, 0.012 * s],
        [0.016 * s, 0.032 * s, 0.028 * s],
      ],
      s: s * 0.65,
      sleeveMat: topMat,
      skinMat,
      side: 1,
    });
    addArticulatedArm(child, {
      pts: [
        [-0.018 * s, 0.068 * s, 0],
        [-0.026 * s, 0.048 * s, 0.012 * s],
        [-0.015 * s, 0.033 * s, 0.028 * s],
      ],
      s: s * 0.65,
      sleeveMat: topMat,
      skinMat,
      side: -1,
    });
  } else {
    // Standing / Playing village child with natural stride!
    for (const side of [-1, 1]) {
      const zOff = side === 1 ? 0.006 * s : -0.005 * s;
      child.add(
        createTaperedBranch(
          [
            [side * 0.01 * s, 0.056 * s, 0],
            [side * 0.01 * s, 0.03 * s, zOff * 0.6],
            [side * 0.01 * s, 0.005 * s, zOff],
          ],
          0.0072 * s,
          0.005 * s,
          8,
          6,
          skinMat,
          { flareAmt: 0 }
        )
      );
      const foot = createSculptedFoot(s * 0.62, skinMat, side);
      foot.position.set(side * 0.01 * s, 0.0, zOff + 0.002 * s);
      child.add(foot);
    }

    if (gender === 'girl') {
      const frock = new THREE.Mesh(createStandingLowerWrap(s * 0.56, { isMale: false }), topMat);
      frock.position.y = 0.032 * s;
      child.add(frock);
    } else {
      const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.017 * s, 0.0185 * s, 0.028 * s, 12), botMat);
      shorts.scale.set(1.08, 1.0, 0.84);
      shorts.position.y = 0.056 * s;
      child.add(shorts);
    }

    const torso = new THREE.Mesh(
      createSculptedTorsoGeometry(s * 0.62, { isFemale: gender === 'girl' }),
      topMat
    );
    torso.position.y = 0.068 * s;
    child.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.005 * s, 0.006 * s, 0.011 * s, 8), skinMat);
    neck.position.y = 0.123 * s;
    child.add(neck);

    const head = createSculptedHead({
      s: s * 0.72,
      role: gender,
      skinHex,
      hairMat,
      isChild: true,
    });
    head.position.y = 0.142 * s;
    head.rotation.y = headTurn;
    child.add(head);

    addArticulatedArm(child, {
      pts: [
        [0.018 * s, 0.112 * s, 0],
        [0.027 * s, 0.094 * s, 0.01 * s],
        [0.023 * s, 0.08 * s, 0.024 * s],
      ],
      s: s * 0.64,
      sleeveMat: topMat,
      skinMat,
      side: 1,
    });
    addArticulatedArm(child, {
      pts: [
        [-0.018 * s, 0.112 * s, 0],
        [-0.026 * s, 0.092 * s, -0.005 * s],
        [-0.02 * s, 0.074 * s, 0.005 * s],
      ],
      s: s * 0.64,
      sleeveMat: topMat,
      skinMat,
      side: -1,
    });
  }

  return setShadows(child, true, true);
}
