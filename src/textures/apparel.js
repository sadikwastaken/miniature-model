import {
  seededRandom,
  fbmTileable,
  makeCanvas,
  toTexture,
  heightBufferToNormalCanvas,
  heightCanvasToNormalCanvas,
} from './noise.js';

export function createCheckedLungiTexture(primaryHex = '#233b54', stripeHex = '#c5bfb0') {
  const w = 192;
  const h = 192;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = stripeHex;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < w; i += 20) {
    ctx.fillRect(i, 0, 3, h);
    ctx.fillRect(0, i, w, 3);
  }
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#0e1116';
  for (let i = 10; i < w; i += 20) {
    ctx.fillRect(i, 0, 4, h);
    ctx.fillRect(0, i, w, 4);
  }
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  for (let i = 4; i < w; i += 20) {
    ctx.fillRect(i, 0, 1.2, h);
    ctx.fillRect(0, i, w, 1.2);
  }
  ctx.globalAlpha = 1;
  return toTexture(c, { repeatX: 2, repeatY: 2, srgb: true });
}

export function createSieveMeshTexture() {
  const s = 128;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#9c8357';
  ctx.lineWidth = 2;
  for (let i = 0; i < s; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  return toTexture(c, { clamp: true, srgb: true });
}


// =========================================================================
// 10. AUTHENTIC WOVEN COCONUT / PALM-LEAF MAT (Narikel / Khejur Patar Pati)
//     Full-canvas 1024x768 procedural dried coconut-palm frond diagonal twill
//     weave with per-strip fiber striations, 3D over-under arch heightfield,
//     crevice AO, matte fibrous roughness map, stitched seams & folded selvage.
// =========================================================================
export function createPalmLeafMatTexture() {
  const w = 1024;
  const h = 768;
  const rand = seededRandom(821);

  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const colData = img.data;

  const rCan = makeCanvas(w, h);
  const rctx = rCan.getContext('2d');
  const rImg = rctx.createImageData(w, h);
  const roughData = rImg.data;

  const aoCan = makeCanvas(w, h);
  const aoctx = aoCan.getContext('2d');
  const aoImg = aoctx.createImageData(w, h);
  const aoData = aoImg.data;

  const heights = new Float32Array(w * h);

  // Authentic sun-dried Bangladeshi coconut/palm leaf (narikel/khejur pata) tones:
  // subtle natural olive-straw, pale sun-bleached buff, warm khaki & toasted fiber ochre
  const stripPalette = [
    [206, 189, 142], // sun-bleached pale straw
    [194, 174, 124], // warm dried coconut leaf
    [182, 165, 114], // natural palm khaki
    [172, 158, 108], // muted dried-leaf olive-buff
    [188, 166, 112], // golden dry frond
    [164, 145, 98],  // seasoned weathered leaf
    [199, 182, 134], // light inner leaflet
    [176, 154, 102], // warm straw ochre
  ];

  // Fast deterministic hash for per-strip organic variation
  const stripHash = (id, salt) => {
    let n = Math.imul(id ^ salt, 374761393) + Math.imul(salt, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  // Diagonal 2-over-2 twill weave coordinates (45-degree plaited coconut palm leaflets!)
  // Strip pitch ~11.5px on 1024x768 gives realistic fine woven palm fronds readable at every zoom
  const stripPitch = 11.4;
  const invPitch = 1 / stripPitch;
  const invSqrt2 = 0.70710678;
  const borderPx = 16;

  // 3 stitched horizontal panel seams (khejur/narikel patar jora)
  const seamYs = [Math.round(h * 0.255), Math.round(h * 0.502), Math.round(h * 0.748)];

  // Precompute soft organic sun-bleach / wear mottling using low-freq tileable fBm
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const distTop = y;
    const distBot = h - 1 - y;
    const distY = Math.min(distTop, distBot);

    // Distance to nearest stitched band seam
    let seamDist = 999;
    for (let s = 0; s < seamYs.length; s++) {
      const d = Math.abs(y - seamYs[s]);
      if (d < seamDist) seamDist = d;
    }

    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const distLeft = x;
      const distRight = w - 1 - x;
      const distX = Math.min(distLeft, distRight);
      const distEdge = Math.min(distX, distY);

      // Subtle organic warp jitter so hand-woven strips aren't machine-perfect plastic lines
      const warpNoise = fbmTileable(nx, ny, 6, 2, 911);
      const wx = x + (warpNoise - 0.5) * 2.2;
      const wy = y + (fbmTileable(nx + 0.37, ny + 0.19, 6, 2, 937) - 0.5) * 2.2;

      // Rotate 45 deg into diagonal palm-strip coordinates (uStrip, vStrip)
      const uRaw = (wx + wy) * invSqrt2 * invPitch;
      const vRaw = (wx - wy) * invSqrt2 * invPitch;

      const uIdx = Math.floor(uRaw);
      const vIdx = Math.floor(vRaw);
      const uFrac = uRaw - uIdx; // 0..1 across U strip
      const vFrac = vRaw - vIdx; // 0..1 across V strip

      // 2-over-2 diagonal twill weave (authentic Bangladeshi chatai / pati herringbone plait!)
      // Pattern repeats every 4 strips: U goes OVER for 2 cells, then UNDER for 2 cells
      const phase = ((uIdx + vIdx) % 4 + 4) % 4;
      const uOnTop = phase < 2;

      // Coordinates relative to the ACTIVE top strip:
      // crossPos ∈ [0, 1] across width of the visible leaflet; alongPos ∈ [0, 2] along its 2-cell over-span
      let stripId;
      let crossPos;
      let alongSpan; // 0..2 over-span where 0 and 2 are the tuck-under edges!
      let stripSalt;
      if (uOnTop) {
        stripId = uIdx;
        crossPos = uFrac;
        alongSpan = (phase === 0 ? 0 : 1) + vFrac;
        stripSalt = 131;
      } else {
        stripId = vIdx;
        crossPos = vFrac;
        alongSpan = (phase === 2 ? 0 : 1) + uFrac;
        stripSalt = 577;
      }

      // Natural folded selvage border where diagonal leaflets fold back tightly around perimeter
      const inBorder = distEdge < borderPx;
      let isBorderEdgeTuck = false;
      if (inBorder) {
        // Braided folded edge binding along perimeter
        const alongEdge = distX < distY ? y : x;
        const braidStep = alongEdge / 9.5;
        const braidIdx = Math.floor(braidStep);
        const braidFrac = braidStep - braidIdx;
        stripId = braidIdx + (distX < distY ? 4000 : 8000);
        stripSalt = 991;
        crossPos = distEdge / borderPx;
        alongSpan = braidFrac * 2.0;
        isBorderEdgeTuck = distEdge < 2.2 || Math.abs(distEdge - borderPx) < 1.8;
      }

      // Per-strip dried coconut leaf color + gentle lengthwise bleaching gradient
      const palIdx = Math.floor(stripHash(stripId, stripSalt) * stripPalette.length);
      const base = stripPalette[palIdx];
      const stripTone = 0.90 + stripHash(stripId, stripSalt + 17) * 0.20;
      const oliveShift = (stripHash(stripId, stripSalt + 41) - 0.5) * 14;

      // Natural lengthwise color drift along the leaflet (dried palm leaf fades unevenly!)
      const longCoord = (uOnTop ? vRaw : uRaw) * 0.14;
      const longDrift = Math.sin(longCoord + stripHash(stripId, stripSalt + 73) * 6.28) * 7.5;

      // Fine longitudinal coconut-leaf fiber striations (parallel veins running strictly along each strip!)
      const fiberPhase = crossPos * Math.PI * 10 + stripHash(stripId, stripSalt + 97) * 12;
      const fiberWave =
        Math.sin(fiberPhase) * 0.5 +
        Math.sin(crossPos * Math.PI * 22 + stripId * 1.9) * 0.35 +
        Math.sin(crossPos * Math.PI * 3.0) * 0.15;
      // Subtle central leaflet midrib vein highlight
      const midrib = Math.exp(-Math.pow((crossPos - 0.5) / 0.085, 2)) * 0.16;

      // Cross-width slight convex crown + crisp dark edge gap between adjacent leaflets
      const edgeDistCross = Math.min(crossPos, 1 - crossPos);
      const crossEdgeGap = Math.min(1, edgeDistCross / 0.105);
      const crossArch = Math.sin(crossPos * Math.PI); // 0 at strip edges, 1 at center

      // Longitudinal 3D arch: leaflet rises smoothly over the 2 crossing strips & tucks under at 0 and 2!
      const alongNorm = Math.max(0, Math.min(1, alongSpan * 0.5)); // 0..1 across full 2-cell over-span
      const alongArch = Math.sin(alongNorm * Math.PI); // 0 at tuck-under, 1 at crest
      const tuckShadow = 0.56 + 0.44 * Math.pow(alongArch, 0.52);

      // Tiny dark diamond pinhole crevice where 4 leaflet edges intersect
      const intersectionDip = Math.min(crossEdgeGap, Math.min(1, Math.min(alongNorm, 1 - alongNorm) / 0.12));

      // Combine physical height (0..1) for crisp tactile normal map
      let hVal = 0.22 + alongArch * 0.42 + crossArch * 0.18 + fiberWave * 0.055 + midrib * 0.09;
      hVal *= 0.45 + 0.55 * crossEdgeGap;

      // Ambient occlusion: deep warm shadow in crevices & tuck-under joints
      let ao = (0.48 + 0.52 * crossEdgeGap) * tuckShadow;
      if (intersectionDip < 0.55) {
        ao *= 0.62 + 0.38 * (intersectionDip / 0.55);
        hVal *= 0.55;
      }

      // Organic sun-mottling & subtle earthy courtyard wear across the whole mat
      const mottle = fbmTileable(nx, ny, 4, 3, 829);
      const mottleFactor = 0.88 + mottle * 0.22;

      // Soft warm earthy patina near edges & corners (slightly dustier where sandals/earth meet mat)
      const cx = (nx - 0.5) * 2;
      const cy = (ny - 0.5) * 2;
      const radial = Math.min(1, Math.hypot(cx * 0.88, cy * 0.88));
      const patina = 1.0 - radial * radial * 0.12;

      // Stitched horizontal band seams (khejur/narikel patar jora)
      let seamShade = 1.0;
      if (!inBorder && seamDist < 3.6) {
        const sNorm = seamDist / 3.6;
        // Alternating jute stitch knots along the seam line
        const stitchKnot = Math.sin(x * 0.42) > 0.25 ? 0.72 : 0.9;
        seamShade = (0.64 + 0.36 * sNorm) * stitchKnot;
        hVal *= 0.58 + 0.42 * sNorm;
        ao *= 0.65 + 0.35 * sNorm;
      }

      if (inBorder) {
        // Slightly darker seasoned palm-leaf folded rim
        seamShade *= isBorderEdgeTuck ? 0.66 : 0.86;
        hVal = isBorderEdgeTuck ? hVal * 0.48 : Math.min(1, hVal * 1.08 + 0.06);
      }

      // Micro fibrous speckle (dried natural plant tissue — kills any synthetic plastic smoothness!)
      const microGrain = (stripHash(x * 73 + y * 151, 419) - 0.5) * 14;

      const shade = stripTone * mottleFactor * patina * seamShade * (0.44 + 0.56 * ao);
      let r = (base[0] + longDrift + fiberWave * 9 + midrib * 16 + microGrain) * shade;
      let g = (base[1] + longDrift * 0.85 + oliveShift + fiberWave * 8 + midrib * 13 + microGrain) * shade;
      let b = (base[2] + longDrift * 0.55 - oliveShift * 0.35 + fiberWave * 5 + midrib * 7 + microGrain * 0.8) * shade;

      // Deepen narrow inter-strip gaps toward warm dark umber
      if (crossEdgeGap < 0.45) {
        const gapT = 1 - crossEdgeGap / 0.45;
        r = r * (1 - gapT * 0.52) + 46 * gapT * 0.52;
        g = g * (1 - gapT * 0.54) + 34 * gapT * 0.54;
        b = b * (1 - gapT * 0.56) + 18 * gapT * 0.56;
      }

      const pIdx = y * w + x;
      const rgbaIdx = pIdx * 4;
      colData[rgbaIdx] = Math.max(0, Math.min(255, Math.round(r)));
      colData[rgbaIdx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      colData[rgbaIdx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      colData[rgbaIdx + 3] = 255;

      heights[pIdx] = Math.max(0, Math.min(1, hVal));

      // Dead-matte dry plant fiber roughness (0.85..0.99 — ZERO plastic shine!)
      // Slightly less rough (0.85) on smooth dry coconut-leaf cuticle crowns, 0.98 in dusty crevices
      const roughVal = Math.max(
        0.84,
        Math.min(0.99, 0.97 - alongArch * crossArch * 0.085 - midrib * 0.04 + (1 - crossEdgeGap) * 0.05 + (microGrain / 255) * 0.25)
      );
      const rByte = Math.round(roughVal * 255);
      roughData[rgbaIdx] = rByte;
      roughData[rgbaIdx + 1] = rByte;
      roughData[rgbaIdx + 2] = rByte;
      roughData[rgbaIdx + 3] = 255;

      const aoByte = Math.max(0, Math.min(255, Math.round(ao * 255)));
      aoData[rgbaIdx] = aoByte;
      aoData[rgbaIdx + 1] = aoByte;
      aoData[rgbaIdx + 2] = aoByte;
      aoData[rgbaIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  aoctx.putImageData(aoImg, 0, 0);

  // Subtle organic dried-leaf flecks & stray dried fiber wisps on top for artisanal hand-woven realism
  ctx.save();
  for (let i = 0; i < 65; i++) {
    const fx = borderPx + rand() * (w - borderPx * 2);
    const fy = borderPx + rand() * (h - borderPx * 2);
    const len = 8 + rand() * 18;
    const ang = (rand() > 0.5 ? Math.PI / 4 : -Math.PI / 4) + (rand() - 0.5) * 0.14;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(92, 68, 32, 0.26)' : 'rgba(228, 214, 168, 0.22)';
    ctx.lineWidth = 0.8 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  const nCan = heightBufferToNormalCanvas(heights, w, h, 3.1, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
    roughnessMap: toTexture(rCan, { clamp: true, srgb: false }),
    aoMap: toTexture(aoCan, { clamp: true, srgb: false }),
  };
}

// Keep export alias for backwards compatibility
export function createPatiMatTexture() {
  return createPalmLeafMatTexture();
}

// =========================================================================
// 11. LIFELIKE HUMAN FACE, PATTERNED BANGLADESHI SAREE, PINK NSA APRON & NAVY iDE BAG
// =========================================================================
const faceTexCache = new Map();
export function createFaceTexture({
  skinHex = '#9c6b49',
  hasBindi = false,
  isChild = false,
  isMale = false,
} = {}) {
  const key = `${skinHex}_${hasBindi}_${isChild}_${isMale}`;
  if (faceTexCache.has(key)) return faceTexCache.get(key);

  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Base warm skin fill
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  // On SphereGeometry: +Z (face front) is at phi = PI/2 => u = 0.25 => cx = w * 0.25, cy = h * 0.50!
  const cx = w * 0.25;
  const cy = h * 0.5;

  // Natural facial sculpting gradients: soft forehead & cheekbone highlight + realistic jaw/temple shadow
  const fGlow = ctx.createRadialGradient(cx, cy - 8, 4, cx, cy + 4, 46);
  fGlow.addColorStop(0, 'rgba(255, 228, 204, 0.20)');
  fGlow.addColorStop(0.55, 'rgba(186, 120, 82, 0.05)');
  fGlow.addColorStop(1, 'rgba(38, 18, 8, 0.18)');
  ctx.fillStyle = fGlow;
  ctx.fillRect(0, 0, w, h);

  // Soft hairline shadow along upper forehead so hair blends organically into skin
  const hairShade = ctx.createLinearGradient(0, cy - 52, 0, cy - 22);
  hairShade.addColorStop(0, 'rgba(28, 18, 12, 0.34)');
  hairShade.addColorStop(1, 'rgba(28, 18, 12, 0)');
  ctx.fillStyle = hairShade;
  ctx.fillRect(cx - 38, cy - 52, 76, 30);

  // Under-chin & neck transition shadow
  const jawShade = ctx.createLinearGradient(0, cy + 28, 0, cy + 56);
  jawShade.addColorStop(0, 'rgba(40, 20, 10, 0)');
  jawShade.addColorStop(1, 'rgba(32, 16, 8, 0.32)');
  ctx.fillStyle = jawShade;
  ctx.fillRect(cx - 34, cy + 28, 68, 28);

  // Subtle warm rosy cheekbones (organic, never doll-painted!)
  for (const s of [-1, 1]) {
    const ch = ctx.createRadialGradient(cx + s * 15.5, cy + 9, 1, cx + s * 15.5, cy + 9, 11);
    ch.addColorStop(0, isChild ? 'rgba(196, 98, 82, 0.26)' : 'rgba(174, 88, 72, 0.16)');
    ch.addColorStop(1, 'rgba(174, 88, 72, 0)');
    ctx.fillStyle = ch;
    ctx.beginPath();
    ctx.arc(cx + s * 15.5, cy + 9, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Refined realistic eyebrows & expressive South Asian almond eyes
  const eyeDX = isChild ? 11.2 : 11.6;
  const eyeY = isChild ? cy + 2.5 : cy - 1.5;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    // Natural tapered eyebrow
    ctx.strokeStyle = '#1b120d';
    ctx.lineWidth = isMale ? 2.6 : isChild ? 1.8 : 2.1;
    ctx.beginPath();
    ctx.moveTo(cx + s * (eyeDX - 5.2), eyeY - 6.8);
    ctx.quadraticCurveTo(cx + s * (eyeDX + 0.5), eyeY - 9.4, cx + s * (eyeDX + 5.8), eyeY - 6.4);
    ctx.stroke();

    // Soft orbital eye-socket & upper eyelid crease shading
    ctx.fillStyle = 'rgba(48, 28, 15, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx + s * eyeDX, eyeY - 0.8, 5.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Almond eye sclera
    ctx.fillStyle = '#e8e2da';
    ctx.beginPath();
    ctx.moveTo(cx + s * (eyeDX - 4.7), eyeY + 0.2);
    ctx.quadraticCurveTo(cx + s * eyeDX, eyeY - (isChild ? 3.4 : 2.9), cx + s * (eyeDX + 4.7), eyeY + 0.2);
    ctx.quadraticCurveTo(cx + s * eyeDX, eyeY + (isChild ? 2.8 : 2.3), cx + s * (eyeDX - 4.7), eyeY + 0.2);
    ctx.closePath();
    ctx.fill();

    // Warm deep espresso iris + pupil
    ctx.fillStyle = '#29170d';
    ctx.beginPath();
    ctx.arc(cx + s * eyeDX, eyeY, isChild ? 2.6 : 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#100a06';
    ctx.beginPath();
    ctx.arc(cx + s * eyeDX, eyeY, isChild ? 1.45 : 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Subtle specular eye catchlight
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.arc(cx + s * eyeDX - 0.8, eyeY - 0.8, 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line (natural kajol depth)
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = isMale ? 1.35 : 1.85;
    ctx.beginPath();
    ctx.moveTo(cx + s * (eyeDX - 4.9), eyeY + 0.3);
    ctx.quadraticCurveTo(cx + s * eyeDX, eyeY - (isChild ? 3.5 : 3.0), cx + s * (eyeDX + 4.9), eyeY + 0.3);
    ctx.stroke();

    // Delicate lower lash contour
    ctx.strokeStyle = 'rgba(42, 24, 14, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + s * (eyeDX - 4.0), eyeY + 0.9);
    ctx.quadraticCurveTo(cx + s * eyeDX, eyeY + 2.6, cx + s * (eyeDX + 4.0), eyeY + 0.9);
    ctx.stroke();
  }

  // Sculpted nose bridge highlight + subtle wings & nostril shadow
  ctx.fillStyle = 'rgba(255, 232, 208, 0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 6.5, 1.8, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(54, 30, 16, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 12.2, 4.0, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = 'rgba(40, 20, 10, 0.34)';
    ctx.beginPath();
    ctx.arc(cx + s * 2.1, eyeY + 12.1, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural relaxed lips with subtle cupid's bow & warm smile
  const mouthY = eyeY + 19.8;
  ctx.fillStyle = isMale ? '#6b3e30' : isChild ? '#9e574d' : '#8a403a';
  ctx.beginPath();
  ctx.moveTo(cx - 6.6, mouthY);
  ctx.quadraticCurveTo(cx - 2.4, mouthY - 2.2, cx, mouthY - 1.1);
  ctx.quadraticCurveTo(cx + 2.4, mouthY - 2.2, cx + 6.6, mouthY);
  ctx.quadraticCurveTo(cx, mouthY + 3.8, cx - 6.6, mouthY);
  ctx.closePath();
  ctx.fill();

  // Gentle lower lip highlight + lip parting crease
  ctx.fillStyle = 'rgba(255, 215, 200, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, mouthY + 1.6, 3.2, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 22, 16, 0.45)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(cx - 6.0, mouthY + 0.2);
  ctx.quadraticCurveTo(cx, mouthY + 1.2, cx + 6.0, mouthY + 0.2);
  ctx.stroke();

  // Optional authentic tiny crimson forehead tip/bindi for Bangladeshi village women
  if (hasBindi && !isMale && !isChild) {
    ctx.fillStyle = '#9b1c24';
    ctx.beginPath();
    ctx.arc(cx, eyeY - 10.6, 1.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural mustache & light beard shadow for adult village men
  if (isMale && !isChild) {
    ctx.fillStyle = 'rgba(26, 18, 13, 0.56)';
    ctx.beginPath();
    ctx.moveTo(cx - 7.8, mouthY - 2.0);
    ctx.quadraticCurveTo(cx, mouthY - 4.6, cx + 7.8, mouthY - 2.0);
    ctx.quadraticCurveTo(cx, mouthY - 1.2, cx - 7.8, mouthY - 2.0);
    ctx.fill();
    ctx.fillStyle = 'rgba(32, 22, 16, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 7.5, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = toTexture(c, { clamp: true, srgb: true });
  faceTexCache.set(key, tex);
  return tex;
}

const sareeTexCache = new Map();
export function createPatternedSareeTexture(baseHex, borderHex, motifStyle = 'jamdani') {
  const key = `${baseHex}_${borderHex}_${motifStyle}`;
  if (sareeTexCache.has(key)) return sareeTexCache.get(key);

  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Fine handloom tant cotton weave texture
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

  // Traditional Bangladeshi handloom body motifs
  ctx.fillStyle = borderHex;
  ctx.strokeStyle = borderHex;
  ctx.globalAlpha = 0.35;
  if (motifStyle === 'jamdani') {
    for (let y = 18; y < h - 42; y += 26) {
      for (let x = 14; x < w; x += 28) {
        const ox = ((Math.floor(y / 26) & 1) * 14);
        const px = (x + ox) % w;
        ctx.beginPath();
        ctx.moveTo(px, y - 5);
        ctx.lineTo(px + 5, y);
        ctx.lineTo(px, y + 5);
        ctx.lineTo(px - 5, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (motifStyle === 'stripes') {
    for (let y = 12; y < h - 42; y += 18) {
      ctx.fillRect(0, y, w, 2.5);
    }
  } else if (motifStyle === 'checks') {
    for (let i = 0; i < w; i += 22) {
      ctx.fillRect(i, 0, 2, h - 38);
      ctx.fillRect(0, i, w, 2);
    }
  } else {
    // Small delicate woven floral dots (buti)
    for (let y = 18; y < h - 42; y += 22) {
      for (let x = 12; x < w; x += 24) {
        const px = (x + (Math.floor(y / 22) & 1) * 12) % w;
        ctx.beginPath();
        ctx.arc(px, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  // Classic woven Bangladeshi Saree Border (Paar) along the lower edge (v -> 0 on LatheGeometry is y=0 -> bottom!)
  // Note: Canvas y=h is v=0 in Three.js! So bottom border is near y = h-34 .. h
  ctx.fillStyle = borderHex;
  ctx.fillRect(0, h - 32, w, 26);
  ctx.fillStyle = 'rgba(255,244,210,0.45)';
  ctx.fillRect(0, h - 35, w, 3);
  ctx.fillRect(0, h - 6, w, 3);
  // Delicate temple/triangle zari motif along paar border
  ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
  for (let x = 4; x < w; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, h - 32);
    ctx.lineTo(x + 6, h - 42);
    ctx.lineTo(x + 12, h - 32);
    ctx.closePath();
    ctx.fill();
  }

  const tex = toTexture(c, { repeatX: 2, repeatY: 1, srgb: true });
  sareeTexCache.set(key, tex);
  return tex;
}

/**
 * EXACT VISUAL REPLICA OF ref-09-ngo-pink-apron.jpg:
 * Pastel rose-pink short-sleeve collared 3-button coat apron with 2 front patch pockets
 * and "Transforming Lives Through Nutrition / iDE" left-chest logo strip!
 * Mapped onto LatheGeometry torso where u=0.25 is +Z (chest front!).
 */
export function createPinkApronTexture() {
  const w = 512;
  const h = 512;
  const rand = seededRandom(909);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Exact dusty pastel rose-pink cotton from ref-09-ngo-pink-apron.jpg
  ctx.fillStyle = '#e49aa2';
  ctx.fillRect(0, 0, w, h);

  // Soft realistic cotton fabric fold shading & micro weave
  for (let i = 0; i < 45; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 36 + rand() * 34);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,222,226,0.14)' : 'rgba(155,74,84,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // On LatheGeometry: phi = u * 2 * PI; x = r*sin(phi), z = r*cos(phi)!!
  // WAIT A SECOND! Check Three.js LatheGeometry coordinate convention carefully:
  // LatheGeometry: vertex.x = sin(phi) * r, vertex.z = cos(phi) * r!
  // So phi = 0 (u = 0 and u = 1) is +Z (FRONT)!!
  // Let's draw the front placket, buttons, pockets & chest logo centered at u = 0 (wrapping across x = 0 and x = w)!
  const drawAtFront = (fn) => {
    ctx.save();
    fn(0);
    ctx.restore();
    ctx.save();
    fn(w);
    ctx.restore();
  };

  drawAtFront((fx) => {
    // Center vertical button placket & overlap shadow
    ctx.fillStyle = 'rgba(130, 58, 68, 0.22)';
    ctx.fillRect(fx - 12, 85, 24, h - 85);
    ctx.strokeStyle = 'rgba(120, 50, 60, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, 85);
    ctx.lineTo(fx, h);
    ctx.stroke();

    // 3 realistic matching rose-pink buttons down center front (exact ref-09!)
    const btnYs = [165, 275, 380];
    btnYs.forEach((by) => {
      ctx.fillStyle = '#cf7e88';
      ctx.beginPath();
      ctx.arc(fx + 2, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#994853';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 4 tiny thread holes
      ctx.fillStyle = '#823b45';
      for (const [dx, dy] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
        ctx.beginPath();
        ctx.arc(fx + 2 + dx, by + dy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Two lower square stitched patch pockets (left & right of center placket — exact ref-09!)
    for (const side of [-1, 1]) {
      const px = fx + side * 66 - 30;
      const py = 320;
      const pw = 60;
      const ph = 78;
      ctx.fillStyle = 'rgba(170, 88, 98, 0.14)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(138, 64, 74, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
      // Double-stitched top pocket hem
      ctx.fillStyle = 'rgba(255, 224, 228, 0.22)';
      ctx.fillRect(px + 1, py + 1, pw - 2, 11);
      ctx.beginPath();
      ctx.moveTo(px, py + 12);
      ctx.lineTo(px + pw, py + 12);
      ctx.stroke();
    }

    // LEFT CHEST LOGO STRIP (Wearer's left chest = viewer's right = +X on front = fx + 28..fx + 102!)
    // Exact ref-09: "Transforming Lives Through Nutrition" + tiny blue circular badge + partner marks + orange iDE!
    const lx = fx + 26;
    const ly = 148;
    ctx.fillStyle = '#6c2a3a';
    ctx.font = 'bold 7px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Transforming Lives Through Nutrition', lx + 14, ly);

    // Blue circular seal emblem
    ctx.fillStyle = '#1f4287';
    ctx.beginPath();
    ctx.arc(lx + 7, ly + 10, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx + 7, ly + 10, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Partner micro marks
    ctx.fillStyle = '#5a3a7a';
    ctx.fillRect(lx + 18, ly + 6, 14, 7);
    ctx.fillStyle = '#1b82b8';
    ctx.beginPath();
    ctx.arc(lx + 40, ly + 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#265c99';
    ctx.fillRect(lx + 47, ly + 7, 13, 6);

    // Iconic orange iDE wordmark!
    ctx.fillStyle = '#e8682c';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('iDE', lx + 64, ly + 14);
  });

  return toTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}

/**
 * EXACT VISUAL REPLICA OF ref-10 & ref-11:
 * Navy-blue waterproof nylon zippered NSA product carry bag with white
 * "Transforming Lives Through Nutrition / iDE" logo printed on front!
 */
export function createNgoBagTexture() {
  const w = 512;
  const h = 384;
  const rand = seededRandom(1110);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');

  // Deep glossy navy-blue waterproof bag fabric (#1f3f70)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#264b82');
  bg.addColorStop(0.5, '#1e3c6b');
  bg.addColorStop(1, '#162f57');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);

  // Smooth silky nylon creases using soft radial gradients (NO sharp dashed strokes!)
  for (let i = 0; i < 18; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rad = 40 + rand() * 70;
    const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    fg.addColorStop(0, rand() > 0.5 ? 'rgba(130, 172, 232, 0.14)' : 'rgba(8, 18, 38, 0.16)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, w, h);

    const hg = hctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    hg.addColorStop(0, rand() > 0.5 ? 'rgba(165,165,165,0.35)' : 'rgba(95,95,95,0.35)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, w, h);
  }

  // Piped edge seams & horizontal navy webbing strap band across upper front (ref-11!)
  ctx.fillStyle = '#295085';
  ctx.fillRect(0, 72, w, 34);
  ctx.strokeStyle = 'rgba(12, 28, 55, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.strokeRect(0, 72, w, 34);

  // Crisp White Front Logo Strip ("Transforming Lives Through Nutrition" + emblems + iDE — exact ref-11!)
  ctx.fillStyle = '#f2f6fb';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Transforming Lives Through Nutrition', w * 0.5, 206);

  ctx.strokeStyle = '#f2f6fb';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(136, 240, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillRect(166, 230, 42, 18);
  ctx.beginPath();
  ctx.arc(232, 240, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(258, 232, 46, 16);

  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('iDE', 316, 252);

  const nCan = heightCanvasToNormalCanvas(hCan, 0.9, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
  };
}


export function createNgoFlipchartTexture() {
  const w = 512;
  const h = 640;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1d3c6b';
  ctx.fillRect(0, 0, w, 108);
  ctx.fillStyle = '#e8682c';
  ctx.fillRect(0, 100, w, 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('উঠান বৈঠক • পুষ্টি ও স্বাস্থ্য', w / 2, 46);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = '#f7c8d0';
  ctx.fillText('Transforming Lives Through Nutrition', w / 2, 80);

  const cards = [
    { x: 28, y: 136, color: '#b82268', title: '১. মা ও শিশুর পুষ্টি', sub: 'FullCare, Zifday & MoniMix' },
    { x: 266, y: 136, color: '#1b7a42', title: '২. উন্নত বীজ ও সার', sub: 'ACI, Lal Teer & Kecho Sar' },
    { x: 28, y: 318, color: '#1668a8', title: '৩. বিশুদ্ধ পানি ও WASH', sub: 'SATO Tap, Lifebuoy & Aquatabs' },
    { x: 266, y: 318, color: '#d47418', title: '৪. পারিবারিক স্বাস্থ্য', sub: 'ORSaline-N, Joya & Zinc' },
  ];

  cards.forEach((card) => {
    ctx.fillStyle = '#fbf9f3';
    ctx.strokeStyle = '#c8c0b0';
    ctx.lineWidth = 3;
    ctx.fillRect(card.x, card.y, 218, 158);
    ctx.strokeRect(card.x, card.y, 218, 158);
    ctx.fillStyle = card.color;
    ctx.fillRect(card.x, card.y, 218, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif';
    ctx.fillText(card.title, card.x + 109, card.y + 24);
    ctx.fillStyle = '#3b3730';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(card.sub, card.x + 109, card.y + 132);
  });

  ctx.fillStyle = '#f8e6ea';
  ctx.strokeStyle = '#d47e88';
  ctx.lineWidth = 3;
  ctx.fillRect(28, 508, w - 56, 98);
  ctx.strokeRect(28, 508, w - 56, 98);
  ctx.fillStyle = '#1d3c6b';
  ctx.font = 'bold 20px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif';
  ctx.fillText('NSA পুষ্টি ও কৃষি সেবা • iDE', w / 2, 548);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#9c3648';
  ctx.fillText('Healthy Families • Productive Homesteads', w / 2, 582);

  return toTexture(c, { clamp: true, srgb: true });
}

export function createNgoBannerTexture() {
  const w = 768;
  const h = 192;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Warm off-white fabric banner with authentic navy & rose-pink iDE/NSA stripes
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#f8f5ee');
  bg.addColorStop(0.5, '#fcfaf4');
  bg.addColorStop(1, '#ece5d6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven cloth creases
  for (let x = 0; x < w; x += 64) {
    const fg = ctx.createLinearGradient(x, 0, x + 64, 0);
    fg.addColorStop(0, 'rgba(30, 42, 60, 0.05)');
    fg.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
    fg.addColorStop(1, 'rgba(30, 42, 60, 0.05)');
    ctx.fillStyle = fg;
    ctx.fillRect(x, 0, 64, h);
  }

  // Top & bottom brand trim bands
  ctx.fillStyle = '#1e3c6b';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = '#e49aa2';
  ctx.fillRect(0, 24, w, 7);
  ctx.fillStyle = '#1e3c6b';
  ctx.fillRect(0, h - 18, w, 18);

  // Left circular nutrition emblem
  ctx.fillStyle = '#1f4287';
  ctx.beginPath();
  ctx.arc(58, 102, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f5ee';
  ctx.beginPath();
  ctx.arc(58, 102, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d7a3e';
  ctx.beginPath();
  ctx.ellipse(58, 102, 10, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Main Bangladeshi Uthan Boithok Banner Copy (crisp Bangla + English with clean margins!)
  ctx.fillStyle = '#1c3966';
  ctx.font = 'bold 27px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('উঠান বৈঠক • পুষ্টি ও স্বাস্থ্য সেবা', w * 0.5, 84);

  ctx.fillStyle = '#a83c54';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Transforming Lives Through Nutrition  •  NSA Group Sales Meeting', w * 0.5, 119);

  ctx.fillStyle = '#3b4a5e';
  ctx.font = '600 14px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif';
  ctx.fillText('মা ও শিশুর পুষ্টি  •  বিশুদ্ধ পানি ও WASH  •  হাইব্রিড বীজ ও কেঁচো সার', w * 0.5, 152);

  // Right orange iDE wordmark badge
  ctx.fillStyle = '#e8682c';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('iDE', w - 28, 114);

  // Brass grommets at 4 corners
  ctx.fillStyle = '#8f723b';
  for (const [gx, gy] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) {
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(c, { clamp: true, srgb: true });
}

export function createKechoPackTexture() {
  const w = 128;
  const h = 160;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b99c6e';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#255a24';
  ctx.fillRect(8, 16, w - 16, 46);
  ctx.fillStyle = '#f4eedf';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KECHO', w / 2, 37);
  ctx.fillText('SAR', w / 2, 56);
  ctx.fillStyle = '#362312';
  ctx.beginPath();
  ctx.arc(w / 2, 110, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#488832';
  ctx.beginPath();
  ctx.ellipse(w / 2, 86, 14, 6, -0.35, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(c, { clamp: true, srgb: true });
}

export function createPlaqueTexture(title, dims, scaleText) {
  const w = 640;
  const h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#2a2016');
  g.addColorStop(0.5, '#3b2d1f');
  g.addColorStop(1, '#241a11');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#c8a35c';
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.fillStyle = '#f5e2b8';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, 54);

  ctx.fillStyle = '#d2bc92';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`${dims}   •   ${scaleText}`, w / 2, 96);

  return toTexture(c, { clamp: true, srgb: true });
}
