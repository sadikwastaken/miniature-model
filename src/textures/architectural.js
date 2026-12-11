import {
  seededRandom,
  fbmTileable,
  makeCanvas,
  toTexture,
  heightBufferToNormalCanvas,
  heightCanvasToNormalCanvas,
} from './noise.js';

// =========================================================================
// 1. WOODEN DISPLAY PLINTH PRESETS (Natural Wood Default + 3 Live Polishes)
// =========================================================================
export const WOOD_PRESETS = {
  natural: {
    label: 'Natural Wood',
    base: '#b37d4c',
    grain1: '#86552c',
    grain2: '#ca9a67',
    knot: '#5e3819',
    roughness: 0.86,
    metalness: 0.0,
    swatch: '#b37d4c',
  },
  teak: {
    label: 'Golden Teak',
    base: '#9b572b',
    grain1: '#6e3918',
    grain2: '#b66f3e',
    knot: '#4b220b',
    roughness: 0.84,
    metalness: 0.0,
    swatch: '#9b572b',
  },
  walnut: {
    label: 'Dark Walnut',
    base: '#543724',
    grain1: '#352013',
    grain2: '#6e4a33',
    knot: '#231309',
    roughness: 0.84,
    metalness: 0.0,
    swatch: '#543724',
  },
  mahogany: {
    label: 'Deep Mahogany',
    base: '#672d21',
    grain1: '#42170f',
    grain2: '#843f30',
    knot: '#2b0d08',
    roughness: 0.82,
    metalness: 0.0,
    swatch: '#672d21',
  },
};

export function createWoodTextures(presetKey = 'natural') {
  const p = WOOD_PRESETS[presetKey] || WOOD_PRESETS.natural;
  const rand = seededRandom(presetKey.length * 913 + 77);
  const w = 256;
  const h = 256;

  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);

  for (let line = 0; line < 190; line++) {
    const ly = rand() * h;
    const amp = 1.0 + rand() * 5.2;
    const freq = 0.008 + rand() * 0.015;
    const phase = rand() * Math.PI * 2;
    ctx.beginPath();
    hctx.beginPath();
    for (let x = 0; x <= w; x += 10) {
      const yy = ly + Math.sin(x * freq + phase) * amp;
      if (x === 0) {
        ctx.moveTo(x, yy);
        hctx.moveTo(x, yy);
      } else {
        ctx.lineTo(x, yy);
        hctx.lineTo(x, yy);
      }
    }
    ctx.strokeStyle = rand() > 0.48 ? p.grain1 : p.grain2;
    ctx.globalAlpha = 0.16 + rand() * 0.22;
    ctx.lineWidth = 0.7 + rand() * 1.9;
    ctx.stroke();

    hctx.strokeStyle = rand() > 0.5 ? '#9c9c9c' : '#646464';
    hctx.globalAlpha = 0.28;
    hctx.lineWidth = 1.0;
    hctx.stroke();
  }

  for (let k = 0; k < 2; k++) {
    const kx = 60 + rand() * (w - 120);
    const ky = 45 + rand() * (h - 90);
    const grad = ctx.createRadialGradient(kx, ky, 2, kx, ky, 16);
    grad.addColorStop(0, p.knot);
    grad.addColorStop(0.55, p.grain1);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 22, 7, 0.04, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  hctx.globalAlpha = 1;

  const nCan = heightCanvasToNormalCanvas(hCan, 1.5, true);
  return {
    map: toTexture(c, { repeatX: 2, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2, repeatY: 1, srgb: false }),
    roughness: p.roughness,
    metalness: p.metalness,
  };
}

