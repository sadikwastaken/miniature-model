import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const ANGLE_DIRS = {
  showcase: new THREE.Vector3(0.12, 0.5, 0.96).normalize(),
  top: new THREE.Vector3(0, 0.995, 0.1).normalize(),
  front: new THREE.Vector3(0, 0.17, 0.985).normalize(),
  side: new THREE.Vector3(0.86, 0.42, 0.42).normalize(),
};

const BASE_FOV = 35;
const PORTRAIT_MAX_FOV = 52;

/**
 * Compute responsive vertical FOV so narrow portrait phones frame wide dioramas
 * without pushing the camera excessively far back.
 * @param {number} aspect
 */
export function computeResponsiveFov(aspect) {
  if (aspect >= 1.15) return BASE_FOV;
  const t = THREE.MathUtils.clamp((1.15 - aspect) / (1.15 - 0.48), 0, 1);
  return BASE_FOV + t * (PORTRAIT_MAX_FOV - BASE_FOV);
}

/**
 * Create OrbitControls + responsive smooth camera preset transitions + dynamic shadow frustum fitting.
 * @param {{
 *   camera: THREE.PerspectiveCamera,
 *   canvas: HTMLCanvasElement,
 *   focusPresets: Record<string, {
 *     target: THREE.Vector3,
 *     dist: number,
 *     fitWidth?: number,
 *     fitHeight?: number,
 *     dir?: THREE.Vector3,
 *     shadowFrustum?: { center: THREE.Vector3, halfW: number, halfH: number, normalBias: number }
 *   }>,
 *   onShadowFit?: (frustum: { center: THREE.Vector3, halfW: number, halfH: number, normalBias: number }) => void,
 *   getLayoutMetrics?: () => { width: number, height: number, sidebarWidth: number },
 * }} options
 */
