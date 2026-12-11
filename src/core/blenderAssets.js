import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import tinerGhorMiddleUrl from '../assets/tiner-ghor-middle.glb?url';
import ngoCarryBagUrl from '../assets/ngo-carry-bag.glb?url';
import ngoWomanFacilitatorUrl from '../assets/ngo-woman-facilitator.glb?url';
import girlTeenSanitaryPadUrl from '../assets/girl-teen-sanitary-pad.glb?url';
import womanBorkaMoraStoolUrl from '../assets/woman-borka-mora-stool.glb?url';
import womanTealRaisedKneeUrl from '../assets/woman-teal-raised-knee.glb?url';
import womanPeachKneelingTakaUrl from '../assets/woman-peach-kneeling-taka.glb?url';
import womanMotherBabyLapUrl from '../assets/woman-mother-baby-lap.glb?url';
import womanCrimsonSideLeanUrl from '../assets/woman-crimson-side-lean.glb?url';
import womanGreenSquattingUrl from '../assets/woman-green-squatting.glb?url';
import womanIndigoStandingJholaUrl from '../assets/woman-indigo-standing-jhola.glb?url';
import kidGirlPlayingUrl from '../assets/kid-girl-playing.glb?url';
import kidBoyPlayingCrouchingUrl from '../assets/kid-boy-playing-crouching.glb?url';
import kidRunningToPlayUrl from '../assets/kid-running-to-play.glb?url';
// Model 1 (Left — Vertical Gardening & Kecho Sar) 22 Colab PBR GLBs
import leftHusbandWeedingUrl from '../assets/left-husband-weeding.glb?url';
import leftWifeHarvestBasketUrl from '../assets/left-wife-harvest-basket.glb?url';
import deshiHenPeckingUrl from '../assets/deshi-hen-pecking.glb?url';
import satoTapUnitUrl from '../assets/sato-tap-unit.glb?url';
import kechoSarRingOpenUrl from '../assets/kecho-sar-ring-open.glb?url';
import kechoSarRingCoveredUrl from '../assets/kecho-sar-ring-covered.glb?url';
import basherVegetableTowerUrl from '../assets/basher-vegetable-tower.glb?url';
import bostaSackTowerUrl from '../assets/bosta-sack-tower.glb?url';
import bambooGutterAframeUrl from '../assets/bamboo-gutter-aframe.glb?url';
import verticalBambooJhanglaUrl from '../assets/vertical-bamboo-jhangla.glb?url';
import halfBlueDrumBrinjalUrl from '../assets/half-blue-drum-brinjal.glb?url';
import bambooRaisedBedShakUrl from '../assets/bamboo-raised-bed-shak.glb?url';
import freshHarvestBasketUrl from '../assets/fresh-harvest-basket.glb?url';
import farmerMathalHatUrl from '../assets/farmer-mathal-hat.glb?url';
import compostSacksAndSieveUrl from '../assets/compost-sacks-and-sieve.glb?url';
import hangingLauGourdClusterUrl from '../assets/hanging-lau-gourd-cluster.glb?url';
import gardenBucketAndToolsUrl from '../assets/garden-bucket-and-tools.glb?url';
import matirTobChiliClusterUrl from '../assets/matir-tob-chili-cluster.glb?url';
import bambooPyramidTowerUrl from '../assets/bamboo-pyramid-tower.glb?url';
import tieredBambooPotRackUrl from '../assets/tiered-bamboo-pot-rack.glb?url';
import bambooTeepeeKarolaTrellisUrl from '../assets/bamboo-teepee-karola-trellis.glb?url';
import verticalBambooWallPocketsUrl from '../assets/vertical-bamboo-wall-pockets.glb?url';

/**
 * Load & configure a single Blender-baked PBR GLB hero model for Three.js.
 *
 * @param {GLTFLoader} loader
 * @param {string} url
 * @param {string} rootName
 * @param {{
 *   maxAniso: number,
 *   geometries: Set<THREE.BufferGeometry>,
 *   materials: Set<THREE.Material>,
 *   textures: Set<THREE.Texture>,
 *   envMapIntensity?: number,
 *   doubleSide?: boolean,
 * }} ctx
 * @returns {Promise<THREE.Group | null>}
 */
async function loadGlbAsset(loader, url, rootName, ctx) {
  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    root.name = rootName;
    root.userData.noMerge = true;

    root.traverse((obj) => {
      const mesh = /** @type {THREE.Mesh} */ (obj);
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.noMerge = true;

      if (mesh.geometry) {
        ctx.geometries.add(mesh.geometry);
        // Ensure uv1 exists if Three.js checks secondary UV for aoMap
        if (!mesh.geometry.attributes.uv1 && mesh.geometry.attributes.uv) {
          mesh.geometry.setAttribute('uv1', mesh.geometry.attributes.uv);
        }
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        ctx.materials.add(m);
        const std = /** @type {THREE.MeshStandardMaterial} */ (m);
        if (ctx.doubleSide !== false) std.side = THREE.DoubleSide;
        std.envMapIntensity = ctx.envMapIntensity ?? 1.12;
        if (std.aoMap) std.aoMapIntensity = 0.62;
        if (std.normalScale) std.normalScale.set(0.9, 0.9);

        for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
          const t = std[texKey];
          if (t && t.isTexture) {
            t.anisotropy = ctx.maxAniso;
            ctx.textures.add(t);
          }
        }
        std.needsUpdate = true;
      }
    });

    return root;
  } catch (err) {
    console.warn(`[BlenderAssets] Falling back to procedural asset for ${rootName}:`, err);
    return null;
  }
}

