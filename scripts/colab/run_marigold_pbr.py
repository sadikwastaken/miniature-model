#!/usr/bin/env python3
"""
Photo-to-PBR Material Extractor on Colab GPU using ETH Zurich Marigold v1.1 (diffusers).
Decomposes any reference photo crop (rusted tin, clay mud, bamboo chatai, brick, straw)
into seamless/ready PBR maps: Albedo, Roughness, Metallic, ORM (R=1,G=Rough,B=Metal), and Normal!

Usage:
  python3 run_marigold_pbr.py --input /content/diorama_work/inputs/tin_crop.jpg --name rusted_tin
"""
import argparse
import os
import numpy as np
from PIL import Image
import torch
from diffusers import MarigoldIntrinsicsPipeline, MarigoldNormalsPipeline


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Path to input photo/crop")
    parser.add_argument("--name", required=True, help="Output material name prefix")
    parser.add_argument("--outdir", default="/content/diorama_work/pbr_maps")
    parser.add_argument("--steps", type=int, default=4)
    parser.add_argument("--size", type=int, default=1024, help="Output map resolution")
    args = parser.parse_args()

    out_dir = os.path.join(args.outdir, args.name)
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(args.input).convert("RGB")
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32

    print(f"[Marigold] Running IID Appearance (Albedo + Roughness + Metallic) on {args.input}...")
    pipe_iid = MarigoldIntrinsicsPipeline.from_pretrained(
        "prs-eth/marigold-iid-appearance-v1-1",
        variant="fp16" if device == "cuda" else None,
        torch_dtype=dtype,
    ).to(device)
    iid_out = pipe_iid(img, num_inference_steps=args.steps)
    vis_iid = pipe_iid.image_processor.visualize_intrinsics(iid_out.prediction, pipe_iid.target_properties)
    # vis_iid is list[dict[str, PIL.Image]] -> keys: 'albedo', 'roughness', 'metallicity'
    maps = vis_iid[0]
    albedo = maps["albedo"].resize((args.size, args.size), Image.LANCZOS)
    rough = maps["roughness"].convert("L").resize((args.size, args.size), Image.LANCZOS)
    metal = maps["metallicity"].convert("L").resize((args.size, args.size), Image.LANCZOS)

    albedo.save(os.path.join(out_dir, f"{args.name}_albedo.webp"), quality=90)
    rough.save(os.path.join(out_dir, f"{args.name}_roughness.webp"), quality=90)
    metal.save(os.path.join(out_dir, f"{args.name}_metallic.webp"), quality=90)

    # Pack ORM (R=255 AO placeholder, G=Roughness, B=Metallic)
    orm = np.stack([
        np.full((args.size, args.size), 255, dtype=np.uint8),
        np.array(rough, dtype=np.uint8),
        np.array(metal, dtype=np.uint8),
    ], axis=-1)
    Image.fromarray(orm, mode="RGB").save(os.path.join(out_dir, f"{args.name}_orm.webp"), quality=90)

    del pipe_iid
    torch.cuda.empty_cache()

    print(f"[Marigold] Running Surface Normals on {args.input}...")
    pipe_nrm = MarigoldNormalsPipeline.from_pretrained(
        "prs-eth/marigold-normals-v1-1",
        variant="fp16" if device == "cuda" else None,
        torch_dtype=dtype,
    ).to(device)
    nrm_out = pipe_nrm(img, num_inference_steps=args.steps)
    vis_nrm = pipe_nrm.image_processor.visualize_normals(nrm_out.prediction)[0]
    vis_nrm = vis_nrm.resize((args.size, args.size), Image.LANCZOS)
    vis_nrm.save(os.path.join(out_dir, f"{args.name}_normal.webp"), quality=92)

    del pipe_nrm
    torch.cuda.empty_cache()
    print(f"[Marigold] Saved PBR maps to {out_dir}")


if __name__ == "__main__":
    main()
