import * as THREE from 'three';
import {
  WOOD_PRESETS,
  createWoodTextures,
  createWeatheredTinTextures,
  createWovenBambooMatTextures,
  createBarkWoodTextures,
  createPalmTrunkTextures,
  createBambooTexture,
  createSteelTexture,
  createSoilTextures,
  createConcreteRingTexture,
  createJuteSackTexture,
  createStrawTextures,
  createWeatheredBlueIronTextures,
  createWovenFabricNormalMap,
  createWaterRippleTexture,
  createBlueTankTexture,
} from '../textures/architectural.js';
import {
  createSpongyFoliagePBR,
  createClumpFoliageTexture,
  createPalmFrondTexture,
  createBananaLeafTexture,
  createCropLeafTexture,
} from '../textures/botanical.js';
import {
  createSieveMeshTexture,
  createKechoPackTexture,
  createPalmLeafMatTexture,
  createPinkApronTexture,
  createNgoBagTexture,
  createNgoFlipchartTexture,
  createNgoBannerTexture,
} from '../textures/apparel.js';
import { createCatalogAtlasTextures } from '../textures/catalogAtlas.js';

export { WOOD_PRESETS };

/**
 * Adds subtle backlit warm-green subsurface leaf translucency to DoubleSide botanical
 * materials via a tiny, safe shader patch on Three.js MeshStandardMaterial.
 * @param {THREE.MeshStandardMaterial} mat
 * @param {number} [strength=0.22]
 * @param {[number, number, number]} [tint=[0.42, 0.62, 0.14]]
 */
