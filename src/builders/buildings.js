import * as THREE from 'three';
import { seededRandom } from '../textures/noise.js';
import { setShadows, createStrut, getStandardMat } from '../core/geometryPool.js';
import { createCorrugatedSheetGeometry, createCorrugatedHippedRoof } from './corrugated.js';
import { createTaperedBranch } from './foliage/shared.js';
import { createClimbingRoofVine } from './foliage/trees.js';
import { createWaterPot, createDrapedCloth } from './props.js';
import { createCow, createChicken } from './animals.js';

// =========================================================================
// 4. FULL REALISTIC HANDMADE TIN-SHED VILLAGE HOME (Tiner Ghor — ref-01..08!)
// =========================================================================
export function createFullTinShedHouse({
  width = 0.88,
  depth = 0.44,
  wallH = 0.25,
  verandaDepth = 0.16,
  mats,
  fabricNormal = null,
  showClothesline = true,
  wavePitch = 0.012,
  seed = 11,
}) {
  const rand = seededRandom(seed);
  const house = new THREE.Group();

  const plinthH = 0.056;
  const totalD = depth + verandaDepth;
  const plinthZCenter = verandaDepth * 0.5;

  // 1. Hand-Plastered Warm Clay-Earth Bhita Plinth (smooth fine mud grit — ref-03!)
  const plinthGeo = new THREE.BoxGeometry(width + 0.075, plinthH, totalD + 0.055);
  const plinth = new THREE.Mesh(plinthGeo, mats.plinth);
  plinth.position.set(0, plinthH * 0.5, plinthZCenter);
  house.add(plinth);

  const footing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.088, 0.012, totalD + 0.068),
    new THREE.MeshStandardMaterial({
      map: mats.plinth.map,
      normalMap: mats.plinth.normalMap,
      color: 0x7c6040,
      roughness: 0.96,
    })
  );
  footing.position.set(0, 0.006, plinthZCenter);
  house.add(footing);

  const frontEdgeZ = depth * 0.5 + verandaDepth + 0.027;
  const stepW = width * 0.24;
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepW, plinthH * 0.56, 0.044), mats.plinth);
  step1.position.set(0, plinthH * 0.28, frontEdgeZ + 0.02);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(stepW * 1.04, plinthH * 0.28, 0.042), mats.plinth);
  step2.position.set(0, plinthH * 0.14, frontEdgeZ + 0.056);
  house.add(step1, step2);

  // 2. Dark Interior Core Box
  const lowerWallH = wallH * 0.76;
  const friezeH = wallH - lowerWallH;

  const innerCore = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.014, wallH - 0.006, depth - 0.014),
    new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.96 })
  );
  innerCore.position.set(0, plinthH + wallH * 0.5, 0);
  house.add(innerCore);

  // 3. REAL 3D VERTICAL CORRUGATED TIN WALLS
  const frontBackGeo = createCorrugatedSheetGeometry({
    width,
    height: lowerWallH,
    wavePitch,
    amp: 0.0029,
    axis: 'x',
  });
  const frontWall = new THREE.Mesh(frontBackGeo, mats.tinWall);
  frontWall.position.set(0, plinthH + lowerWallH * 0.5, depth * 0.5);
  house.add(frontWall);

  const backWall = new THREE.Mesh(frontBackGeo, mats.tinWall);
  backWall.position.set(0, plinthH + lowerWallH * 0.5, -depth * 0.5);
  backWall.rotation.y = Math.PI;
  house.add(backWall);

  const sideGeo = createCorrugatedSheetGeometry({
    width: depth,
    height: wallH,
    wavePitch,
    amp: 0.0029,
    axis: 'x',
  });
  const leftWall = new THREE.Mesh(sideGeo, mats.tinWall);
  leftWall.position.set(-width * 0.5, plinthH + wallH * 0.5, 0);
  leftWall.rotation.y = -Math.PI / 2;
  house.add(leftWall);

  const rightWall = new THREE.Mesh(sideGeo, mats.tinWall);
  rightWall.position.set(width * 0.5, plinthH + wallH * 0.5, 0);
  rightWall.rotation.y = Math.PI / 2;
  house.add(rightWall);

  // 4. AUTHENTIC WOVEN BAMBOO MAT FRIEZE (Chatai / Bera — ref-02, ref-03, ref-08!)
  const friezeBox = new THREE.Mesh(new THREE.BoxGeometry(width + 0.006, friezeH + 0.006, depth + 0.006), mats.bambooMat);
  friezeBox.position.set(0, plinthH + lowerWallH + friezeH * 0.5, 0);
  house.add(friezeBox);

  const beamMat = mats.darkWood;
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.014, 0.01, 0.014), beamMat);
  frontBeam.position.set(0, plinthH + lowerWallH, depth * 0.5 + 0.003);
  house.add(frontBeam);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cPost = new THREE.Mesh(new THREE.BoxGeometry(0.013, wallH, 0.013), beamMat);
      cPost.position.set(sx * (width * 0.5 + 0.002), plinthH + wallH * 0.5, sz * (depth * 0.5 + 0.002));
      house.add(cPost);
    }
  }

  // 5. RECESSED RUSTIC DARK WOODEN DOOR & SHUTTERED WINDOWS
  const doorW = width * 0.16;
  const doorH = lowerWallH * 0.88;
  const doorRecess = new THREE.Mesh(
    new THREE.BoxGeometry(doorW, doorH, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x140d08, roughness: 0.98 })
  );
  doorRecess.position.set(width * 0.04, plinthH + doorH * 0.5, depth * 0.5 + 0.001);
  house.add(doorRecess);

  const dFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.012, doorH + 0.008, 0.022), beamMat);
  dFrameL.position.set(width * 0.04 - doorW * 0.5, plinthH + doorH * 0.5, depth * 0.5 + 0.004);
  const dFrameR = dFrameL.clone();
  dFrameR.position.x = width * 0.04 + doorW * 0.5;
  const dFrameTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.024, 0.012, 0.022), beamMat);
  dFrameTop.position.set(width * 0.04, plinthH + doorH + 0.002, depth * 0.5 + 0.004);
  const dPanel = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.86, doorH * 0.94, 0.012), mats.weatheredTimber);
  dPanel.position.set(width * 0.04, plinthH + doorH * 0.48, depth * 0.5 + 0.005);
  house.add(dFrameL, dFrameR, dFrameTop, dPanel);

  const winW = width * 0.125;
  const winH = lowerWallH * 0.44;
  const addWindow = (wx, wy, wz, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(winW, winH, 0.016),
      new THREE.MeshStandardMaterial({ color: 0x150e0a, roughness: 0.95 })
    );
    wg.add(recess);
    const fThick = 0.01;
    const topF = new THREE.Mesh(new THREE.BoxGeometry(winW + fThick * 2, fThick, 0.022), beamMat);
    topF.position.y = winH * 0.5;
    const botF = topF.clone();
    botF.position.y = -winH * 0.5;
    const lF = new THREE.Mesh(new THREE.BoxGeometry(fThick, winH, 0.022), beamMat);
    lF.position.x = -winW * 0.5;
    const rF = lF.clone();
    rF.position.x = winW * 0.5;
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.005, winH, 0.018), beamMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.005, 0.018), beamMat);
    wg.add(topF, botF, lF, rF, barV, barH);
    house.add(wg);
  };

  addWindow(-width * 0.26, plinthH + lowerWallH * 0.58, depth * 0.5 + 0.004, 0);
  addWindow(width * 0.31, plinthH + lowerWallH * 0.58, depth * 0.5 + 0.004, 0);
  addWindow(-width * 0.5 - 0.004, plinthH + lowerWallH * 0.56, 0, -Math.PI / 2);
  addWindow(width * 0.5 + 0.004, plinthH + lowerWallH * 0.56, 0, Math.PI / 2);

  // 6. AUTHENTIC 4-SLOPED CHAR-CHALA 3D CORRUGATED TIN MAIN ROOF!
  const roofH = wallH * 0.58;
  const overhang = 0.058;
  const rW = width + overhang * 2;
  const rD = depth + overhang * 2;
  const ridgeLen = Math.max(width * 0.52, width - depth * 0.68);

  const mainRoof = createCorrugatedHippedRoof({
    width: rW,
    depth: rD,
    ridgeLen,
    roofH,
    wavePitch,
    amp: 0.0033,
    tinRoofMat: mats.tinRoof,
    flashingMat: mats.tinFlashing,
  });
  mainRoof.position.y = plinthH + wallH - 0.004;
  house.add(mainRoof);

  // 7. FRONT COVERED VERANDA (Baranda)
  if (verandaDepth > 0) {
    const vz = depth * 0.5 + verandaDepth;
    const vPostH = lowerWallH * 0.94;
    const postXs = [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46];

    postXs.forEach((px, i) => {
      const crookX = (rand() - 0.5) * 0.006;
      const crookZ = (rand() - 0.5) * 0.005;
      const post = createTaperedBranch(
        [
          [px, plinthH, vz - 0.012],
          [px + crookX, plinthH + vPostH * 0.5, vz - 0.012 + crookZ],
          [px, plinthH + vPostH + 0.004, vz - 0.012],
        ],
        0.0105,
        0.009,
        7,
        5,
        mats.barkLight,
        { flareAmt: 0.12, gnarlAmp: 0.04 }
      );
      house.add(post);

      if (i === 0) {
        house.add(
          createStrut(
            [postXs[0] - 0.02, plinthH + vPostH, vz - 0.012],
            [postXs[postXs.length - 1] + 0.02, plinthH + vPostH, vz - 0.012],
            0.0072,
            mats.barkLight,
            6
          )
        );
      }
    });

    const vDrop = lowerWallH * 0.14;
    const vRun = verandaDepth + 0.058;
    const vSlopeLen = Math.hypot(vRun, vDrop);
    const vRoofGeo = createCorrugatedSheetGeometry({
      width: width + overhang * 1.75,
      height: vSlopeLen,
      wavePitch,
      amp: 0.0031,
      axis: 'x',
    });
    const vRoof = new THREE.Mesh(vRoofGeo, mats.tinRoof);
    vRoof.rotation.x = -Math.PI / 2 + Math.atan2(vDrop, vRun);
    vRoof.position.set(0, plinthH + vPostH + vDrop * 0.45, depth * 0.5 + verandaDepth * 0.5 + 0.022);
    house.add(vRoof);

    if (showClothesline) {
      const railZ = vz + 0.048;
      const railH = vPostH * 0.72;
      const railSpan = width * 0.78;
      for (const side of [-1, 1]) {
        const rx = side * railSpan * 0.5;
        const rPost = createTaperedBranch(
          [
            [rx, 0, railZ],
            [rx + side * 0.004, (plinthH + railH) * 0.5, railZ],
            [rx, plinthH + railH + 0.018, railZ],
          ],
          0.011,
          0.009,
          7,
          5,
          mats.barkLight,
          { flareAmt: 0.1 }
        );
        house.add(rPost);

        for (let k = 0; k < 3; k++) {
          const ropeKnot = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0042, 6, 10), mats.rope);
          ropeKnot.position.set(rx, plinthH + railH, railZ);
          ropeKnot.rotation.set(k * 0.9, k * 1.1, 0.5);
          house.add(ropeKnot);
        }
      }

      const dryingBar = createTaperedBranch(
        [
          [-railSpan * 0.5 - 0.032, plinthH + railH, railZ],
          [0, plinthH + railH - 0.004, railZ],
          [railSpan * 0.5 + 0.032, plinthH + railH, railZ],
        ],
        0.0085,
        0.008,
        7,
        6,
        mats.barkLight,
        { flareAmt: 0 }
      );
      house.add(dryingBar);

      // Authentic matte muted weathered cotton gamchas matching ref-02 & ref-03!
      const cloths = [
        { frac: -0.32, w: width * 0.11, h: railH * 0.62, col: 0x1b6d54 },
        { frac: -0.11, w: width * 0.072, h: railH * 0.44, col: 0xcfa01b },
        { frac: 0.11, w: width * 0.1, h: railH * 0.58, col: 0x942c2a },
        { frac: 0.31, w: width * 0.12, h: railH * 0.44, col: 0x2d5b9c },
      ];
      cloths.forEach((cl, idx) => {
        const mesh = createDrapedCloth({
          width: cl.w,
          dropH: cl.h,
          color: cl.col,
          fabricNormal: fabricNormal || mats.fabricNormal || null,
          seed: idx + seed,
        });
        mesh.position.set(cl.frac * railSpan, plinthH + railH, railZ);
        house.add(mesh);
      });
    }

    // Authentic village craft detail: weathered red half-bricks weighting down veranda tin eave corners!
    const brickMat = getStandardMat(0x8e442c, 0.92, 0.0);
    const brickGeo = new THREE.BoxGeometry(0.022, 0.01, 0.014);
    for (const bx of [-width * 0.44, width * 0.43]) {
      const brick = new THREE.Mesh(brickGeo, brickMat);
      brick.position.set(bx, plinthH + vPostH + 0.014, depth * 0.5 + verandaDepth + 0.015);
      brick.rotation.set(0.14, (rand() - 0.5) * 0.5, 0);
      house.add(brick);
    }

    const pot1 = createWaterPot({ radius: 0.018, material: mats.metalPot });
    pot1.position.set(-width * 0.06, plinthH, depth * 0.5 + 0.035);
    const pot2 = createWaterPot({ radius: 0.013, material: mats.metalPot });
    pot2.position.set(-width * 0.12, plinthH, depth * 0.5 + 0.038);
    const pot3 = createWaterPot({ radius: 0.016, material: mats.metalPot });
    pot3.position.set(width * 0.32, plinthH, vz - 0.035);
    house.add(pot1, pot2, pot3);

    const piri = new THREE.Group();
    const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.03), mats.weatheredTimber);
    pTop.position.y = 0.016;
    const pLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.026), mats.darkWood);
    pLeg1.position.set(-0.02, 0.007, 0);
    const pLeg2 = pLeg1.clone();
    pLeg2.position.x = 0.02;
    piri.add(pTop, pLeg1, pLeg2);
    piri.position.set(-width * 0.25, plinthH, depth * 0.5 + 0.042);
    house.add(piri);
  }

  return setShadows(house, true, true);
}

