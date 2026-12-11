import * as THREE from 'three';
import { getStandardMat } from '../core/geometryPool.js';

export const BASE_HEIGHT = 0.14; // Wooden diorama display plinth height (~1.7 inches)
export const ACRYLIC_WALL = 0.01;

/**
 * Create a complete exhibition display case:
 * - Solid beveled natural wood plinth (live-switchable polish, clean bare front without nameplate)
 * - 4-sided + top crystal-clear laser-cut acrylic glass enclosure (with cyan-tinted cut edges
 *   and `userData.skipAO = true` so post-processing AO & DoF look cleanly through the glass!)
 * - Toggleable model-maker dimension lines
 *
 * @param {{
 *   width: number,
 *   depth: number,
 *   height?: number,
 *   title: string,
 *   dims: string,
 *   scaleText: string,
 *   woodMat: THREE.Material,
 *   acrylicGlassMat: THREE.Material,
 *   acrylicCutEdgeMat: THREE.Material,
 *   acrylicEdgeMat: THREE.LineBasicMaterial,
 *   showDimensions?: boolean,
 * }} options
 */
export function createDisplayCase({
  width,
  depth,
  height = 1.0,
  title,
  dims,
  scaleText,
  woodMat,
  acrylicGlassMat,
  acrylicCutEdgeMat,
  acrylicEdgeMat,
  showDimensions = true,
}) {
  const root = new THREE.Group();
  root.name = `case_${title}`;

  // 1. Stepped Solid Wooden Plinth Base + Rubber Feet + Recessed Acrylic Channel
  const baseGroup = new THREE.Group();
  const lowerPad = new THREE.Mesh(new THREE.BoxGeometry(width + 0.075, 0.026, depth + 0.075), woodMat);
  lowerPad.position.y = 0.013;
  lowerPad.castShadow = true;
  lowerPad.receiveShadow = true;
  baseGroup.add(lowerPad);

  const mainPlinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, BASE_HEIGHT - 0.026, depth + 0.04), woodMat);
  mainPlinth.position.y = 0.026 + (BASE_HEIGHT - 0.026) / 2;
  mainPlinth.castShadow = true;
  mainPlinth.receiveShadow = true;
  baseGroup.add(mainPlinth);

  const footMat = getStandardMat(0x1a1714, 0.92, 0.0);
  const footGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.01, 12);
  const fx = width / 2 - 0.06;
  const fz = depth / 2 - 0.06;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(sx * fx, 0.004, sz * fz);
      baseGroup.add(foot);
    }
  }

  const grooveMat = getStandardMat(0x3a2a1b, 0.82, 0.0);
  const lipH = 0.007;
  const lipT = 0.016;
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, lipH, lipT), grooveMat);
  frontLip.position.set(0, BASE_HEIGHT + lipH / 2 - 0.002, depth / 2 + 0.006);
  const backLip = frontLip.clone();
  backLip.position.z = -(depth / 2 + 0.006);
  const leftLip = new THREE.Mesh(new THREE.BoxGeometry(lipT, lipH, depth + 0.02), grooveMat);
  leftLip.position.set(-(width / 2 + 0.006), BASE_HEIGHT + lipH / 2 - 0.002, 0);
  const rightLip = leftLip.clone();
  rightLip.position.x = width / 2 + 0.006;
  baseGroup.add(frontLip, backLip, leftLip, rightLip);

  root.add(baseGroup);

  // 2. Laser-Cut Acrylic Glass Enclosure (broad clear faces + cyan-tinted cut thickness edges)
  const acrylicGroup = new THREE.Group();
  acrylicGroup.name = 'acrylic_enclosure';
  const glassW = width + 0.01;
  const glassD = depth + 0.01;
  const glassY = BASE_HEIGHT + height / 2;

  const fbMats = [
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicGlassMat,
    acrylicGlassMat,
  ];
  const lrMats = [
    acrylicGlassMat,
    acrylicGlassMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
  ];
  const topMats = [
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
    acrylicGlassMat,
    acrylicGlassMat,
    acrylicCutEdgeMat,
    acrylicCutEdgeMat,
  ];

  const markGlass = (mesh, order = 10) => {
    mesh.renderOrder = order;
    mesh.userData.skipAO = true;
    return mesh;
  };

  const fbGeo = new THREE.BoxGeometry(glassW, height, ACRYLIC_WALL);
  const frontGlass = markGlass(new THREE.Mesh(fbGeo, fbMats));
  frontGlass.position.set(0, glassY, glassD / 2);

  const backGlass = markGlass(new THREE.Mesh(fbGeo, fbMats));
  backGlass.position.set(0, glassY, -glassD / 2);

  const lrGeo = new THREE.BoxGeometry(ACRYLIC_WALL, height, glassD - ACRYLIC_WALL);
  const leftGlass = markGlass(new THREE.Mesh(lrGeo, lrMats));
  leftGlass.position.set(-glassW / 2, glassY, 0);

  const rightGlass = markGlass(new THREE.Mesh(lrGeo, lrMats));
  rightGlass.position.set(glassW / 2, glassY, 0);

  const topGlass = markGlass(
    new THREE.Mesh(
      new THREE.BoxGeometry(glassW + ACRYLIC_WALL, ACRYLIC_WALL, glassD + ACRYLIC_WALL),
      topMats
    ),
    11
  );
  topGlass.position.set(0, BASE_HEIGHT + height + ACRYLIC_WALL / 2, 0);

  acrylicGroup.add(frontGlass, backGlass, leftGlass, rightGlass, topGlass);

  const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(glassW + 0.008, height + 0.008, glassD + 0.008));
  const edgeLines = new THREE.LineSegments(boxEdges, acrylicEdgeMat);
  edgeLines.position.set(0, glassY + 0.004, 0);
  acrylicGroup.add(edgeLines);

  // Subtle brushed aluminum acrylic corner joinery clips
  const clipMat = getStandardMat(0xdce4ea, 0.24, 0.76);
  const clipGeo = new THREE.BoxGeometry(0.022, 0.022, 0.022);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const clip = new THREE.Mesh(clipGeo, clipMat);
      clip.position.set(sx * (glassW / 2), BASE_HEIGHT + height, sz * (glassD / 2));
      clip.userData.skipAO = true;
      acrylicGroup.add(clip);
    }
  }
  root.add(acrylicGroup);

  // 3. Model-Maker Dimension Reference Lines
  const dimGroup = new THREE.Group();
  dimGroup.visible = false;
  const dimLineMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 });
  const makeDimLine = (pts) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), dimLineMat);

  const wz = depth / 2 + 0.14;
  dimGroup.add(
    makeDimLine([
      new THREE.Vector3(-width / 2, 0.015, wz - 0.04),
      new THREE.Vector3(-width / 2, 0.015, wz + 0.04),
      new THREE.Vector3(-width / 2, 0.015, wz),
      new THREE.Vector3(width / 2, 0.015, wz),
      new THREE.Vector3(width / 2, 0.015, wz - 0.04),
      new THREE.Vector3(width / 2, 0.015, wz + 0.04),
    ])
  );
  const hx = width / 2 + 0.1;
  const hz = depth / 2 + 0.04;
  dimGroup.add(
    makeDimLine([
      new THREE.Vector3(hx - 0.03, BASE_HEIGHT, hz),
      new THREE.Vector3(hx + 0.03, BASE_HEIGHT, hz),
      new THREE.Vector3(hx, BASE_HEIGHT, hz),
      new THREE.Vector3(hx, BASE_HEIGHT + height, hz),
      new THREE.Vector3(hx - 0.03, BASE_HEIGHT + height, hz),
      new THREE.Vector3(hx + 0.03, BASE_HEIGHT + height, hz),
    ])
  );
  const dx = -width / 2 - 0.1;
  dimGroup.add(
    makeDimLine([
      new THREE.Vector3(dx - 0.03, 0.015, -depth / 2),
      new THREE.Vector3(dx + 0.03, 0.015, -depth / 2),
      new THREE.Vector3(dx, 0.015, -depth / 2),
      new THREE.Vector3(dx, 0.015, depth / 2),
      new THREE.Vector3(dx - 0.03, 0.015, depth / 2),
      new THREE.Vector3(dx + 0.03, 0.015, depth / 2),
    ])
  );
  root.add(dimGroup);

  const content = new THREE.Group();
  content.position.y = BASE_HEIGHT;
  root.add(content);

  return { root, content, acrylicGroup, dimGroup, baseGroup, width, depth, height };
}