function enhanceFoliageTranslucency(mat, strength = 0.22, tint = [0.42, 0.62, 0.14]) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSubsurfaceTint = { value: new THREE.Vector3(...tint) };
    shader.uniforms.uSubsurfaceStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSubsurfaceTint;
        uniform float uSubsurfaceStrength;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float sssWrap = clamp(0.35 + 0.65 * abs(geometryNormal.y), 0.0, 1.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * uSubsurfaceTint * (uSubsurfaceStrength * sssWrap);`
      );
  };
  mat.customProgramCacheKey = () => `foliage_sss_${strength}_${tint.join('_')}`;
  return mat;
}

/**
 * Central Asset Registry cleanly separating `mats` (THREE.Material instances)
 * from `tex` (THREE.Texture instances) and `catalogMeta` (atlas UV/color data).
 * @param {{ perfLite?: boolean }} [options]
 */
export function createAssetRegistry({ perfLite = false } = {}) {
  const woodCache = {};
  function getWoodPack(key) {
    if (!woodCache[key]) woodCache[key] = createWoodTextures(key);
    return woodCache[key];
  }

  const initWood = getWoodPack('walnut');
  const sharedWoodMat = new THREE.MeshStandardMaterial({
    map: initWood.map,
    normalMap: initWood.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: initWood.roughness,
    metalness: initWood.metalness,
    envMapIntensity: 0.22,
  });

  // Anti-reflective museum-grade laser-cut acrylic glass.
  // Each pane is a closed 3D BoxGeometry, so FrontSide cuts GPU overdraw in half with cleaner glass!
  // On integrated/low-end GPUs, MeshPhongMaterial delivers crisp glossy specular highlights at ~3x less fill cost.
  const acrylicGlass = perfLite
    ? new THREE.MeshPhongMaterial({
        color: 0xf4fbff,
        specular: 0xdaf2ff,
        shininess: 90,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xf4fbff,
        transparent: true,
        opacity: 0.075,
        roughness: 0.14,
        metalness: 0.0,
        ior: 1.49,
        reflectivity: 0.25,
        specularIntensity: 0.16,
        clearcoat: 0.18,
        clearcoatRoughness: 0.18,
        envMapIntensity: 0.34,
        depthWrite: false,
        side: THREE.FrontSide,
      });

  // Subtle green-cyan edge thickness tint visible on cut acrylic edges
  const acrylicCutEdge = perfLite
    ? new THREE.MeshPhongMaterial({
        color: 0xbce6ee,
        specular: 0xe6fbff,
        shininess: 75,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xbce6ee,
        transparent: true,
        opacity: 0.34,
        roughness: 0.14,
        metalness: 0.05,
        clearcoat: 0.8,
        depthWrite: false,
      });

  const acrylicEdge = new THREE.LineBasicMaterial({
    color: 0xd8f0fc,
    transparent: true,
    opacity: 0.52,
  });

  // Architectural PBR texture sets
  const tinWallTex = createWeatheredTinTextures({ seed: 101, rustLevel: 0.36, ridges: 34, horizontal: false });
  const tinRoofTex = createWeatheredTinTextures({ seed: 203, rustLevel: 0.42, ridges: 36, horizontal: false });
  const tinRoofLightTex = createWeatheredTinTextures({
    seed: 257,
    rustLevel: 0.20,
    ridges: 34,
    horizontal: false,
    baseSilver: [212, 210, 205],
  });
  const bambooMatTex = createWovenBambooMatTextures();
  const barkTex = createBarkWoodTextures({
    seed: 313,
    baseRGB: [134, 106, 74],
    darkRGB: [72, 52, 32],
    lightRGB: [172, 140, 102],
    twist: 0.4,
  });
  const barkLightTex = createBarkWoodTextures({
    seed: 337,
    baseRGB: [148, 114, 76],
    darkRGB: [92, 66, 40],
    lightRGB: [178, 142, 100],
    twist: 0.2,
  });
  const darkWoodTex = createBarkWoodTextures({
    seed: 353,
    baseRGB: [64, 44, 28],
    darkRGB: [36, 23, 14],
    lightRGB: [88, 62, 40],
    twist: 0.15,
  });
  const palmCoconutTex = createPalmTrunkTextures(false);
  const palmBetelTex = createPalmTrunkTextures(true);
  const bambooTex = createBambooTexture('weathered');
  const steelTex = createSteelTexture();
  const plinthTex = createSoilTextures('plinth');
  const gardenTex = createSoilTextures('garden');
  const compostTex = createSoilTextures('compost');
  const concreteTex = createConcreteRingTexture();
  const juteTex = createJuteSackTexture();
  const strawTex = createStrawTextures();
  const fabricNormal = createWovenFabricNormalMap();
  const waterRippleNormal = createWaterRippleTexture();
  const blueTankTex = createBlueTankTexture();

  // Botanical PBR texture sets (now with leaf-vein normal maps & waxy roughness maps!)
  const spongyDeepTex = createSpongyFoliagePBR({ seed: 901, variant: 'deep' });
  const spongyBrightTex = createSpongyFoliagePBR({ seed: 907, variant: 'bright' });
  const clumpDeepTex = createClumpFoliageTexture({ seed: 901, variant: 'deep' });
  const clumpBrightTex = createClumpFoliageTexture({ seed: 907, variant: 'bright' });
  const palmGreenTex = createPalmFrondTexture(false, false);
  const palmBetelFrondTex = createPalmFrondTexture(false, true);
  const palmDriedTex = createPalmFrondTexture(true, true);
  const bananaLeafTex = createBananaLeafTexture();
  const leafGreensTex = createCropLeafTexture('greens');
  const leafLalShakTex = createCropLeafTexture('lal_shak');
  const leafVineTex = createCropLeafTexture('vine');
  const grassTuftTex = createCropLeafTexture('grass');

  // Apparel, mat, bag & real-photo WebP catalog atlas
  const palmLeafMatTex = createPalmLeafMatTexture();
  const pinkApronTex = createPinkApronTexture();
  const ngoBagTex = createNgoBagTexture();
  const sieveMeshTex = createSieveMeshTexture();
  const kechoPackTex = createKechoPackTexture();
  const ngoFlipchartTex = createNgoFlipchartTexture();
  const ngoBannerTex = createNgoBannerTexture();
  const catalogAtlas = createCatalogAtlasTextures();

  /** Strictly THREE.Texture references */
  const tex = {
    fabricNormal,
    waterRippleNormal,
    sieveMesh: sieveMeshTex,
    kechoPack: kechoPackTex,
    palmLeafMat: palmLeafMatTex,
    pinkApron: pinkApronTex,
    ngoBag: ngoBagTex,
    ngoFlipchart: ngoFlipchartTex,
    ngoBanner: ngoBannerTex,
    catalogAtlas: catalogAtlas.atlasTex,
    catalog: catalogAtlas.textures,
  };

  /** Strictly THREE.Material references */
  const mats = {
    wood: sharedWoodMat,
    acrylicGlass,
    acrylicCutEdge,
    acrylicEdge,

    tinWall: new THREE.MeshStandardMaterial({
      map: tinWallTex.map,
      normalMap: tinWallTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: tinWallTex.roughnessMap,
      metalnessMap: tinWallTex.metalnessMap,
      roughness: 1.0,
      metalness: 1.0,
    }),
    tinRoof: new THREE.MeshStandardMaterial({
      map: tinRoofTex.map,
      normalMap: tinRoofTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: tinRoofTex.roughnessMap,
      metalnessMap: tinRoofTex.metalnessMap,
      roughness: 1.0,
      metalness: 1.0,
    }),
    tinRoofLightWeathered: new THREE.MeshStandardMaterial({
      map: tinRoofLightTex.map,
      normalMap: tinRoofLightTex.normalMap,
      normalScale: new THREE.Vector2(1.08, 1.08),
      roughnessMap: tinRoofLightTex.roughnessMap,
      metalnessMap: tinRoofLightTex.metalnessMap,
      roughness: 1.0,
      metalness: 1.0,
    }),
    tinFlashing: new THREE.MeshStandardMaterial({
      color: 0x6f675e,
      roughness: 0.64,
      metalness: 0.5,
    }),
    bambooMat: new THREE.MeshStandardMaterial({
      map: bambooMatTex.map,
      normalMap: bambooMatTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.9,
      metalness: 0.0,
    }),
    bark: new THREE.MeshStandardMaterial({
      map: barkTex.map,
      normalMap: barkTex.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.94,
      metalness: 0.0,
    }),
    barkLight: new THREE.MeshStandardMaterial({
      map: barkLightTex.map,
      normalMap: barkLightTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.9,
      metalness: 0.0,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: darkWoodTex.map,
      normalMap: darkWoodTex.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.88,
      metalness: 0.0,
    }),
    weatheredTimber: new THREE.MeshStandardMaterial({
      map: barkTex.map,
      normalMap: barkTex.normalMap,
      color: 0x8f6b49,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.0,
    }),
    palmTrunkCoconut: new THREE.MeshStandardMaterial({
      map: palmCoconutTex.map,
      normalMap: palmCoconutTex.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.92,
    }),
    palmTrunkBetel: new THREE.MeshStandardMaterial({
      map: palmBetelTex.map,
      normalMap: palmBetelTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.9,
    }),
    bamboo: new THREE.MeshStandardMaterial({
      map: bambooTex.map,
      normalMap: bambooTex.normalMap,
      normalScale: new THREE.Vector2(1.12, 1.12),
      roughness: 0.64,
      metalness: 0.02,
    }),
    bambooNode: new THREE.MeshStandardMaterial({
      color: 0x5c4724,
      roughness: 0.86,
      metalness: 0.0,
    }),
    steel: new THREE.MeshStandardMaterial({
      map: steelTex.map,
      normalMap: steelTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      metalness: 0.76,
      roughness: 0.36,
    }),
    blueSteel: new THREE.MeshStandardMaterial({
      color: 0x1d66bf,
      map: steelTex.map,
      normalMap: steelTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      metalness: 0.44,
      roughness: 0.34,
    }),
    rope: new THREE.MeshStandardMaterial({
      color: 0x3d2a19,
      roughness: 0.96,
    }),
    plinth: new THREE.MeshStandardMaterial({
      map: plinthTex.map,
      normalMap: plinthTex.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.95,
    }),
    gardenSoil: new THREE.MeshStandardMaterial({
      map: gardenTex.map,
      normalMap: gardenTex.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.96,
    }),
    compost: new THREE.MeshStandardMaterial({
      map: compostTex.map,
      normalMap: compostTex.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughness: 0.96,
    }),
    concreteRing: new THREE.MeshStandardMaterial({
      map: concreteTex.map,
      normalMap: concreteTex.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.92,
    }),
    // Soft woven burlap sheen on jute sacks
    juteSack: new THREE.MeshPhysicalMaterial({
      map: juteTex.map,
      normalMap: juteTex.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.94,
      sheen: 0.35,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xc8b288),
    }),
    straw: new THREE.MeshStandardMaterial({
      map: strawTex.map,
      normalMap: strawTex.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughness: 0.92,
    }),
    metalPot: new THREE.MeshStandardMaterial({
      color: 0x7c807f,
      roughness: 0.42,
      metalness: 0.62,
    }),
    clayPot: new THREE.MeshStandardMaterial({
      color: 0x9c5334,
      roughness: 0.84,
      metalness: 0.02,
    }),
    // Deep poured diorama resin village pond (rich emerald-jade depth in BOTH Daylight & Warm Gallery!)
    pondWater: new THREE.MeshPhysicalMaterial({
      color: 0x134236,
      normalMap: waterRippleNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      transparent: true,
      opacity: 0.78,
      roughness: 0.14,
      metalness: 0.02,
      ior: 1.333,
      reflectivity: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.34,
    }),
    blueTank: new THREE.MeshStandardMaterial({
      map: blueTankTex.map,
      normalMap: blueTankTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.36,
      metalness: 0.06,
    }),
    spongyFoliageDeep: new THREE.MeshStandardMaterial({
      map: spongyDeepTex.map,
      normalMap: spongyDeepTex.normalMap,
      normalScale: new THREE.Vector2(1.9, 1.9),
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    }),
    spongyFoliageBright: new THREE.MeshStandardMaterial({
      map: spongyBrightTex.map,
      normalMap: spongyBrightTex.normalMap,
      normalScale: new THREE.Vector2(1.8, 1.8),
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    }),
    clumpFoliageDeep: new THREE.MeshStandardMaterial({
      map: clumpDeepTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
    }),
    clumpFoliageBright: new THREE.MeshStandardMaterial({
      map: clumpBrightTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
    }),
    // Upgraded botanical leaves with vein normal maps, waxy sheen & backlit translucency!
    palmFrondGreen: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: palmGreenTex.map,
        normalMap: palmGreenTex.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.56,
        metalness: 0.03,
      }),
      0.2,
      [0.36, 0.58, 0.14]
    ),
    palmFrondBetel: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: palmBetelFrondTex.map,
        normalMap: palmBetelFrondTex.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.52,
        metalness: 0.03,
      }),
      0.22,
      [0.34, 0.58, 0.15]
    ),
    palmFrondDried: new THREE.MeshStandardMaterial({
      map: palmDriedTex.map,
      normalMap: palmDriedTex.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.86,
    }),
    bananaLeaf: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: bananaLeafTex.map,
        normalMap: bananaLeafTex.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: bananaLeafTex.roughnessMap,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.78,
        metalness: 0.02,
      }),
      0.26,
      [0.45, 0.68, 0.16]
    ),
    leafGreens: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: leafGreensTex.map,
        normalMap: leafGreensTex.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.72,
      }),
      0.18,
      [0.38, 0.62, 0.16]
    ),
    leafLalShak: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: leafLalShakTex.map,
        normalMap: leafLalShakTex.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.76,
      }),
      0.18,
      [0.62, 0.18, 0.24]
    ),
    leafVine: enhanceFoliageTranslucency(
      new THREE.MeshStandardMaterial({
        map: leafVineTex.map,
        normalMap: leafVineTex.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.7,
      }),
      0.22,
      [0.38, 0.64, 0.16]
    ),
    grassTuft: new THREE.MeshStandardMaterial({
      map: grassTuftTex.map,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.94,
    }),
  };

  function setWoodFinish(presetKey) {
    const pack = getWoodPack(presetKey);
    sharedWoodMat.map = pack.map;
    sharedWoodMat.normalMap = pack.normalMap;
    sharedWoodMat.roughness = pack.roughness;
    sharedWoodMat.metalness = pack.metalness;
    sharedWoodMat.needsUpdate = true;
    return WOOD_PRESETS[presetKey] || WOOD_PRESETS.natural;
  }

  function dispose() {
    for (const m of Object.values(mats)) m.dispose();
    catalogAtlas.dispose();
    for (const k of Object.keys(woodCache)) {
      woodCache[k].map.dispose();
      woodCache[k].normalMap.dispose();
    }
  }

  return {
    mats,
    tex,
    catalogMeta: catalogAtlas.meta,
    setWoodFinish,
    dispose,
  };
}
