#!/usr/bin/env python3
"""
Packs real NSA product catalog photographs from reference-photos/catalog-products/
into a single compressed WebP sprite atlas (src/assets/catalog-atlas.webp) and UV
metadata map (src/assets/catalog-atlas.json) for Three.js.
"""
import json
import os
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "reference-photos" / "catalog-products"
OUT_DIR = ROOT / "src" / "assets"
OUT_WEBP = OUT_DIR / "catalog-atlas.webp"
OUT_JSON = OUT_DIR / "catalog-atlas.json"

# Map logical product keys -> source image filename in reference-photos/catalog-products/
PRODUCT_MAP = [
    ("fullcare", "image1.png"),
    ("zifday", "image2.png"),
    ("monimix", "image3.png"),
    ("zinc", "image4.png"),
    ("forbon", "image5.png"),
    ("orsaline", "image6.png"),
    ("vermicid", "image7.png"),
    ("bolt", "image8.png"),
    ("tasteme", "image9.png"),
    ("joyaGreen", "image10.png"),
    ("senora", "image11.png"),
    ("femicon", "image12.png"),
    ("joyaBeltAlt", "image13.png"),
    ("kechoPack", "image14.png"),
    ("pheroTrap", "image15.png"),
    ("yellowTrap", "image16.png"),
    ("whiteTrap", "image17.png"),
    ("seedRedLady", "image18.png"),
    ("seedLalChili", "image19.jpg"),
    ("seedLalBrinjal", "image20.png"),
    ("seedAciPumpkin", "image21.png"),
    ("seedLalPumpkin", "image22.png"),
    ("seedBorboti", "image23.png"),
    ("seedLalCucumber", "image24.png"),
    ("seedWaxGourd", "image25.png"),
    ("seedDiana", "image26.png"),
    ("seedAciLau", "image27.png"),
    ("joyaBlue", "image28.png"),
    ("lifebuoySoap", "image29.jpg"),
    ("lifebuoyPump", "image30.png"),
    ("satoTap", "image31.jpg"),
    ("lifebuoyRefill", "image32.png"),
    ("aquatabs", "image33.jpeg"),
    ("filterFunnel", "image34.png"),
]

# Optional manual fractional crop boxes (x0, y0, x1, y1) for catalog photos
# that include promotional margins or studio surroundings around the actual pack.
MANUAL_CROPS = {
    "monimix": (0.01, 0.01, 0.62, 0.66),        # Clean yellow MoniMix box front
    "zinc": (0.04, 0.02, 0.61, 0.78),           # Clean purple/white SMC Zinc box
    "vermicid": (0.10, 0.24, 0.90, 0.94),       # Clean Vermicid carton without blue header
    "pheroTrap": (0.15, 0.26, 0.85, 0.71),      # Exact Cue-Phero pouch
    "yellowTrap": (0.26, 0.07, 0.74, 0.93),     # Exact yellow sticky trap card
    "whiteTrap": (0.08, 0.05, 0.59, 0.82),      # Exact white sticky trap card
    "seedRedLady": (0.37, 0.14, 0.95, 0.92),    # Exact Known-You Red Lady papaya seed pouch
    "seedLalBrinjal": (0.36, 0.14, 0.93, 0.92), # Exact Lal Teer Purple King seed pouch
    "seedBorboti": (0.16, 0.02, 0.84, 0.98),    # Exact ACI Borboti seed pouch
    "seedWaxGourd": (0.03, 0.03, 0.97, 0.97),   # Exact ACI Super Queen pouch
    "lifebuoySoap": (0.12, 0.16, 0.88, 0.84),   # Trim fake checkerboard margin around Lifebuoy carton
    "aquatabs": (0.14, 0.64, 0.54, 0.94),       # Crisp Aquatabs box face
}

COLS = 6
ROWS = 6
CELL = 170  # 6 * 170 = 1020 -> 1024x1024 atlas with clean padding
PAD = 6
INNER = CELL - PAD * 2
ATLAS_SIZE = 1024


def trim_uniform_margin(rgba: Image.Image) -> Image.Image:
    """Conservatively trim transparent or uniform solid outer margins."""
    w, h = rgba.size
    # 1. Trim transparent alpha border first
    alpha_bbox = rgba.getbbox()
    if alpha_bbox and alpha_bbox != (0, 0, w, h):
        rgba = rgba.crop(alpha_bbox)
        w, h = rgba.size

    # 2. Check if all 4 corners share near-white or near-black solid background
    px = rgba.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    all_opaque = all(c[3] > 240 for c in corners)
    if not all_opaque:
        return rgba

    is_white_bg = all(c[0] > 242 and c[1] > 242 and c[2] > 242 for c in corners)
    is_black_bg = all(c[0] < 14 and c[1] < 14 and c[2] < 14 for c in corners)
    if not (is_white_bg or is_black_bg):
        return rgba

    def is_bg(p):
        if p[3] < 20:
            return True
        if is_white_bg:
            return p[0] > 240 and p[1] > 240 and p[2] > 240
        return p[0] < 16 and p[1] < 16 and p[2] < 16

    # Scan inward from each edge while > 94% of pixels on the row/col are background
    top, bottom, left, right = 0, h - 1, 0, w - 1
    while top < bottom and sum(is_bg(px[x, top]) for x in range(w)) > w * 0.94:
        top += 1
    while bottom > top and sum(is_bg(px[x, bottom]) for x in range(w)) > w * 0.94:
        bottom -= 1
    while left < right and sum(is_bg(px[left, y]) for y in range(top, bottom + 1)) > (bottom - top + 1) * 0.94:
        left += 1
    while right > left and sum(is_bg(px[right, y]) for y in range(top, bottom + 1)) > (bottom - top + 1) * 0.94:
        right -= 1

    # Guard against over-cropping bright cartons (keep at least 55% of original dimensions)
    if (right - left + 1) < w * 0.45 or (bottom - top + 1) < h * 0.45:
        return rgba
    return rgba.crop((left, top, right + 1, bottom + 1))


