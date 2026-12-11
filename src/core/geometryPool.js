import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const geometryCache = new Map();
const materialCache = new Map();

const UP = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

/**
 * Return a cached BufferGeometry by key, creating it once via factory.
 * @template {THREE.BufferGeometry} T
 * @param {string} key
 * @param {() => T} factory
 * @returns {T}
 */
export function getCachedGeometry(key, factory) {
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = factory();
    geometryCache.set(key, geo);
  }
  return /** @type {T} */ (geo);
}

/**
 * Return a cached Material by key, creating it once via factory.
 * @template {THREE.Material} T
 * @param {string} key
 * @param {() => T} factory
 * @returns {T}
 */
export function getCachedMaterial(key, factory) {
  let mat = materialCache.get(key);
  if (!mat) {
    mat = factory();
    materialCache.set(key, mat);
  }
  return /** @type {T} */ (mat);
}

/**
 * Cached standard solid-color material helper to avoid duplicate WebGL shader/material instances.
 * @param {number} color
 * @param {number} [roughness=0.85]
 * @param {number} [metalness=0.0]
 * @param {Partial<THREE.MeshStandardMaterialParameters>} [extra]
 */
export function getStandardMat(color, roughness = 0.85, metalness = 0.0, extra = {}) {
  const key = `std_${color}_${roughness}_${metalness}_${extra.side ?? 0}_${extra.transparent ? 1 : 0}_${extra.opacity ?? 1}`;
  return getCachedMaterial(
    key,
    () => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  );
}

/**
 * Enable/disable shadow casting and receiving across an Object3D subtree.
 * @template {THREE.Object3D} T
 * @param {T} obj
 * @param {boolean} [cast=true]
 * @param {boolean} [receive=true]
 * @returns {T}
 */
export function setShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (/** @type {THREE.Mesh} */ (child).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return obj;
}

/**
 * Connect two 3D points with a cylinder (bamboo pole, steel strut, wood stick, or PVC pipe).
 * Uniform-radius struts share a pooled unit CylinderGeometry to keep GPU buffers minimal.
 * @param {THREE.Vector3 | [number, number, number]} p1
 * @param {THREE.Vector3 | [number, number, number]} p2
 * @param {number} radius
 * @param {THREE.Material} material
 * @param {number} [radialSegments=8]
 * @param {number | null} [rTop=null]
 */