/**
 * Load & configure Blender-baked PBR GLB hero models for Three.js.
 * Zero external Draco WASM dependency — works online on Vercel and 100% offline in single-file HTML.
 *
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {Promise<{
 *   tinerGhorMiddle: THREE.Group | null,
 *   ngoCarryBag: THREE.Group | null,
 *   ngoWomanFacilitator: THREE.Group | null,
 *   girlTeenSanitaryPad: THREE.Group | null,
 *   womanBorkaMoraStool: THREE.Group | null,
 *   womanTealRaisedKnee: THREE.Group | null,
 *   womanPeachKneelingTaka: THREE.Group | null,
 *   womanMotherBabyLap: THREE.Group | null,
 *   womanCrimsonSideLean: THREE.Group | null,
 *   womanGreenSquatting: THREE.Group | null,
 *   womanIndigoStandingJhola: THREE.Group | null,
 *   kidGirlPlaying: THREE.Group | null,
 *   kidBoyPlayingCrouching: THREE.Group | null,
 *   kidRunningToPlay: THREE.Group | null,
 *   leftHusbandWeeding: THREE.Group | null,
 *   leftWifeHarvestBasket: THREE.Group | null,
 *   deshiHenPecking: THREE.Group | null,
 *   satoTapUnit: THREE.Group | null,
 *   kechoSarRingOpen: THREE.Group | null,
 *   kechoSarRingCovered: THREE.Group | null,
 *   basherVegetableTower: THREE.Group | null,
 *   bostaSackTower: THREE.Group | null,
 *   bambooGutterAframe: THREE.Group | null,
 *   verticalBambooJhangla: THREE.Group | null,
 *   halfBlueDrumBrinjal: THREE.Group | null,
 *   bambooRaisedBedShak: THREE.Group | null,
 *   freshHarvestBasket: THREE.Group | null,
 *   farmerMathalHat: THREE.Group | null,
 *   compostSacksAndSieve: THREE.Group | null,
 *   hangingLauGourdCluster: THREE.Group | null,
 *   gardenBucketAndTools: THREE.Group | null,
 *   matirTobChiliCluster: THREE.Group | null,
 *   bambooPyramidTower: THREE.Group | null,
 *   tieredBambooPotRack: THREE.Group | null,
 *   bambooTeepeeKarolaTrellis: THREE.Group | null,
 *   verticalBambooWallPockets: THREE.Group | null,
 *   dispose: () => void,
 * }>}
 */
