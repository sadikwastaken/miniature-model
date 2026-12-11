import * as THREE from 'three';
import { seededRandom } from '../../textures/noise.js';
import { getStandardMat } from '../../core/geometryPool.js';
import { createTaperedBranch } from './shared.js';

// =========================================================================
// 5. FIBROUS GOLDEN PADDY HAYSTACK (Khorer Gada — Exact ref-01, ref-06, ref-08!)
//    Organic bell dome + 140+ fine slender cascading straw strands & loose skirt wisps!
// =========================================================================
export function createFibrousHaystack({ radius = 0.11, height = 0.14, seed = 606, mats }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();

  const pts = [];
  const segs = 11;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * height;
    const r = radius * Math.pow(Math.cos(t * Math.PI * 0.49), 0.7) * (1 + Math.sin(t * 10) * 0.04);
    pts.push(new THREE.Vector2(Math.max(0.004, r), y));
  }
  const coreGeo = new THREE.LatheGeometry(pts, 22);
  const pos = coreGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const bump = 1 + Math.sin(ang * 6 + vy * 38) * 0.055 + Math.cos(ang * 4 - vy * 26) * 0.045;
    pos.setXYZ(i, vx * bump, vy, vz * bump);
  }
  coreGeo.computeVertexNormals();

  const core = new THREE.Mesh(coreGeo, mats.straw);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // 140 fine hair-like golden straw strands cascading down dome & spilling across sandy earth (ref-06 & ref-08!)
  const strandCount = 140;
  const strandGeo = new THREE.ConeGeometry(radius * 0.022, height * 0.42, 3);
  const strandInst = new THREE.InstancedMesh(strandGeo, mats.straw, strandCount);
  strandInst.castShadow = true;
  strandInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < strandCount; i++) {
    const a = (i / strandCount) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const isSkirt = i < 42;
    if (isSkirt) {
      // Loose splayed golden straw fibers spilling flat onto the sandy ground around the base!
      const rBase = radius * (0.92 + rand() * 0.28);
      dummy.position.set(Math.cos(a) * rBase, 0.005 + rand() * 0.006, Math.sin(a) * rBase);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.y = -a + Math.PI / 2 + (rand() - 0.5) * 0.45;
      dummy.rotation.x = Math.PI * 0.5 + (rand() - 0.5) * 0.16;
      const sc = 0.75 + rand() * 0.8;
      dummy.scale.set(sc * 0.9, sc * 0.95, sc * 0.45);
    } else {
      const tier = (i - 42) % 4;
      const yFrac = 0.12 + tier * 0.21 + rand() * 0.12;
      const rAtY = radius * Math.pow(Math.cos(yFrac * Math.PI * 0.49), 0.7);
      const py = yFrac * height;
      dummy.position.set(Math.cos(a) * rAtY * 0.98, py, Math.sin(a) * rAtY * 0.98);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.y = -a + Math.PI / 2 + (rand() - 0.5) * 0.35;
      dummy.rotation.x = Math.PI - (0.28 + tier * 0.14 + rand() * 0.24);
      const sc = 0.7 + rand() * 0.7;
      dummy.scale.set(sc * 0.85, sc * 1.05, sc * 0.45);
    }
    dummy.updateMatrix();
    strandInst.setMatrixAt(i, dummy.matrix);

    const shade = 0.84 + rand() * 0.34;
    col.setRGB(shade * 1.04, shade * 0.98, shade * 0.76);
    strandInst.setColorAt(i, col);
  }
  strandInst.instanceMatrix.needsUpdate = true;
  if (strandInst.instanceColor) strandInst.instanceColor.needsUpdate = true;
  g.add(strandInst);

  return g;
}

