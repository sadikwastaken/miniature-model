import * as THREE from 'three';
import { createStrut, setShadows } from '../core/geometryPool.js';

// =========================================================================
// 1. REAL 3D SINUSOIDAL CORRUGATED TIN SHEET & HIPPED CHAR-CHALA ROOF BUILDERS
//    Gives genuine scalloped wavy tin silhouettes along eaves and walls (ref-01..08)!
// =========================================================================
export function createCorrugatedSheetGeometry({
  width,
  height,
  wavePitch = 0.012,
  amp = 0.0031,
  axis = 'x',
  thickness = 0.0018,
}) {
  const waves = Math.max(5, Math.round((axis === 'x' ? width : height) / wavePitch));
  const segsU = axis === 'x' ? Math.min(136, waves * 4) : 2;
  const segsV = axis === 'y' ? Math.min(136, waves * 4) : 2;

  const cols = segsU + 1;
  const rows = segsV + 1;
  const vertCount = cols * rows;

  const positions = [];
  const uvs = [];
  const indices = [];

  const waveAt = (u, v) => {
    const t = axis === 'x' ? u : v;
    return Math.sin(t * waves * Math.PI * 2) * amp;
  };

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / segsV;
    const py = (v - 0.5) * height;
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / segsU;
      const px = (u - 0.5) * width;
      const pz = waveAt(u, v) + thickness * 0.5;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }
  for (let iy = 0; iy < rows; iy++) {
    const v = iy / segsV;
    const py = (v - 0.5) * height;
    for (let ix = 0; ix < cols; ix++) {
      const u = ix / segsU;
      const px = (u - 0.5) * width;
      const pz = waveAt(u, v) - thickness * 0.5;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segsV; iy++) {
    for (let ix = 0; ix < segsU; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  for (let iy = 0; iy < segsV; iy++) {
    for (let ix = 0; ix < segsU; ix++) {
      const a = vertCount + iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  for (let ix = 0; ix < segsU; ix++) {
    const f0 = ix;
    const f1 = ix + 1;
    const b0 = vertCount + f0;
    const b1 = vertCount + f1;
    indices.push(f0, b0, b1, f0, b1, f1);
  }
  for (let ix = 0; ix < segsU; ix++) {
    const f0 = segsV * cols + ix;
    const f1 = f0 + 1;
    const b0 = vertCount + f0;
    const b1 = vertCount + f1;
    indices.push(f0, f1, b1, f0, b1, b0);
  }
  for (let iy = 0; iy < segsV; iy++) {
    const f0 = iy * cols;
    const f1 = (iy + 1) * cols;
    const b0 = vertCount + f0;
    const b1 = vertCount + f1;
    indices.push(f0, f1, b1, f0, b1, b0);
  }
  for (let iy = 0; iy < segsV; iy++) {
    const f0 = iy * cols + segsU;
    const f1 = (iy + 1) * cols + segsU;
    const b0 = vertCount + f0;
    const b1 = vertCount + f1;
    indices.push(f0, b0, b1, f0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCorrugatedTrapezoidRoofSlope({
  bottomW,
  topW,
  slopeLen,
  wavePitch = 0.012,
  amp = 0.0032,
  thickness = 0.0018,
}) {
  const waves = Math.max(5, Math.round(bottomW / wavePitch));
  const segsU = Math.min(140, waves * 4);
  const segsV = 2;
  const cols = segsU + 1;
  const rows = segsV + 1;
  const vertCount = cols * rows;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let face = 0; face < 2; face++) {
    const zSign = face === 0 ? 1 : -1;
    for (let iy = 0; iy < rows; iy++) {
      const v = iy / segsV;
      const wRow = THREE.MathUtils.lerp(bottomW, topW, v);
      const py = v * slopeLen;
      for (let ix = 0; ix < cols; ix++) {
        const u = ix / segsU;
        const px = (u - 0.5) * wRow;
        const wave = Math.sin((px / wavePitch) * Math.PI * 2) * amp;
        const pz = wave + zSign * thickness * 0.5;
        positions.push(px, py, pz);
        uvs.push(px / Math.max(0.05, bottomW) + 0.5, v);
      }
    }
  }

  for (let iy = 0; iy < segsV; iy++) {
    for (let ix = 0; ix < segsU; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
      const ba = vertCount + a;
      const bb = vertCount + b;
      const bc = vertCount + c;
      const bd = vertCount + d;
      indices.push(ba, bd, bb, ba, bc, bd);
    }
  }

  for (let ix = 0; ix < segsU; ix++) {
    const f0 = ix;
    const f1 = ix + 1;
    const b0 = vertCount + f0;
    const b1 = vertCount + f1;
    indices.push(f0, b0, b1, f0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Full 4-Sloped Authentic Bangladeshi Char-Chala (Hipped) 3D Corrugated Tin Roof
 * with sleek folded oxidized metal ridge & hip flashing (Matches ref-01, ref-02, ref-04, ref-08!).
 */
export function createCorrugatedHippedRoof({
  width,
  depth,
  ridgeLen,
  roofH,
  wavePitch = 0.014,
  amp = 0.0033,
  tinRoofMat,
  flashingMat,
}) {
  const g = new THREE.Group();
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const hr = ridgeLen * 0.5;

  const fbSlopeLen = Math.hypot(hd, roofH);
  const fbTilt = Math.atan2(hd, roofH);
  const fbGeo = createCorrugatedTrapezoidRoofSlope({
    bottomW: width,
    topW: ridgeLen,
    slopeLen: fbSlopeLen,
    wavePitch,
    amp,
  });

  const frontSlope = new THREE.Mesh(fbGeo, tinRoofMat);
  frontSlope.position.set(0, 0, hd);
  frontSlope.rotation.x = -fbTilt;
  g.add(frontSlope);

  const backSlope = new THREE.Mesh(fbGeo, tinRoofMat);
  backSlope.position.set(0, 0, -hd);
  backSlope.rotation.order = 'YXZ';
  backSlope.rotation.y = Math.PI;
  backSlope.rotation.x = -fbTilt;
  g.add(backSlope);

  const hipRun = Math.max(0.02, hw - hr);
  const lrSlopeLen = Math.hypot(hipRun, roofH);
  const lrTilt = Math.atan2(hipRun, roofH);
  const lrGeo = createCorrugatedTrapezoidRoofSlope({
    bottomW: depth,
    topW: 0.004,
    slopeLen: lrSlopeLen,
    wavePitch,
    amp,
  });

  const leftSlope = new THREE.Mesh(lrGeo, tinRoofMat);
  leftSlope.position.set(-hw, 0, 0);
  leftSlope.rotation.order = 'YXZ';
  leftSlope.rotation.y = -Math.PI / 2;
  leftSlope.rotation.x = -lrTilt;
  g.add(leftSlope);

  const rightSlope = new THREE.Mesh(lrGeo, tinRoofMat);
  rightSlope.position.set(hw, 0, 0);
  rightSlope.rotation.order = 'YXZ';
  rightSlope.rotation.y = Math.PI / 2;
  rightSlope.rotation.x = -lrTilt;
  g.add(rightSlope);

  const soffit = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.015, depth - 0.015),
    new THREE.MeshStandardMaterial({ color: 0x221912, roughness: 0.96, side: THREE.DoubleSide })
  );
  soffit.rotation.x = Math.PI / 2;
  soffit.position.y = 0.003;
  g.add(soffit);

  // Sleek folded oxidized metal ridge cap & 4 crisp diagonal hip seams (not bulky cylinders!)
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.009, ridgeLen + 0.016, 4), flashingMat);
  ridgeCap.rotation.z = Math.PI / 2;
  ridgeCap.position.set(0, roofH + 0.003, 0);
  g.add(ridgeCap);

  const hipCorners = [
    [[-hr, roofH + 0.002, 0], [-hw, 0.003, hd]],
    [[-hr, roofH + 0.002, 0], [-hw, 0.003, -hd]],
    [[hr, roofH + 0.002, 0], [hw, 0.003, hd]],
    [[hr, roofH + 0.002, 0], [hw, 0.003, -hd]],
  ];
  hipCorners.forEach(([pA, pB]) => {
    g.add(createStrut(pA, pB, 0.0052, flashingMat, 4));
  });

  return setShadows(g, true, true);
}

