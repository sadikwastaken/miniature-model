import * as THREE from 'three';

/**
 * Build a smoothly tapered, organic, bark-textured 3D branch/trunk along a CatmullRomCurve3!
 * Supports gnarled bark ridges, optional palm ring undulations, and flared root collars.
 */
export function createTaperedBranch(
  points,
  rStart,
  rEnd,
  radialSegs,
  lengthSegs,
  material,
  { ringFreq = 0, ringAmp = 0, flareAmt = 0.38, gnarlAmp = 0.06 } = {}
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p)))
  );
  const frames = curve.computeFrenetFrames(lengthSegs, false);

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    curve.getPointAt(t, P);
    // Natural organic root buttress flare at base
    const flare = t < 0.16 ? 1 + Math.pow(1 - t / 0.16, 2.1) * flareAmt : 1;
    // Physical palm leaf-scar rings when ringFreq > 0
    const ringBump = ringFreq > 0 ? 1 + Math.sin(t * ringFreq * Math.PI * 2) * ringAmp : 1;
    const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.84)) * flare * ringBump;

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      N.set(
        cos * normal.x + sin * binormal.x,
        cos * normal.y + sin * binormal.y,
        cos * normal.z + sin * binormal.z
      ).normalize();

      // Organic twisting bark rib wobble (fluted near root flare!)
      const rootFlute = t < 0.18 ? Math.sin(theta * 4 + t * 5) * 0.16 * (1 - t / 0.18) : 0;
      const wobble = 1 + Math.sin(theta * 3 + t * 11) * gnarlAmp + rootFlute;
      v.copy(P).addScaledVector(N, rad * wobble);

      positions.push(v.x, v.y, v.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(j / radialSegs, t * 2.8);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Sculpted 3D Volumetric Spongy Clump-Foliage Pad Geometry!
 * Looks like real hand-torn Woodland-Scenics foam flock clusters (ref-01, ref-04, ref-07)
 * from EVERY camera angle — zero flat intersecting quad cards!
 */
function createSculptedClumpPadGeometry(seed = 1) {
  // Indexed 10x7 sphere = 120 smooth-shaded tris / 88 verts (vs 320 tris / 960 verts non-indexed icosahedron!)
  const geo = new THREE.SphereGeometry(1.0, 10, 7);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Multi-frequency organic cauliflower/mossy foam bumps (continuous across UV seam)
    const lobe1 = Math.sin(x * 3.1 + seed * 1.7) * Math.cos(z * 2.9 - seed * 1.1) * 0.2;
    const lobe2 = Math.sin(y * 4.2 + x * 3.7 + seed) * 0.14;
    const bump = Math.sin(x * 8.5 + y * 7.2) * Math.cos(z * 8.1 - y * 6.4) * 0.085;
    const r = 1.0 + lobe1 + lobe2 + bump;

    // Slightly flattened organic canopy pad silhouette (wider horizontally, softly pillowed on top)
    const nx = x * r * 1.16;
    const ny = y * r * (y < 0 ? 0.62 : 0.84);
    const nz = z * r * 1.16;
    pos.setXYZ(i, nx, ny, nz);

    if (uv) {
      uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
    }

    // Baked subtle vertical ambient occlusion (deep cool forest shadow underneath -> sunlit crown!)
    const h01 = Math.max(0, Math.min(1, (y + 0.85) / 1.75));
    const occ = 0.44 + Math.pow(h01, 0.85) * 0.64 + bump * 0.5;
    colors.push(occ * 0.94, occ * 1.02, occ * 0.86);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const SHARED_SPONGY_PAD_A = createSculptedClumpPadGeometry(1);
export const SHARED_SPONGY_PAD_B = createSculptedClumpPadGeometry(5);

/**
 * Small micro-flock silhouette feathering tuft card (used sparsely around sculpted pads
 * to give authentic fuzzy mossy foam edges without any flat-card planes visible!).
 */
function createMicroTuftGeo(size = 1) {
  const half = size * 0.5;
  const positions = new Float32Array([
    -half, -half, 0,  half, -half, 0,  half, half, 0,  -half, half, 0,
    0, -half, -half,  0, -half, half,  0, half, half,  0, half, -half,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  // Upward-biased smooth normals so feather tufts catch sunlight naturally like a rounded cloud!
  const norms = new Float32Array([
    -0.3, 0.9, 0.3,  0.3, 0.9, 0.3,  0.3, 0.95, 0.2,  -0.3, 0.95, 0.2,
    0.3, 0.9, -0.3,  0.3, 0.9, 0.3,  0.2, 0.95, 0.3,  0.2, 0.95, -0.3,
  ]);
  geo.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
  return geo;
}

export const SHARED_MICRO_TUFT_GEO = createMicroTuftGeo(1.0);

/**
 * Curved 3D V-folded frond ribbon geometry (graceful upward sweep then natural botanical droop!).
 */
export function createArchedRibbonGeometry(length, width, archHeight, droop, segs = 12, vFold = 0.14) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const y = Math.sin(t * Math.PI * 0.92) * archHeight - Math.pow(t, 2.15) * droop;
    const halfW = width * 0.5;
    // Realistic natural V-trough fold along midrib (stronger along middle of frond)
    const vDrop = width * vFold * Math.sin(t * Math.PI);

    positions.push(x, y - vDrop, -halfW);
    positions.push(x, y, 0);
    positions.push(x, y - vDrop, halfW);

    uvs.push(t, 0);
    uvs.push(t, 0.5);
    uvs.push(t, 1);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, next, row + 1);
    indices.push(row + 1, next, next + 1);
    indices.push(row + 1, next + 1, row + 2);
    indices.push(row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