// =========================================================================
// 6. DENSE VELVETY 3D STATIC-GRASS FLOCK SCATTERER (ref-01 & ref-07 borders!)
// =========================================================================
export function createGrassTuftScatter({ positions, scale = 0.032, mats, seed = 707 }) {
  if (!positions.length) return new THREE.Group();
  const rand = seededRandom(seed);
  // 3-plane star rosette at 60-degree intervals — looks dense & velvety from every angle!
  const half = 0.5;
  const posArr = [];
  const uvArr = [];
  const idxArr = [];
  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * Math.PI;
    const cx = Math.cos(a) * half;
    const cz = Math.sin(a) * half;
    const base = p * 4;
    posArr.push(-cx, 0, -cz,  cx, 0, cz,  cx, 1, cz,  -cx, 1, -cz);
    uvArr.push(0, 0,  1, 0,  1, 1,  0, 1);
    idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.computeVertexNormals();

  // Triple the density locally around each requested spot to create lush continuous static-grass flock!
  const total = positions.length * 2;
  const inst = new THREE.InstancedMesh(geo, mats.grassTuft, total);
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let idx = 0;
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z, sMul = 1] = positions[i];
    for (let dup = 0; dup < 2; dup++) {
      const jx = dup === 0 ? 0 : (rand() - 0.5) * scale * 1.4;
      const jz = dup === 0 ? 0 : (rand() - 0.5) * scale * 1.4;
      const sc = scale * sMul * (0.7 + rand() * 0.48);
      dummy.position.set(x + jx, y, z + jz);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      // Low dense velvety diorama static grass height
      dummy.scale.set(sc * 1.4, sc * (0.38 + rand() * 0.28), sc * 1.4);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      const shade = 0.78 + rand() * 0.34;
      col.setRGB(shade * 0.94, shade * 1.04, shade * 0.78);
      inst.setColorAt(idx, col);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}

// =========================================================================
// 7. LUSH REALISTIC MULTI-LEAF VEGETABLE CROPS (Properly Scaled & Bushy!)
// =========================================================================
function createCurvedLeafBladeGeo(w, len) {
  const geo = new THREE.BufferGeometry();
  const hw = w * 0.5;
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -hw * 0.45, 0.0, 0,
         hw * 0.45, 0.0, 0,
        -hw, len * 0.34, len * 0.55,
         hw, len * 0.34, len * 0.55,
        -hw * 0.46, len * 0.2, len,
         hw * 0.46, len * 0.2, len,
      ],
      3
    )
  );
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.5, 1, 0.5, 0, 1, 1, 1], 2));
  geo.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  geo.computeVertexNormals();
  return geo;
}

const LEAF_BLADE_GEO = createCurvedLeafBladeGeo(0.036, 0.052);

