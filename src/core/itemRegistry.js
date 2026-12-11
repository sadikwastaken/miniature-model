import * as THREE from 'three';

const FT_TO_IN = 12;
const FT_TO_CM = 30.48;
const FT_TO_MM = 304.8;
const FT_TO_M = 0.3048;

const ENVELOPE_HEIGHT_FT = 1.0;

const _invContentMat = new THREE.Matrix4();
const _instMat = new THREE.Matrix4();
const _worldMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _tmpVec = new THREE.Vector3();
const _tmpWorldVec = new THREE.Vector3();
const _tmpBox = new THREE.Box3();

/**
 * Check whether an Object3D and all of its ancestors up to the scene root are visible.
 * @param {THREE.Object3D | null} obj
 * @returns {boolean}
 */
function isVisibleInScene(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

/**
 * Create a semantic, pickable, measurable, and exportable item container group.
 * Sets `userData.noMerge = true` so outer static batching preserves item boundaries
 * while `optimizeModelItems` batches geometry safely inside each item.
 *
 * @param {{
 *   id: string,
 *   modelKey: 'left' | 'middle' | 'right',
 *   name: string,
 *   category: string,
 *   description: string,
 *   materials?: string,
 *   craftNotes?: string,
 *   scaleRatio?: number,
 *   printable?: boolean,
 * }} meta
 * @returns {THREE.Group}
 */
export function createItemGroup(meta) {
  const group = new THREE.Group();
  group.name = meta.id;
  group.userData.itemMeta = {
    id: meta.id,
    modelKey: meta.modelKey,
    name: meta.name,
    category: meta.category,
    description: meta.description || '',
    materials: meta.materials || '',
    craftNotes: meta.craftNotes || '',
    scaleRatio: typeof meta.scaleRatio === 'number' && meta.scaleRatio > 0 ? meta.scaleRatio : 20,
    printable: meta.printable !== false,
  };
  group.userData.noMerge = true;
  return group;
}

/**
 * Compute exact local & world bounding box, millimeter/inch/cm/ft dimensions,
 * real-world scale dimensions, case coordinates, lid clearance, volume,
 * triangle count, and sub-mesh count for an item group.
 * Skips invisible subtrees (e.g. inactive water tower variant).
 *
 * @param {THREE.Object3D} itemGroup
 * @param {THREE.Object3D} caseRoot
 * @param {THREE.Object3D} contentRoot
 * @param {number} scaleRatio
 */
function computeItemMetrics(itemGroup, caseRoot, contentRoot, scaleRatio) {
  caseRoot.updateWorldMatrix(true, true);
  _invContentMat.copy(contentRoot.matrixWorld).invert();

  const localBox = new THREE.Box3();
  const worldBox = new THREE.Box3();
  let triangles = 0;
  let meshCount = 0;

  function expandGeometry(geo, worldMatrix, localMatrix) {
    const pos = geo.attributes?.position;
    if (!pos || pos.count === 0) return;

    for (let i = 0; i < pos.count; i++) {
      _tmpWorldVec.fromBufferAttribute(pos, i).applyMatrix4(worldMatrix);
      worldBox.expandByPoint(_tmpWorldVec);
      _tmpVec.fromBufferAttribute(pos, i).applyMatrix4(localMatrix);
      localBox.expandByPoint(_tmpVec);
    }
  }

  function walk(obj, isRoot) {
    if (!isRoot && !obj.visible) return;
    if (obj.userData?.isSelectionHelper) return;

    if (obj.isMesh && obj.geometry) {
      const geo = obj.geometry;
      const pos = geo.attributes?.position;
      if (pos && pos.count > 0) {
        const trisPerMesh = geo.index ? Math.floor(geo.index.count / 3) : Math.floor(pos.count / 3);

        if (obj.isInstancedMesh) {
          const count = obj.count || 0;
          if (count > 0) {
            meshCount += 1;
            triangles += trisPerMesh * count;
            const useExactVerts = pos.count * count <= 30000;
            if (!useExactVerts && !geo.boundingBox) geo.computeBoundingBox();

            for (let idx = 0; idx < count; idx++) {
              obj.getMatrixAt(idx, _instMat);
              _worldMat.multiplyMatrices(obj.matrixWorld, _instMat);
              _localMat.multiplyMatrices(_invContentMat, _worldMat);

              if (useExactVerts) {
                expandGeometry(geo, _worldMat, _localMat);
              } else if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
                _tmpBox.copy(geo.boundingBox).applyMatrix4(_worldMat);
                worldBox.union(_tmpBox);
                _tmpBox.copy(geo.boundingBox).applyMatrix4(_localMat);
                localBox.union(_tmpBox);
              }
            }
          }
        } else {
          meshCount += 1;
          triangles += trisPerMesh;
          _localMat.multiplyMatrices(_invContentMat, obj.matrixWorld);
          expandGeometry(geo, obj.matrixWorld, _localMat);
        }
      }
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i], false);
    }
  }

  walk(itemGroup, true);

  const isEmpty = localBox.isEmpty() || worldBox.isEmpty();
  const localSize = isEmpty ? new THREE.Vector3(0, 0, 0) : localBox.getSize(new THREE.Vector3());
  const localCenter = isEmpty ? new THREE.Vector3(0, 0, 0) : localBox.getCenter(new THREE.Vector3());
  const worldCenter = isEmpty ? new THREE.Vector3(0, 0, 0) : worldBox.getCenter(new THREE.Vector3());

  const wFt = localSize.x;
  const dFt = localSize.z;
  const hFt = localSize.y;

  const sizeFt = { w: wFt, d: dFt, h: hFt };
  const sizeIn = { w: wFt * FT_TO_IN, d: dFt * FT_TO_IN, h: hFt * FT_TO_IN };
  const sizeCm = { w: wFt * FT_TO_CM, d: dFt * FT_TO_CM, h: hFt * FT_TO_CM };
  const sizeMm = { w: wFt * FT_TO_MM, d: dFt * FT_TO_MM, h: hFt * FT_TO_MM };

  const rwW = wFt * scaleRatio;
  const rwD = dFt * scaleRatio;
  const rwH = hFt * scaleRatio;
  const realWorldFt = { w: rwW, d: rwD, h: rwH };
  const realWorldM = { w: rwW * FT_TO_M, d: rwD * FT_TO_M, h: rwH * FT_TO_M };

  const casePosFt = { x: localCenter.x, y: localCenter.y, z: localCenter.z };
  const casePosMm = {
    x: localCenter.x * FT_TO_MM,
    y: localCenter.y * FT_TO_MM,
    z: localCenter.z * FT_TO_MM,
  };

  const topHeightFt = isEmpty ? 0 : localBox.max.y;
  const clearanceMm = Math.max(0, (ENVELOPE_HEIGHT_FT - topHeightFt) * FT_TO_MM);
  const volumeCm3 = sizeCm.w * sizeCm.d * sizeCm.h;

  const pinAnchor = isEmpty
    ? new THREE.Vector3()
    : new THREE.Vector3(worldCenter.x, worldBox.max.y + 0.045, worldCenter.z);

  return {
    sizeFt,
    sizeIn,
    sizeCm,
    sizeMm,
    realWorldFt,
    realWorldM,
    casePosFt,
    casePosMm,
    topHeightFt,
    clearanceMm,
    triangles,
    meshCount,
    volumeCm3,
    localBox,
    worldBox,
    worldCenter,
    pinAnchor,
  };
}

