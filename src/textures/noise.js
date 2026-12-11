import * as THREE from 'three';

/**
 * Deterministic PRNG for consistent procedural diorama craftsmanship.
 */
export function seededRandom(seed) {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Fast tileable 2D value noise + fBm.
 */
function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function valueNoise2D(x, y, periodX, periodY, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % periodX) + periodX) % periodX;
  const x1 = x0 + 1 === periodX ? 0 : x0 + 1;
  const y0 = ((yi % periodY) + periodY) % periodY;
  const y1 = y0 + 1 === periodY ? 0 : y0 + 1;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbmTileable(nx, ny, baseFreq, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise2D(nx * freq, ny * freq, freq, freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq <<= 1;
  }
  return sum / norm;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fast tangent-space Normal Map from an in-memory Float32Array heightfield (0..1).
 */
export function heightBufferToNormalCanvas(heights, w, h, strength = 2.4, tileable = true) {
  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  for (let y = 0; y < h; y++) {
    const ym = tileable ? (y === 0 ? h - 1 : y - 1) : Math.max(0, y - 1);
    const yp = tileable ? (y === h - 1 ? 0 : y + 1) : Math.min(h - 1, y + 1);
    const rowM = ym * w;
    const row = y * w;
    const rowP = yp * w;

    for (let x = 0; x < w; x++) {
      const xm = tileable ? (x === 0 ? w - 1 : x - 1) : Math.max(0, x - 1);
      const xp = tileable ? (x === w - 1 ? 0 : x + 1) : Math.min(w - 1, x + 1);

      const dx =
        (heights[rowM + xp] + 2 * heights[row + xp] + heights[rowP + xp] -
          (heights[rowM + xm] + 2 * heights[row + xm] + heights[rowP + xm])) *
        strength;
      const dy =
        (heights[rowP + xm] + 2 * heights[rowP + x] + heights[rowP + xp] -
          (heights[rowM + xm] + 2 * heights[rowM + x] + heights[rowM + xp])) *
        strength;
      const invLen = 1 / Math.hypot(dx, dy, 1.0);

      const idx = (row + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function heightCanvasToNormalCanvas(heightCanvas, strength = 2.2, tileable = true) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const buf = new Float32Array(w * h);
  for (let i = 0; i < buf.length; i++) buf[i] = src[i * 4] / 255;
  return heightBufferToNormalCanvas(buf, w, h, strength, tileable);
}