export function createRealisticVegetableClump(type = 'greens', scale = 1, mats, seed = 808) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const s = scale;

  if (type === 'lal_shak') {
    // Dense bushy Bangladeshi Lal Shak (Red Amaranth) multi-tier rosette
    const leafCount = 13;
    for (let i = 0; i < leafCount; i++) {
      const tier = i < 6 ? 0 : i < 10 ? 1 : 2;
      const a = i * 2.399 + rand() * 0.3;
      const leaf = new THREE.Mesh(LEAF_BLADE_GEO, mats.leafLalShak);
      leaf.scale.setScalar(s * (tier === 0 ? 0.96 : tier === 1 ? 0.76 : 0.54) * (0.86 + rand() * 0.26));
      leaf.position.y = tier * 0.013 * s;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = tier === 0 ? -0.18 : tier === 1 ? -0.52 : -0.82;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
  } else if (type === 'tomato' || type === 'brinjal') {
    const stemMat = getStandardMat(0x2f541d, 0.82, 0.0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0028 * s, 0.0042 * s, 0.072 * s, 5), stemMat);
    stem.position.y = 0.036 * s;
    g.add(stem);

    // Tiny rustic bamboo stake beside fruiting tomato plant
    if (type === 'tomato' && s >= 0.8) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.002 * s, 0.0024 * s, 0.092 * s, 5), mats.bamboo);
      stake.position.set(-0.008 * s, 0.046 * s, 0);
      g.add(stake);
    }

    // Lush 14-leaf compound canopy hiding & framing realistic scale fruits!
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399 + rand() * 0.28;
      const h = (0.01 + (i / 14) * 0.062) * s;
      const leaf = new THREE.Mesh(LEAF_BLADE_GEO, mats.leafGreens);
      leaf.scale.setScalar(s * (1.06 - (i / 14) * 0.38) * (0.85 + rand() * 0.25));
      leaf.position.y = h;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = -0.12 - (i / 14) * 0.4;
      leaf.castShadow = true;
      g.add(leaf);
    }

    // Properly scaled, nuanced ripening fruits (pooled materials for 1-draw-call batching!)
    const ripeMat = getStandardMat(type === 'tomato' ? 0xb52618 : 0x3c1452, 0.28, 0.0);
    const unripeMat = getStandardMat(0x5c852c, 0.42, 0.0);
    const fruitCount = type === 'tomato' ? 5 : 3;
    for (let f = 0; f < fruitCount; f++) {
      const fa = (f / fruitCount) * Math.PI * 2 + 0.5;
      const fr = new THREE.Mesh(
        new THREE.SphereGeometry((type === 'tomato' ? 0.0064 : 0.0078) * s, 8, 8),
        type === 'tomato' && f === 0 ? unripeMat : ripeMat
      );
      if (type === 'brinjal') fr.scale.set(0.76, 1.58, 0.76);
      fr.position.set(
        Math.cos(fa) * 0.019 * s,
        (0.024 + (f % 2) * 0.02) * s,
        Math.sin(fa) * 0.019 * s
      );
      fr.castShadow = true;
      g.add(fr);
    }
  } else if (type === 'cauliflower') {
    // Authentic Bangladeshi Fulkopi (Cauliflower): broad blue-green cradling outer leaves + sculpted creamy-white floret curd
    const outerLeafMat = getStandardMat(0x3a6f3e, 0.76, 0.0, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand() * 0.25;
      const leaf = new THREE.Mesh(LEAF_BLADE_GEO, outerLeafMat);
      leaf.scale.set(s * 1.18, s * 0.92, s * 1.05);
      leaf.position.set(Math.cos(a) * 0.006 * s, 0.004 * s, Math.sin(a) * 0.006 * s);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = -0.32 - (i % 2) * 0.16;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
    const curdMat = getStandardMat(0xf2eedc, 0.88, 0.0);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.017 * s, 10, 8), curdMat);
    core.scale.set(1.12, 0.82, 1.12);
    core.position.y = 0.018 * s;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);
    // Bumpy cauliflower floret clusters crowning the curd
    const floretGeo = new THREE.SphereGeometry(0.0085 * s, 7, 6);
    for (let k = 0; k < 6; k++) {
      const ka = (k / 6) * Math.PI * 2 + rand() * 0.3;
      const fl = new THREE.Mesh(floretGeo, curdMat);
      fl.position.set(Math.cos(ka) * 0.0095 * s, (0.022 + (k % 2) * 0.003) * s, Math.sin(ka) * 0.0095 * s);
      fl.castShadow = true;
      g.add(fl);
    }
  } else if (type === 'cabbage') {
    // Authentic Bangladeshi Bandhakopi (Cabbage): plump layered apple-green head cradled in broad splayed wrapper leaves
    const wrapMat = getStandardMat(0x4a8238, 0.72, 0.0, { side: THREE.DoubleSide });
    const headMat = getStandardMat(0x78ad4c, 0.64, 0.0);
    const innerMat = getStandardMat(0x98c468, 0.62, 0.0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rand() * 0.25;
      const leaf = new THREE.Mesh(LEAF_BLADE_GEO, wrapMat);
      leaf.scale.set(s * 1.24, s * 0.88, s * 1.02);
      leaf.position.set(Math.cos(a) * 0.007 * s, 0.003 * s, Math.sin(a) * 0.007 * s);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = -0.22 - (i % 2) * 0.14;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.019 * s, 10, 8), headMat);
    head.scale.set(1.14, 0.86, 1.14);
    head.position.y = 0.018 * s;
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);
    // Overlapping layered cabbage crown leaves hugging the head
    const capGeo = new THREE.SphereGeometry(0.0145 * s, 8, 6);
    for (let k = 0; k < 4; k++) {
      const ka = (k / 4) * Math.PI * 2 + 0.4;
      const cap = new THREE.Mesh(capGeo, k % 2 === 0 ? headMat : innerMat);
      cap.scale.set(1.1, 0.62, 0.9);
      cap.position.set(Math.cos(ka) * 0.006 * s, 0.023 * s, Math.sin(ka) * 0.006 * s);
      cap.rotation.y = ka;
      g.add(cap);
    }
  } else {
    // Dense leafy palong shak / spinach / herb rosette
    const leafCount = 12;
    for (let i = 0; i < leafCount; i++) {
      const tier = i < 6 ? 0 : i < 10 ? 1 : 2;
      const a = i * 2.399 + rand() * 0.3;
      const leaf = new THREE.Mesh(LEAF_BLADE_GEO, mats.leafGreens);
      leaf.scale.setScalar(s * (tier === 0 ? 1.0 : tier === 1 ? 0.78 : 0.56) * (0.86 + rand() * 0.25));
      leaf.position.y = tier * 0.011 * s;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = tier === 0 ? -0.15 : tier === 1 ? -0.48 : -0.78;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
  }
  return g;
}

