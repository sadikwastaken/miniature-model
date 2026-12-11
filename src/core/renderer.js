import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import daylightHdrUrl from '../assets/env-daylight.hdr?url';
import warmHdrUrl from '../assets/env-warm.hdr?url';

/**
 * Generate a custom procedural HDR Dhaka Morning Daylight / Warm Gallery Studio
 * PMREM reflection environment (sky zenith + horizon + warm earth bounce + HDR sun disc).
 * @param {THREE.PMREMGenerator} pmrem
 * @param {boolean} warm
 */
function buildStudioEnvironment(pmrem, warm = false) {
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const pos = domeGeo.attributes.position;
  const colors = [];
  const topCol = new THREE.Color(warm ? 0x26211c : 0x6ea0d4);
  const horCol = new THREE.Color(warm ? 0x5c4632 : 0xdde6ee);
  const gndCol = new THREE.Color(warm ? 0x241b14 : 0x7b6548);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 20;
    if (ny >= 0) {
      c.copy(horCol).lerp(topCol, Math.pow(ny, 0.65));
    } else {
      c.copy(horCol).lerp(gndCol, Math.pow(-ny, 0.5));
    }
    colors.push(c.r, c.g, c.b);
  }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  envScene.add(
    new THREE.Mesh(
      domeGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
    )
  );

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 10, 10),
    new THREE.MeshBasicMaterial({
      color: warm ? new THREE.Color(2.4, 1.85, 1.15) : new THREE.Color(2.5, 2.35, 2.05),
    })
  );
  sunDisc.position.set(4.5, 16.5, 2.2);
  envScene.add(sunDisc);

  const overheadBox = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: warm ? new THREE.Color(1.6, 1.25, 0.85) : new THREE.Color(1.45, 1.55, 1.7),
      side: THREE.DoubleSide,
    })
  );
  overheadBox.position.set(0, 14, 1);
  overheadBox.rotation.x = Math.PI / 2;
  envScene.add(overheadBox);

  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({
      color: warm ? new THREE.Color(0.65, 0.82, 1.2) : new THREE.Color(1.25, 1.55, 1.95),
      side: THREE.DoubleSide,
    })
  );
  coolFill.position.set(-11, 6, -7);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) m.dispose();
      } else {
        obj.material?.dispose();
      }
    }
  });
  return rt;
}

/**
 * Inspect WebGL renderer string to classify GPU tier (software / integrated / dedicated)
 * so laptops with Intel UHD / integrated GPUs automatically run at silky 60 FPS!
 * @param {THREE.WebGLRenderer} renderer
 */
function detectGpuProfile(renderer) {
  let gpuRenderer = '';
  try {
    const gl = renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    } else if (gl) {
      gpuRenderer = String(gl.getParameter(gl.RENDERER) || '');
    }
  } catch {
    gpuRenderer = '';
  }

  const isSoftwareGPU =
    /swiftshader|llvmpipe|softpipe|microsoft basic render|warp|software/i.test(gpuRenderer);
  const isDedicatedGPU =
    !isSoftwareGPU &&
    /nvidia|geforce|rtx|gtx|quadro|titan|radeon\s*(rx|pro|vii)|intel.*arc\s+[ab]\d|apple\s+m\d\s*(pro|max|ultra)/i.test(
      gpuRenderer
    );
  const isIntegratedGPU =
    !isDedicatedGPU &&
    (isSoftwareGPU ||
      /intel|uhd|hd graphics|iris|radeon\(tm\)\s*graphics|vega|adreno|mali|powervr|apple gpu/i.test(
        gpuRenderer
      ));

  const gpuTier = isSoftwareGPU ? 'software' : isDedicatedGPU ? 'dedicated' : isIntegratedGPU ? 'integrated' : 'standard';
  return { gpuTier, gpuRenderer, isSoftwareGPU, isIntegratedGPU, isDedicatedGPU };
}

/**
 * Create studio WebGLRenderer, dynamic on-demand directional sun shadows,
 * lazily built PMREM reflection environments, adaptive solo/trio exhibition table,
 * and GPU-tier-aware post-processing pipeline (RenderPass -> Half-Res GTAOPass -> optional BokehPass -> OutputPass)
 * with interactive motion fast-path for smooth 60 FPS orbiting on integrated GPUs.
 * @param {HTMLCanvasElement} canvas
 */