// =========================================================================
// 2. CRISP WEATHERED GALVANIZED CORRUGATED TIN (EXACT MATCH TO REF PHOTOS 1-8!)
//    Bright brushed silver-zinc crests + warm burnt-sienna/umber rainwater rust streaks!
// =========================================================================
export function createWeatheredTinTextures({
  seed = 101,
  rustLevel = 0.38,
  ridges = 34,
  horizontal = false,
  baseSilver = [202, 200, 196],
} = {}) {
  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rCan = makeCanvas(w, h);
  const rctx = rCan.getContext('2d');
  const mCan = makeCanvas(w, h);
  const mctx = mCan.getContext('2d');

  const cImg = ctx.createImageData(w, h);
  const rImg = rctx.createImageData(w, h);
  const mImg = mctx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  const cd = cImg.data;
  const rd = rImg.data;
  const md = mImg.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = horizontal ? y / h : x / w;
      const v = horizontal ? x / w : y / h;

      // Crisp sinusoidal corrugation AO & specular ridge highlights
      const wave = Math.sin(u * Math.PI * 2 * ridges);
      const trough = Math.max(0, -wave);
      const crest = Math.max(0, wave);

      // Authentic directional rainwater rust streaks strictly running along channels!
      const streak = fbmTileable(u * 6.0, v * 0.25, 8, 3, seed);
      const broadWash = fbmTileable(u * 2.0, v * 0.5, 4, 2, seed + 41);
      const spangle = fbmTileable(u, v, 32, 2, seed + 83);

      // Concentrated weathering at sheet overlap seams, eaves & troughs (ref-03, ref-04!)
      const bottomWeather = Math.pow(v, 2.2) * 0.26;
      const topWeather = Math.pow(1 - v, 3.0) * 0.16;
      const seam = Math.exp(-Math.pow((v - 0.52) * 28, 2)) * 0.26;

      const rustSignal =
        streak * 0.54 +
        broadWash * 0.22 +
        trough * 0.30 +
        bottomWeather +
        topWeather +
        seam +
        (spangle - 0.5) * 0.14;

      const thresh = 0.77 - rustLevel * 0.44;
      const rustMask = Math.max(0, Math.min(0.92, (rustSignal - thresh) * 2.5));
      const darkRust = Math.max(0, Math.min(1, (rustMask - 0.45) * 2.0));

      // Crisp oxidized galvanized zinc crests + deeply shadowed troughs
      const ao = 0.68 + wave * 0.26 + crest * 0.08 + (spangle - 0.5) * 0.09;
      let rr = baseSilver[0] * ao;
      let gg = baseSilver[1] * ao * 0.99;
      let bb = baseSilver[2] * ao * 0.97;

      // Rich burnt-terracotta -> deep rusty brown oxide streaks (sampled from ref-03 & ref-04!)
      const wR = 136 * (1 - darkRust) + 78 * darkRust + (spangle - 0.5) * 20;
      const wG = 80 * (1 - darkRust) + 44 * darkRust + (spangle - 0.5) * 14;
      const wB = 50 * (1 - darkRust) + 27 * darkRust + (spangle - 0.5) * 10;

      rr = rr * (1 - rustMask) + wR * rustMask;
      gg = gg * (1 - rustMask) + wG * rustMask;
      bb = bb * (1 - rustMask) + wB * rustMask;

      // Fine horizontal sheet overlap seam line
      if (Math.abs(v - 0.52) < 0.004) {
        rr *= 0.62;
        gg *= 0.60;
        bb *= 0.58;
      }

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cd[idx] = Math.max(0, Math.min(255, Math.round(rr)));
      cd[idx + 1] = Math.max(0, Math.min(255, Math.round(gg)));
      cd[idx + 2] = Math.max(0, Math.min(255, Math.round(bb)));
      cd[idx + 3] = 255;

      // Bare zinc gleams softly (roughness 0.28..0.40), rusted areas stay matte earthy (0.86..0.96)
      const rough = (0.28 + spangle * 0.14) * (1 - rustMask) + (0.86 + spangle * 0.1) * rustMask;
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
      rd[idx + 3] = 255;

      const metal = 0.78 * (1 - rustMask * 0.9);
      const mv = Math.max(0, Math.min(255, Math.round(metal * 255)));
      md[idx] = md[idx + 1] = md[idx + 2] = mv;
      md[idx + 3] = 255;

      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + wave * 0.34 + (spangle - 0.5) * (0.06 + rustMask * 0.16)));
    }
  }

  ctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  mctx.putImageData(mImg, 0, 0);

  const nCan = heightBufferToNormalCanvas(heights, w, h, 2.8, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 1, srgb: false }),
    roughnessMap: toTexture(rCan, { repeatX: 1, repeatY: 1, srgb: false }),
    metalnessMap: toTexture(mCan, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

// =========================================================================
// 3. WOVEN BAMBOO MAT FRIEZE (Chatai / Bera — Exact Match to ref-03 & ref-08!)
//    Crisp diagonal-herringbone woven pale sun-bleached bamboo splits!
// =========================================================================
export function createWovenBambooMatTextures() {
  const w = 512;
  const h = 256;
  const rand = seededRandom(709);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  ctx.fillStyle = '#cab291';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, w, h);

  const cell = 20;
  for (let ty = -cell; ty < h + cell; ty += cell) {
    for (let tx = -cell; tx < w + cell; tx += cell) {
      const ix = Math.floor(tx / cell);
      const iy = Math.floor(ty / cell);
      const parity = ((ix + iy) & 1) === 0;
      const shade = 0.90 + rand() * 0.17;
      ctx.fillStyle = `rgb(${Math.round(204 * shade)},${Math.round(178 * shade)},${Math.round(146 * shade)})`;
      ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);

      // Fine split-bamboo directional fiber striations
      ctx.strokeStyle = 'rgba(112, 82, 52, 0.24)';
      ctx.lineWidth = 0.9;
      for (let s = 3; s < cell - 2; s += 3.5) {
        ctx.beginPath();
        if (parity) {
          ctx.moveTo(tx + 1, ty + s);
          ctx.lineTo(tx + cell - 1, ty + s);
        } else {
          ctx.moveTo(tx + s, ty + 1);
          ctx.lineTo(tx + s, ty + cell - 1);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(78, 54, 30, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tx + 0.8, ty + 0.8, cell - 1.6, cell - 1.6);

      hctx.fillStyle = parity ? '#acacac' : '#828282';
      hctx.fillRect(tx + 2, ty + 2, cell - 4, cell - 4);
      hctx.strokeStyle = '#303030';
      hctx.lineWidth = 1.5;
      hctx.strokeRect(tx + 1, ty + 1, cell - 2, cell - 2);
    }
  }

  // Deep overhanging eave shadow along top + subtle moisture tint along bottom
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(48, 32, 18, 0.42)');
  grad.addColorStop(0.28, 'rgba(48, 32, 18, 0.05)');
  grad.addColorStop(1, 'rgba(54, 36, 20, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const nCan = heightCanvasToNormalCanvas(hCan, 2.2, true);
  return {
    map: toTexture(c, { repeatX: 2.5, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2.5, repeatY: 1, srgb: false }),
  };
}

// =========================================================================
// 4. GNARLED TWISTED FIBROUS TREE BARK & RINGED PALM TRUNKS (ref-04, ref-07!)
// =========================================================================
export function createBarkWoodTextures({
  seed = 313,
  baseRGB = [128, 100, 68],
  darkRGB = [72, 52, 32],
  lightRGB = [164, 134, 96],
  twist = 0.35,
} = {}) {
  const w = 160;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cImg = ctx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      // Diagonal fibrous twist matching hand-sculpted gnarled trunks in ref-04 & ref-07!
      const ut = (u + v * twist) % 1;
      const furrow = fbmTileable(ut * 3.0, v * 0.4, 8, 3, seed);
      const fibers = fbmTileable(ut * 6.0, v * 1.0, 16, 2, seed + 55);
      const grit = fbmTileable(u, v, 32, 2, seed + 109);
      const ridge = Math.pow(Math.max(0, Math.min(1, furrow * 0.65 + fibers * 0.25 + grit * 0.1)), 1.05);

      const r = (darkRGB[0] + (lightRGB[0] - darkRGB[0]) * ridge) * 0.8 + baseRGB[0] * 0.2;
      const g = (darkRGB[1] + (lightRGB[1] - darkRGB[1]) * ridge) * 0.8 + baseRGB[1] * 0.2;
      const b = (darkRGB[2] + (lightRGB[2] - darkRGB[2]) * ridge) * 0.8 + baseRGB[2] * 0.2;

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;
      heights[pIdx] = ridge;
    }
  }
  ctx.putImageData(cImg, 0, 0);
  const nCan = heightBufferToNormalCanvas(heights, w, h, 3.6, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 2, srgb: false }),
  };
}