/**
 * Dense authentic Bottle-Gourd (Lau) vine canopy on top of a Bamboo Macha trellis!
 */
export function createMachaVineCanopy({ x0, x1, z0, z1, y, mats, scale = 1.0, seed = 919 }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const s = scale;

  const runnerMat = getStandardMat(0x31591d, 0.82, 0.0);
  for (let r = 0; r < 5; r++) {
    const zBase = THREE.MathUtils.lerp(z0 + 0.03 * s, z1 - 0.03 * s, r / 4);
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      pts.push([
        THREE.MathUtils.lerp(x0 + 0.015 * s, x1 - 0.015 * s, k / 6),
        y + 0.012 * s + Math.sin(k * 1.9 + r) * 0.007 * s,
        zBase + Math.sin(k * 1.4 + r * 2) * 0.04 * s,
      ]);
    }
    g.add(createTaperedBranch(pts, 0.004 * s, 0.0024 * s, 5, 10, runnerMat, { flareAmt: 0 }));
  }

  // Lush broad heart-shaped gourd vine leaves carpeting trellis & spilling off edges!
  const leafCount = Math.round(135 * (0.5 + 0.5 * s));
  const vineLeafGeo = createCurvedLeafBladeGeo(0.068 * s, 0.084 * s);
  const leafInst = new THREE.InstancedMesh(vineLeafGeo, mats.leafVine, leafCount);
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < leafCount; i++) {
    const lx = x0 + 0.01 + rand() * Math.max(0.02, x1 - x0 - 0.02);
    const lz = z0 + 0.01 + rand() * Math.max(0.02, z1 - z0 - 0.02);
    const edgeDrop =
      lx < x0 + 0.06 * s || lx > x1 - 0.06 * s || lz < z0 + 0.06 * s || lz > z1 - 0.06 * s ? 0.42 : 0;

    dummy.position.set(lx, y + (0.013 + rand() * 0.022) * s, lz);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.rotation.x = 0.06 + edgeDrop + (rand() - 0.5) * 0.36;
    dummy.rotation.z = (rand() - 0.5) * 0.28;
    const sc = 0.72 + rand() * 0.58;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);

    const shade = 0.74 + rand() * 0.38;
    col.setRGB(shade * 0.92, shade * 1.03, shade * 0.84);
    leafInst.setColorAt(i, col);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  g.add(leafInst);

  // Sculpted pale-green Bottle Gourds (Lau) + white gourd blossoms
  const gourdPts = [
    new THREE.Vector2(0.0025 * s, 0.0),
    new THREE.Vector2(0.013 * s, 0.007 * s),
    new THREE.Vector2(0.02 * s, 0.024 * s),
    new THREE.Vector2(0.016 * s, 0.045 * s),
    new THREE.Vector2(0.009 * s, 0.062 * s),
    new THREE.Vector2(0.0075 * s, 0.074 * s),
    new THREE.Vector2(0.0025 * s, 0.079 * s),
  ];
  const gourdGeo = new THREE.LatheGeometry(gourdPts, 12);
  const gourdMat = getStandardMat(0x76a244, 0.48, 0.0);
  const flowerMat = getStandardMat(0xf4f0d8, 0.68, 0.0);

  const gourdSpots = [
    [THREE.MathUtils.lerp(x0, x1, 0.2), THREE.MathUtils.lerp(z0, z1, 0.28)],
    [THREE.MathUtils.lerp(x0, x1, 0.42), THREE.MathUtils.lerp(z0, z1, 0.66)],
    [THREE.MathUtils.lerp(x0, x1, 0.64), THREE.MathUtils.lerp(z0, z1, 0.32)],
    [THREE.MathUtils.lerp(x0, x1, 0.78), THREE.MathUtils.lerp(z0, z1, 0.72)],
    [THREE.MathUtils.lerp(x0, x1, 0.3), THREE.MathUtils.lerp(z0, z1, 0.75)],
  ];
  gourdSpots.forEach(([gx, gz], idx) => {
    const stemLen = (0.022 + (idx % 2) * 0.012) * s;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.002 * s, 0.0022 * s, stemLen, 5), runnerMat);
    stem.position.set(gx, y - stemLen * 0.5, gz);
    g.add(stem);

    const lau = new THREE.Mesh(gourdGeo, gourdMat);
    const sc = 0.84 + (idx % 3) * 0.12;
    lau.scale.setScalar(sc);
    lau.position.set(gx, y - stemLen - 0.076 * s * sc, gz);
    lau.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.08;
    lau.castShadow = true;
    lau.receiveShadow = true;
    g.add(lau);

    const bl = new THREE.Mesh(new THREE.ConeGeometry(0.0085 * s, 0.0065 * s, 5), flowerMat);
    bl.rotation.x = Math.PI;
    bl.position.set(gx + 0.025 * s, y + 0.032 * s, gz - 0.015 * s);
    g.add(bl);
  });

  return g;
}

