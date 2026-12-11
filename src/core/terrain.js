import * as THREE from 'three';
import { getStandardMat } from './geometryPool.js';

/**
 * Create an organic micro-relief terrain height function with smooth flat pads
 * for buildings, mats, cement rings, and garden structures (zero flat CG slab look!).
 * @param {{
 *   flatZones?: Array<{ x: number, z: number, rx: number, rz: number, feather?: number }>,
 *   amplitude?: number,
 *   seed?: number,
 *   customFn?: (x: number, z: number) => number,
 * }} [options]
 */
export function createOrganicHeightFn({
  flatZones = [],
  amplitude = 0.0042,
  seed = 17,
  customFn = null,
} = {}) {
  return (x, z) => {
    let flatMask = 1.0;
    for (let i = 0; i < flatZones.length; i++) {
      const f = flatZones[i];
      const dx = (x - f.x) / f.rx;
      const dz = (z - f.z) / f.rz;
      const d = Math.hypot(dx, dz);
      const feather = f.feather ?? 0.35;
      const t = Math.max(0, Math.min(1, (d - (1 - feather)) / Math.max(0.05, feather)));
      const smooth = t * t * (3 - 2 * t);
      flatMask = Math.min(flatMask, smooth);
    }

    const wave1 = Math.sin(x * 3.7 + z * 2.4 + seed) * 0.52;
    const wave2 = Math.cos(x * 6.3 - z * 5.1 + seed * 1.7) * 0.32;
    const wave3 = Math.sin(x * 11.4 + z * 9.8 - seed * 0.6) * 0.16;
    const micro = (wave1 + wave2 + wave3) * amplitude * flatMask;
    const extra = customFn ? customFn(x, z) : 0;
    return micro + extra;
  };
}

/**
 * Build a solid continuous sculpted 3D diorama terrain block with organic surface relief
 * (and optional pond depression) plus clean hand-cut earth skirt sides resting flush on y = 0.
 * Shared across ALL 3 miniature models so none looks like a flat box!
 * @param {{
 *   width: number,
 *   depth: number,
 *   baseThickness: number,
 *   heightFn?: (x: number, z: number) => number,
 *   terrainMat: THREE.Material,
 *   segsX?: number,
 *   segsZ?: number,
 * }} params
 */
export function createSculptedTerrainBlock({
  width,
  depth,
  baseThickness,
  heightFn = () => 0,
  terrainMat,
  segsX = 72,
  segsZ = 54,
}) {
  const g = new THREE.Group();
  g.name = 'sculpted_terrain_block';

  const topGeo = new THREE.PlaneGeometry(width, depth, segsX, segsZ);
  topGeo.rotateX(-Math.PI / 2);
  const pos = topGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, baseThickness + heightFn(x, z));
  }
  topGeo.computeVertexNormals();

  const topMesh = new THREE.Mesh(topGeo, terrainMat);
  topMesh.receiveShadow = true;
  g.add(topMesh);

  // Clean hand-cut dark earth diorama border skirts around all 4 edges down to y = 0
  const skirtMat = getStandardMat(0x55402b, 0.96, 0.0);
  const buildEdgeSkirt = (isXEdge, fixedVal, span, segs, flip) => {
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const v = (t - 0.5) * span;
      const x = isXEdge ? fixedVal : v;
      const z = isXEdge ? v : fixedVal;
      const topY = baseThickness + heightFn(x, z);
      positions.push(x, 0, z);
      positions.push(x, topY, z);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (flip) {
        indices.push(a, c, d, a, d, b);
      } else {
        indices.push(a, d, c, a, b, d);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    sg.setIndex(indices);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, skirtMat);
    sm.receiveShadow = true;
    return sm;
  };

  g.add(buildEdgeSkirt(false, depth / 2, width, segsX, true));
  g.add(buildEdgeSkirt(false, -depth / 2, width, segsX, false));
  g.add(buildEdgeSkirt(true, width / 2, depth, segsZ, false));
  g.add(buildEdgeSkirt(true, -width / 2, depth, segsZ, true));

  return g;
}