export function createPalmTrunkTextures(isBetel = false) {
  const w = 128;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cImg = ctx.createImageData(w, h);
  const heights = new Float32Array(w * h);
  const rings = isBetel ? 26 : 38;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbmTileable(u, v, 8, 2, isBetel ? 401 : 409);
      const grit = fbmTileable(u, v, 32, 2, isBetel ? 431 : 439);
      const ringWave = Math.sin((v * rings + n * 0.18) * Math.PI * 2);
      const mod = 0.78 + n * 0.2 + grit * 0.1 + Math.max(0, ringWave) * 0.22 - (ringWave < -0.55 ? 0.24 : 0);

      // Warm sun-baked taupe-grey ringed trunks directly sampled from ref-03 & ref-08!
      const r = (isBetel ? 124 : 138) * mod;
      const g = (isBetel ? 106 : 114) * mod;
      const b = (isBetel ? 84 : 92) * mod;

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;
      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + ringWave * 0.3 + (grit - 0.5) * 0.18));
    }
  }
  ctx.putImageData(cImg, 0, 0);
  const nCan = heightBufferToNormalCanvas(heights, w, h, 2.8, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 2.5, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 2.5, srgb: false }),
  };
}

// =========================================================================
// 5. NATURAL SUN-CURED BAMBOO + WEATHERED STEEL
// =========================================================================
export function createBambooTexture(age = 'weathered') {
  const w = 192;
  const h = 384;
  const rand = seededRandom(age === 'green' ? 404 : 808);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  // Authentic seasoned Bangladeshi bamboo culm palette (golden-ochre with subtle olive-tan sheen)
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#968452');
  grad.addColorStop(0.32, '#c5b176');
  grad.addColorStop(0.62, '#b6a168');
  grad.addColorStop(1, '#8c7a49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);

  // Subtle natural internode longitudinal color variegation
  for (let i = 0; i < 220; i++) {
    const x = rand() * w;
    const isDark = rand() > 0.48;
    ctx.fillStyle = isDark ? 'rgba(64,52,24,0.18)' : 'rgba(244,230,188,0.16)';
    ctx.fillRect(x, 0, 1 + rand() * 1.6, h);
    hctx.fillStyle = isDark ? '#6a6a6a' : '#969696';
    hctx.fillRect(x, 0, 1.4, h);
  }
  // Faint mottled organic bamboo weathering speckles
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92,82,42,0.10)' : 'rgba(224,208,158,0.10)';
    ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 14, 10 + rand() * 34);
  }
  // Crisp high-contrast bamboo node collars (gira) — dark recessed ring + pale raised sheath ridge
  for (const ny of [48, 144, 240, 336]) {
    ctx.fillStyle = 'rgba(42,32,14,0.72)';
    ctx.fillRect(0, ny - 4, w, 5);
    ctx.fillStyle = 'rgba(238,224,182,0.68)';
    ctx.fillRect(0, ny + 1, w, 4);
    ctx.fillStyle = 'rgba(62,48,22,0.34)';
    ctx.fillRect(0, ny + 5, w, 3);

    hctx.fillStyle = '#ffffff';
    hctx.fillRect(0, ny - 1, w, 5);
    hctx.fillStyle = '#2a2a2a';
    hctx.fillRect(0, ny - 4, w, 3);
    hctx.fillStyle = '#484848';
    hctx.fillRect(0, ny + 4, w, 3);
  }

  const nCan = heightCanvasToNormalCanvas(hCan, 2.3, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 2, srgb: false }),
  };
}