/**
 * Authentic Rural Bangladeshi "Chaler Mishti Kumra" (Roof-Climbing Sweet Pumpkin Vine):
 * Climbs from ground loam up the rear bamboo khuti post onto a sloped corrugated tin roof,
 * sprawling organically across ~55% of the roof (leaving the weathered tin clearly visible!)
 * with sculpted 10-ribbed Mishti Kumra pumpkins, golden-yellow Kumra Phul blossoms, and
 * broad heart-shaped pumpkin vine leaves hugging the exact roof slope.
 */
export function createTinRoofKumraVine({
  x0,
  x1,
  z0,
  z1,
  yFront,
  yBack,
  groundYFn,
  mats,
  seed = 941,
}) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  g.name = 'chaler_mishti_kumra_vine';

  const spanX = x1 - x0 + 0.14;
  const spanZ = z1 - z0 + 0.12;
  const slopeAngle = Math.atan2(yFront - yBack, x1 - x0);
  const midX = (x0 + x1) * 0.5 + 0.006;
  const midY = (yFront + yBack) * 0.5 + 0.017;
  const midZ = (z0 + z1) * 0.5;
  const tanSlope = Math.tan(slopeAngle);

  const roofY = (wx) => midY - (wx - midX) * tanSlope + (wx < midX ? 0.009 : 0.006);

  const runnerMat = getStandardMat(0x2f581c, 0.84, 0.0);
  const stemWoodMat = getStandardMat(0x4a5e22, 0.86, 0.0);
  const flowerMat = getStandardMat(0xf4be1e, 0.58, 0.0, { side: THREE.DoubleSide });

  // 1. Grounded planting clump + twin climbing vine stems spiraling up the back-right bamboo khuti (x1, z0)
  const climbX = x1;
  const climbZ = z0;
  const baseGy = groundYFn ? groundYFn(climbX, climbZ) : 0.048;
  const topRoofY = roofY(climbX);

  const baseClump = createRealisticVegetableClump('greens', 0.82, mats, seed + 5);
  baseClump.position.set(climbX + 0.014, baseGy, climbZ + 0.018);
  g.add(baseClump);

  for (let c = 0; c < 2; c++) {
    const spiralPts = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const ang = t * Math.PI * 5.2 + c * Math.PI;
      const rad = 0.0165 + (1 - t) * 0.004;
      spiralPts.push([
        climbX + Math.cos(ang) * rad,
        THREE.MathUtils.lerp(baseGy + 0.01, topRoofY + 0.006, t),
        climbZ + Math.sin(ang) * rad,
      ]);
    }
    g.add(createTaperedBranch(spiralPts, 0.0046, 0.0030, 5, 16, runnerMat, { flareAmt: 0 }));
  }

  // 2. Five organic sprawling vine runners hugging the sloped tin roof (~55% diagonal sweep so weathered tin still shines!)
  const runnerPaths = [
    // Main spine sweeping diagonally from rear-right (x1, z0) toward front-left (x0, z1)
    [
      [climbX + 0.01, climbZ + 0.01],
      [THREE.MathUtils.lerp(x1, x0, 0.25), THREE.MathUtils.lerp(z0, z1, 0.18)],
      [THREE.MathUtils.lerp(x1, x0, 0.52), THREE.MathUtils.lerp(z0, z1, 0.42)],
      [THREE.MathUtils.lerp(x1, x0, 0.78), THREE.MathUtils.lerp(z0, z1, 0.64)],
      [x0 - 0.03, THREE.MathUtils.lerp(z0, z1, 0.78)],
    ],
    // Rear ridge branch hugging north edge toward back-left
    [
      [climbX, climbZ + 0.02],
      [THREE.MathUtils.lerp(x1, x0, 0.30), z0 + 0.04],
      [THREE.MathUtils.lerp(x1, x0, 0.62), z0 + 0.09],
      [x0 + 0.02, z0 + 0.14],
    ],
    // Mid-east branch sweeping toward south-east eave
    [
      [climbX + 0.01, climbZ + 0.04],
      [x1 - 0.04, THREE.MathUtils.lerp(z0, z1, 0.38)],
      [x1 - 0.09, THREE.MathUtils.lerp(z0, z1, 0.68)],
      [x1 - 0.04, z1 - 0.04],
    ],
    // Central branching runner across middle slope
    [
      [THREE.MathUtils.lerp(x1, x0, 0.32), THREE.MathUtils.lerp(z0, z1, 0.24)],
      [THREE.MathUtils.lerp(x1, x0, 0.58), THREE.MathUtils.lerp(z0, z1, 0.22)],
      [THREE.MathUtils.lerp(x1, x0, 0.84), THREE.MathUtils.lerp(z0, z1, 0.32)],
    ],
    // Soft trailing tendril draping slightly over the high west front eave
    [
      [THREE.MathUtils.lerp(x1, x0, 0.72), THREE.MathUtils.lerp(z0, z1, 0.58)],
      [x0 - 0.045, THREE.MathUtils.lerp(z0, z1, 0.66)],
      [x0 - 0.072, THREE.MathUtils.lerp(z0, z1, 0.69)],
    ],
  ];

  const leafAnchors = [];
  runnerPaths.forEach((path, pIdx) => {
    const pts3 = path.map(([px, pz], idx) => {
      const isDrapeTip = pIdx === 4 && idx === path.length - 1;
      const py = isDrapeTip ? roofY(x0 - 0.045) - 0.036 : roofY(px) + 0.0055 + Math.sin(idx * 1.7 + pIdx) * 0.0022;
      return [px, py, pz];
    });
    g.add(createTaperedBranch(pts3, 0.0038, 0.0021, 5, 12, runnerMat, { flareAmt: 0 }));

    // Sample leaf anchor sites organically along each vine runner
    for (let i = 0; i < pts3.length - 1; i++) {
      const [ax, ay, az] = pts3[i];
      const [bx, by, bz] = pts3[i + 1];
      const samples = pIdx === 4 ? 4 : 6;
      for (let k = 0; k < samples; k++) {
        const t = (k + rand() * 0.7) / samples;
        const jx = (rand() - 0.5) * 0.095;
        const jz = (rand() - 0.5) * 0.095;
        const lx = THREE.MathUtils.clamp(THREE.MathUtils.lerp(ax, bx, t) + jx, midX - spanX * 0.48, midX + spanX * 0.48);
        const lz = THREE.MathUtils.clamp(THREE.MathUtils.lerp(az, bz, t) + jz, midZ - spanZ * 0.48, midZ + spanZ * 0.48);
        const ly = pIdx === 4 && t > 0.65 ? THREE.MathUtils.lerp(ay, by, t) : roofY(lx) + 0.006 + rand() * 0.011;
        leafAnchors.push([lx, ly, lz, pIdx === 4 && t > 0.65]);
      }
    }
  });

  // Add a few climbing leaves along the upper bamboo post climb
  for (let k = 0; k < 8; k++) {
    const t = 0.28 + (k / 8) * 0.68;
    const ang = k * 1.9 + rand() * 0.5;
    leafAnchors.push([
      climbX + Math.cos(ang) * 0.022,
      THREE.MathUtils.lerp(baseGy + 0.04, topRoofY, t),
      climbZ + Math.sin(ang) * 0.022,
      true,
    ]);
  }

  // 3. Broad scalloped pumpkin vine leaves hugging the exact roof slope
  const vineLeafGeo = createCurvedLeafBladeGeo(0.058, 0.070);
  const leafInst = new THREE.InstancedMesh(vineLeafGeo, mats.leafVine, leafAnchors.length);
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  leafAnchors.forEach(([lx, ly, lz, isHanging], i) => {
    dummy.position.set(lx, ly, lz);
    dummy.rotation.order = 'ZYX';
    dummy.rotation.z = isHanging ? -slopeAngle - 0.35 : -slopeAngle + (rand() - 0.5) * 0.24;
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.rotation.x = isHanging ? 0.45 + rand() * 0.35 : 0.04 + (rand() - 0.5) * 0.26;
    const sc = (isHanging ? 0.68 : 0.78) + rand() * 0.44;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);

    const shade = 0.76 + rand() * 0.34;
    col.setRGB(shade * 0.88, shade * 1.02, shade * 0.78);
    leafInst.setColorAt(i, col);
  });
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  g.add(leafInst);

  // 4. Sculpted 10-ribbed Bangladeshi Mishti Kumra (Sweet Pumpkins) resting flush on the sloped tin roof!
  function createRibbedKumraGeometry(radius = 0.032) {
    const geo = new THREE.SphereGeometry(radius, 20, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const horiz = Math.hypot(vx, vz) / Math.max(1e-5, radius);
      // 10 crisp organic pumpkin ribs + slightly flattened oblate profile + sunken stem crown
      const rib = 1.0 + 0.095 * Math.cos(ang * 10) * horiz;
      const ny = vy / radius;
      const poleDip = ny > 0.75 ? 1.0 - (ny - 0.75) * 0.45 : ny < -0.75 ? 1.0 - (-ny - 0.75) * 0.35 : 1.0;
      pos.setXYZ(i, vx * rib * 1.12, vy * 0.66 * poleDip, vz * rib * 1.12);
    }
    geo.computeVertexNormals();
    return geo;
  }

  const kumraGeo = createRibbedKumraGeometry(0.030);
  const kumraRipeMat = getStandardMat(0xc86b1d, 0.54, 0.0);
  const kumraGoldMat = getStandardMat(0xd98727, 0.50, 0.0);
  const kumraMottledMat = getStandardMat(0x7c7d27, 0.58, 0.0);
  const kumraGreenMat = getStandardMat(0x3a6a27, 0.52, 0.0);

  const pumpkins = [
    // [xFrac (0=x0..1=x1), zFrac (0=z0..1=z1), scale, mat, yaw]
    [0.26, 0.58, 1.08, kumraRipeMat, 0.4],
    [0.52, 0.34, 1.00, kumraGoldMat, 1.7],
    [0.74, 0.24, 0.92, kumraMottledMat, 2.5],
    [0.64, 0.66, 0.82, kumraGreenMat, 0.9],
  ];

  pumpkins.forEach(([xf, zf, psc, pmat, yaw]) => {
    const px = THREE.MathUtils.lerp(x0 + 0.03, x1 - 0.03, xf);
    const pz = THREE.MathUtils.lerp(z0 + 0.04, z1 - 0.04, zf);
    const py = roofY(px) + 0.0175 * psc;

    const pGroup = new THREE.Group();
    const body = new THREE.Mesh(kumraGeo, pmat);
    body.scale.setScalar(psc);
    body.castShadow = true;
    body.receiveShadow = true;
    pGroup.add(body);

    // Curved woody pumpkin stem peduncle on top
    const peduncle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0024 * psc, 0.0042 * psc, 0.014 * psc, 6),
      stemWoodMat
    );
    peduncle.position.set(0.002 * psc, 0.021 * psc, 0);
    peduncle.rotation.z = -0.28;
    pGroup.add(peduncle);

    pGroup.position.set(px, py, pz);
    pGroup.rotation.order = 'ZYX';
    pGroup.rotation.z = -slopeAngle;
    pGroup.rotation.y = yaw;
    g.add(pGroup);
  });

  // 5. Vivid golden-yellow Kumra Phul (trumpet pumpkin flowers) peeking brightly above the leaves!
  const flowerGeo = new THREE.ConeGeometry(0.0115, 0.011, 5, 1, true);
  const flowerSpots = [
    [0.36, 0.44],
    [0.44, 0.62],
    [0.62, 0.20],
    [0.80, 0.46],
    [0.20, 0.32],
    [0.54, 0.54],
  ];
  flowerSpots.forEach(([xf, zf], idx) => {
    const fx = THREE.MathUtils.lerp(x0 + 0.04, x1 - 0.03, xf);
    const fz = THREE.MathUtils.lerp(z0 + 0.05, z1 - 0.05, zf);
    const fl = new THREE.Mesh(flowerGeo, flowerMat);
    fl.position.set(fx, roofY(fx) + 0.020, fz);
    fl.rotation.order = 'ZYX';
    fl.rotation.z = -slopeAngle + (idx % 2 === 0 ? 0.14 : -0.14);
    fl.rotation.x = Math.PI + (rand() - 0.5) * 0.25;
    fl.rotation.y = idx * 1.2;
    g.add(fl);
  });

  return g;
}
