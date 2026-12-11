import * as THREE from 'three';
import { createStudioRenderer } from './core/renderer.js';
import { createAssetRegistry } from './core/assetRegistry.js';
import { loadBlenderAssets } from './core/blenderAssets.js';
import { createCameraController } from './core/camera.js';
import { optimizeModelItems } from './core/geometryPool.js';
import { createDisplayCase, BASE_HEIGHT } from './builders/displayCase.js';
import { buildLeftGardeningModel } from './models/leftGardening.js';
import { buildMiddleIdealHomeModel } from './models/middleIdealHome.js';
import { buildRightNgoMeetingModel } from './models/rightNgoMeeting.js';
import { initControlsUI } from './ui/controls.js';
import { reportProgress, completeLoading, cancelLoading } from './ui/loadingScreen.js';

/**
 * Yield to the main thread between heavy initialization chunks so the browser
 * stays responsive and paints progress smoothly (scheduler.yield with setTimeout fallback).
 */
async function yieldToMain() {
  if ('scheduler' in window && typeof window.scheduler?.yield === 'function') {
    await window.scheduler.yield();
  } else {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const GAP = 0.36;
const LEFT_X = -(1.5 + GAP + 1.0); // -2.86
const MID_X = 0;
const RIGHT_X = 1.5 + GAP + 1.0; // +2.86
const SIDE_Z = 0.25;

function createFocusPresets() {
  return {
    all: {
      target: new THREE.Vector3(0, 0.46, 0.14),
      dist: 8.15,
      fitWidth: 7.85,
      fitHeight: 1.85,
      shadowFrustum: { center: new THREE.Vector3(0, 0.35, 0.1), halfW: 4.6, halfH: 2.8, normalBias: 0.007 },
    },
    left: {
      target: new THREE.Vector3(LEFT_X, 0.42, SIDE_Z),
      dist: 2.65,
      fitWidth: 2.45,
      fitHeight: 1.55,
      shadowFrustum: { center: new THREE.Vector3(LEFT_X, 0.35, SIDE_Z), halfW: 1.45, halfH: 1.25, normalBias: 0.0038 },
    },
    middle: {
      target: new THREE.Vector3(MID_X, 0.45, 0),
      dist: 3.55,
      fitWidth: 3.45,
      fitHeight: 1.75,
      shadowFrustum: { center: new THREE.Vector3(MID_X, 0.35, 0), halfW: 1.95, halfH: 1.55, normalBias: 0.0045 },
    },
    right: {
      target: new THREE.Vector3(RIGHT_X, 0.42, SIDE_Z),
      dist: 2.65,
      fitWidth: 2.45,
      fitHeight: 1.55,
      shadowFrustum: { center: new THREE.Vector3(RIGHT_X, 0.35, SIDE_Z), halfW: 1.45, halfH: 1.25, normalBias: 0.0038 },
    },
  };
}

/**
 * Bootstrap the public 3D Miniature Showcase: three display cases side by side,
 * click-to-solo, bottom model switcher, and light / dark lighting.
 *
 * @returns {Promise<{ destroy: () => void }>}
 */
export async function bootstrapShowcase() {
  const abortController = new AbortController();
  const { signal } = abortController;

  let destroyed = false;
  let rafId = 0;
  let viewportObserver = null;
  let controlsUI = null;
  let studio = null;
  let cameraCtrl = null;
  let blenderAssets = null;

  const viewportWrap = /** @type {HTMLElement | null} */ (document.querySelector('.viewport-wrap'));
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene-canvas'));

  function setLoadingProgress(pct, label) {
    if (destroyed) return;
    reportProgress(pct, label);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    cancelLoading();
    abortController.abort();

    try {
      viewportObserver?.disconnect();
    } catch {
      // Ignore observer teardown issues
    }
    viewportObserver = null;

    try {
      controlsUI?.destroy?.();
    } catch {
      // Ignore
    }
    controlsUI = null;

    try {
      cameraCtrl?.controls?.dispose?.();
    } catch {
      // Ignore
    }
    cameraCtrl = null;

    try {
      blenderAssets?.dispose?.();
    } catch {
      // Ignore Blender GLB cleanup issues
    }
    blenderAssets = null;

    try {
      if (studio?.dispose) {
        studio.dispose();
      } else {
        studio?.renderer?.dispose?.();
      }
    } catch {
      // Ignore WebGL disposal errors
    }
    studio = null;

    document.body.classList.remove('perf-lite', 'theme-warm');
    if (canvas) canvas.style.cursor = 'grab';
    delete window.__dioramaApp;
  }

  // =========================================================================
  // 1. Initialize 3D Studio & Adaptive GPU Profile
  // =========================================================================
  const tStart = performance.now();
  setLoadingProgress(12, 'Setting up the studio');
  await yieldToMain();
  if (destroyed) return { destroy };

  studio = createStudioRenderer(canvas);
  const perfLite = Boolean(studio.deviceProfile?.perfLiteUI);
  document.body.classList.toggle('perf-lite', perfLite);
  const recommendedAO = studio.deviceProfile ? Boolean(studio.deviceProfile.recommendedAO) : true;

  const state = {
    focus: 'all',
    angle: 'showcase',
    warmLighting: false,
  };

  document.body.classList.toggle('theme-warm', state.warmLighting);
  studio.setAOEnabled(recommendedAO);
  studio.setDoFEnabled(false);
  studio.setLightingMode(state.warmLighting);

  setLoadingProgress(26, 'Preparing materials');
  await yieldToMain();
  if (destroyed) return { destroy };

  const assets = createAssetRegistry({ perfLite });

  setLoadingProgress(34, 'Loading 3D assets & lighting');
  const [loadedBlender] = await Promise.all([
    loadBlenderAssets(studio.renderer),
    studio.loadStudioHDRI(state.warmLighting),
  ]);
  if (destroyed) {
    loadedBlender?.dispose?.();
    return { destroy };
  }
  blenderAssets = loadedBlender;
  assets.models = loadedBlender;

  // =========================================================================
  // 2. Build the Three Display Cases
  // =========================================================================
  const caseSpecs = [
    {
      key: 'left',
      width: 2.0,
      depth: 1.5,
      height: 1.0,
      title: 'VERTICAL GARDENING & KECHO SAR',
      label: 'Vertical Gardening',
      pos: new THREE.Vector3(LEFT_X, 0, SIDE_Z),
      build: () => buildLeftGardeningModel(assets),
      progress: 48,
      progressLabel: 'Building Vertical Gardening',
    },
    {
      key: 'middle',
      width: 3.0,
      depth: 2.0,
      height: 1.0,
      title: 'IDEAL BANGLADESHI VILLAGE HOME',
      label: 'Ideal Village Home',
      pos: new THREE.Vector3(MID_X, 0, 0),
      build: () => buildMiddleIdealHomeModel(assets),
      progress: 68,
      progressLabel: 'Building Ideal Village Home',
    },
    {
      key: 'right',
      width: 2.0,
      depth: 1.5,
      height: 1.0,
      title: 'NGO GROUP SALES & ADVISORY MEETING',
      label: 'NGO Sales Meeting',
      pos: new THREE.Vector3(RIGHT_X, 0, SIDE_Z),
      build: () => buildRightNgoMeetingModel(assets),
      progress: 86,
      progressLabel: 'Building NGO Sales Meeting',
    },
  ];

  const allCases = [];
  const modelUpdaters = [];

  for (const spec of caseSpecs) {
    setLoadingProgress(spec.progress, spec.progressLabel);
    await yieldToMain();
    if (destroyed) return { destroy };

    const displayCase = createDisplayCase({
      width: spec.width,
      depth: spec.depth,
      height: spec.height,
      title: spec.title,
      dims: '',
      scaleText: '',
      showDimensions: false,
      woodMat: assets.mats.wood,
      acrylicGlassMat: assets.mats.acrylicGlass,
      acrylicCutEdgeMat: assets.mats.acrylicCutEdge,
      acrylicEdgeMat: assets.mats.acrylicEdge,
    });
    displayCase.root.position.copy(spec.pos);
    if (displayCase.dimGroup) displayCase.dimGroup.visible = false;

    const built = spec.build();
    displayCase.content.add(built.group);

    // Batch static meshes per item group for fast rendering
    optimizeModelItems(built.group, Array.isArray(built.items) ? built.items : []);

    studio.scene.add(displayCase.root);

    // World-space Box3 for instant hover & click-to-solo picking
    const pickBox = new THREE.Box3(
      new THREE.Vector3(spec.pos.x - spec.width * 0.52, 0, spec.pos.z - spec.depth * 0.52),
      new THREE.Vector3(spec.pos.x + spec.width * 0.52, BASE_HEIGHT + spec.height + 0.04, spec.pos.z + spec.depth * 0.52)
    );

    if (built.update) modelUpdaters.push({ key: spec.key, fn: built.update });

    allCases.push({
      name: spec.key,
      label: spec.label,
      pickBox,
      builtGroup: built.group,
      ...displayCase,
    });
  }

  setLoadingProgress(95, 'Final touches');
  await yieldToMain();
  if (destroyed) return { destroy };

  // =========================================================================
  // 3. Camera Controller & Solo Focus
  // =========================================================================
  const focusPresets = createFocusPresets();

  function getLayoutMetrics() {
    const width = viewportWrap?.clientWidth || window.innerWidth;
    const height = viewportWrap?.clientHeight || window.innerHeight;
    return { width, height, sidebarWidth: 0 };
  }

  cameraCtrl = createCameraController({
    camera: studio.camera,
    canvas,
    focusPresets,
    onShadowFit: studio.fitShadowFrustum,
    getLayoutMetrics,
    onInteractionState: (active, holdMs) => studio.setInteracting(active, holdMs),
    onCameraMove: (holdMs) => studio.notifyInteraction(holdMs),
  });

  function syncDockButtons() {
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-focus') === state.focus));
    });
  }

  function applyModelFocus(targetFocus, { angle = state.angle, immediate = false } = {}) {
    const soloKey = focusPresets[targetFocus] ? targetFocus : 'all';
    const isSolo = soloKey !== 'all';

    state.focus = soloKey;
    state.angle = angle;

    let activeCase = null;
    for (const c of allCases) {
      const visible = !isSolo || c.name === soloKey;
      c.root.visible = visible;
      if (isSolo && visible) activeCase = c;
    }

    studio.setTableForFocus(soloKey, activeCase);
    studio.invalidateShadows();
    canvas.style.cursor = 'grab';

    syncDockButtons();
    cameraCtrl.moveTo(soloKey, state.angle, { immediate });
  }

  controlsUI = initControlsUI({
    state,
    studio,
    cameraCtrl,
    onFocusChange: (nextFocus, opts) => applyModelFocus(nextFocus, opts),
  });

  // Escape returns from a solo view to all 3 models
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && state.focus !== 'all') {
        e.preventDefault();
        applyModelFocus('all');
      }
    },
    { signal }
  );

  // =========================================================================
  // 4. Direct 3D Picking: click any model in the trio view to explore it solo
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const hitPoint = new THREE.Vector3();
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let hoveredCase = null;

  function pickCaseAtClientXY(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, studio.camera);

    let bestCase = null;
    let bestDist = Infinity;
    for (const c of allCases) {
      if (!c.root.visible) continue;
      if (raycaster.ray.intersectBox(c.pickBox, hitPoint)) {
        const d = hitPoint.distanceToSquared(studio.camera.position);
        if (d < bestDist) {
          bestDist = d;
          bestCase = c;
        }
      }
    }
    return bestCase;
  }

  function clearHover() {
    hoveredCase = null;
    canvas.style.cursor = 'grab';
  }

  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    },
    { signal }
  );

  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.buttons !== 0 || e.pointerType === 'touch' || state.focus !== 'all') {
        if (hoveredCase) clearHover();
        return;
      }
      const pickedCase = pickCaseAtClientXY(e.clientX, e.clientY);
      if (pickedCase !== hoveredCase) {
        hoveredCase = pickedCase;
        canvas.style.cursor = pickedCase ? 'pointer' : 'grab';
      }
    },
    { signal }
  );

  canvas.addEventListener('pointerleave', clearHover, { signal });

  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (e.button !== 0 || state.focus !== 'all') return;
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const clickDur = performance.now() - downTime;

      // Only treat a clean click/tap as selection (never an orbit drag)
      if (moveDist >= 7 || clickDur >= 420) return;

      const pickedCase = pickCaseAtClientXY(e.clientX, e.clientY);
      if (pickedCase) applyModelFocus(pickedCase.name);
    },
    { signal }
  );

  // =========================================================================
  // 5. Animation Loop (Tab Visibility Pause + Reduced Motion)
  // =========================================================================
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clock = new THREE.Clock();
  let elapsed = 0;
  let isPaused = document.hidden;

  function animate() {
    if (destroyed || isPaused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(animate);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const camDt = Math.min(rawDt, 0.08);

    if (!reducedMotionQuery.matches) {
      elapsed += dt;
      if (state.focus === 'all' || state.focus === 'middle') {
        assets.tex.waterRippleNormal.offset.x = (assets.tex.waterRippleNormal.offset.x + dt * 0.015) % 1;
        assets.tex.waterRippleNormal.offset.y = (assets.tex.waterRippleNormal.offset.y + dt * 0.01) % 1;
        for (let i = 0; i < modelUpdaters.length; i++) {
          if (state.focus === 'all' || modelUpdaters[i].key === state.focus) {
            modelUpdaters[i].fn(dt, elapsed);
          }
        }
      }
    }

    cameraCtrl.update(camDt);
    studio.renderFrame(cameraCtrl.controls.target);
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      isPaused = document.hidden;
      if (!isPaused && !rafId && !destroyed) {
        clock.getDelta();
        animate();
      }
    },
    { signal }
  );

  let lastViewportW = 0;
  let lastViewportH = 0;

  function syncViewportSize({ forceRefit = false } = {}) {
    if (destroyed) return;
    const w = Math.max(1, viewportWrap?.clientWidth || window.innerWidth);
    const h = Math.max(1, viewportWrap?.clientHeight || window.innerHeight);
    if (!forceRefit && w === lastViewportW && h === lastViewportH) return;
    const orientationChanged =
      lastViewportW > 0 && lastViewportH > 0 && (w > h) !== (lastViewportW > lastViewportH);
    lastViewportW = w;
    lastViewportH = h;
    studio.resize(w, h);
    cameraCtrl.handleViewportChange({ forceRefit: forceRefit || orientationChanged });
  }

  window.addEventListener('resize', () => syncViewportSize(), { signal });
  window.addEventListener(
    'orientationchange',
    () => {
      requestAnimationFrame(() => syncViewportSize({ forceRefit: true }));
    },
    { signal }
  );
  window.visualViewport?.addEventListener('resize', () => syncViewportSize(), { signal });

  if (viewportWrap && typeof ResizeObserver !== 'undefined') {
    viewportObserver = new ResizeObserver(() => syncViewportSize());
    viewportObserver.observe(viewportWrap);
  }

  const buildMs = Math.round(performance.now() - tStart);

  // Lightweight debug & E2E verification hooks
  window.__dioramaApp = {
    scene: studio.scene,
    camera: studio.camera,
    controls: cameraCtrl.controls,
    allCases,
    buildMs,
    moveCameraTo: (f, a, opts) => {
      applyModelFocus(f || state.focus, {
        angle: a || state.angle,
        immediate: Boolean(opts?.immediate),
      });
    },
    sceneStats: studio.sceneStats,
    deviceProfile: studio.deviceProfile,
    getPerformanceMetrics: () => studio.getPerformanceMetrics?.(),
    state,
  };

  syncViewportSize({ forceRefit: true });
  applyModelFocus('all', { angle: 'showcase', immediate: true });
  studio.renderFrame(cameraCtrl.controls.target);

  // Fade out the loading screen once the models are ready.
  completeLoading();

  animate();
  return { destroy };
}
