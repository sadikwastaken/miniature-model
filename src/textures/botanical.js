import {
  seededRandom,
  fbmTileable,
  makeCanvas,
  toTexture,
  heightBufferToNormalCanvas,
  heightCanvasToNormalCanvas,
} from './noise.js';

// =========================================================================
// 9. ULTRA-REALISTIC SPONGY FOAM-FLOCK PBR + BOTANICAL ALPHA TEXTURES!
//    Matches the authentic sculpted Woodland-Scenics clump foliage in ref-01 & ref-04!
// =========================================================================
export function createSpongyFoliagePBR({ seed = 901, variant = 'deep' } = {}) {
  const s = 256;
  const rand = seededRandom(seed);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(s, s);
  const hctx = hCan.getContext('2d');

  // Deep rich forest-moss diorama foam-flock greens (sampled directly from ref-01, ref-04, ref-07!)
  const palettes = {
    deep: { bg: '#071405', cols: ['#0a1b07', '#10260b', '#173410', '#204516', '#2a561c', '#366523'] },
    bright: { bg: '#2e4e14', cols: ['#3e681b', '#548422', '#6ea02b', '#88b832', '#a2ca3f'] },
  };
  const pal = palettes[variant] || palettes.deep;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#282828';
  hctx.fillRect(0, 0, s, s);

  // Fast tileable multi-scale granular mossy foam nodules (wraps cleanly only near borders!)
  for (let i = 0; i < 850; i++) {
    const cx = rand() * s;
    const cy = rand() * s;
    const rad = 2.4 + Math.pow(rand(), 1.5) * 7.8;
    const aspect = 0.65 + rand() * 0.55;
    const rot = rand() * Math.PI;
    const tier = Math.floor(Math.pow(rand(), 0.85) * pal.cols.length);
    const col = pal.cols[Math.min(pal.cols.length - 1, tier)];
    const hv = Math.round(70 + (tier / (pal.cols.length - 1)) * 180);

    const xs = [cx];
    if (cx < rad + 2) xs.push(cx + s);
    else if (cx > s - rad - 2) xs.push(cx - s);
    const ys = [cy];
    if (cy < rad + 2) ys.push(cy + s);
    else if (cy > s - rad - 2) ys.push(cy - s);

    for (const px of xs) {
      for (const py of ys) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rad, rad * aspect, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        hctx.save();
        hctx.translate(px, py);
        hctx.rotate(rot);
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.beginPath();
        hctx.ellipse(0, 0, rad * 0.9, rad * aspect * 0.9, 0, 0, Math.PI * 2);
        hctx.fill();
        hctx.restore();
      }
    }
  }

  const nCan = heightCanvasToNormalCanvas(hCan, 3.8, true);
  return {
    map: toTexture(c, { repeatX: 2, repeatY: 2, srgb: true }),
    normalMap: toTexture(nCan, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

export function createClumpFoliageTexture({ seed = 901, variant = 'deep' } = {}) {
  const s = 256;
  const rand = seededRandom(seed);
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  const palettes = {
    deep: ['#0d200a', '#163310', '#204516', '#2b591d', '#3a6e25', '#4b822f'],
    bright: ['#3c6419', '#538021', '#6ea02a', '#88b933', '#a5cc42'],
  };
  const pal = palettes[variant] || palettes.deep;

  // Fine feathery mossy micro-leaf cluster silhouette (breaks up outer edges organically!)
  for (let i = 0; i < 820; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.58) * (s * 0.44);
    const cx = s * 0.5 + Math.cos(ang) * rad;
    const cy = s * 0.5 + Math.sin(ang) * rad;
    const lr = 2.4 + rand() * 5.6;
    const aspect = 0.55 + rand() * 0.6;
    const rot = rand() * Math.PI;

    const lightBias = (1 - cy / s) * 0.48 + (rad / (s * 0.44)) * 0.32 + rand() * 0.34;
    const colIdx = Math.max(0, Math.min(pal.length - 1, Math.floor(lightBias * pal.length)));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = pal[colIdx];
    ctx.beginPath();
    ctx.ellipse(0, 0, lr, lr * aspect, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return toTexture(c, { clamp: true, srgb: true });
}

export function createPalmFrondTexture(dried = false, isBetel = false) {
  const w = 512;
  const h = 256;
  const rand = seededRandom(dried ? 555 : isBetel ? 547 : 541);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, w, h);

  const midY = h * 0.5;
  // Tapered organic rachis (central frond stem)
  ctx.strokeStyle = dried ? '#9c6b1c' : '#2c581c';
  ctx.lineWidth = isBetel ? 4.2 : 5.5;
  ctx.beginPath();
  ctx.moveTo(4, midY);
  ctx.lineTo(w - 10, midY);
  ctx.stroke();

  hctx.strokeStyle = '#ececec';
  hctx.lineWidth = isBetel ? 5 : 6;
  hctx.beginPath();
  hctx.moveTo(4, midY);
  hctx.lineTo(w - 10, midY);
  hctx.stroke();

  const pairs = isBetel ? 42 : 54;
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.4) / pairs;
    const bx = 24 + t * (w - 36);
    const env = Math.sin(Math.pow(t, 0.68) * Math.PI);
    const maxBlade = h * (isBetel ? 0.44 : 0.48);
    const bladeLen = Math.max(12, env * maxBlade * (0.9 + rand() * 0.16));

    for (const side of [-1, 1]) {
      const sweep = (isBetel ? 22 : 18) + t * 34 + (rand() - 0.5) * 6;
      const tipX = Math.min(w - 2, bx + sweep);
      const tipY = midY + side * bladeLen;

      if (dried) {
        const driedCols = ['#d49422', '#e2a62e', '#bc7b18', '#c8881e', '#a36412'];
        ctx.fillStyle = driedCols[Math.floor(rand() * driedCols.length)];
      } else {
        const greenCols = isBetel
          ? ['#164414', '#1e541a', '#286821', '#123810', '#317627']
          : ['#1b4715', '#23571b', '#2c6821', '#163c11', '#357426'];
        ctx.fillStyle = greenCols[Math.floor(rand() * greenCols.length)];
      }

      const baseW = isBetel ? 4.2 : 3.8;
      ctx.beginPath();
      ctx.moveTo(bx - baseW * 0.55, midY);
      ctx.quadraticCurveTo(bx + sweep * 0.42, midY + side * bladeLen * 0.58, tipX, tipY);
      ctx.quadraticCurveTo(bx + sweep * 0.28 + baseW, midY + side * bladeLen * 0.44, bx + baseW * 0.65, midY);
      ctx.closePath();
      ctx.fill();

      // Subtle glossy leaflet mid-vein highlight + raised normal ridge
      ctx.strokeStyle = dried ? 'rgba(248,214,120,0.28)' : 'rgba(130,196,95,0.24)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(bx, midY);
      ctx.quadraticCurveTo(bx + sweep * 0.38, midY + side * bladeLen * 0.52, tipX, tipY);
      ctx.stroke();

      hctx.strokeStyle = '#d4d4d4';
      hctx.lineWidth = 1.6;
      hctx.beginPath();
      hctx.moveTo(bx, midY);
      hctx.quadraticCurveTo(bx + sweep * 0.38, midY + side * bladeLen * 0.52, tipX, tipY);
      hctx.stroke();
    }
  }

  const nCan = heightCanvasToNormalCanvas(hCan, 1.9, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
  };
}