export function createStrut(p1, p2, radius, material, radialSegments = 8, rTop = null) {
  if (p1 instanceof THREE.Vector3) tmpV1.copy(p1);
  else tmpV1.set(p1[0], p1[1], p1[2]);

  if (p2 instanceof THREE.Vector3) tmpV2.copy(p2);
  else tmpV2.set(p2[0], p2[1], p2[2]);

  tmpDir.subVectors(tmpV2, tmpV1);
  const len = tmpDir.length();
  if (len < 0.0001) return new THREE.Group();

  const isUniform = rTop === null || Math.abs(rTop - radius) < 1e-6;
  let mesh;
  if (isUniform) {
    const unitGeo = getCachedGeometry(
      `unit_cyl_${radialSegments}`,
      () => new THREE.CylinderGeometry(1, 1, 1, radialSegments)
    );
    mesh = new THREE.Mesh(unitGeo, material);
    mesh.scale.set(radius, len, radius);
  } else {
    const geo = new THREE.CylinderGeometry(rTop, radius, len, radialSegments);
    mesh = new THREE.Mesh(geo, material);
  }

  mesh.position.copy(tmpV1).add(tmpV2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, tmpDir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Connect two 3D points with an authentic segmented Bangladeshi bamboo culm (basher khuti)
 * featuring real 3D raised nodal rings (gira), subtle internode waisting, dark node collar
 * grooves, and an optional recessed hollow top rim so poles read unmistakably as bamboo.
 *
 * @param {THREE.Vector3 | [number, number, number]} p1
 * @param {THREE.Vector3 | [number, number, number]} p2
 * @param {number} radius
 * @param {Record<string, THREE.Material> | THREE.Material} matsOrMat
 * @param {{ radialSegments?: number, nodeSpacing?: number, openTop?: boolean, rTop?: number | null }} [opts]
 */
export function createBambooPole(p1, p2, radius, matsOrMat, opts = {}) {
  if (p1 instanceof THREE.Vector3) tmpV1.copy(p1);
  else tmpV1.set(p1[0], p1[1], p1[2]);

  if (p2 instanceof THREE.Vector3) tmpV2.copy(p2);
  else tmpV2.set(p2[0], p2[1], p2[2]);

  tmpDir.subVectors(tmpV2, tmpV1);
  const len = tmpDir.length();
  if (len < 0.0001) return new THREE.Group();

  const {
    radialSegments = 8,
    nodeSpacing = 0.082,
    openTop = false,
    rTop = null,
  } = opts;

  const bambooMat = matsOrMat?.bamboo || matsOrMat;
  const nodeMat = matsOrMat?.bambooNode || getStandardMat(0x5a4522, 0.86, 0.0);
  const topRadius = rTop === null ? radius * 0.94 : rTop;

  // Build watertight segmented culm profile with sculpted 3D bamboo gira rings
  const nodeCount = Math.max(1, Math.floor(len / nodeSpacing));
  const segCount = Math.max(6, nodeCount * 5);
  const geo = new THREE.CylinderGeometry(topRadius, radius, len, radialSegments, segCount, false);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  const nodeTs = [];
  for (let n = 1; n <= nodeCount; n++) {
    const nt = n / (nodeCount + 0.55);
    if (nt > 0.08 && nt < 0.94) nodeTs.push(nt);
  }

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r < 1e-5) continue;

    const t = (vy + len * 0.5) / len;
    // Gentle internode curvature + crisp raised double-lip bamboo node bulge
    let mult = 0.985 + 0.015 * Math.cos(t * nodeCount * Math.PI * 2);
    for (let k = 0; k < nodeTs.length; k++) {
      const dt = (t - nodeTs[k]) * len;
      const ridge = Math.exp(-Math.pow(dt / (radius * 0.42), 2)) * 0.19;
      const groove = Math.exp(-Math.pow((dt - radius * 0.42) / (radius * 0.28), 2)) * 0.05;
      mult += ridge - groove;
    }
    pos.setX(i, vx * mult);
    pos.setZ(i, vz * mult);
    if (uv) {
      uv.setY(i, (vy + len * 0.5) * 3.8);
    }
  }
  geo.computeVertexNormals();

  const poleGroup = new THREE.Group();
  const culmMesh = new THREE.Mesh(geo, bambooMat);
  culmMesh.castShadow = true;
  culmMesh.receiveShadow = true;
  poleGroup.add(culmMesh);

  // Subtle dark nodal ring accent seated right at each bamboo gira for instant readability
  const ringGeo = getCachedGeometry(
    `bamboo_gira_ring_${radialSegments}`,
    () => new THREE.TorusGeometry(1.0, 0.13, 5, radialSegments)
  );
  for (let k = 0; k < nodeTs.length; k++) {
    const nt = nodeTs[k];
    const rAtT = THREE.MathUtils.lerp(radius, topRadius, nt);
    const ring = new THREE.Mesh(ringGeo, nodeMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.scale.set(rAtT * 1.12, rAtT * 1.12, rAtT * 0.85);
    ring.position.y = (nt - 0.5) * len;
    ring.castShadow = false;
    ring.receiveShadow = true;
    poleGroup.add(ring);
  }

  // Hollow bamboo cut top rim (dark inner cavity disc on vertical open-cut posts)
  if (openTop) {
    const holeGeo = getCachedGeometry(
      `bamboo_top_hole_${radialSegments}`,
      () => new THREE.CylinderGeometry(0.62, 0.58, 0.22, radialSegments)
    );
    const hole = new THREE.Mesh(holeGeo, getStandardMat(0x2d2111, 0.96, 0.0));
    hole.scale.set(topRadius, topRadius * 0.45, topRadius);
    hole.position.y = len * 0.5 + 0.0002;
    poleGroup.add(hole);
  }

  poleGroup.position.copy(tmpV1).add(tmpV2).multiplyScalar(0.5);
  poleGroup.quaternion.setFromUnitVectors(UP, tmpDir.normalize());
  return poleGroup;
}

/**
 * Connect a polyline of points with smooth PVC pipes and rounded elbows.
 * @param {Array<THREE.Vector3 | [number, number, number]>} points
 * @param {number} radius
 * @param {THREE.Material} material
 */
export function createPipeRun(points, radius, material) {
  const group = new THREE.Group();
  const vecs = points.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p)));
  const unitJointGeo = getCachedGeometry('unit_sphere_10_10', () => new THREE.SphereGeometry(1, 10, 10));
  const jointR = radius * 1.24;

  for (let i = 0; i < vecs.length; i++) {
    const j = new THREE.Mesh(unitJointGeo, material);
    j.scale.setScalar(jointR);
    j.position.copy(vecs[i]);
    j.castShadow = true;
    j.receiveShadow = true;
    group.add(j);
    if (i < vecs.length - 1) {
      group.add(createStrut(vecs[i], vecs[i + 1], radius, material, 10));
    }
  }
  return group;
}

/**
 * Merge all static single-material non-instanced meshes inside `root` grouped by
 * (material, castShadow, receiveShadow, skipAO, uv/color attribute layout).
 * Cuts ~3,200 diorama draw calls down to ~100 without changing visual appearance!
 * Subtrees tagged with `userData.noMerge = true` (e.g. swimming fish, toggleable towers) are left untouched.
 *
 * @param {THREE.Object3D} root
 */