// =========================================================================
// 5. SEPARATE RUSTIC KITCHEN SHED (Ranna Ghor) — MIDDLE MODEL ONLY (ref-03 & ref-05!)
// =========================================================================
export function createKitchenShed({ mats, seed = 55 }) {
  const g = new THREE.Group();
  const w = 0.34;
  const d = 0.26;
  const h = 0.175;
  const plinthH = 0.026;
  const gableH = 0.078;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, plinthH, d + 0.04), mats.plinth);
  plinth.position.y = plinthH * 0.5;
  g.add(plinth);
  const doorstep = new THREE.Mesh(new THREE.BoxGeometry(0.11, plinthH * 0.72, 0.036), mats.plinth);
  doorstep.position.set(-0.02, plinthH * 0.36, d * 0.5 + 0.028);
  g.add(doorstep);

  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.018, h - 0.01, d - 0.018),
    new THREE.MeshStandardMaterial({ color: 0x160f0a, roughness: 0.98 })
  );
  inner.position.y = plinthH + h * 0.5;
  g.add(inner);

  const innerBundle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), mats.straw);
  innerBundle.scale.set(1.2, 0.7, 0.9);
  innerBundle.position.set(-0.01, plinthH + 0.025, 0.02);
  g.add(innerBundle);

  const doorW = 0.095;
  const leftSecW = (w - doorW) * 0.45;
  const rightSecW = w - doorW - leftSecW;

  const frontL = new THREE.Mesh(
    createCorrugatedSheetGeometry({ width: leftSecW, height: h, wavePitch: 0.012, amp: 0.0031, axis: 'y' }),
    mats.tinHoriz
  );
  frontL.position.set(-w * 0.5 + leftSecW * 0.5, plinthH + h * 0.5, d * 0.5);
  g.add(frontL);

  const frontR = new THREE.Mesh(
    createCorrugatedSheetGeometry({ width: rightSecW, height: h, wavePitch: 0.012, amp: 0.0031, axis: 'y' }),
    mats.tinHoriz
  );
  frontR.position.set(w * 0.5 - rightSecW * 0.5, plinthH + h * 0.5, d * 0.5);
  g.add(frontR);

  const frontHeaderH = h * 0.2;
  const frontTop = new THREE.Mesh(
    createCorrugatedSheetGeometry({ width: doorW + 0.01, height: frontHeaderH, wavePitch: 0.012, amp: 0.0029, axis: 'y' }),
    mats.tinHoriz
  );
  frontTop.position.set(-w * 0.5 + leftSecW + doorW * 0.5, plinthH + h - frontHeaderH * 0.5, d * 0.5);
  g.add(frontTop);

  const backW = new THREE.Mesh(
    createCorrugatedSheetGeometry({ width: w, height: h, wavePitch: 0.012, amp: 0.0031, axis: 'y' }),
    mats.tinHoriz
  );
  backW.position.set(0, plinthH + h * 0.5, -d * 0.5);
  backW.rotation.y = Math.PI;
  g.add(backW);

  const sideGeo = createCorrugatedSheetGeometry({ width: d, height: h, wavePitch: 0.012, amp: 0.0031, axis: 'y' });
  const sideL = new THREE.Mesh(sideGeo, mats.tinHoriz);
  sideL.position.set(-w * 0.5, plinthH + h * 0.5, 0);
  sideL.rotation.y = -Math.PI / 2;
  const sideR = new THREE.Mesh(sideGeo, mats.tinHoriz);
  sideR.position.set(w * 0.5, plinthH + h * 0.5, 0);
  sideR.rotation.y = Math.PI / 2;
  g.add(sideL, sideR);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w * 0.5, 0);
  gableShape.lineTo(w * 0.5, 0);
  gableShape.lineTo(0, gableH);
  gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  const fGable = new THREE.Mesh(gableGeo, mats.tinWall);
  fGable.position.set(0, plinthH + h, d * 0.5 + 0.002);
  const bGable = new THREE.Mesh(gableGeo, mats.tinWall);
  bGable.position.set(0, plinthH + h, -d * 0.5 - 0.002);
  bGable.rotation.y = Math.PI;
  g.add(fGable, bGable);

  const slopeRun = w * 0.5 + 0.04;
  const slopeLen = Math.hypot(slopeRun, gableH);
  const slopeAng = Math.atan2(gableH, slopeRun);
  const roofPanelGeo = createCorrugatedSheetGeometry({
    width: d + 0.08,
    height: slopeLen,
    wavePitch: 0.0125,
    amp: 0.0031,
    axis: 'x',
  });

  const roofL = new THREE.Mesh(roofPanelGeo, mats.tinRoof);
  roofL.rotation.order = 'YXZ';
  roofL.rotation.y = -Math.PI / 2;
  roofL.rotation.x = -Math.PI / 2 + slopeAng;
  roofL.position.set(-slopeRun * 0.5, plinthH + h + gableH * 0.5 + 0.004, 0);
  g.add(roofL);

  const roofR = new THREE.Mesh(roofPanelGeo, mats.tinRoof);
  roofR.rotation.order = 'YXZ';
  roofR.rotation.y = Math.PI / 2;
  roofR.rotation.x = -Math.PI / 2 + slopeAng;
  roofR.position.set(slopeRun * 0.5, plinthH + h + gableH * 0.5 + 0.004, 0);
  g.add(roofR);

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, d + 0.085, 4), mats.tinFlashing);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, plinthH + h + gableH + 0.005, 0);
  g.add(ridge);

  const chimMat = new THREE.MeshStandardMaterial({ color: 0x454442, metalness: 0.45, roughness: 0.65 });
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.095, 8), chimMat);
  chim.position.set(-0.07, plinthH + h + gableH + 0.02, -0.05);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.014, 8), chimMat);
  cap.position.set(-0.07, plinthH + h + gableH + 0.072, -0.05);
  g.add(chim, cap);

  const rand = seededRandom(seed);
  for (let i = 0; i < 8; i++) {
    const lx = w * 0.5 + 0.032 + (i % 3) * 0.012;
    const ly = 0.009 + Math.floor(i / 3) * 0.013;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0075, 0.085 + rand() * 0.02, 6), mats.bark);
    log.rotation.x = Math.PI / 2 + (rand() - 0.5) * 0.18;
    log.rotation.z = (rand() - 0.5) * 0.25;
    log.position.set(lx, ly, 0.02 + (rand() - 0.5) * 0.02);
    g.add(log);
  }

  g.add(createStrut([w * 0.5 + 0.03, 0, d * 0.22], [w * 0.46, plinthH + h + 0.02, d * 0.25], 0.0055, mats.bark, 5));
  g.add(createStrut([w * 0.5 + 0.04, 0, d * 0.44], [w * 0.48, plinthH + h - 0.01, d * 0.42], 0.005, mats.bark, 5));

  const roofVine = createClimbingRoofVine({
    pathPoints: [
      [w * 0.5 + 0.02, 0.02, d * 0.34],
      [w * 0.5 + 0.015, plinthH + h * 0.55, d * 0.32],
      [w * 0.46, plinthH + h + 0.018, d * 0.28],
      [w * 0.24, plinthH + h + gableH * 0.62, d * 0.16],
      [0.02, plinthH + h + gableH + 0.01, -0.02],
    ],
    thickness: 0.034,
    seed: seed + 19,
    mats,
  });
  g.add(roofVine);

  const kolshi = createWaterPot({ radius: 0.019, material: mats.clayPot });
  kolshi.position.set(-w * 0.36, plinthH, d * 0.5 + 0.024);
  g.add(kolshi);

  return setShadows(g, true, true);
}