export function createBananaLeafTexture() {
  const w = 512;
  const h = 192;
  const rand = seededRandom(773);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const hCan = makeCanvas(w, h);
  const hctx = hCan.getContext('2d');
  const rCan = makeCanvas(w, h);
  const rctx = rCan.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  hctx.fillStyle = '#787878';
  hctx.fillRect(0, 0, w, h);
  // Waxy smooth banana leaf surface (~0.36-0.52 roughness) with slightly more matte ribs
  rctx.fillStyle = '#6c6c6c';
  rctx.fillRect(0, 0, w, h);

  const midY = h * 0.5;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#2c5818');
  grad.addColorStop(0.5, '#427624');
  grad.addColorStop(1, '#2a5016');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(14, midY);
  ctx.bezierCurveTo(w * 0.18, 12, w * 0.74, 10, w - 10, midY);
  ctx.bezierCurveTo(w * 0.74, h - 10, w * 0.18, h - 12, 14, midY);
  ctx.closePath();
  ctx.fill();

  // Crisp parallel tropical leaf ribs (albedo + raised height ribs + matte rib roughness)
  ctx.strokeStyle = 'rgba(20, 44, 10, 0.34)';
  ctx.lineWidth = 1.6;
  hctx.strokeStyle = '#bcbcbc';
  hctx.lineWidth = 2.2;
  rctx.strokeStyle = '#9a9a9a';
  rctx.lineWidth = 2.0;
  for (let x = 36; x < w - 26; x += 10) {
    for (const target of [ctx, hctx, rctx]) {
      target.beginPath();
      target.moveTo(x, midY);
      target.lineTo(x + 14, 14);
      target.moveTo(x, midY);
      target.lineTo(x + 14, h - 14);
      target.stroke();
    }
  }

  // Authentic tropical wind-torn splits
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 8; i++) {
    const sx = 86 + rand() * (w - 150);
    const side = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, side < 0 ? 0 : h);
    ctx.lineTo(sx - 5, midY + side * (16 + rand() * 24));
    ctx.lineTo(sx + 4, side < 0 ? 0 : h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Prominent pale yellow-green central midrib
  ctx.strokeStyle = '#6b9838';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(2, midY);
  ctx.lineTo(w - 14, midY);
  ctx.stroke();

  hctx.strokeStyle = '#f2f2f2';
  hctx.lineWidth = 7.0;
  hctx.beginPath();
  hctx.moveTo(2, midY);
  hctx.lineTo(w - 14, midY);
  hctx.stroke();

  const nCan = heightCanvasToNormalCanvas(hCan, 2.2, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
    roughnessMap: toTexture(rCan, { clamp: true, srgb: false }),
  };
}

