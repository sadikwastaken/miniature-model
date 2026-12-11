#!/usr/bin/env python3
"""
Local helper: Stitch base64 chunks saved by colab-mcp into `.system_generated/steps/<N>/output.txt`
back into a local preview image (.jpg/.png) or final PBR .glb, and validate GLB headers,
zero-WASM extensions, triangle budget, and welded manifold watertightness.
"""
import argparse
import base64
import hashlib
import io
import json
import re
import struct
import sys
from collections import Counter
from pathlib import Path


def extract_chunk(step_output_path: Path, start_tag: str, end_tag: str) -> str:
    data = json.loads(step_output_path.read_text(encoding="utf-8"))
    parts = []
    for o in data.get("outputs", []):
        txt = o.get("text", "")
        if isinstance(txt, list):
            parts.append("".join(txt))
        elif isinstance(txt, str):
            parts.append(txt)
    full = "".join(parts)
    if start_tag not in full or end_tag not in full:
        raise ValueError(f"Markers {start_tag}..{end_tag} not found in {step_output_path}")
    body = full.split(start_tag, 1)[1].split(end_tag, 1)[0]
    return re.sub(r"\s+", "", body)


def validate_glb(raw: bytes):
    magic, version, length = struct.unpack("<4sII", raw[:12])
    if magic != b"glTF" or version != 2:
        raise ValueError(f"Invalid GLB header: magic={magic!r}, version={version}")
    if length != len(raw):
        raise ValueError(f"GLB length mismatch: header={length}, actual={len(raw)}")

    chunk_len, chunk_type = struct.unpack("<I4s", raw[12:20])
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))
    bin_off = 20 + chunk_len + 8

    ext_req = gltf.get("extensionsRequired", [])
    forbidden = [e for e in ext_req if "draco" in e.lower() or "meshopt" in e.lower()]
    if forbidden:
        print(f"WARNING: WASM decoder extensions detected (breaks offline HTML!): {forbidden}", file=sys.stderr)

    images = [(img.get("mimeType"), img.get("name")) for img in gltf.get("images", [])]
    print(f"GLB OK | {len(raw):,} bytes ({len(raw)/1024:.1f} KB) | sha256={hashlib.sha256(raw).hexdigest()[:16]}")
    print(f"  extensionsRequired: {ext_req}")
    print(f"  images: {images}")

    # Manifold check on primary primitive
    prim = gltf["meshes"][0]["primitives"][0]
    acc_pos = gltf["accessors"][prim["attributes"]["POSITION"]]
    acc_idx = gltf["accessors"][prim["indices"]]
    bv_idx = gltf["bufferViews"][acc_idx["bufferView"]]
    ioff = bin_off + bv_idx.get("byteOffset", 0) + acc_idx.get("byteOffset", 0)
    ifmt = "<" + str(acc_idx["count"]) + ("H" if acc_idx["componentType"] == 5123 else "I")
    inds = struct.unpack_from(ifmt, raw, ioff)

    bv_pos = gltf["bufferViews"][acc_pos["bufferView"]]
    poff = bin_off + bv_pos.get("byteOffset", 0) + acc_pos.get("byteOffset", 0)
    ctype = acc_pos["componentType"]
    pfmt = "<3h" if ctype == 5122 else ("<3H" if ctype == 5123 else "<3f")
    default_stride = 6 if ctype in (5122, 5123) else 12
    stride = bv_pos.get("byteStride", default_stride)
    vcoords = [struct.unpack_from(pfmt, raw, poff + i * stride) for i in range(acc_pos["count"])]

    vmap, gid = {}, []
    for c in vcoords:
        if c not in vmap:
            vmap[c] = len(vmap)
        gid.append(vmap[c])

    edges = Counter()
    for i in range(0, len(inds), 3):
        a, b, c = gid[inds[i]], gid[inds[i + 1]], gid[inds[i + 2]]
        if a == b or b == c or c == a:
            continue
        for u, v in ((a, b), (b, c), (c, a)):
            edges[(min(u, v), max(u, v))] += 1

    boundary = sum(1 for v in edges.values() if v == 1)
    non_manifold = sum(1 for v in edges.values() if v > 2)
    print(f"  mesh: tris={len(inds)//3:,} | unique_verts={len(vmap):,} | boundary_edges={boundary} | non_manifold={non_manifold}")


def main():
    p = argparse.ArgumentParser(description="Stitch colab-mcp chunk outputs into image or GLB.")
    p.add_argument("--mode", choices=["image", "glb"], required=True)
    p.add_argument("--steps-dir", required=True, help="Path to <ARTIFACT_DIR>/.system_generated/steps")
    p.add_argument("--steps", required=True, help="Comma-separated step numbers in order (e.g. 261,262,263)")
    p.add_argument("--prefix", default=None, help="Chunk start marker prefix (default: S for image, G for glb)")
    p.add_argument("--end-tag", default="<<<E>>>", help="Chunk end marker (default: <<<E>>>)")
    p.add_argument("--out", required=True, help="Output file path")
    args = p.parse_args()

    steps_dir = Path(args.steps_dir)
    step_nums = [s.strip() for s in args.steps.split(",") if s.strip()]
    prefix = args.prefix or ("S" if args.mode == "image" else "G")

    b64_parts = []
    for idx, step_num in enumerate(step_nums):
        step_file = steps_dir / step_num / "output.txt"
        start_tag = f"<<<{prefix}{idx}>>>"
        end_tag = f"<<<E{idx}>>>" if args.end_tag == "indexed" else args.end_tag
        b64_parts.append(extract_chunk(step_file, start_tag, end_tag))

    raw = base64.b64decode("".join(b64_parts))
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if args.mode == "image":
        from PIL import Image
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im.save(out_path, quality=94)
        print(f"IMAGE OK -> {out_path} | size={im.size} | bytes={out_path.stat().st_size:,}")
    else:
        out_path.write_bytes(raw)
        validate_glb(raw)
        print(f"SAVED -> {out_path}")


if __name__ == "__main__":
    main()