// =========================================================================
// 6. OPEN-SIDED COW HOUSE (Goyal Ghor) WITH MANGER, WATER TROUGH & DESHI COWS + CALF
// =========================================================================
export function createCowShed({ mats }) {
  const cowShed = new THREE.Group();
  const csW = 0.56;
  const csD = 0.36;
  const frontH = 0.245;
  const backH = 0.2;

  // Raised plastered cattle plinth with drainage lip
  const csFloor = new THREE.Mesh(new THREE.BoxGeometry(csW + 0.03, 0.024, csD + 0.03), mats.plinth);
  csFloor.position.y = 0.012;
  cowShed.add(csFloor);

  // Sturdy bamboo corner & center posts (sloped roof higher in front so cows are clearly visible!)
  const postXs = [-csW / 2 + 0.02, 0, csW / 2 - 0.02];
  const postZs = [-csD / 2 + 0.02, csD / 2 - 0.02];
  const knotGeo = new THREE.TorusGeometry(0.014, 0.0038, 6, 10);
  for (const cx of postXs) {
    for (const cz of postZs) {
      const h = cz > 0 ? frontH : backH;
      cowShed.add(createStrut([cx, 0.02, cz], [cx, h, cz], 0.0115, mats.bamboo, 7));
      const knot = new THREE.Mesh(knotGeo, mats.rope);
      knot.position.set(cx, h - 0.005, cz);
      knot.rotation.x = Math.PI / 2;
      cowShed.add(knot);
    }
  }
  // Top bamboo eaves beams & cross rafters
  cowShed.add(createStrut([-csW / 2 - 0.01, frontH, csD / 2 - 0.02], [csW / 2 + 0.01, frontH, csD / 2 - 0.02], 0.009, mats.bamboo, 6));
  cowShed.add(createStrut([-csW / 2 - 0.01, backH, -csD / 2 + 0.02], [csW / 2 + 0.01, backH, -csD / 2 + 0.02], 0.009, mats.bamboo, 6));
  for (const cx of postXs) {
    cowShed.add(createStrut([cx, backH + 0.006, -csD / 2 - 0.01], [cx, frontH + 0.006, csD / 2 + 0.01], 0.008, mats.bamboo, 6));
  }

  // Woven bamboo half-wall windbreak along back & left side (front & right stay WIDE OPEN!)
  const backGuard = new THREE.Mesh(new THREE.BoxGeometry(csW - 0.04, 0.115, 0.012), mats.bambooMat);
  backGuard.position.set(0, 0.08, -csD / 2 + 0.02);
  cowShed.add(backGuard);
  const leftGuard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.105, csD - 0.04), mats.bambooMat);
  leftGuard.position.set(-csW / 2 + 0.02, 0.075, 0);
  cowShed.add(leftGuard);

  // Sloped 3D corrugated tin shed roof pitching gently to the back so front stays bright & open
  const roofSlope = Math.atan2(frontH - backH, csD - 0.04);
  const roofRun = Math.hypot(csD + 0.1, frontH - backH);
  const csRoofGeo = createCorrugatedSheetGeometry({
    width: csW + 0.09,
    height: roofRun,
    wavePitch: 0.013,
    amp: 0.0028,
    axis: 'x',
  });
  const csRoof = new THREE.Mesh(csRoofGeo, mats.tinRoof);
  csRoof.rotation.x = -Math.PI / 2 - roofSlope;
  csRoof.position.set(0, (frontH + backH) * 0.5 + 0.018, 0);
  cowShed.add(csRoof);

  // Cast-concrete feed manger (Chari) heaped with golden hay + round cement water trough (Nanda)!
  const manger = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.08), mats.concreteRing);
  manger.position.set(-0.05, 0.048, -csD / 2 + 0.074);
  cowShed.add(manger);
  const hayFill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.056), mats.straw);
  hayFill.position.set(-0.05, 0.078, -csD / 2 + 0.074);
  cowShed.add(hayFill);

  const waterBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.046, 14), mats.concreteRing);
  waterBowl.position.set(0.19, 0.046, -csD / 2 + 0.08);
  const bowlWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.04, 12),
    getStandardMat(0x2e6478, 0.14, 0.1)
  );
  bowlWater.rotation.x = -Math.PI / 2;
  bowlWater.position.set(0.19, 0.068, -csD / 2 + 0.08);
  cowShed.add(waterBowl, bowlWater);

  // 2 Lifelike Bangladeshi Deshi Cows inside open shed + 1 adorable Deshi calf at the front!
  // Cow 1: Warm chestnut-brown Deshi Zebu munching hay from the manger (full side silhouette visible!)
  const cow1 = createCow({ scale: 1.04, coatColor: 0x8d4e2a, spotColor: 0xeae0cc, headDown: true });
  cow1.position.set(-0.12, 0.024, 0.04);
  cow1.rotation.y = Math.PI * 0.36;
  cowShed.add(cow1);

  // Cow 2: Classic cream-white & dark-brown dappled Deshi cow standing alert facing courtyard!
  const cow2 = createCow({ scale: 0.96, coatColor: 0xe6dcc6, spotColor: 0x5c3b20, headDown: false });
  cow2.position.set(0.14, 0.024, 0.05);
  cow2.rotation.y = -Math.PI * 0.28;
  cowShed.add(cow2);

  // Tether ropes linking cows gently to shed posts
  cowShed.add(createStrut([-0.06, 0.1, -0.04], [-0.02, 0.08, -csD / 2 + 0.03], 0.0024, mats.rope, 4));
  cowShed.add(createStrut([0.19, 0.12, 0.08], [csW / 2 - 0.02, 0.1, csD / 2 - 0.02], 0.0024, mats.rope, 4));

  // Adorable brown-spotted Deshi calf standing just outside the open front step!
  const calf = createCow({ scale: 0.96, coatColor: 0xa46234, spotColor: 0xf0e8d8, isCalf: true });
  calf.position.set(0.06, 0.0, csD / 2 + 0.085);
  calf.rotation.y = -Math.PI * 0.16;
  cowShed.add(calf);

  return setShadows(cowShed, true, true);
}