export function createCameraController({
  camera,
  canvas,
  focusPresets,
  onShadowFit,
  getLayoutMetrics,
  onInteractionState,
  onCameraMove,
}) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.rotateSpeed = 1.15;
  controls.zoomSpeed = 1.18;
  controls.panSpeed = 1.05;
  controls.maxPolarAngle = Math.PI / 2 - 0.025;
  controls.minDistance = 0.32;
  controls.maxDistance = 28;
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  controls.target.set(0, 0.48, 0.12);
  controls.update();

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** @type {null | { startPos: THREE.Vector3, startTarget: THREE.Vector3, endPos: THREE.Vector3, endTarget: THREE.Vector3, progress: number }} */
  let camAnim = null;
  let lastFocusKey = 'all';
  let lastAngleKey = 'showcase';
  let userOrbited = false;

  controls.addEventListener('start', () => {
    camAnim = null;
    userOrbited = true;
    onInteractionState?.(true, 220);
  });

  controls.addEventListener('end', () => {
    onInteractionState?.(false, 180);
  });

  controls.addEventListener('change', () => {
    onCameraMove?.(180);
  });

  function syncResponsiveFov(width, height) {
    const aspect = Math.max(0.25, width / Math.max(1, height));
    const nextFov = computeResponsiveFov(aspect);
    if (Math.abs(camera.fov - nextFov) > 0.05 || Math.abs(camera.aspect - aspect) > 0.001) {
      camera.fov = nextFov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    return aspect;
  }

  function computeDestination(focusKey, angleKey) {
    const fc = focusPresets[focusKey] || focusPresets.all;
    const dir = fc.dir || ANGLE_DIRS[angleKey] || ANGLE_DIRS.showcase;

    const metrics = getLayoutMetrics
      ? getLayoutMetrics()
      : {
          width: canvas.clientWidth || window.innerWidth,
          height: canvas.clientHeight || window.innerHeight,
          sidebarWidth: 0,
        };

    const aspect = syncResponsiveFov(metrics.width, metrics.height);
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Account for docked desktop sidebar on the right so models never hide behind it
    const sidebarFraction =
      metrics.sidebarWidth > 0 ? Math.min(0.36, metrics.sidebarWidth / Math.max(1, metrics.width)) : 0;
    const usableWidthFraction = Math.max(0.55, 1 - sidebarFraction);
    // Reserve modest vertical clearance for compact top bar + bottom dock
    const usableHeightFraction = metrics.height < 520 ? 0.68 : 0.78;

    let effectiveDist = fc.dist;

    if (fc.fitWidth) {
      // Side views rotate the scene depth into screen width; keep generous fit on all angles
      const widthScale = angleKey === 'side' ? 0.78 : 1;
      const halfW = (fc.fitWidth * widthScale) * 0.5;
      const distForWidth = halfW / (tanHalfH * usableWidthFraction * 0.91);
      effectiveDist = Math.max(effectiveDist, distForWidth);
    }

    if (fc.fitHeight) {
      const halfH = fc.fitHeight * 0.5;
      const distForHeight = halfH / (tanHalfV * usableHeightFraction * 0.9);
      effectiveDist = Math.max(effectiveDist, distForHeight);
    }

    effectiveDist = THREE.MathUtils.clamp(effectiveDist, controls.minDistance, controls.maxDistance);

    const destTarget = fc.target.clone();
    // Shift camera target along the camera's horizontal right axis so the subject
    // centers cleanly inside the open canvas space to the left of the docked sidebar.
    if (metrics.sidebarWidth > 0) {
      const forward = dir.clone().negate();
      const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP);
      if (right.lengthSq() > 1e-6) {
        right.normalize();
        const worldShift = effectiveDist * tanHalfH * sidebarFraction;
        destTarget.addScaledVector(right, worldShift);
      }
    }

    const destPos = destTarget.clone().addScaledVector(dir, effectiveDist);
    return { fc, destTarget, destPos };
  }

  function moveTo(focusKey, angleKey = 'showcase', { immediate = false } = {}) {
    lastFocusKey = focusKey || 'all';
    lastAngleKey = angleKey || 'showcase';
    userOrbited = false;

    const { fc, destTarget, destPos } = computeDestination(lastFocusKey, lastAngleKey);

    if (fc.shadowFrustum && onShadowFit) {
      onShadowFit(fc.shadowFrustum);
    }

    if (immediate || reducedMotionQuery.matches) {
      camAnim = null;
      camera.position.copy(destPos);
      controls.target.copy(destTarget);
      controls.update();
      return;
    }

    camAnim = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: destPos,
      endTarget: destTarget,
      progress: 0,
    };
  }

  function handleViewportChange({ forceRefit = false } = {}) {
    const metrics = getLayoutMetrics
      ? getLayoutMetrics()
      : {
          width: canvas.clientWidth || window.innerWidth,
          height: canvas.clientHeight || window.innerHeight,
          sidebarWidth: 0,
        };
    syncResponsiveFov(metrics.width, metrics.height);

    // Automatically re-frame active preset on screen resize / orientation flip
    // unless the user manually orbited to a custom close-up angle.
    if (forceRefit || !userOrbited) {
      moveTo(lastFocusKey, lastAngleKey, { immediate: !forceRefit && reducedMotionQuery.matches });
    }
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(dt || 1 / 60, 0.004), 0.1);
    if (camAnim) {
      camAnim.progress = Math.min(1, camAnim.progress + safeDt * 2.35);
      const t = 1 - Math.pow(1 - camAnim.progress, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, t);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, t);
      onCameraMove?.(180);
      if (camAnim.progress >= 1) camAnim = null;
    }
    // Frame-rate independent exponential damping so rotation feels crisp and responsive at any FPS
    controls.dampingFactor = 1 - Math.pow(1 - 0.12, safeDt * 60);
    controls.update(safeDt);
  }

  function setAutoRotate(enabled) {
    controls.autoRotate = enabled;
    controls.autoRotateSpeed = 0.85;
  }

  return { controls, moveTo, handleViewportChange, update, setAutoRotate };
}
