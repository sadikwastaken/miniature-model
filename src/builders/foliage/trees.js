import * as THREE from 'three';
import { seededRandom } from '../../textures/noise.js';
import {
  createTaperedBranch,
  SHARED_SPONGY_PAD_A,
  SHARED_SPONGY_PAD_B,
  SHARED_MICRO_TUFT_GEO,
} from './shared.js';

// =========================================================================
// 1. ULTRA-REALISTIC HANDMADE GNARLED BROADLEAF TREE (Exact ref-01, ref-04, ref-07!)
//    Twisted rough-barked trunk, root flares, 3-tier crooked branches & twigs,
//    AND sculpted 3D spongy volumetric clump-foliage pads + mossy fringe tufts!
// =========================================================================
export function createGnarledBroadleafTree({
  height = 0.65,
  spread = 0.52,
  style = 'spreading', // 'spreading' (ref-04 right shade tree) | 'dense_dome' (ref-01/04 mango backdrop)
  seed = 101,
  mats,
}) {
  const rand = seededRandom(seed);
  const tree = new THREE.Group();

  const isDome = style === 'dense_dome';
  const trunkH = isDome ? height * 0.34 : height * 0.48;
  const baseR = height * (isDome ? 0.052 : 0.044);
  const topR = baseR * 0.56;

  // Sculptural gnarled sweeping main trunk (ref-04 & ref-07!)
  const leanX = (rand() - 0.5) * height * 0.14;
  const leanZ = (rand() - 0.5) * height * 0.1;
  const bendX = (rand() - 0.5) * height * 0.09;
  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3(bendX * 0.6, trunkH * 0.34, leanZ * 0.3);
  const p2 = new THREE.Vector3(leanX * 0.72 - bendX * 0.25, trunkH * 0.7, leanZ * 0.75);
  const p3 = new THREE.Vector3(leanX, trunkH, leanZ);

  tree.add(
    createTaperedBranch([p0, p1, p2, p3], baseR, topR, 10, 12, mats.bark, {
      flareAmt: 0.48,
      gnarlAmp: 0.08,
    })
  );

  // Low grounded root buttresses hugging the earth organically (NO spidery high tripod legs!)
  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + rand() * 0.55;
    const rLen = baseR * (1.85 + rand() * 0.7);
    tree.add(
      createTaperedBranch(
        [
          [Math.cos(ra) * baseR * 0.35, baseR * 0.58, Math.sin(ra) * baseR * 0.35],
          [Math.cos(ra) * rLen * 0.55, baseR * 0.2, Math.sin(ra) * rLen * 0.55],
          [Math.cos(ra) * rLen, -0.005, Math.sin(ra) * rLen],
        ],
        baseR * 0.4,
        baseR * 0.14,
        6,
        5,
        mats.bark,
        { flareAmt: 0, gnarlAmp: 0.06 }
      )
    );
  }

  // Primary boughs -> secondary forked limbs -> fine tertiary twigs into sculpted foliage clouds!
  const foliageAnchors = [];
  const mainBranches = isDome ? 6 : 5;

  for (let b = 0; b < mainBranches; b++) {
    const ang = (b / mainBranches) * Math.PI * 2 + (rand() - 0.5) * 0.42;
    const reach = spread * (isDome ? 0.42 + rand() * 0.18 : 0.46 + rand() * 0.26);
    const rise = height * (isDome ? 0.26 + rand() * 0.18 : 0.22 + rand() * 0.22);

    const bStart = p3.clone().lerp(p2, rand() * 0.36);
    const bMid = new THREE.Vector3(
      bStart.x + Math.cos(ang) * reach * 0.52 + (rand() - 0.5) * 0.03,
      bStart.y + rise * 0.48,
      bStart.z + Math.sin(ang) * reach * 0.52 + (rand() - 0.5) * 0.03
    );
    const bEnd = new THREE.Vector3(
      bStart.x + Math.cos(ang) * reach,
      Math.min(height * 0.88, bStart.y + rise),
      bStart.z + Math.sin(ang) * reach
    );

    tree.add(createTaperedBranch([bStart, bMid, bEnd], topR * 0.78, topR * 0.28, 7, 8, mats.bark, { flareAmt: 0.1 }));
    foliageAnchors.push({ pos: bEnd.clone(), rad: spread * (isDome ? 0.28 : 0.24) * (0.9 + rand() * 0.24) });

    // 2 forked crooked secondary limbs + twig forks per primary bough
    for (let sb = 0; sb < 2; sb++) {
      const subAng = ang + (sb === 0 ? -0.66 : 0.66) + (rand() - 0.5) * 0.35;
      const subReach = reach * (0.45 + rand() * 0.24);
      const subStart = bMid.clone().lerp(bEnd, 0.26 + rand() * 0.44);
      const subMid = new THREE.Vector3(
        subStart.x + Math.cos(subAng) * subReach * 0.55,
        subStart.y + height * (0.04 + rand() * 0.08),
        subStart.z + Math.sin(subAng) * subReach * 0.55
      );
      const subEnd = new THREE.Vector3(
        subStart.x + Math.cos(subAng) * subReach,
        Math.min(height * 0.91, subStart.y + height * (0.07 + rand() * 0.14)),
        subStart.z + Math.sin(subAng) * subReach
      );
      tree.add(createTaperedBranch([subStart, subMid, subEnd], topR * 0.38, topR * 0.12, 6, 5, mats.bark, { flareAmt: 0 }));
      foliageAnchors.push({ pos: subEnd.clone(), rad: spread * (isDome ? 0.24 : 0.19) * (0.88 + rand() * 0.24) });

      // Tiny visible twig fork underneath foliage pad (iconic ref-04 & ref-07 silhouette!)
      const twigAng = subAng + (sb === 0 ? 0.55 : -0.55);
      const twigEnd = new THREE.Vector3(
        subMid.x + Math.cos(twigAng) * subReach * 0.48,
        Math.min(height * 0.92, subMid.y + height * 0.08),
        subMid.z + Math.sin(twigAng) * subReach * 0.48
      );
      tree.add(createTaperedBranch([subMid, twigEnd], topR * 0.2, topR * 0.07, 5, 4, mats.bark, { flareAmt: 0 }));
    }
  }

  // Crown apex forked leader
  const apexMid = new THREE.Vector3(leanX + (rand() - 0.5) * 0.03, height * 0.68, leanZ + (rand() - 0.5) * 0.03);
  const apexEnd = new THREE.Vector3(
    leanX + (rand() - 0.5) * spread * 0.16,
    height * 0.85,
    leanZ + (rand() - 0.5) * spread * 0.16
  );
  tree.add(createTaperedBranch([p3, apexMid, apexEnd], topR * 0.74, topR * 0.2, 7, 6, mats.bark, { flareAmt: 0 }));
  foliageAnchors.push({ pos: apexEnd, rad: spread * (isDome ? 0.34 : 0.28) });

  // LAYER 1: SCULPTED 3D VOLUMETRIC SPONGY FOAM-FLOCK PADS (True 3D rounded diorama canopy!)
  const padsPerAnchor = isDome ? 10 : 7;
  const totalPads = foliageAnchors.length * padsPerAnchor;
  const padInstA = new THREE.InstancedMesh(SHARED_SPONGY_PAD_A, mats.spongyFoliageDeep, Math.ceil(totalPads / 2));
  const padInstB = new THREE.InstancedMesh(SHARED_SPONGY_PAD_B, mats.spongyFoliageDeep, Math.floor(totalPads / 2));
  padInstA.castShadow = padInstB.castShadow = true;
  padInstA.receiveShadow = padInstB.receiveShadow = true;

  // LAYER 2: FINE SILHOUETTE MOSSY FLOCK TUFT FRINGES (softens edges into authentic spongy moss!)
  const tuftsPerAnchor = isDome ? 14 : 11;
  const totalTufts = foliageAnchors.length * tuftsPerAnchor;
  const tuftInst = new THREE.InstancedMesh(SHARED_MICRO_TUFT_GEO, mats.clumpFoliageDeep, totalTufts);
  tuftInst.castShadow = true;
  tuftInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const minY = trunkH * 0.78;
  const maxY = height * 1.02;

  let idxA = 0;
  let idxB = 0;
  let tIdx = 0;

  for (const anchor of foliageAnchors) {
    for (let k = 0; k < padsPerAnchor; k++) {
      const theta = (k / padsPerAnchor) * Math.PI * 2 + rand() * 0.7;
      const elev = (rand() - 0.35) * 0.95;
      const dist = k === 0 ? anchor.rad * 0.14 : (0.32 + rand() * 0.62) * anchor.rad;

      const ox = Math.cos(theta) * Math.cos(elev) * dist * 1.08;
      const oy = Math.sin(elev) * dist * 0.56 + anchor.rad * 0.14;
      const oz = Math.sin(theta) * Math.cos(elev) * dist * 1.08;
      const py = Math.min(height * 0.95, anchor.pos.y + oy);

      dummy.position.set(anchor.pos.x + ox, py, anchor.pos.z + oz);
      dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);

      const pRad = anchor.rad * (k === 0 ? 0.62 : 0.36 + rand() * 0.28);
      dummy.scale.set(pRad * (0.95 + rand() * 0.25), pRad * (0.72 + rand() * 0.24), pRad * (0.95 + rand() * 0.25));
      dummy.updateMatrix();

      // Natural rich sunlight gradient: deep forest shadow below -> sunlit olive-green crown!
      const hFrac = Math.max(0, Math.min(1, (py - minY) / Math.max(0.05, maxY - minY)));
      const shade = 0.62 + hFrac * 0.54 + (rand() - 0.5) * 0.14;
      col.setRGB(shade * 0.94, shade * 1.04, shade * 0.82);

      if ((idxA + idxB) % 2 === 0 && idxA < padInstA.count) {
        padInstA.setMatrixAt(idxA, dummy.matrix);
        padInstA.setColorAt(idxA, col);
        idxA++;
      } else {
        padInstB.setMatrixAt(idxB, dummy.matrix);
        padInstB.setColorAt(idxB, col);
        idxB++;
      }
    }

    // Outer mossy flock fringes breaking the geometric silhouette cleanly!
    for (let f = 0; f < tuftsPerAnchor; f++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const dist = (0.72 + rand() * 0.42) * anchor.rad;

      const ox = Math.sin(phi) * Math.cos(theta) * dist * 1.12;
      const oy = Math.cos(phi) * dist * 0.58 + anchor.rad * 0.12;
      const oz = Math.sin(phi) * Math.sin(theta) * dist * 1.12;
      const py = Math.min(height * 0.97, anchor.pos.y + oy);

      dummy.position.set(anchor.pos.x + ox, py, anchor.pos.z + oz);
      dummy.rotation.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.8);
      const sc = anchor.rad * (0.42 + rand() * 0.34);
      dummy.scale.set(sc, sc * 0.82, sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(tIdx, dummy.matrix);

      const hFrac = Math.max(0, Math.min(1, (py - minY) / Math.max(0.05, maxY - minY)));
      const shade = 0.58 + hFrac * 0.56 + (rand() - 0.5) * 0.16;
      col.setRGB(shade * 0.92, shade * 1.04, shade * 0.8);
      tuftInst.setColorAt(tIdx, col);
      tIdx++;
    }
  }

  padInstA.instanceMatrix.needsUpdate = true;
  if (padInstA.instanceColor) padInstA.instanceColor.needsUpdate = true;
  padInstB.instanceMatrix.needsUpdate = true;
  if (padInstB.instanceColor) padInstB.instanceColor.needsUpdate = true;
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;

  tree.add(padInstA, padInstB, tuftInst);
  return tree;
}