/**
 * Create a glowing 3D selection wireframe bounding box + subtle ground footprint ring
 * for highlighting the currently inspected or commented miniature item.
 */
export function createSelectionHelper() {
  const group = new THREE.Group();
  group.name = 'selection_helper';
  group.visible = false;
  group.userData.skipAO = true;
  group.userData.isSelectionHelper = true;

  // 1. Crisp amber 3D wireframe bounding box
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const boxEdgesGeo = new THREE.EdgesGeometry(unitBoxGeo);
  unitBoxGeo.dispose();

  const boxMat = new THREE.LineBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.9,
    depthTest: true,
  });
  const boxLines = new THREE.LineSegments(boxEdgesGeo, boxMat);
  boxLines.renderOrder = 20;
  boxLines.userData.skipAO = true;
  boxLines.userData.isSelectionHelper = true;
  group.add(boxLines);

  // 2. Subtle glowing teal ground footprint border rectangle
  const rectPts = [
    new THREE.Vector3(-0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, 0.5),
    new THREE.Vector3(-0.5, 0, 0.5),
  ];
  const footprintGeo = new THREE.BufferGeometry().setFromPoints(rectPts);
  const footprintMat = new THREE.LineBasicMaterial({
    color: 0x14b8a6,
    transparent: true,
    opacity: 0.85,
    depthTest: true,
  });
  const footprintLoop = new THREE.LineLoop(footprintGeo, footprintMat);
  footprintLoop.renderOrder = 20;
  footprintLoop.userData.skipAO = true;
  footprintLoop.userData.isSelectionHelper = true;
  group.add(footprintLoop);

  // 3. Soft translucent teal ground footprint halo ring
  const ringGeo = new THREE.RingGeometry(0.84, 1.0, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x14b8a6,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.renderOrder = 20;
  ringMesh.userData.skipAO = true;
  ringMesh.userData.isSelectionHelper = true;
  group.add(ringMesh);

  let selectedItem = null;
  let baseRingRx = 0.1;
  let baseRingRz = 0.1;

  const tmpSize = new THREE.Vector3();
  const tmpCenter = new THREE.Vector3();
  const tmpFallbackBox = new THREE.Box3();

  function syncTransform(item) {
    if (!item) {
      group.visible = false;
      return;
    }

    let wBox = item.metrics?.worldBox;
    if (!wBox || wBox.isEmpty()) {
      item.caseRoot?.updateWorldMatrix(true, true);
      tmpFallbackBox.setFromObject(item.object);
      wBox = tmpFallbackBox;
    }
    if (wBox.isEmpty()) {
      group.visible = false;
      return;
    }

    wBox.getSize(tmpSize);
    wBox.getCenter(tmpCenter);

    const pad = 0.012;
    const bx = Math.max(tmpSize.x, 0.024) + pad;
    const by = Math.max(tmpSize.y, 0.024) + pad;
    const bz = Math.max(tmpSize.z, 0.024) + pad;

    boxLines.position.copy(tmpCenter);
    boxLines.scale.set(bx, by, bz);

    const floorY = wBox.min.y + 0.004;
    footprintLoop.position.set(tmpCenter.x, floorY, tmpCenter.z);
    footprintLoop.scale.set(bx + 0.014, 1, bz + 0.014);

    baseRingRx = Math.max(tmpSize.x * 0.56, 0.045);
    baseRingRz = Math.max(tmpSize.z * 0.56, 0.045);
    ringMesh.position.set(tmpCenter.x, floorY - 0.0005, tmpCenter.z);
    ringMesh.scale.set(baseRingRx, 1, baseRingRz);

    group.visible = true;
  }

  function select(item) {
    selectedItem = item || null;
    if (!selectedItem) {
      group.visible = false;
      return;
    }
    syncTransform(selectedItem);
  }

  function update(elapsedSec) {
    if (!selectedItem) return;
    if (selectedItem.caseRoot && !selectedItem.caseRoot.visible) {
      group.visible = false;
      return;
    }
    if (!group.visible) {
      syncTransform(selectedItem);
    }
    const pulse = 0.5 + 0.5 * Math.sin((elapsedSec || 0) * 3.2);
    boxMat.opacity = 0.68 + pulse * 0.28;
    footprintMat.opacity = 0.58 + pulse * 0.34;
    ringMat.opacity = 0.16 + pulse * 0.16;
    const ringScale = 1 + pulse * 0.032;
    ringMesh.scale.set(baseRingRx * ringScale, 1, baseRingRz * ringScale);
  }

  function dispose() {
    selectedItem = null;
    group.visible = false;
    boxEdgesGeo.dispose();
    boxMat.dispose();
    footprintGeo.dispose();
    footprintMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    group.parent?.remove(group);
  }

  return { group, select, update, dispose };
}