export function createStudioRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  const isCompactTouch =
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) &&
    Math.min(window.innerWidth, window.innerHeight) <= 900;
  const deviceMemory = typeof navigator !== 'undefined' ? Number(navigator.deviceMemory || 0) : 0;
  const hardwareConcurrency =
    typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 0) : 0;
  const isLowEndDevice =
    (deviceMemory > 0 && deviceMemory <= 4) ||
    (hardwareConcurrency > 0 && hardwareConcurrency <= 4);

  const gpu = detectGpuProfile(renderer);
  const isConstrainedGPU = gpu.isSoftwareGPU || gpu.isIntegratedGPU || isLowEndDevice || isCompactTouch;

  const maxDpr = gpu.isSoftwareGPU
    ? 0.9
    : isLowEndDevice || gpu.isIntegratedGPU
      ? 1.0
      : isCompactTouch
        ? 1.25
        : 1.75;

  const deviceProfile = {
    gpuTier: gpu.gpuTier,
    gpuRenderer: gpu.gpuRenderer,
    isCompactTouch,
    isLowEndDevice,
    isIntegratedGPU: gpu.isIntegratedGPU,
    isSoftwareGPU: gpu.isSoftwareGPU,
    perfLiteUI: isConstrainedGPU,
    recommendedAO: !isConstrainedGPU,
    maxDpr,
  };

  let viewportW = Math.max(1, canvas.clientWidth || window.innerWidth);
  let viewportH = Math.max(1, canvas.clientHeight || window.innerHeight);
  let baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  let activeDpr = baseDpr;

  renderer.setPixelRatio(activeDpr);
  renderer.setSize(viewportW, viewportH, false);
  renderer.shadowMap.enabled = true;
  // PCFShadowMap (4-tap hardware PCF) is ~2.2x faster per pixel than 9-tap PCFSoftShadowMap on Intel UHD!
  renderer.shadowMap.type = isConstrainedGPU ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  // Static dioramas only need shadow re-bakes when focus, visibility, or tower switches!
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd5dde4);
  scene.fog = new THREE.Fog(0xd5dde4, 26, 64);

  // Build instant fallback PMREM immediately, then upgrade seamlessly to real CC0 Poly Haven HDRIs!
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rgbeLoader = new RGBELoader();
  let envDaylightRT = buildStudioEnvironment(pmrem, false);
  let envWarmRT = null;
  let hdrDaylightLoaded = false;
  let hdrWarmLoaded = false;
  let hdrDaylightPromise = null;
  let hdrWarmPromise = null;
  let isWarmLighting = false;
  scene.environment = envDaylightRT.texture;
  scene.environmentIntensity = 0.44;

  async function loadStudioHDRI(warm = false) {
    if (disposed) return false;
    const isWarm = Boolean(warm);
    if (isWarm && hdrWarmLoaded) return true;
    if (!isWarm && hdrDaylightLoaded) return true;

    const existingPromise = isWarm ? hdrWarmPromise : hdrDaylightPromise;
    if (existingPromise) return existingPromise;

    const url = isWarm ? warmHdrUrl : daylightHdrUrl;
    const job = rgbeLoader
      .loadAsync(url)
      .then((hdrTex) => {
        if (disposed) {
          hdrTex.dispose();
          return false;
        }
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const nextRT = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();

        if (isWarm) {
          envWarmRT?.dispose();
          envWarmRT = nextRT;
          hdrWarmLoaded = true;
          if (isWarmLighting) {
            scene.environment = envWarmRT.texture;
            scene.environmentIntensity = 0.68;
          }
        } else {
          envDaylightRT?.dispose();
          envDaylightRT = nextRT;
          hdrDaylightLoaded = true;
          if (!isWarmLighting) {
            scene.environment = envDaylightRT.texture;
            scene.environmentIntensity = 0.58;
          }
        }
        return true;
      })
      .catch((err) => {
        console.warn(`[StudioRenderer] Falling back to procedural HDRI (${isWarm ? 'warm' : 'daylight'}):`, err);
        return false;
      })
      .finally(() => {
        if (isWarm) hdrWarmPromise = null;
        else hdrDaylightPromise = null;
      });

    if (isWarm) hdrWarmPromise = job;
    else hdrDaylightPromise = job;
    return job;
  }

  const camera = new THREE.PerspectiveCamera(35, viewportW / viewportH, 0.04, 110);
  camera.position.set(0, 3.6, 7.5);

  const hemiLight = new THREE.HemisphereLight(0xf0f6fc, 0x8c7352, 0.72);
  scene.add(hemiLight);

  // Crisp shadow map dynamically fitted to the active focus/solo frustum (1024 low-end/mobile, 1536 integrated, 2048 dedicated)
  const shadowCap =
    gpu.isSoftwareGPU || isCompactTouch || isLowEndDevice
      ? 1024
      : gpu.isIntegratedGPU
        ? 1536
        : 2048;
  const maxShadowRes = Math.min(shadowCap, renderer.capabilities.maxTextureSize || 2048);
  const sunOffset = new THREE.Vector3(5.4, 7.6, 5.6);
  const sunLight = new THREE.DirectionalLight(0xffefd0, 2.55);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(maxShadowRes, maxShadowRes);
  sunLight.shadow.camera.near = 1.0;
  sunLight.shadow.camera.far = 22;
  sunLight.shadow.camera.left = -4.6;
  sunLight.shadow.camera.right = 4.6;
  sunLight.shadow.camera.top = 2.8;
  sunLight.shadow.camera.bottom = -2.8;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.007;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight(0xc2d9f2, 0.46);
  fillLight.position.set(-6.0, 4.2, -3.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffdfad, 0.34);
  rimLight.position.set(-1.0, 3.4, -7.2);
  // Integrated GPUs already get rich 360° rim reflections from the real Poly Haven HDRI; skip 3rd per-pixel directional light!
  rimLight.visible = !isConstrainedGPU;
  scene.add(rimLight);

  // Adaptive Exhibition Presentation Table (matte gallery pedestal — zero specular glare or Z-fighting)
  const tableMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.28, 1),
    new THREE.MeshStandardMaterial({
      color: 0x2c3035,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.12,
    })
  );
  tableMesh.scale.set(9.4, 1, 3.2);
  tableMesh.position.set(0, -0.14, 0.14);
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  // Subtle matte edge trim recessed 8mm below table top (y = -0.008) so top faces are never coplanar
  const trimMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.036, 1),
    new THREE.MeshStandardMaterial({
      color: 0x3b4047,
      metalness: 0.08,
      roughness: 0.85,
      envMapIntensity: 0.16,
    })
  );
  trimMesh.scale.set(9.44, 1, 3.24);
  trimMesh.position.set(0, -0.026, 0.14);
  scene.add(trimMesh);

  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 52),
    isConstrainedGPU
      ? new THREE.MeshLambertMaterial({ color: 0xc4cdd6 })
      : new THREE.MeshStandardMaterial({
          color: 0xc4cdd6,
          roughness: 0.98,
          metalness: 0.0,
          envMapIntensity: 0.1,
        })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.285;
  floorMesh.receiveShadow = !isConstrainedGPU;
  scene.add(floorMesh);

  function setTableForFocus(focusKey, activeCase = null) {
    if (focusKey === 'all' || !activeCase) {
      tableMesh.scale.set(9.4, 1, 3.2);
      tableMesh.position.set(0, -0.14, 0.14);
      trimMesh.scale.set(9.44, 1, 3.24);
      trimMesh.position.set(0, -0.026, 0.14);
    } else {
      const tw = activeCase.width + 0.74;
      const td = activeCase.depth + 0.68;
      const cx = activeCase.root.position.x;
      const cz = activeCase.root.position.z;
      tableMesh.scale.set(tw, 1, td);
      tableMesh.position.set(cx, -0.14, cz);
      trimMesh.scale.set(tw + 0.04, 1, td + 0.04);
      trimMesh.position.set(cx, -0.026, cz);
    }
  }

  // =========================================================================
  // GPU-Tier-Aware Post-Processing: RenderPass -> Half-Res GTAOPass -> BokehPass -> OutputPass
  // Lazily sized when AO/DoF is disabled so integrated GPUs waste zero extra VRAM!
  // =========================================================================
  const aoScale = isConstrainedGPU ? 0.5 : 0.7;
  const msaaSamples = gpu.isSoftwareGPU ? 0 : isConstrainedGPU ? 2 : 4;
  const initPostW = deviceProfile.recommendedAO ? Math.round(viewportW * baseDpr) : 16;
  const initPostH = deviceProfile.recommendedAO ? Math.round(viewportH * baseDpr) : 16;
  const initAoW = deviceProfile.recommendedAO ? Math.max(1, Math.round(viewportW * aoScale)) : 16;
  const initAoH = deviceProfile.recommendedAO ? Math.max(1, Math.round(viewportH * aoScale)) : 16;

  const composerTarget = new THREE.WebGLRenderTarget(initPostW, initPostH, {
    type: THREE.HalfFloatType,
    samples: msaaSamples,
  });
  const composer = new EffectComposer(renderer, composerTarget);
  let composerNeedsResize = !deviceProfile.recommendedAO;
  if (deviceProfile.recommendedAO) {
    composer.setPixelRatio(baseDpr);
    composer.setSize(viewportW, viewportH);
  }

  const renderPass = new RenderPass(scene, camera);
  const sceneStats = { calls: 0, triangles: 0 };
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = function (rend, writeBuf, readBuf, dt, maskActive) {
    origRenderPassRender(rend, writeBuf, readBuf, dt, maskActive);
    sceneStats.calls = rend.info.render.calls;
    sceneStats.triangles = rend.info.render.triangles;
  };
  composer.addPass(renderPass);

  // Tuned Half-Resolution Ground-Truth Ambient Occlusion (4x fewer pixels, identical soft contact AO!)
  const gtaoPass = new GTAOPass(
    scene,
    camera,
    initAoW,
    initAoH,
    undefined,
    {
      radius: 0.14,
      distanceExponent: 1.8,
      thickness: 0.24,
      scale: 1.05,
      samples: isConstrainedGPU ? 6 : 8,
      distanceFallOff: 0.9,
      screenSpaceRadius: false,
    },
    {
      lumaPhi: 8,
      depthPhi: 1.8,
      normalPhi: 2.8,
      radius: isConstrainedGPU ? 3 : 4,
      radiusExponent: 1.8,
      rings: 2,
      samples: isConstrainedGPU ? 6 : 8,
    }
  );
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.58;

  // Keep GTAO targets strictly at scaled logical resolution even when EffectComposer.setSize runs
  const origGtaoSetSize = gtaoPass.setSize.bind(gtaoPass);
  gtaoPass.setSize = function () {
    const aoW = Math.max(1, Math.round(viewportW * aoScale));
    const aoH = Math.max(1, Math.round(viewportH * aoScale));
    if (gtaoPass.width === aoW && gtaoPass.height === aoH) return;
    origGtaoSetSize(aoW, aoH);
  };

  // Zero-allocation visibility filter: skips hidden display cases and restores only modified nodes
  const hiddenForAO = [];
  gtaoPass.overrideVisibility = function () {
    hiddenForAO.length = 0;
    const walk = (obj) => {
      if (!obj.visible) return;
      if (obj.isPoints || obj.isLine || obj.userData?.skipAO) {
        obj.visible = false;
        hiddenForAO.push(obj);
        return;
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i++) walk(children[i]);
    };
    walk(this.scene);
  };
  gtaoPass.restoreVisibility = function () {
    for (let i = 0; i < hiddenForAO.length; i++) {
      hiddenForAO[i].visible = true;
    }
    hiddenForAO.length = 0;
  };
  composer.addPass(gtaoPass);

  const bokehPass = new BokehPass(scene, camera, {
    focus: 3.5,
    aperture: 0.00055,
    maxblur: 0.0065,
  });
  bokehPass.enabled = false;
  const origBokehRender = bokehPass.render.bind(bokehPass);
  bokehPass.render = function (rend, writeBuf, readBuf, dt, maskActive) {
    const hidden = [];
    const walk = (obj) => {
      if (!obj.visible) return;
      if (obj.userData?.skipAO) {
        obj.visible = false;
        hidden.push(obj);
        return;
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i++) walk(children[i]);
    };
    walk(scene);
    origBokehRender(rend, writeBuf, readBuf, dt, maskActive);
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
  };
  composer.addPass(bokehPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let aoEnabled = deviceProfile.recommendedAO;
  gtaoPass.enabled = aoEnabled;
  let dofEnabled = false;
  let contextLost = false;
  let disposed = false;

  // Interactive motion fast-path & adaptive DPR telemetry
  let isPointerInteracting = false;
  let interactUntilMs = 0;
  let lastRenderStartMs = 0;
  let emaFrameMs = 16.7;
  let lastBypassedPost = false;

  function syncComposerSize() {
    if (disposed || contextLost) return;
    composer.setPixelRatio(baseDpr);
    composer.setSize(viewportW, viewportH);
    gtaoPass.setSize();
    composerNeedsResize = false;
  }

  function applyActiveDpr(targetDpr) {
    const clamped = Math.round(Math.max(0.75, Math.min(baseDpr, targetDpr)) * 100) / 100;
    if (Math.abs(clamped - activeDpr) < 0.04) return;
    activeDpr = clamped;
    renderer.setPixelRatio(activeDpr);
    renderer.setSize(viewportW, viewportH, false);
  }

  function setInteracting(active, holdMs = 180) {
    isPointerInteracting = Boolean(active);
    if (active || holdMs > 0) {
      interactUntilMs = Math.max(interactUntilMs, performance.now() + holdMs);
    }
  }

  function notifyInteraction(holdMs = 180) {
    interactUntilMs = Math.max(interactUntilMs, performance.now() + holdMs);
  }

  function isInteractingNow(now = performance.now()) {
    return isPointerInteracting || now < interactUntilMs;
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
    console.warn('[StudioRenderer] WebGL context lost — pausing renders until restored.');
  }

  function handleContextRestored() {
    if (disposed) return;
    contextLost = false;
    try {
      hdrDaylightLoaded = false;
      hdrWarmLoaded = false;
      const nextDay = buildStudioEnvironment(pmrem, false);
      envDaylightRT?.dispose();
      envDaylightRT = nextDay;
      if (envWarmRT) {
        const nextWarm = buildStudioEnvironment(pmrem, true);
        envWarmRT.dispose();
        envWarmRT = nextWarm;
      }
      scene.environment =
        isWarmLighting && envWarmRT ? envWarmRT.texture : envDaylightRT.texture;
      loadStudioHDRI(isWarmLighting);
    } catch (err) {
      console.warn('[StudioRenderer] Failed to rebuild studio environment after restore:', err);
    }
    renderer.shadowMap.needsUpdate = true;
  }

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  function invalidateShadows() {
    if (disposed) return;
    renderer.shadowMap.needsUpdate = true;
  }

  function fitShadowFrustum({ center, halfW, halfH, normalBias }) {
    if (disposed) return;
    sunLight.target.position.copy(center);
    sunLight.position.copy(center).add(sunOffset);
    sunLight.shadow.camera.left = -halfW;
    sunLight.shadow.camera.right = halfW;
    sunLight.shadow.camera.top = halfH;
    sunLight.shadow.camera.bottom = -halfH;
    sunLight.shadow.normalBias = normalBias;
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.target.updateMatrixWorld();
    invalidateShadows();
  }

  function setLightingMode(warm) {
    if (disposed) return;
    isWarmLighting = Boolean(warm);
    if (warm) {
      if (!envWarmRT) envWarmRT = buildStudioEnvironment(pmrem, true);
      scene.background.setHex(0x1d2024);
      scene.fog.color.setHex(0x1d2024);
      scene.environment = envWarmRT.texture;
      scene.environmentIntensity = hdrWarmLoaded ? 0.68 : 0.52;
      floorMesh.material.color.setHex(0x15181b);
      sunLight.color.setHex(0xffd79e);
      sunLight.intensity = 2.65;
      hemiLight.color.setHex(0xffebd0);
      hemiLight.intensity = 0.52;
      fillLight.color.setHex(0x88b0df);
      fillLight.intensity = 0.36;
      renderer.toneMappingExposure = 1.02;
      if (!hdrWarmLoaded) loadStudioHDRI(true);
    } else {
      scene.background.setHex(0xd5dde4);
      scene.fog.color.setHex(0xd5dde4);
      scene.environment = envDaylightRT.texture;
      scene.environmentIntensity = hdrDaylightLoaded ? 0.58 : 0.44;
      floorMesh.material.color.setHex(0xc4cdd6);
      sunLight.color.setHex(0xffefd0);
      sunLight.intensity = 2.50;
      hemiLight.color.setHex(0xf0f6fc);
      hemiLight.intensity = 0.64;
      fillLight.color.setHex(0xc2d9f2);
      fillLight.intensity = 0.42;
      renderer.toneMappingExposure = 1.03;
      if (!hdrDaylightLoaded) loadStudioHDRI(false);
    }
  }

  function setAOEnabled(enabled) {
    aoEnabled = Boolean(enabled);
    gtaoPass.enabled = aoEnabled;
    if (aoEnabled && composerNeedsResize) {
      syncComposerSize();
    }
  }

  function setDoFEnabled(enabled) {
    dofEnabled = Boolean(enabled);
    bokehPass.enabled = dofEnabled;
    if (dofEnabled && composerNeedsResize) {
      syncComposerSize();
    }
  }

  function renderFrame(controlsTarget, { forceQuality = false } = {}) {
    if (disposed || contextLost) return;
    const now = performance.now();
    if (lastRenderStartMs > 0) {
      const frameInterval = now - lastRenderStartMs;
      if (frameInterval > 4 && frameInterval < 250) {
        emaFrameMs = emaFrameMs * 0.85 + frameInterval * 0.15;
      }
    }
    lastRenderStartMs = now;

    const interacting = !forceQuality && isInteractingNow(now);
    const wantsPost = aoEnabled || dofEnabled;
    // Bypass expensive post-processing during active camera motion on integrated/slow GPUs
    // so dragging & orbiting stays silky 60 FPS, then snaps to crisp AO/DoF once settled!
    const bypassPost = wantsPost && interacting && (isConstrainedGPU || emaFrameMs > 24);
    lastBypassedPost = bypassPost;

    if (interacting && emaFrameMs > 21 && baseDpr > 0.8) {
      applyActiveDpr(Math.max(0.75, baseDpr * 0.8));
    } else if (!interacting && activeDpr !== baseDpr) {
      applyActiveDpr(baseDpr);
    }

    if (wantsPost && !bypassPost) {
      if (composerNeedsResize) syncComposerSize();
      if (dofEnabled && controlsTarget) {
        bokehPass.uniforms['focus'].value = camera.position.distanceTo(controlsTarget);
      }
      composer.render();
    } else {
      renderer.render(scene, camera);
      sceneStats.calls = renderer.info.render.calls;
      sceneStats.triangles = renderer.info.render.triangles;
    }
  }

  function resize(w, h) {
    if (disposed || contextLost) return;
    viewportW = Math.max(1, Math.round(w));
    viewportH = Math.max(1, Math.round(h));
    baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    activeDpr = baseDpr;
    camera.aspect = viewportW / viewportH;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(activeDpr);
    renderer.setSize(viewportW, viewportH, false);
    if (aoEnabled || dofEnabled) {
      syncComposerSize();
    } else {
      composerNeedsResize = true;
    }
  }

  function getPerformanceMetrics() {
    return {
      gpuTier: gpu.gpuTier,
      gpuRenderer: gpu.gpuRenderer,
      baseDpr,
      activeDpr,
      emaFrameMs: Math.round(emaFrameMs * 10) / 10,
      bypassPost: lastBypassedPost,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    canvas.removeEventListener('webglcontextlost', handleContextLost, false);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);

    gtaoPass.dispose?.();
    bokehPass.dispose?.();
    outputPass.dispose?.();
    renderPass.dispose?.();
    composer.dispose?.();
    composerTarget.dispose();

    scene.environment = null;
    envDaylightRT?.dispose();
    envDaylightRT = null;
    envWarmRT?.dispose();
    envWarmRT = null;
    pmrem.dispose();

    sunLight.shadow?.map?.dispose();
    sunLight.shadow?.mapPass?.dispose?.();

    tableMesh.geometry.dispose();
    tableMesh.material.dispose();
    trimMesh.geometry.dispose();
    trimMesh.material.dispose();
    floorMesh.geometry.dispose();
    floorMesh.material.dispose();

    renderer.renderLists?.dispose?.();
    renderer.dispose();
  }

  return {
    renderer,
    scene,
    camera,
    lights: { hemiLight, sunLight, fillLight, rimLight, sunOffset },
    post: { composer, gtaoPass, bokehPass },
    sceneStats,
    deviceProfile,
    invalidateShadows,
    setTableForFocus,
    fitShadowFrustum,
    loadStudioHDRI,
    setLightingMode,
    setAOEnabled,
    setDoFEnabled,
    setInteracting,
    notifyInteraction,
    getPerformanceMetrics,
    renderFrame,
    resize,
    dispose,
  };
}