// =========================================================================
// 4. SCULPTED 3D SPONGY MOSS SHRUBS & CLIMBING ROOF VINE CREEPERS (ref-05 & ref-07!)
// =========================================================================
export function createMossBush({
  radius = 0.08,
  height = 0.07,
  bright = false,
  seed = 404,
  mats,
}) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const padMat = bright ? mats.spongyFoliageBright : mats.spongyFoliageDeep;
  const tuftMat = bright ? mats.clumpFoliageBright : mats.clumpFoliageDeep;

  // Clustered 3D spongy moss domes
  const padCount = 9;
  const padInst = new THREE.InstancedMesh(SHARED_SPONGY_PAD_A, padMat, padCount);
  padInst.castShadow = true;
  padInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < padCount; i++) {
    const a = (i / padCount) * Math.PI * 2 + rand() * 0.6;
    const d = i === 0 ? 0 : (0.28 + rand() * 0.5) * radius;
    const py = height * (i === 0 ? 0.52 : 0.28 + rand() * 0.34);
    dummy.position.set(Math.cos(a) * d, py, Math.sin(a) * d);
    dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
    const sc = radius * (i === 0 ? 0.58 : 0.32 + rand() * 0.24);
    dummy.scale.set(sc, sc * (height / Math.max(0.01, radius)) * 0.92, sc);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);

    const shade = 0.8 + (py / Math.max(0.01, height)) * 0.32 + (rand() - 0.5) * 0.14;
    col.setRGB(shade, shade * 1.04, shade * 0.88);
    padInst.setColorAt(i, col);
  }
  padInst.instanceMatrix.needsUpdate = true;
  if (padInst.instanceColor) padInst.instanceColor.needsUpdate = true;
  g.add(padInst);

  // Subtle fuzzy micro-leaf edges
  const tuftInst = new THREE.InstancedMesh(SHARED_MICRO_TUFT_GEO, tuftMat, 12);
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2;
    const d = (0.45 + rand() * 0.45) * radius;
    dummy.position.set(Math.cos(a) * d, height * (0.25 + rand() * 0.55), Math.sin(a) * d);
    dummy.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
    const sc = radius * (0.45 + rand() * 0.35);
    dummy.scale.set(sc, sc * 0.85, sc);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  g.add(tuftInst);

  return g;
}

