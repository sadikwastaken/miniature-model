import * as THREE from 'three';
import { setShadows, getStandardMat } from '../core/geometryPool.js';
import { createTaperedBranch } from './foliage/shared.js';

// =========================================================================
// SCULPTED REALISTIC BANGLADESHI DESHI COW & DESHI CHICKENS
// =========================================================================
export function createCow({
  scale = 1,
  coatColor = 0x8a5733,
  spotColor = 0xe5dccb,
  headDown = false,
  isCalf = false,
} = {}) {
  const cow = new THREE.Group();
  const s = scale * (isCalf ? 0.095 : 0.145);

  // Soft velvet fur sheen on bovine hide!
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: coatColor,
    roughness: 0.85,
    sheen: 0.34,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(coatColor).lerp(new THREE.Color(0xffffff), 0.3),
  });
  const spotMat = new THREE.MeshPhysicalMaterial({
    color: spotColor,
    roughness: 0.85,
    sheen: 0.28,
    sheenRoughness: 0.8,
  });
  const darkMat = getStandardMat(0x261d17, 0.72, 0.04);
  const muzzleMat = getStandardMat(0x4b3830, 0.62, 0.04);
  const udderMat = getStandardMat(0xd4a498, 0.72, 0.0);
  const eyeMat = getStandardMat(0x0d0b09, 0.12, 0.12);
  const ropeMat = getStandardMat(0x7c5a36, 0.94, 0.0);

  // Smooth anatomical Deshi Zebu torso (muscular chest, barrel belly, rounded rump)
  const torsoPts = [
    new THREE.Vector2(0.04 * s, -0.58 * s),
    new THREE.Vector2(0.25 * s, -0.46 * s),
    new THREE.Vector2(0.32 * s, -0.18 * s),
    new THREE.Vector2(0.335 * s, 0.14 * s),
    new THREE.Vector2(0.305 * s, 0.42 * s),
    new THREE.Vector2(0.19 * s, 0.56 * s),
    new THREE.Vector2(0.04 * s, 0.61 * s),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.rotateZ(-Math.PI / 2);
  torsoGeo.scale(1.0, 1.06, 0.82);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.position.y = 0.72 * s;
  cow.add(torso);

  // Signature Deshi Zebu shoulder hump + hanging dewlap + organic dappled coat patches
  if (!isCalf) {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.19 * s, 12, 10), bodyMat);
    hump.scale.set(1.08, 1.04, 0.68);
    hump.position.set(0.3 * s, 0.99 * s, 0);
    cow.add(hump);

    // Subtle dairy cow udder beneath rear belly
    const udder = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 9, 8), udderMat);
    udder.scale.set(1.1, 0.82, 0.85);
    udder.position.set(-0.24 * s, 0.44 * s, 0);
    cow.add(udder);
  }

  const dewlap = new THREE.Mesh(new THREE.SphereGeometry(0.145 * s, 10, 8), bodyMat);
  dewlap.scale.set(1.28, 0.95, 0.34);
  dewlap.position.set(0.46 * s, 0.63 * s, 0);
  cow.add(dewlap);

  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 12, 10), spotMat);
  patch.scale.set(1.18, 0.85, 0.84);
  patch.position.set(-0.08 * s, 0.74 * s, 0.03 * s);
  cow.add(patch);

  const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), spotMat);
  patch2.scale.set(1.0, 0.82, 0.84);
  patch2.position.set(0.24 * s, 0.76 * s, -0.04 * s);
  cow.add(patch2);

  // Neck + Head group (pivots cleanly down for eating hay from manger or up looking alert!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0.42 * s, 0.78 * s, 0);
  headPivot.rotation.z = headDown ? -0.46 : 0.04;
  cow.add(headPivot);

  headPivot.add(
    createTaperedBranch(
      [
        [0, 0, 0],
        [0.24 * s, 0.1 * s, 0],
      ],
      0.19 * s,
      0.13 * s,
      10,
      5,
      bodyMat,
      { flareAmt: 0 }
    )
  );
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165 * s, 0.02 * s, 6, 14), ropeMat);
  collar.position.set(0.11 * s, 0.05 * s, 0);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.25;
  headPivot.add(collar);

  // Sculpted head + brow + damp dark muzzle + nostrils + glossy dark eyes
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.105 * s, 0.22 * s, 8, 12), bodyMat);
  head.rotation.z = Math.PI / 2 + 0.34;
  head.position.set(0.34 * s, 0.08 * s, 0);
  headPivot.add(head);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.088 * s, 10, 8), muzzleMat);
  snout.scale.set(0.92, 0.82, 0.98);
  snout.position.set(0.48 * s, 0.03 * s, 0);
  headPivot.add(snout);

  for (const sz of [-1, 1]) {
    // Expressive glossy dark cow eye
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024 * s, 7, 7), eyeMat);
    eye.position.set(0.35 * s, 0.12 * s, sz * 0.09 * s);
    headPivot.add(eye);

    // Subtle nostril dimple
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.015 * s, 5, 5), darkMat);
    nos.position.set(0.55 * s, 0.035 * s, sz * 0.035 * s);
    headPivot.add(nos);

    // Curved ivory-tan horns (adult Deshi cows only)
    if (!isCalf) {
      headPivot.add(
        createTaperedBranch(
          [
            [0.24 * s, 0.18 * s, sz * 0.06 * s],
            [0.26 * s, 0.28 * s, sz * 0.13 * s],
            [0.3 * s, 0.35 * s, sz * 0.09 * s],
          ],
          0.027 * s,
          0.008 * s,
          7,
          6,
          spotMat,
          { flareAmt: 0 }
        )
      );
    }

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 7, 7), bodyMat);
    ear.scale.set(0.55, 0.4, 1.35);
    ear.position.set(0.21 * s, 0.12 * s, sz * 0.14 * s);
    ear.rotation.x = sz * 0.38;
    headPivot.add(ear);
  }

  // Articulated legs with slight natural knee curve + muscular thigh hips + dark cloven hooves
  const legs = [
    [0.35 * s, 0.135 * s, 0.03 * s],
    [0.35 * s, -0.135 * s, -0.02 * s],
    [-0.35 * s, 0.135 * s, -0.02 * s],
    [-0.35 * s, -0.135 * s, 0.03 * s],
  ];
  for (const [lx, lz, strideX] of legs) {
    cow.add(
      createTaperedBranch(
        [
          [lx, 0.63 * s, lz],
          [lx - 0.025 * s + strideX * 0.5, 0.34 * s, lz],
          [lx + strideX, 0.05 * s, lz],
        ],
        0.075 * s,
        0.038 * s,
        8,
        6,
        bodyMat,
        { flareAmt: 0 }
      )
    );
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.049 * s, 0.06 * s, 8), darkMat);
    hoof.position.set(lx + strideX, 0.03 * s, lz);
    cow.add(hoof);
  }

  // Sweeping tail + dark brush switch
  cow.add(
    createTaperedBranch(
      [
        [-0.52 * s, 0.78 * s, 0],
        [-0.63 * s, 0.56 * s, 0.01 * s],
        [-0.64 * s, 0.28 * s, 0.02 * s],
      ],
      0.024 * s,
      0.012 * s,
      6,
      7,
      bodyMat,
      { flareAmt: 0 }
    )
  );
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042 * s, 0.115 * s, 7), darkMat);
  tuft.rotation.x = Math.PI;
  tuft.position.set(-0.64 * s, 0.225 * s, 0.02 * s);
  cow.add(tuft);

  return setShadows(cow, true, true);
}