// =========================================================================
// 7. ELEVATED BAMBOO/TIN POULTRY COOP (Murgi Palon) + PECKING CHICKENS
// =========================================================================
export function createPoultryCoop({ mats, henGlb = null }) {
  const poultryGroup = new THREE.Group();
  const coopW = 0.19;
  const coopD = 0.14;
  const coopH = 0.095;
  const legH = 0.048;

  for (const lx of [-coopW / 2 + 0.012, coopW / 2 - 0.012]) {
    for (const lz of [-coopD / 2 + 0.012, coopD / 2 - 0.012]) {
      poultryGroup.add(createStrut([lx, 0, lz], [lx, legH, lz], 0.0055, mats.bamboo, 6));
    }
  }
  const coopBox = new THREE.Mesh(new THREE.BoxGeometry(coopW, coopH, coopD), mats.bambooMat);
  coopBox.position.y = legH + coopH / 2;
  poultryGroup.add(coopBox);

  const coopDoor = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.056, 0.008), getStandardMat(0x1a120c, 0.96, 0.0));
  coopDoor.position.set(0, legH + 0.032, coopD / 2 + 0.003);
  poultryGroup.add(coopDoor);

  const coopRoofGeo = createCorrugatedSheetGeometry({
    width: coopW + 0.055,
    height: coopD + 0.055,
    wavePitch: 0.012,
    amp: 0.0024,
    axis: 'x',
  });
  const coopRoof = new THREE.Mesh(coopRoofGeo, mats.tinRoof);
  coopRoof.rotation.x = -Math.PI / 2 + 0.16;
  coopRoof.position.set(0, legH + coopH + 0.011, 0);
  poultryGroup.add(coopRoof);

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.005, 0.095), mats.weatheredTimber);
  ramp.position.set(0, legH * 0.5, coopD / 2 + 0.036);
  ramp.rotation.x = 0.55;
  poultryGroup.add(ramp);

  const chickConfigs = [
    [-0.14, 0.06, 0.5, 0x9c421d],
    [-0.08, 0.16, 2.2, 0xded7ca],
    [0.02, 0.19, 1.1, 0x7c2d14],
    [0.14, 0.15, 3.6, 0xb88234],
    [0.19, 0.03, 4.4, 0x332e2b],
    [-0.18, -0.05, 5.2, 0xd8cfc0],
    [0.08, -0.14, 2.8, 0x8f3718],
  ];
  chickConfigs.forEach(([cx, cz, rot, col], idx) => {
    if (henGlb) {
      const ch = henGlb.clone(true);
      const s = 0.50 + (idx % 3) * 0.04;
      ch.scale.setScalar(s);
      ch.rotation.set(0, rot, 0);
      ch.position.set(0, 0, 0);
      ch.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(ch);
      ch.position.set(cx, -box.min.y, cz);
      poultryGroup.add(ch);
    } else {
      const ch = createChicken({ scale: 0.94, color: col });
      ch.position.set(cx, 0, cz);
      ch.rotation.y = rot;
      poultryGroup.add(ch);
    }
  });

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.014, 10), mats.clayPot);
  bowl.position.set(0.06, 0.007, 0.11);
  poultryGroup.add(bowl);
  return setShadows(poultryGroup, true, true);
}