export async function loadBlenderAssets(renderer) {
  const loader = new GLTFLoader();
  const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4) : 4;

  /** @type {Set<THREE.BufferGeometry>} */
  const geometries = new Set();
  /** @type {Set<THREE.Material>} */
  const materials = new Set();
  /** @type {Set<THREE.Texture>} */
  const textures = new Set();

  const ctx = { maxAniso, geometries, materials, textures };

  const [
    tinerGhorMiddle,
    ngoCarryBag,
    ngoWomanFacilitator,
    girlTeenSanitaryPad,
    womanBorkaMoraStool,
    womanTealRaisedKnee,
    womanPeachKneelingTaka,
    womanMotherBabyLap,
    womanCrimsonSideLean,
    womanGreenSquatting,
    womanIndigoStandingJhola,
    kidGirlPlaying,
    kidBoyPlayingCrouching,
    kidRunningToPlay,
    leftHusbandWeeding,
    leftWifeHarvestBasket,
    deshiHenPecking,
    satoTapUnit,
    kechoSarRingOpen,
    kechoSarRingCovered,
    basherVegetableTower,
    bostaSackTower,
    bambooGutterAframe,
    verticalBambooJhangla,
    halfBlueDrumBrinjal,
    bambooRaisedBedShak,
    freshHarvestBasket,
    farmerMathalHat,
    compostSacksAndSieve,
    hangingLauGourdCluster,
    gardenBucketAndTools,
    matirTobChiliCluster,
    bambooPyramidTower,
    tieredBambooPotRack,
    bambooTeepeeKarolaTrellis,
    verticalBambooWallPockets,
  ] = await Promise.all([
    loadGlbAsset(loader, tinerGhorMiddleUrl, 'blender_tiner_ghor_middle', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, ngoCarryBagUrl, 'colab_ngo_carry_bag', {
      ...ctx,
      envMapIntensity: 1.18,
      doubleSide: false,
    }),
    loadGlbAsset(loader, ngoWomanFacilitatorUrl, 'colab_ngo_woman_facilitator', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, girlTeenSanitaryPadUrl, 'colab_girl_teen_sanitary_pad', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanBorkaMoraStoolUrl, 'colab_woman_borka_mora_stool', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanTealRaisedKneeUrl, 'colab_woman_teal_raised_knee', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanPeachKneelingTakaUrl, 'colab_woman_peach_kneeling_taka', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanMotherBabyLapUrl, 'colab_woman_mother_baby_lap', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanCrimsonSideLeanUrl, 'colab_woman_crimson_side_lean', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanGreenSquattingUrl, 'colab_woman_green_squatting', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, womanIndigoStandingJholaUrl, 'colab_woman_indigo_standing_jhola', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, kidGirlPlayingUrl, 'colab_kid_girl_playing', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, kidBoyPlayingCrouchingUrl, 'colab_kid_boy_playing_crouching', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, kidRunningToPlayUrl, 'colab_kid_running_to_play', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, leftHusbandWeedingUrl, 'colab_left_husband_weeding', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, leftWifeHarvestBasketUrl, 'colab_left_wife_harvest_basket', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, deshiHenPeckingUrl, 'colab_deshi_hen_pecking', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, satoTapUnitUrl, 'colab_sato_tap_unit', {
      ...ctx,
      envMapIntensity: 1.2,
      doubleSide: false,
    }),
    loadGlbAsset(loader, kechoSarRingOpenUrl, 'colab_kecho_sar_ring_open', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: false,
    }),
    loadGlbAsset(loader, kechoSarRingCoveredUrl, 'colab_kecho_sar_ring_covered', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: false,
    }),
    loadGlbAsset(loader, basherVegetableTowerUrl, 'colab_basher_vegetable_tower', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, bostaSackTowerUrl, 'colab_bosta_sack_tower', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, bambooGutterAframeUrl, 'colab_bamboo_gutter_aframe', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, verticalBambooJhanglaUrl, 'colab_vertical_bamboo_jhangla', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, halfBlueDrumBrinjalUrl, 'colab_half_blue_drum_brinjal', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: true,
    }),
    loadGlbAsset(loader, bambooRaisedBedShakUrl, 'colab_bamboo_raised_bed_shak', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, freshHarvestBasketUrl, 'colab_fresh_harvest_basket', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, farmerMathalHatUrl, 'colab_farmer_mathal_hat', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, compostSacksAndSieveUrl, 'colab_compost_sacks_and_sieve', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: false,
    }),
    loadGlbAsset(loader, hangingLauGourdClusterUrl, 'colab_hanging_lau_gourd_cluster', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, gardenBucketAndToolsUrl, 'colab_garden_bucket_and_tools', {
      ...ctx,
      envMapIntensity: 1.15,
      doubleSide: false,
    }),
    loadGlbAsset(loader, matirTobChiliClusterUrl, 'colab_matir_tob_chili_cluster', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, bambooPyramidTowerUrl, 'colab_bamboo_pyramid_tower', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, tieredBambooPotRackUrl, 'colab_tiered_bamboo_pot_rack', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, bambooTeepeeKarolaTrellisUrl, 'colab_bamboo_teepee_karola_trellis', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
    loadGlbAsset(loader, verticalBambooWallPocketsUrl, 'colab_vertical_bamboo_wall_pockets', {
      ...ctx,
      envMapIntensity: 1.12,
      doubleSide: true,
    }),
  ]);

  function dispose() {
    for (const t of textures) t.dispose();
    for (const m of materials) m.dispose();
    for (const g of geometries) g.dispose();
    textures.clear();
    materials.clear();
    geometries.clear();
  }

  return {
    tinerGhorMiddle,
    ngoCarryBag,
    ngoWomanFacilitator,
    girlTeenSanitaryPad,
    womanBorkaMoraStool,
    womanTealRaisedKnee,
    womanPeachKneelingTaka,
    womanMotherBabyLap,
    womanCrimsonSideLean,
    womanGreenSquatting,
    womanIndigoStandingJhola,
    kidGirlPlaying,
    kidBoyPlayingCrouching,
    kidRunningToPlay,
    leftHusbandWeeding,
    leftWifeHarvestBasket,
    deshiHenPecking,
    satoTapUnit,
    kechoSarRingOpen,
    kechoSarRingCovered,
    basherVegetableTower,
    bostaSackTower,
    bambooGutterAframe,
    verticalBambooJhangla,
    halfBlueDrumBrinjal,
    bambooRaisedBedShak,
    freshHarvestBasket,
    farmerMathalHat,
    compostSacksAndSieve,
    hangingLauGourdCluster,
    gardenBucketAndTools,
    matirTobChiliCluster,
    bambooPyramidTower,
    tieredBambooPotRack,
    bambooTeepeeKarolaTrellis,
    verticalBambooWallPockets,
    dispose,
  };
}