/**
 * Vibrant spongy bright-lime climbing roof creeper growing up twigs onto kitchen shed (EXACT ref-05!)
 */
export function createClimbingRoofVine({ pathPoints, thickness = 0.04, seed = 505, mats }) {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(
    pathPoints.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p)))
  );

  // Sculpted 3D spongy moss-vine clumps hugging the roof corrugations!
  const padCount = 26;
  const padInst = new THREE.InstancedMesh(SHARED_SPONGY_PAD_B, mats.spongyFoliageBright, padCount);
  padInst.castShadow = true;
  padInst.receiveShadow = true;

  const tuftCount = 34;
  const tuftInst = new THREE.InstancedMesh(SHARED_MICRO_TUFT_GEO, mats.clumpFoliageBright, tuftCount);
  tuftInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const col = new THREE.Color();

  for (let i = 0; i < padCount; i++) {
    const t = i / (padCount - 1);
    curve.getPointAt(t, pt);
    dummy.position.set(
      pt.x + (rand() - 0.5) * thickness * 1.15,
      pt.y + (rand() - 0.5) * thickness * 0.55,
      pt.z + (rand() - 0.5) * thickness * 1.15
    );
    dummy.rotation.set(rand() * 2, rand() * Math.PI * 2, rand() * 2);
    const sc = thickness * (0.45 + rand() * 0.42) * (1 - Math.abs(t - 0.48) * 0.25);
    dummy.scale.set(sc * 1.15, sc * 0.72, sc * 1.15);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);

    const shade = 0.86 + rand() * 0.28;
    col.setRGB(shade * 1.02, shade * 1.08, shade * 0.82);
    padInst.setColorAt(i, col);
  }
  padInst.instanceMatrix.needsUpdate = true;
  if (padInst.instanceColor) padInst.instanceColor.needsUpdate = true;

  for (let i = 0; i < tuftCount; i++) {
    const t = rand();
    curve.getPointAt(t, pt);
    dummy.position.set(
      pt.x + (rand() - 0.5) * thickness * 1.5,
      pt.y + (rand() - 0.5) * thickness * 0.75,
      pt.z + (rand() - 0.5) * thickness * 1.5
    );
    dummy.rotation.set(rand() * 2, rand() * Math.PI * 2, rand() * 2);
    const sc = thickness * (0.75 + rand() * 0.8);
    dummy.scale.set(sc, sc * 0.78, sc);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
  }
  tuftInst.instanceMatrix.needsUpdate = true;

  g.add(padInst, tuftInst);
  return g;
}

