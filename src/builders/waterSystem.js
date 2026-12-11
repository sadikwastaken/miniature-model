import * as THREE from 'three';
import { setShadows, createStrut, createPipeRun, getStandardMat } from '../core/geometryPool.js';

// =========================================================================
// ELEVATED BLUE WATER TANK + BLUE-PAINTED STRUCTURAL STEEL FRAME TOWER
// (No hand tube-well — uses clean concealed submersible borewell feed riser!)
// =========================================================================
export function createOverheadWaterTankStation({ mats }) {
  const platY = 0.45;
  const footSpread = 0.135;
  const topSpread = 0.105;
  const tankH = 0.245;
  const tankR = 0.104;
  const tankBaseY = platY + 0.021;

  const towerRoot = new THREE.Group();
  towerRoot.name = 'water_tank_station';

  // Clean cast-concrete tower pad
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.35), mats.concreteRing);
  apron.position.y = 0.01;
  towerRoot.add(apron);

  // Compact ground borewell collar & vertical pump motor housing neatly under the tower
  const boreCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.022, 12), mats.concreteRing);
  boreCollar.position.set(-0.04, 0.028, 0.03);
  const pumpHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.046, 10), getStandardMat(0x2c4257, 0.48, 0.55));
  pumpHousing.position.set(-0.04, 0.056, 0.03);
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0022, 6, 10), getStandardMat(0xa82824, 0.42, 0.3));
  valveWheel.position.set(-0.02, 0.068, 0.03);
  valveWheel.rotation.y = Math.PI / 2;
  towerRoot.add(boreCollar, pumpHousing, valveWheel);

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const levels = [0.04, platY * 0.5, platY];

  // --- BLUE-PAINTED STRUCTURAL STEEL ANGLE-IRON FRAME TOWER ---
  const blueSteelMat = mats.blueSteel || getStandardMat(0x1b5eb0, 0.34, 0.48);
  const blueSteelDarkMat = getStandardMat(0x124382, 0.38, 0.54);
  const steelTower = new THREE.Group();
  steelTower.name = 'tower_steel';
  const pedGeo = new THREE.BoxGeometry(0.044, 0.034, 0.044);
  const plateGeo = new THREE.BoxGeometry(0.032, 0.006, 0.032);
  corners.forEach(([sx, sz]) => {
    const ped = new THREE.Mesh(pedGeo, mats.concreteRing);
    ped.position.set(sx * footSpread, 0.026, sz * footSpread);
    const basePlate = new THREE.Mesh(plateGeo, blueSteelDarkMat);
    basePlate.position.set(sx * footSpread, 0.045, sz * footSpread);
    steelTower.add(ped, basePlate);
    steelTower.add(
      createStrut([sx * footSpread, 0.045, sz * footSpread], [sx * topSpread, platY, sz * topSpread], 0.0115, blueSteelMat, 4)
    );
  });

  for (let lv = 0; lv < levels.length - 1; lv++) {
    const yA = Math.max(0.05, levels[lv]);
    const yB = levels[lv + 1];
    const sA = THREE.MathUtils.lerp(footSpread, topSpread, yA / platY);
    const sB = THREE.MathUtils.lerp(footSpread, topSpread, yB / platY);
    for (let i = 0; i < 4; i++) {
      const [sx1, sz1] = corners[i];
      const [sx2, sz2] = corners[(i + 1) % 4];
      steelTower.add(createStrut([sx1 * sB, yB, sz1 * sB], [sx2 * sB, yB, sz2 * sB], 0.0082, blueSteelMat, 4));
      steelTower.add(createStrut([sx1 * sA, yA, sz1 * sA], [sx2 * sB, yB, sz2 * sB], 0.0058, blueSteelMat, 4));
      steelTower.add(createStrut([sx2 * sA, yA, sz2 * sA], [sx1 * sB, yB, sz1 * sB], 0.0058, blueSteelMat, 4));
    }
  }
  const steelDeck = new THREE.Mesh(
    new THREE.BoxGeometry((topSpread + 0.042) * 2, 0.015, (topSpread + 0.042) * 2),
    blueSteelDarkMat
  );
  steelDeck.position.y = platY + 0.009;
  steelTower.add(steelDeck);

  // Subtle painted-steel platform edge rim & front maintenance ladder
  const rimS = topSpread + 0.042;
  for (let i = 0; i < 4; i++) {
    const [sx1, sz1] = corners[i];
    const [sx2, sz2] = corners[(i + 1) % 4];
    steelTower.add(createStrut([sx1 * rimS, platY + 0.018, sz1 * rimS], [sx2 * rimS, platY + 0.018, sz2 * rimS], 0.0045, blueSteelMat, 4));
  }

  for (const lx of [-0.036, 0.036]) {
    steelTower.add(createStrut([lx, 0.02, footSpread + 0.032], [lx, platY + 0.03, topSpread + 0.032], 0.0052, blueSteelMat, 4));
  }
  for (let r = 1; r <= 7; r++) {
    const t = r / 8;
    const ry = THREE.MathUtils.lerp(0.03, platY + 0.02, t);
    const rz = THREE.MathUtils.lerp(footSpread + 0.032, topSpread + 0.032, t);
    steelTower.add(createStrut([-0.036, ry, rz], [0.036, ry, rz], 0.0038, blueSteelDarkMat, 6));
  }
  towerRoot.add(setShadows(steelTower, true, true));

  // --- RIBBED BLUE OVERHEAD WATER TANK (< 0.77ft height, safely inside 1ft acrylic lid!) ---
  const tankMesh = new THREE.Mesh(new THREE.CylinderGeometry(tankR, tankR * 1.02, tankH, 24), mats.blueTank);
  tankMesh.position.y = tankBaseY + tankH * 0.5;
  towerRoot.add(tankMesh);

  const tankShoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(tankR * 0.72, tankR, 0.025, 20),
    getStandardMat(0x135399, 0.4, 0.04)
  );
  tankShoulder.position.y = tankBaseY + tankH + 0.012;
  const tankLid = new THREE.Mesh(
    new THREE.CylinderGeometry(tankR * 0.42, tankR * 0.44, 0.021, 16),
    getStandardMat(0x0c386b, 0.44, 0.04)
  );
  tankLid.position.y = tankBaseY + tankH + 0.031;
  towerRoot.add(tankShoulder, tankLid);

  function setTowerMaterial() {
    // Fixed blue-painted steel frame tower
  }

  return { group: setShadows(towerRoot, true, true), setTowerMaterial, tankBaseY, tankH };
}