/**
 * Create the central registry tracking every semantic diorama item across all 3 models,
 * its physical/real-world metrics, raycast picking, and selection highlight helper.
 */
export function createItemRegistry() {
  /** @type {Array<any>} */
  const orderedItems = [];
  /** @type {Map<string, any>} */
  const byId = new Map();

  /**
   * Register all semantic item groups belonging to a display model and compute exact metrics.
   * @param {'left' | 'middle' | 'right'} modelKey
   * @param {THREE.Object3D} caseRoot
   * @param {THREE.Object3D} contentRoot
   * @param {THREE.Object3D[]} itemGroups
   */
  function registerModelItems(modelKey, caseRoot, contentRoot, itemGroups = []) {
    caseRoot.updateWorldMatrix(true, true);
    const registered = [];

    for (let i = 0; i < itemGroups.length; i++) {
      const itemGroup = itemGroups[i];
      if (!itemGroup) continue;
      const meta = itemGroup.userData?.itemMeta || {};
      const id = meta.id || itemGroup.name || `${modelKey}-item-${i}`;
      const resolvedModelKey = meta.modelKey || modelKey;
      const scaleRatio = typeof meta.scaleRatio === 'number' && meta.scaleRatio > 0 ? meta.scaleRatio : 20;

      const metrics = computeItemMetrics(itemGroup, caseRoot, contentRoot, scaleRatio);
      const record = {
        id,
        modelKey: resolvedModelKey,
        name: meta.name || id,
        category: meta.category || 'Item',
        description: meta.description || '',
        materials: meta.materials || '',
        craftNotes: meta.craftNotes || '',
        scaleRatio,
        printable: meta.printable !== false,
        object: itemGroup,
        caseRoot,
        contentRoot,
        metrics,
      };

      const existing = byId.get(id);
      if (existing) {
        const idx = orderedItems.indexOf(existing);
        if (idx >= 0) orderedItems[idx] = record;
      } else {
        orderedItems.push(record);
      }
      byId.set(id, record);
      registered.push(record);
    }

    return registered;
  }

  /**
   * Recompute exact bounding box, clearance, triangle count, and pin anchor for an item
   * (e.g. after switching the water tank between Bamboo and Steel towers).
   * If `itemId` is omitted, refreshes all registered items.
   * @param {string} [itemId]
   */
  function refreshMetrics(itemId) {
    if (!itemId) {
      for (let i = 0; i < orderedItems.length; i++) {
        const rec = orderedItems[i];
        rec.metrics = computeItemMetrics(rec.object, rec.caseRoot, rec.contentRoot, rec.scaleRatio);
      }
      return orderedItems.slice();
    }
    const rec = byId.get(itemId);
    if (!rec) return null;
    rec.metrics = computeItemMetrics(rec.object, rec.caseRoot, rec.contentRoot, rec.scaleRatio);
    return rec;
  }

  function getAll() {
    return orderedItems.slice();
  }

  function getById(id) {
    return byId.get(id) || null;
  }

  function getByModel(modelKey) {
    if (!modelKey || modelKey === 'all') return orderedItems.slice();
    const key = modelKey === 'tower' ? 'middle' : modelKey;
    return orderedItems.filter((item) => item.modelKey === key);
  }

  /**
   * Raycast against visible registered items in the active model (or all visible models).
   * Always prioritizes non-Terrain items over Terrain when a ray hits both an object and
   * the ground beneath/behind it.
   *
   * @param {THREE.Raycaster} raycaster
   * @param {string} [activeModelKey='all']
   */
  function pickItemAtRay(raycaster, activeModelKey = 'all') {
    const normalizedKey = activeModelKey === 'tower' ? 'middle' : activeModelKey;
    const targets = [];

    for (let i = 0; i < orderedItems.length; i++) {
      const rec = orderedItems[i];
      if (normalizedKey && normalizedKey !== 'all' && rec.modelKey !== normalizedKey) continue;
      if (!isVisibleInScene(rec.object)) continue;
      targets.push(rec.object);
    }

    if (targets.length === 0) return null;

    const hits = raycaster.intersectObjects(targets, true);
    let fallbackTerrain = null;

    for (let i = 0; i < hits.length; i++) {
      const hitObj = hits[i].object;
      if (!hitObj || hitObj.isLine || hitObj.isLineSegments || hitObj.isPoints) continue;
      if (hitObj.userData?.isSelectionHelper) continue;
      if (!isVisibleInScene(hitObj)) continue;

      let cur = hitObj;
      let matchedItem = null;
      while (cur) {
        const metaId = cur.userData?.itemMeta?.id;
        if (metaId && byId.has(metaId)) {
          matchedItem = byId.get(metaId);
          break;
        }
        cur = cur.parent;
      }

      if (!matchedItem) continue;

      if (matchedItem.category !== 'Terrain') {
        return matchedItem;
      }
      if (!fallbackTerrain) {
        fallbackTerrain = matchedItem;
      }
    }

    return fallbackTerrain;
  }

  return {
    registerModelItems,
    refreshMetrics,
    getAll,
    getById,
    getByModel,
    pickItemAtRay,
    createSelectionHelper,
  };
}