export function createSteelTexture() {
  const w = 192;
  const h = 192;
  const rand = seededRandom(515);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  ctx.fillStyle = '#5e6a73';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 280; i++) {
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,25,30,0.09)';
    ctx.fillRect(0, y, w, 1.5);
    hctx.fillStyle = rand() > 0.5 ? '#949494' : '#6c6c6c';
    hctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = 'rgba(122,68,34,0.16)';
    ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 8, 4 + rand() * 7);
  }
  const nCan = heightCanvasToNormalCanvas(hCan, 1.6, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 2, srgb: false }),
  };
}

// =========================================================================
// 6. SMOOTH HAND-PLASTERED MUD PLINTH (BHITA), GARDEN LOAM & VERMICOMPOST
//    Fixed: isotropic fine clay-plaster grit on bhita (ZERO plank lines! ref-03 & ref-07!)
// =========================================================================
export function createSoilTextures(variant = 'courtyard') {
  const w = 192;
  const h = 192;
  const seedMap = { courtyard: 11, plinth: 19, garden: 27, compost: 39 };
  const seed = seedMap[variant] || 11;
  const rand = seededRandom(seed * 37);

  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cImg = ctx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  // Smooth isotropic hand-plastered mud clay (NO horizontal streak lines even on thin plinth edges!)
  const palettes = {
    courtyard: { dark: [182, 154, 104], light: [220, 196, 146] },
    plinth: { dark: [128, 100, 68], light: [158, 128, 92] },
    garden: { dark: [44, 30, 18], light: [86, 62, 40] },
    compost: { dark: [22, 15, 10], light: [56, 40, 26] },
  };
  const pal = palettes[variant] || palettes.courtyard;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const macro = fbmTileable(u, v, 4, 3, seed);
      const mid = fbmTileable(u, v, 16, 2, seed + 31);
      const fine = rand();
      const mix =
        variant === 'plinth'
          ? macro * 0.28 + mid * 0.32 + fine * 0.4
          : macro * 0.42 + mid * 0.34 + fine * 0.24;

      const r = pal.dark[0] + (pal.light[0] - pal.dark[0]) * mix;
      const g = pal.dark[1] + (pal.light[1] - pal.dark[1]) * mix;
      const b = pal.dark[2] + (pal.light[2] - pal.dark[2]) * mix;

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;
      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + (mid - 0.5) * (variant === 'plinth' ? 0.24 : 0.45) + (fine - 0.5) * 0.35));
    }
  }
  ctx.putImageData(cImg, 0, 0);

  if (variant === 'compost') {
    // Subtle dark organic clumps & tiny red composting earthworms (kecho!)
    ctx.strokeStyle = 'rgba(154, 68, 54, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const wx = rand() * w;
      const wy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + (rand() - 0.5) * 14, wy + (rand() - 0.5) * 14, wx + (rand() - 0.5) * 18, wy + (rand() - 0.5) * 14);
      ctx.stroke();
    }
  }

  const nCan = heightBufferToNormalCanvas(heights, w, h, variant === 'plinth' ? 1.15 : 2.8, true);
  return {
    map: toTexture(c, { repeatX: variant === 'plinth' ? 1 : 2, repeatY: variant === 'plinth' ? 1 : 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: variant === 'plinth' ? 1 : 2, repeatY: variant === 'plinth' ? 1 : 2, srgb: false }),
  };
}