/**
 * Discreet PVC water distribution pipe network from the overhead blue water tank
 * to the sanitary toilet handwash, main house utility tap, cow shed water trough, and vegetable garden standpipe.
 */
export function createWaterDistributionNetwork({
  tankX,
  tankZ,
  terrainH,
  tankBaseY,
  tankH,
  toiletBasinPos = [1.09, -0.48],
  houseTapPos = [0.43, -0.34],
  gardenTapPos = [-0.52, 0.3],
}) {
  const network = new THREE.Group();
  const supplyPipeMat = getStandardMat(0xc2cbd0, 0.46, 0.08);
  const tapBrassMat = getStandardMat(0xb68d3c, 0.36, 0.72);
  const rPipe = 0.0064;
  const dropX = tankX + 0.05;
  const dropZ = tankZ - 0.05;

  const runs = [
    // Clean vertical borewell riser up from pump housing into top of blue tank
    {
      r: rPipe * 0.88,
      pts: [
        [tankX - 0.04, terrainH + 0.06, tankZ + 0.03],
        [tankX - 0.04, terrainH + tankBaseY + tankH - 0.02, tankZ + 0.03],
        [tankX - 0.085, terrainH + tankBaseY + tankH - 0.02, tankZ + 0.02],
      ],
    },
    // Gravity downcomer from tank bottom
    {
      r: rPipe,
      pts: [
        [dropX, terrainH + tankBaseY + 0.018, dropZ],
        [dropX, terrainH + 0.011, dropZ],
      ],
    },
    // -> Sanitary toilet handwashing basin
    {
      r: rPipe * 0.76,
      pts: [
        [dropX, terrainH + 0.011, dropZ],
        [toiletBasinPos[0], terrainH + 0.011, dropZ],
        [toiletBasinPos[0], terrainH + 0.011, toiletBasinPos[1]],
        [toiletBasinPos[0], terrainH + 0.13, toiletBasinPos[1]],
      ],
    },
    // -> Main house right-side utility tap
    {
      r: rPipe * 0.76,
      pts: [
        [dropX, terrainH + 0.011, dropZ],
        [houseTapPos[0], terrainH + 0.011, dropZ],
        [houseTapPos[0], terrainH + 0.011, houseTapPos[1]],
        [houseTapPos[0], terrainH + 0.105, houseTapPos[1]],
      ],
    },
    // -> Vegetable garden standpipe tap routed cleanly along the rear & mid corridor
    {
      r: rPipe * 0.72,
      pts: [
        [houseTapPos[0], terrainH + 0.011, dropZ],
        [-0.58, terrainH + 0.011, dropZ],
        [-0.58, terrainH + 0.011, gardenTapPos[1]],
        [gardenTapPos[0], terrainH + 0.011, gardenTapPos[1]],
        [gardenTapPos[0], terrainH + 0.1, gardenTapPos[1]],
      ],
    },
  ];

  for (const run of runs) {
    network.add(createPipeRun(run.pts, run.r, supplyPipeMat));
  }

  // Tiny brass bibcock faucets at utility taps for realistic craft detail
  for (const [fx, fy, fz] of [
    [houseTapPos[0], terrainH + 0.105, houseTapPos[1]],
    [gardenTapPos[0], terrainH + 0.1, gardenTapPos[1]],
  ]) {
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 6), tapBrassMat);
    spout.rotation.x = Math.PI / 2;
    spout.position.set(fx, fy, fz + 0.008);
    network.add(spout);
  }

  return setShadows(network, true, true);
}