export function optimizeStaticSubtree(root) {
  root.updateWorldMatrix(true, true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  /** @type {Map<string, { mat: THREE.Material, castShadow: boolean, receiveShadow: boolean, skipAO: boolean, hasUV: boolean, hasColor: boolean, meshes: THREE.Mesh[] }>} */
  const buckets = new Map();

  function walk(obj) {
    if (obj.userData?.noMerge) return;
    if (obj !== root && !obj.visible) return;
    if (obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !Array.isArray(obj.material) && obj.material && obj.geometry) {
      const geo = obj.geometry;
      if (geo.attributes?.position && geo.attributes.position.count > 0) {
        const hasUV = Boolean(geo.attributes.uv);
        const hasColor = Boolean(geo.attributes.color);
        const skipAO = Boolean(obj.userData?.skipAO);
        const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${skipAO ? 1 : 0}|${hasUV ? 1 : 0}|${hasColor ? 1 : 0}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            mat: obj.material,
            castShadow: obj.castShadow,
            receiveShadow: obj.receiveShadow,
            skipAO,
            hasUV,
            hasColor,
            meshes: [],
          };
          buckets.set(key, bucket);
        }
        bucket.meshes.push(obj);
      }
      return;
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  }

  walk(root);

  for (const bucket of buckets.values()) {
    // Only merge when there are 2+ meshes sharing the same material & flags
    if (bucket.meshes.length < 2) continue;

    const prepared = [];
    let ok = true;

    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      const src = m.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      relMatrix.multiplyMatrices(rootInv, m.matrixWorld);
      g.applyMatrix4(relMatrix);

      if (!g.attributes.normal) g.computeVertexNormals();

      // Strip any extra mismatched attributes so mergeGeometries never fails
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position' || attrName === 'normal') continue;
        if (attrName === 'uv' && bucket.hasUV) continue;
        if (attrName === 'color' && bucket.hasColor) continue;
        g.deleteAttribute(attrName);
      }
      if (bucket.hasUV && !g.attributes.uv) {
        ok = false;
        g.dispose();
        break;
      }
      if (bucket.hasColor && !g.attributes.color) {
        ok = false;
        g.dispose();
        break;
      }
      prepared.push(g);
    }

    if (!ok || prepared.length === 0) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const mergedGeo = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!mergedGeo) continue;

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    if (bucket.skipAO) mergedMesh.userData.skipAO = true;
    root.add(mergedMesh);

    for (let i = 0; i < bucket.meshes.length; i++) {
      const old = bucket.meshes[i];
      old.parent?.remove(old);
    }
  }
}

/**
 * Batch static meshes inside each registered itemGroup independently so EVERY item remains
 * its own distinct pickable, measurable, and 3D-printable THREE.Group while keeping GPU draw
 * calls low (~60-120 per solo model).
 *
 * Also independently optimizes toggleable water towers (`tower_bamboo`, `tower_steel`) if present,
 * and finishes by optimizing any remaining top-level non-item static meshes inside `modelGroup`.
 *
 * @param {THREE.Object3D} modelGroup
 * @param {THREE.Object3D[]} [items=[]]
 */
export function optimizeModelItems(modelGroup, items = []) {
  if (!modelGroup) return;

  const optimizedTowers = new Set();

  const optimizeNamedTower = (scope, towerName) => {
    const tower = scope?.getObjectByName?.(towerName);
    if (!tower || optimizedTowers.has(tower)) return;
    optimizedTowers.add(tower);
    if (!tower.userData) tower.userData = {};
    const prevNoMerge = tower.userData.noMerge;
    tower.userData.noMerge = false;
    optimizeStaticSubtree(tower);
    tower.userData.noMerge = prevNoMerge ?? true;
  };

  if (Array.isArray(items)) {
    for (let i = 0; i < items.length; i++) {
      const itemGroup = items[i];
      if (!itemGroup) continue;

      if (!itemGroup.userData) itemGroup.userData = {};

      // Shield toggleable tower variants from being merged into the parent itemGroup
      const bambooTower = itemGroup.getObjectByName?.('tower_bamboo');
      const steelTower = itemGroup.getObjectByName?.('tower_steel');
      const prevBambooNoMerge = bambooTower?.userData?.noMerge;
      const prevSteelNoMerge = steelTower?.userData?.noMerge;
      if (bambooTower) {
        if (!bambooTower.userData) bambooTower.userData = {};
        bambooTower.userData.noMerge = true;
      }
      if (steelTower) {
        if (!steelTower.userData) steelTower.userData = {};
        steelTower.userData.noMerge = true;
      }

      itemGroup.userData.noMerge = false;
      optimizeStaticSubtree(itemGroup);
      itemGroup.userData.noMerge = true;

      if (bambooTower) {
        bambooTower.userData.noMerge = prevBambooNoMerge;
        optimizeNamedTower(itemGroup, 'tower_bamboo');
      }
      if (steelTower) {
        steelTower.userData.noMerge = prevSteelNoMerge;
        optimizeNamedTower(itemGroup, 'tower_steel');
      }
    }
  }

  optimizeNamedTower(modelGroup, 'tower_bamboo');
  optimizeNamedTower(modelGroup, 'tower_steel');

  optimizeStaticSubtree(modelGroup);
}

/**
 * Dispose all pooled geometries and materials (useful for clean hot-reload teardown).
 */
export function disposePools() {
  for (const geo of geometryCache.values()) geo.dispose();
  for (const mat of materialCache.values()) mat.dispose();
  geometryCache.clear();
  materialCache.clear();
}