export function createChicken({ scale = 1, color = 0x9c4620 } = {}) {
  const ch = new THREE.Group();
  const s = scale * 0.044;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.84,
    sheen: 0.35,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.32),
  });
  const wingMat = getStandardMat(new THREE.Color(color).multiplyScalar(0.84).getHex(), 0.86, 0.0);
  const combMat = getStandardMat(0xa82020, 0.65, 0.0);
  const beakMat = getStandardMat(0xcf952e, 0.68, 0.0);
  const eyeMat = getStandardMat(0x111111, 0.15, 0.1);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4 * s, 10, 10), mat);
  body.scale.set(1.32, 0.92, 0.82);
  body.position.y = 0.54 * s;
  ch.add(body);

  // Folded feathered wings on left & right flanks!
  for (const sz of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 8, 7), wingMat);
    wing.scale.set(1.25, 0.72, 0.32);
    wing.position.set(-0.04 * s, 0.56 * s, sz * 0.3 * s);
    wing.rotation.y = sz * -0.18;
    wing.rotation.z = -0.12;
    ch.add(wing);
  }

  ch.add(
    createTaperedBranch(
      [
        [0.3 * s, 0.64 * s, 0],
        [0.44 * s, 0.9 * s, 0],
      ],
      0.16 * s,
      0.13 * s,
      8,
      4,
      mat,
      { flareAmt: 0 }
    )
  );
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 9, 9), mat);
  head.position.set(0.46 * s, 0.94 * s, 0);
  ch.add(head);

  // Tiny glossy eyes
  for (const sz of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036 * s, 6, 6), eyeMat);
    eye.position.set(0.55 * s, 0.98 * s, sz * 0.12 * s);
    ch.add(eye);
  }

  // Scalloped red comb + tiny red throat wattle
  const comb = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 7, 6), combMat);
  comb.scale.set(1.25, 0.92, 0.34);
  comb.position.set(0.46 * s, 1.1 * s, 0);
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 6, 6), combMat);
  wattle.scale.set(0.7, 1.15, 0.5);
  wattle.position.set(0.58 * s, 0.84 * s, 0);
  ch.add(comb, wattle);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.16 * s, 5), beakMat);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.67 * s, 0.92 * s, 0);
  ch.add(beak);

  // Layered multi-feather fanned tail plumes (instead of a single flat cone!)
  const plumeGeo = new THREE.ConeGeometry(0.095 * s, 0.42 * s, 5);
  for (let p = -1; p <= 1; p++) {
    const plume = new THREE.Mesh(plumeGeo, p === 0 ? mat : wingMat);
    plume.scale.set(0.75, 1.0 - Math.abs(p) * 0.1, 0.42);
    plume.position.set(-0.53 * s, (0.78 - Math.abs(p) * 0.04) * s, p * 0.075 * s);
    plume.rotation.z = 0.62 + Math.abs(p) * 0.12;
    plume.rotation.y = p * 0.22;
    ch.add(plume);
  }

  // Thin legs + small splayed feet
  for (const sz of [-0.13 * s, 0.13 * s]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.024 * s, 0.36 * s, 5), beakMat);
    leg.position.set(0, 0.18 * s, sz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.022 * s, 0.08 * s), beakMat);
    foot.position.set(0.04 * s, 0.012 * s, sz);
    ch.add(leg, foot);
  }
  return setShadows(ch, true, true);
}