// =========================================================================
// 7. HIGH-RES 640x640 SEAMLESS DIORAMA TERRAIN SPLAT GENERATOR
//    Fine warm sandy-ochre diorama grit + velvety static-grass flock + deep pond mud + baked AO!
// =========================================================================
export function createDioramaTerrainTextures({
  width,
  depth,
  seed = 77,
  zones = [],
  baseType = 'sand',
  res = 320,
  style = 'classic',
}) {
  const c = makeCanvas(res, res);
  const ctx = c.getContext('2d');
  const rCan = makeCanvas(res, res);
  const rctx = rCan.getContext('2d');

  const cImg = ctx.createImageData(res, res);
  const rImg = rctx.createImageData(res, res);
  const heights = new Float32Array(res * res);
  const rand = seededRandom(seed * 53);
  const isNatural = style === 'natural';

  // Precompute per-zone fast lookup constants & bounding box culling (4x faster terrain generation!)
  const zList = zones.map((z) => {
    const feather = Math.max(0.05, z.feather ?? 0.35);
    const pad = z.type === 'ao' ? 1.05 : 1.38;
    return {
      typeCode:
        z.type === 'sand'
          ? 0
          : z.type === 'grass'
            ? 1
            : z.type === 'garden'
              ? 2
              : z.type === 'pond'
                ? 3
                : z.type === 'bhita'
                  ? 5
                  : 4,
      x: z.x,
      z: z.z,
      invRx: 1 / z.rx,
      invRz: 1 / z.rz,
      maxDx: z.rx * pad,
      maxDz: z.rz * pad,
      isBox: z.shape === 'box',
      oneMinusFeather: 1 - feather,
      invFeather: 1 / feather,
      noiseScale: z.type === 'ao' ? 0 : (z.noiseScale ?? 1.0),
      strength: z.strength ?? 1.0,
      darkness: z.darkness ?? 0.45,
    };
  });
  const zLen = zList.length;

  for (let py = 0; py < res; py++) {
    const v = py / (res - 1);
    const wz = (v - 0.5) * depth;
    for (let px = 0; px < res; px++) {
      const u = px / (res - 1);
      const wx = (u - 0.5) * width;

      const macro = fbmTileable(u, v, isNatural ? 8 : 6, 3, seed);
      const midVar = isNatural ? fbmTileable(u, v, 18, 2, seed + 37) : macro;
      const grit = fbmTileable(u, v, isNatural ? 44 : 32, 2, seed + 71);
      const microSpeck = rand();
      const noiseEdge = (macro - 0.5) * 0.24 + (midVar - 0.5) * 0.12 + (grit - 0.5) * 0.08;

      let grassW = baseType === 'grass' ? (isNatural ? 0.90 : 0.94) : 0.0;
      let gardenW = 0.0;
      let bhitaW = 0.0;
      let pondMudW = 0.0;
      let aoMul = 1.0;

      for (let i = 0; i < zLen; i++) {
        const z = zList[i];
        const adx = Math.abs(wx - z.x);
        if (adx > z.maxDx) continue;
        const adz = Math.abs(wz - z.z);
        if (adz > z.maxDz) continue;

        const dx = adx * z.invRx;
        const dz = adz * z.invRz;
        const dist = z.isBox ? (dx > dz ? dx : dz) : Math.hypot(dx, dz);
        const nDist = dist + noiseEdge * z.noiseScale;
        const wFactor = 1 - (nDist - z.oneMinusFeather) * z.invFeather;
        if (wFactor <= 0) continue;
        const cl = wFactor >= 1 ? 1 : wFactor;
        const smooth = cl * cl * (3 - 2 * cl);
        const s = smooth * z.strength;

        if (z.typeCode === 0) {
          grassW = Math.max(0, grassW - s * 1.15);
        } else if (z.typeCode === 1) {
          grassW = Math.min(1, grassW + s);
        } else if (z.typeCode === 2) {
          gardenW = Math.min(1, gardenW + s);
          if (isNatural) grassW = Math.max(0, grassW - s * 0.9);
        } else if (z.typeCode === 3) {
          pondMudW = Math.min(1, pondMudW + s);
        } else if (z.typeCode === 5) {
          bhitaW = Math.min(1, bhitaW + s);
          grassW = Math.max(0, grassW - s * 1.25);
        } else {
          aoMul *= 1 - s * z.darkness;
        }
      }

      let r, g, b;
      if (isNatural) {
        // 1. Authentic Bangladeshi Trodden Village Mati (Warm alluvial clay-earth, NOT pale beach sand!)
        const eMix = macro * 0.28 + midVar * 0.30 + grit * 0.24 + microSpeck * 0.18;
        r = 136 + eMix * 38;
        g = 112 + eMix * 32;
        b = 76 + eMix * 24;

        // 2. Natural Fine-Textured Rural Durboghas Grass (subtle organic tone — zero camo blotches!)
        if (grassW > 0.005) {
          const fineBlade = midVar * 0.34 + grit * 0.42 + microSpeck * 0.24;
          const dryTint = Math.max(0, macro - 0.56) * 0.45;
          const gr = 68 + fineBlade * 34 + dryTint * 36;
          const gg = 96 + fineBlade * 36 + dryTint * 16;
          const gb = 40 + fineBlade * 18 + dryTint * 10;
          // Organic patchy edge so grass feathers gently into bare mati with fine wisps
          const gw = Math.max(0, Math.min(1, grassW + (fineBlade - 0.5) * 0.14 * (1 - Math.abs(grassW * 2 - 1))));
          r = r * (1 - gw) + gr * gw;
          g = g * (1 - gw) + gg * gw;
          b = b * (1 - gw) + gb * gw;
        }

        // 3. Hand-Plastered Rural Matir Bhita (Warm rammed clay-earth under thatched shed — zero cement look!)
        if (bhitaW > 0.005) {
          const bMix = macro * 0.24 + midVar * 0.32 + grit * 0.28 + microSpeck * 0.16;
          const br = 116 + bMix * 30;
          const bg = 92 + bMix * 25;
          const bb = 64 + bMix * 18;
          r = r * (1 - bhitaW) + br * bhitaW;
          g = g * (1 - bhitaW) + bg * bhitaW;
          b = b * (1 - bhitaW) + bb * bhitaW;
        }

        // 4. Warm Organic Compost-Rich Tilled Garden Soil (Earthy chocolate brown, never pitch black)
        if (gardenW > 0.005) {
          const tMix = midVar * 0.28 + grit * 0.44 + microSpeck * 0.28;
          const dr = 62 + tMix * 30;
          const dg = 48 + tMix * 24;
          const db = 32 + tMix * 16;
          r = r * (1 - gardenW) + dr * gardenW;
          g = g * (1 - gardenW) + dg * gardenW;
          b = b * (1 - gardenW) + db * gardenW;
        }
      } else {
        // 1. Warm Sandy Ochre Fine Diorama Sand (Matched directly to ref-01..08!)
        const sMix = macro * 0.42 + grit * 0.32 + microSpeck * 0.26;
        r = 186 + sMix * 38;
        g = 154 + sMix * 36;
        b = 98 + sMix * 30;

        // 2. Lush Velvety Static-Grass Flock (Matched to ref-01 & ref-07 grass border!)
        if (grassW > 0.005) {
          const gMix = macro * 0.38 + grit * 0.34 + microSpeck * 0.28;
          const gr = 64 + gMix * 56;
          const gg = 88 + gMix * 58;
          const gb = 28 + gMix * 24;
          r = r * (1 - grassW) + gr * grassW;
          g = g * (1 - grassW) + gg * grassW;
          b = b * (1 - grassW) + gb * grassW;
        }

        // 3. Dark Fertile Tilled Vegetable Loam
        if (gardenW > 0.005) {
          const dr = 46 + (grit * 0.65 + microSpeck * 0.35) * 32;
          const dg = 33 + (grit * 0.65 + microSpeck * 0.35) * 24;
          const db = 21 + (grit * 0.65 + microSpeck * 0.35) * 16;
          r = r * (1 - gardenW) + dr * gardenW;
          g = g * (1 - gardenW) + dg * gardenW;
          b = b * (1 - gardenW) + db * gardenW;
        }
      }

      // 4. Deep Olive-Teal Muddy Village Pond Basin + Glossy Dark Wet Shoreline Rim!
      let wetBankFactor = 0;
      if (pondMudW > 0.005) {
        // Peak wetness right around the waterline transition (pondMudW ~ 0.22..0.72)
        wetBankFactor = Math.exp(-Math.pow((pondMudW - 0.42) * 3.6, 2));
        const depthDark = 0.42 + (1 - pondMudW) * 0.54;
        const pr = (20 + grit * 22) * depthDark;
        const pg = (36 + grit * 26) * depthDark;
        const pb = (26 + grit * 18) * depthDark;
        r = r * (1 - pondMudW) + pr * pondMudW;
        g = g * (1 - pondMudW) + pg * pondMudW;
        b = b * (1 - pondMudW) + pb * pondMudW;

        // Damp darkened mud meniscus just above the waterline
        const dampDark = 1 - wetBankFactor * 0.26;
        r *= dampDark;
        g *= dampDark;
        b *= dampDark;
      }

      r *= aoMul;
      g *= aoMul;
      b *= aoMul;

      const pIdx = py * res + px;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;

      const hAmp = 0.24 + grassW * 0.38 + gardenW * 0.3;
      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + (grit - 0.5) * hAmp + (microSpeck - 0.5) * (0.18 + grassW * 0.2)));

      // Wet shoreline glints realistically (~0.16 roughness) while dry earth stays matte (~0.95)!
      const baseRough = 0.95 - pondMudW * 0.45 - wetBankFactor * 0.52 + (grit - 0.5) * 0.04;
      const rough = Math.max(0.14, Math.min(0.98, baseRough));
      const rv = Math.round(rough * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const nCan = heightBufferToNormalCanvas(heights, res, res, 2.8, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
    roughnessMap: toTexture(rCan, { clamp: true, srgb: false }),
  };
}

// =========================================================================
// 8. CONCRETE, NATURAL BURLAP JUTE SACK, FIBROUS STRAW, BLUE CAST-IRON, WOVEN FABRIC
// =========================================================================
export function createConcreteRingTexture() {
  const w = 192;
  const h = 192;
  const rand = seededRandom(612);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cImg = ctx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbmTileable(u, v, 8, 3, 612);
      const grit = fbmTileable(u, v, 32, 2, 650);
      const speck = rand();
      const damp = Math.pow(Math.max(0, (v - 0.58) / 0.42), 1.5);

      let r = 152 + (n - 0.5) * 26 + (grit - 0.5) * 18 + (speck - 0.5) * 12;
      let g = 149 + (n - 0.5) * 24 + (grit - 0.5) * 16 + (speck - 0.5) * 12;
      let b = 140 + (n - 0.5) * 22 + (grit - 0.5) * 15 + (speck - 0.5) * 10;

      r = r * (1 - damp * 0.34) + 74 * damp * 0.22;
      g = g * (1 - damp * 0.26) + 84 * damp * 0.24;
      b = b * (1 - damp * 0.38) + 56 * damp * 0.18;

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;
      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + (grit - 0.5) * 0.38 + (speck - 0.5) * 0.22));
    }
  }
  ctx.putImageData(cImg, 0, 0);
  const nCan = heightBufferToNormalCanvas(heights, w, h, 2.0, true);
  return {
    map: toTexture(c, { repeatX: 2, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2, repeatY: 1, srgb: false }),
  };
}