// =========================================================================
// 8. HYGIENIC RURAL SANITARY TOILET CABIN + HANDWASHING BASIN
// =========================================================================
export function createSanitaryToilet({ mats }) {
  const toiletGroup = new THREE.Group();
  const tw = 0.22;
  const td = 0.22;
  const th = 0.27;

  const tBase = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.06, 0.026, td + 0.075), mats.concreteRing);
  tBase.position.set(0, 0.013, 0.01);
  toiletGroup.add(tBase);

  const tInner = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.012, th - 0.008, td - 0.012), getStandardMat(0x1a1512, 0.95, 0.0));
  tInner.position.y = 0.026 + th * 0.5;
  toiletGroup.add(tInner);

  const tWallGeo = createCorrugatedSheetGeometry({ width: tw, height: th, wavePitch: 0.012, amp: 0.0025, axis: 'x' });
  const tFront = new THREE.Mesh(tWallGeo, mats.tinWall);
  tFront.position.set(0, 0.026 + th * 0.5, td * 0.5);
  const tBack = new THREE.Mesh(tWallGeo, mats.tinWall);
  tBack.position.set(0, 0.026 + th * 0.5, -td * 0.5);
  tBack.rotation.y = Math.PI;
  const tLeft = new THREE.Mesh(tWallGeo, mats.tinWall);
  tLeft.position.set(-tw * 0.5, 0.026 + th * 0.5, 0);
  tLeft.rotation.y = -Math.PI / 2;
  const tRight = new THREE.Mesh(tWallGeo, mats.tinWall);
  tRight.position.set(tw * 0.5, 0.026 + th * 0.5, 0);
  tRight.rotation.y = Math.PI / 2;
  toiletGroup.add(tFront, tBack, tLeft, tRight);

  const tDoor = new THREE.Mesh(new THREE.BoxGeometry(0.11, th * 0.82, 0.014), mats.weatheredTimber);
  tDoor.position.set(0, 0.026 + th * 0.41, td * 0.5 + 0.004);
  toiletGroup.add(tDoor);

  const tRoofGeo = createCorrugatedSheetGeometry({
    width: tw + 0.07,
    height: td + 0.085,
    wavePitch: 0.012,
    amp: 0.0026,
    axis: 'x',
  });
  const tRoof = new THREE.Mesh(tRoofGeo, mats.tinRoof);
  tRoof.rotation.x = -Math.PI / 2 + 0.16;
  tRoof.position.set(0, 0.026 + th + 0.016, 0);
  toiletGroup.add(tRoof);

  const pvcMat = getStandardMat(0xcfd6da, 0.44, 0.0);
  toiletGroup.add(createStrut([0.07, 0.03, -td / 2 - 0.02], [0.07, 0.03 + th + 0.1, -td / 2 - 0.02], 0.0085, pvcMat, 8));
  const septicRing = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.024, 14), mats.concreteRing);
  septicRing.position.set(0, 0.012, -td / 2 - 0.082);
  toiletGroup.add(septicRing);

  return setShadows(toiletGroup, true, true);
}

