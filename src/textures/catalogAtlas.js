import * as THREE from 'three';
import atlasUrl from '../assets/catalog-atlas.webp';
import atlasMeta from '../assets/catalog-atlas.json';

/**
 * Loads the real-photo WebP sprite atlas built from reference-photos/catalog-products/
 * as a SINGLE shared GPU texture (eliminating 34x redundant GPU uploads & premature needsUpdate warnings!).
 * Individual product boxes slice into the atlas cleanly via UV coordinates (`meta[key]`).
 *
 * @returns {{
 *   atlasTex: THREE.Texture,
 *   textures: Record<string, THREE.Texture>,
 *   meta: Record<string, { source: string, u0: number, v0: number, u1: number, v1: number, aspect: number, sideColor: string }>,
 *   dispose: () => void,
 * }}
 */
export function createCatalogAtlasTextures() {
  const loader = new THREE.TextureLoader();
  const atlasTex = loader.load(atlasUrl, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = 8;
    loaded.generateMipmaps = true;
    loaded.minFilter = THREE.LinearMipmapLinearFilter;
    loaded.magFilter = THREE.LinearFilter;
    loaded.needsUpdate = true;
  });

  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.wrapS = THREE.ClampToEdgeWrapping;
  atlasTex.wrapT = THREE.ClampToEdgeWrapping;
  atlasTex.anisotropy = 8;
  atlasTex.generateMipmaps = true;
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  atlasTex.magFilter = THREE.LinearFilter;

  /** @type {Record<string, THREE.Texture>} */
  const textures = {};
  for (const key of Object.keys(atlasMeta.items)) {
    textures[key] = atlasTex;
  }

  return {
    atlasTex,
    textures,
    meta: atlasMeta.items,
    dispose() {
      atlasTex.dispose();
    },
  };
}