export function createCropLeafTexture(kind = 'greens') {
  const s = 128;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  const schemes = {
    greens: { fill: '#245219', tip: '#3e7328', vein: '#60923e' },
    lal_shak: { fill: '#731828', tip: '#9e283b', vein: '#be4658' },
    vine: { fill: '#224e18', tip: '#3d7226', vein: '#568c36' },
    grass: { fill: '#4b6824', tip: '#6e8c34', vein: '#354b18' },
  };
  const sc = schemes[kind] || schemes.greens;

  if (kind === 'grass') {
    const rand = seededRandom(419);
    for (let i = 0; i < 28; i++) {
      const bx = 8 + (i / 27) * 112 + (rand() - 0.5) * 5;
      const topX = bx + (rand() - 0.5) * 20;
      const topY = 58 + rand() * 44;
      const g = ctx.createLinearGradient(0, s, 0, topY);
      g.addColorStop(0, '#2e4615');
      g.addColorStop(0.55, sc.fill);
      g.addColorStop(1, sc.tip);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 3.2, s);
      ctx.quadraticCurveTo((bx + topX) * 0.5, (s + topY) * 0.5, topX, topY);
      ctx.quadraticCurveTo((bx + topX) * 0.5 + 2.4, (s + topY) * 0.5, bx + 3.2, s);
      ctx.closePath();
      ctx.fill();
    }
    return { map: toTexture(c, { clamp: true, srgb: true }), normalMap: null };
  }

  const hCan = makeCanvas(s, s);
  const hctx = hCan.getContext('2d');
  hctx.fillStyle = '#747474';
  hctx.fillRect(0, 0, s, s);

  const g = ctx.createLinearGradient(0, s, 0, 8);
  g.addColorStop(0, sc.fill);
  g.addColorStop(1, sc.tip);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s - 8);
  if (kind === 'vine') {
    ctx.bezierCurveTo(8, s * 0.86, 6, s * 0.30, s * 0.5, 10);
    ctx.bezierCurveTo(s - 6, s * 0.30, s - 8, s * 0.86, s * 0.5, s - 8);
  } else {
    ctx.bezierCurveTo(16, s * 0.72, 14, s * 0.25, s * 0.5, 10);
    ctx.bezierCurveTo(s - 14, s * 0.25, s - 16, s * 0.72, s * 0.5, s - 8);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = sc.vein;
  ctx.lineWidth = 2.4;
  hctx.strokeStyle = '#e4e4e4';
  hctx.lineWidth = 3.2;
  for (const target of [ctx, hctx]) {
    target.beginPath();
    target.moveTo(s * 0.5, s - 4);
    target.lineTo(s * 0.5, 22);
    target.stroke();
  }

  ctx.lineWidth = 1.4;
  hctx.lineWidth = 2.0;
  hctx.strokeStyle = '#bdbdbd';
  for (let v = 0; v < 4; v++) {
    const yy = s * (0.72 - v * 0.14);
    for (const target of [ctx, hctx]) {
      target.beginPath();
      target.moveTo(s * 0.5, yy);
      target.lineTo(s * 0.24, yy - 14);
      target.moveTo(s * 0.5, yy);
      target.lineTo(s * 0.76, yy - 14);
      target.stroke();
    }
  }
  const nCan = heightCanvasToNormalCanvas(hCan, 1.8, false);
  return {
    map: toTexture(c, { clamp: true, srgb: true }),
    normalMap: toTexture(nCan, { clamp: true, srgb: false }),
  };
}

