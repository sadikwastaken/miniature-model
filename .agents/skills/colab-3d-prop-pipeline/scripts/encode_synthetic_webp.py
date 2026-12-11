#!/usr/bin/env python3
"""
Local helper: Encode 1 or MANY approved synthetic studio images into a compact 512x512 WebP
base64 Python snippet ready to run in a single Google Colab cell (optionally writing a
Stage-Batched Turbo `batch_manifest.json` right inside Colab!).

Safety guardrail: Refuses ANY path inside `reference-photos/` so user reference photos
are NEVER accidentally uploaded to Colab.
"""
import argparse
import base64
import io
import json
import sys
import textwrap
from pathlib import Path
from PIL import Image


def check_and_encode(img_path: str, size: int, quality: int) -> tuple[str, int]:
    inp = Path(img_path).resolve()
    norm = str(inp).replace("\\", "/").lower()
    if "/reference-photos/" in norm or norm.endswith("/reference-photos"):
        print(f"BLOCKED: NEVER upload files from reference-photos/ to Colab! ({inp})", file=sys.stderr)
        sys.exit(2)
    if not inp.is_file():
        print(f"ERROR: Input image not found: {inp}", file=sys.stderr)
        sys.exit(1)

    im = Image.open(inp).convert("RGB")
    if im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=quality, method=6)
    raw = buf.getvalue()
    return base64.b64encode(raw).decode("ascii"), len(raw)


def main():
    p = argparse.ArgumentParser(description="Encode 1 or a batch of synthetic studio images for Colab transfer.")
    p.add_argument("--input", help="Single-prop mode: path to newly generated synthetic studio image")
    p.add_argument("--name", help="Single-prop mode: snake_case prop name (e.g. deshi_cow)")
    p.add_argument("--batch-json", help="Batch mode: local JSON with `props`: [{name, local_input, height, tris, views, tex_size}]")
    p.add_argument("--size", type=int, default=512, help="Square resize dimension (default: 512)")
    p.add_argument("--quality", type=int, default=85, help="WebP quality (default: 85)")
    p.add_argument("--out", required=True, help="Output .py snippet file path")
    args = p.parse_args()

    if args.batch_json:
        cfg = json.loads(Path(args.batch_json).read_text(encoding="utf-8"))
        remote_props = []
        py_lines = [
            "import base64, io, json, os",
            "from PIL import Image",
            "os.makedirs('/content/diorama_work/inputs', exist_ok=True)",
            "IMAGES = {",
        ]
        total_raw = 0
        for prop in cfg["props"]:
            b64, raw_len = check_and_encode(prop["local_input"], args.size, args.quality)
            total_raw += raw_len
            name = prop["name"]
            py_lines.append(f"    {name!r}: ''.join([")
            for ln in textwrap.wrap(b64, 240):
                py_lines.append(f'        "{ln}",')
            py_lines.append("    ]),")
            remote_entry = {k: v for k, v in prop.items() if k != "local_input"}
            remote_entry["input"] = f"/content/diorama_work/inputs/{name}.png"
            remote_props.append(remote_entry)
        py_lines.append("}")
        remote_manifest = {k: v for k, v in cfg.items() if k != "props"}
        remote_manifest["props"] = remote_props
        py_lines.extend([
            "for name, b64 in IMAGES.items():",
            "    im = Image.open(io.BytesIO(base64.b64decode(b64))).convert('RGB')",
            "    out = f'/content/diorama_work/inputs/{name}.png'",
            "    im.save(out)",
            "    print('Saved synthetic studio image:', out, 'size:', im.size)",
            f"manifest = {json.dumps(remote_manifest, indent=2)}",
            "with open('/content/diorama_work/batch_manifest.json', 'w', encoding='utf-8') as f:",
            "    json.dump(manifest, f, indent=2)",
            "print('Wrote /content/diorama_work/batch_manifest.json for', len(manifest['props']), 'props!')",
        ])
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text("\n".join(py_lines) + "\n", encoding="utf-8")
        print(f"OK (BATCH {len(remote_props)} props) -> {out_path} | total_webp={total_raw} bytes | lines={len(py_lines)}")
        return

    if not args.input or not args.name:
        p.error("Provide either --batch-json OR both --input and --name.")

    b64, raw_len = check_and_encode(args.input, args.size, args.quality)
    remote_path = f"/content/diorama_work/inputs/{args.name}.png"
    py_lines = [
        "import base64, io, os",
        "from PIL import Image",
        "os.makedirs('/content/diorama_work/inputs', exist_ok=True)",
        "b64 = ''.join([",
    ]
    for ln in textwrap.wrap(b64, 240):
        py_lines.append(f'    "{ln}",')
    py_lines.extend([
        "])",
        "im = Image.open(io.BytesIO(base64.b64decode(b64))).convert('RGB')",
        f"out = {remote_path!r}",
        "im.save(out)",
        "print('Saved synthetic studio image:', out, 'size:', im.size)",
    ])
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(py_lines) + "\n", encoding="utf-8")
    print(f"OK -> {out_path} | webp={raw_len} bytes | b64={len(b64)} chars | snippet_lines={len(py_lines)}")


if __name__ == "__main__":
    main()