export function createJuteSackTexture() {
  const w = 256;
  const h = 256;
  const rand = seededRandom(321);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  // Soft natural earthy burlap sack cloth weave (no harsh checkerboard!)
  ctx.fillStyle = '#a48a5f';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#7e7e7e';
  hctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(68,50,26,0.1)' : 'rgba(222,202,166,0.08)';
    ctx.fillRect(0, y, w, 1);
    hctx.fillStyle = y % 4 === 0 ? '#8c8c8c' : '#727272';
    hctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(68,50,26,0.09)' : 'rgba(222,202,166,0.07)';
    ctx.fillRect(x, 0, 1, h);
    hctx.fillStyle = x % 4 === 0 ? '#727272' : '#8a8a8a';
    hctx.fillRect(x, 0, 1, h);
  }

  // Soft cloth crease shading & damp earthy base
  for (let f = 0; f < 16; f++) {
    const gy = rand() * h;
    const g = ctx.createLinearGradient(0, gy - 14, 0, gy + 14);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(56,40,20,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, gy - 14, w, 28);
  }
  const stain = ctx.createLinearGradient(0, h * 0.55, 0, h);
  stain.addColorStop(0, 'rgba(54,38,20,0)');
  stain.addColorStop(1, 'rgba(46,32,16,0.48)');
  ctx.fillStyle = stain;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(54,38,16,0.1)' : 'rgba(218,198,158,0.08)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const nCan = heightCanvasToNormalCanvas(hCan, 1.35, true);
  return {
    map: toTexture(c, { repeatX: 2, repeatY: 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

export function createStrawTextures() {
  const w = 256;
  const h = 256;
  const rand = seededRandom(884);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  ctx.fillStyle = '#9c7e22';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#606060';
  hctx.fillRect(0, 0, w, h);

  const cols = ['#d2b034', '#be9b28', '#dfc248', '#8d6f1b', '#6d5414', '#e4ca58', '#a68622'];
  for (let i = 0; i < 1400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 48;
    const angle = Math.PI * 0.5 + (rand() - 0.5) * 0.78;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;

    ctx.strokeStyle = cols[Math.floor(rand() * cols.length)];
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.5 + (rand() - 0.5) * 6, y + dy * 0.5, x + dx, y + dy);
    ctx.stroke();

    const bv = 85 + Math.floor(rand() * 165);
    hctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    hctx.lineWidth = 1.1;
    hctx.beginPath();
    hctx.moveTo(x, y);
    hctx.lineTo(x + dx, y + dy);
    hctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,244,185,0.12)');
  grad.addColorStop(0.68, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(58,42,10,0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const nCan = heightCanvasToNormalCanvas(hCan, 3.0, true);
  return {
    map: toTexture(c, { repeatX: 2, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2, repeatY: 1, srgb: false }),
  };
}

export function createWeatheredBlueIronTextures() {
  const w = 192;
  const h = 192;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const cImg = ctx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbmTileable(u, v, 8, 3, 211);
      const pit = fbmTileable(u, v, 24, 2, 229);
      const chip = n > 0.68 ? (n - 0.68) * 3.1 : 0;

      let r = 18 + pit * 22;
      let g = 82 + pit * 34;
      let b = 158 + pit * 42;

      r = r * (1 - chip) + 64 * chip;
      g = g * (1 - chip) + 56 * chip;
      b = b * (1 - chip) + 52 * chip;

      const pIdx = y * w + x;
      const idx = pIdx * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;
      heights[pIdx] = Math.max(0, Math.min(1, 0.5 + (pit - 0.5) * 0.45 - chip * 0.22));
    }
  }
  ctx.putImageData(cImg, 0, 0);
  const nCan = heightBufferToNormalCanvas(heights, w, h, 2.4, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

export function createWovenFabricNormalMap() {
  const w = 128;
  const h = 128;
  const hCan = makeCanvas(w, h);
  const ctx = hCan.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#a4a4a4' : '#646464';
    ctx.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(180,180,180,0.45)' : 'rgba(60,60,60,0.45)';
    ctx.fillRect(x, 0, 1.5, h);
  }
  const nCan = heightCanvasToNormalCanvas(hCan, 1.7, true);
  return toTexture(nCan, { repeatX: 4, repeatY: 4, srgb: false });
}


export function createWaterRippleTexture() {
  const w = 192;
  const h = 192;
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbmTileable(u, v, 6, 2, 737);
      const n2 = fbmTileable(u * 2, v, 12, 2, 751);
      const ripple = Math.sin((u * 12 + n1 * 2.0) * Math.PI * 2) * 0.3 + (n2 - 0.5) * 0.7;
      heights[y * w + x] = Math.max(0, Math.min(1, 0.5 + ripple * 0.28));
    }
  }
  const nCan = heightBufferToNormalCanvas(heights, w, h, 1.4, true);
  return toTexture(nCan, { repeatX: 2, repeatY: 2, srgb: false });
}

export function createBlueTankTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#145194');
  g.addColorStop(0.5, '#1962b0');
  g.addColorStop(1, '#10417a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);

  for (const ry of [45, 64, 158, 178, 198]) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, ry, w, 6);
    ctx.fillStyle = 'rgba(6,22,55,0.34)';
    ctx.fillRect(0, ry + 6, w, 4);
    hctx.fillStyle = '#e0e0e0';
    hctx.fillRect(0, ry, w, 6);
    hctx.fillStyle = '#323232';
    hctx.fillRect(0, ry + 6, w, 4);
  }

  ctx.fillStyle = 'rgba(248,250,252,0.88)';
  ctx.fillRect(76, 96, 104, 36);
  ctx.fillStyle = '#0e417d';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PURE WATER', 128, 113);
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#1b5fa8';
  ctx.fillText('1000L • OVERHEAD', 128, 126);

  const nCan = heightCanvasToNormalCanvas(hCan, 2.0, true);
  return {
    map: toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