def compute_dominant_side_hex(rgb_img: Image.Image) -> str:
    """Compute a pleasant muted dominant edge/cardboard color for box sides."""
    small = rgb_img.resize((16, 16), Image.Resampling.BILINEAR)
    pixels = list(small.get_flattened_data()) if hasattr(small, "get_flattened_data") else list(small.getdata())
    # Weight saturated/non-pure-white pixels slightly higher so colored cartons get matching sides
    r_sum = g_sum = b_sum = w_sum = 0.0
    for r, g, b in pixels:
        sat = max(r, g, b) - min(r, g, b)
        wt = 1.0 + (sat / 255.0) * 2.5
        r_sum += r * wt
        g_sum += g * wt
        b_sum += b * wt
        w_sum += wt
    r = int(round(r_sum / w_sum))
    g = int(round(g_sum / w_sum))
    b = int(round(b_sum / w_sum))
    return f"#{r:02x}{g:02x}{b:02x}"


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    atlas = Image.new("RGB", (ATLAS_SIZE, ATLAS_SIZE), (242, 240, 235))
    meta = {"atlasWidth": ATLAS_SIZE, "atlasHeight": ATLAS_SIZE, "items": {}}

    for idx, (key, filename) in enumerate(PRODUCT_MAP):
        src_path = SRC_DIR / filename
        if not src_path.exists():
            print(f"[WARN] Missing {src_path}")
            continue

        col = idx % COLS
        row = idx // COLS
        cx = col * CELL + 2
        cy = row * CELL + 2

        raw = Image.open(src_path).convert("RGBA")
        if key in MANUAL_CROPS:
            fx0, fy0, fx1, fy1 = MANUAL_CROPS[key]
            rw, rh = raw.size
            raw = raw.crop((int(rw * fx0), int(rh * fy0), int(rw * fx1), int(rh * fy1)))
        trimmed = trim_uniform_margin(raw)

        # Composite onto a clean warm-white card background so transparent PNGs stay crisp
        bg_card = Image.new("RGBA", trimmed.size, (245, 244, 240, 255))
        comp = Image.alpha_composite(bg_card, trimmed).convert("RGB")
        # Gentle micro-contrast & sharpness boost so tiny 1:20 boxes stay legible
        comp = ImageEnhance.Contrast(comp).enhance(1.06)
        comp = ImageEnhance.Sharpness(comp).enhance(1.18)

        # Stretch slightly to fill INNER cleanly while recording real aspect ratio
        # (Boxes map UV 0..1 across their exact aspect-matched face, so filling INNER maximizes texels!)
        aspect = round(trimmed.width / max(1, trimmed.height), 3)
        tile = comp.resize((INNER, INNER), Image.Resampling.LANCZOS)

        # Edge-bleed padding (prevents mipmap bleeding between adjacent tiles!)
        tile_padded = ImageOps.expand(tile, border=PAD, fill=None)
        # Replicate edge pixels cleanly into the PAD border
        padded = Image.new("RGB", (CELL, CELL))
        padded.paste(tile, (PAD, PAD))
        top_strip = tile.crop((0, 0, INNER, 1)).resize((INNER, PAD))
        bot_strip = tile.crop((0, INNER - 1, INNER, INNER)).resize((INNER, PAD))
        padded.paste(top_strip, (PAD, 0))
        padded.paste(bot_strip, (PAD, PAD + INNER))
        left_strip = padded.crop((PAD, 0, PAD + 1, CELL)).resize((PAD, CELL))
        right_strip = padded.crop((PAD + INNER - 1, 0, PAD + INNER, CELL)).resize((PAD, CELL))
        padded.paste(left_strip, (0, 0))
        padded.paste(right_strip, (PAD + INNER, 0))

        atlas.paste(padded, (cx, cy))

        # Three.js Canvas/WebGL UVs have v=0 at BOTTOM and v=1 at TOP (with flipY=true default)
        u0 = (cx + PAD) / ATLAS_SIZE
        u1 = (cx + PAD + INNER) / ATLAS_SIZE
        v1 = 1.0 - (cy + PAD) / ATLAS_SIZE
        v0 = 1.0 - (cy + PAD + INNER) / ATLAS_SIZE

        meta["items"][key] = {
            "source": filename,
            "u0": round(u0, 6),
            "v0": round(v0, 6),
            "u1": round(u1, 6),
            "v1": round(v1, 6),
            "aspect": aspect,
            "sideColor": compute_dominant_side_hex(comp),
        }

    atlas.save(OUT_WEBP, "WEBP", quality=84, method=6)
    OUT_JSON.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    kb = OUT_WEBP.stat().st_size / 1024
    print(f"Built {OUT_WEBP.name} ({kb:.1f} KB) + {OUT_JSON.name} ({len(meta['items'])} products)")


if __name__ == "__main__":
    main()
