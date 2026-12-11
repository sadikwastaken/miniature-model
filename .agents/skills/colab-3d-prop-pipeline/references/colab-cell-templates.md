# Battle-Tested Google Colab GPU Cell Templates (Stage-Batched Turbo — A100 / L4)

Use these exact cells with `colab-mcp` (`add_code_cell` / `update_cell` / `run_code_cell`) after
the user connects the tab to **A100 GPU** (preferred) or **L4 GPU**.

---

## Cell 0 — GPU Check (+ Optional Google Drive Persistent Cache)
Run this first! Uncomment the 2 Drive lines if you want **~40s repeat setup** (caches 15 GB HF weights, Blender tarball, RealESRGAN, and compiled `.so` wheels) + **instant Drive export** of `diorama_batch.zip`.
```python
# Optional: Uncomment for persistent Drive cache (~40s repeat setup) & instant export!
# from google.colab import drive
# drive.mount('/content/drive')

!nvidia-smi --query-gpu=name,memory.total,compute_cap,driver_version --format=csv
!nvcc --version | tail -n 2 || true
import sys, torch, os
print("Host Python:", sys.version.split()[0], "| Torch:", torch.__version__, "| CUDA:", torch.cuda.is_available())
print("Drive mounted:", os.path.isdir("/content/drive/MyDrive"))
!df -h /content | tail -n 1
!mkdir -p /content/diorama_work/{inputs,cutouts,raw_glb,baked_glb,pbr_maps,final_glb,renders,scripts}
```

---

## Cell 1 — One-Time Setup (~3 min cold / ~40s with Drive Cache)
Uses live single-GPU CUDA arch detection (`8.0` on A100 / `8.9` on L4) and automatically reuses `/content/drive/MyDrive/diorama_cache` if Drive is mounted.
*(Identical to `scripts/colab/setup_pipeline.sh` — upload or run directly via `%%bash`.)*

---

## Cell 2 — Upload Approved Synthetic Image(s) + Batch Manifest
Generated locally by:
```powershell
python .agents/skills/colab-3d-prop-pipeline/scripts/encode_synthetic_webp.py `
  --batch-json "<ARTIFACT_DIR>/local_batch.json" `
  --out "<ARTIFACT_DIR>/colab_upload_batch.py"
```
Run the generated cell to write `/content/diorama_work/inputs/<prop>.png` for every approved prop AND `/content/diorama_work/batch_manifest.json`.

---

## Cell 3 — Upload & Run Stage-Batched Turbo Runner (`scripts/colab/run_prop_pipeline.py`)
Uploads `run_prop_pipeline.py` to `/content/diorama_work/scripts/run_prop_pipeline.py` and runs all 5 passes with single-load batching:
```python
%%bash
set -euo pipefail
source /content/hy3d_venv/bin/activate
source /content/diorama_work/env.sh

# Batch mode (recommended — loads BiRefNet, Shape, Paint, and Blender ONLY ONCE each!):
python /content/diorama_work/scripts/run_prop_pipeline.py \
  --batch /content/diorama_work/batch_manifest.json \
  --resume
```

Single-prop turbo invocation (if running just 1 prop):
```python
%%bash
set -euo pipefail
source /content/hy3d_venv/bin/activate
source /content/diorama_work/env.sh

python /content/diorama_work/scripts/run_prop_pipeline.py \
  --input /content/diorama_work/inputs/ngo_woman_hero.png \
  --name ngo_woman_hero --height 0.28 --tris 14000 --views 6 --shape-steps 30 --paint-tex-size 1024
```

---

## Cell 4 — Fast Visual QC + 1-Click ZIP Download (Zero Chunk Spam!)
**Step 4A (1-Click Browser Download — ~2 seconds for ALL GLBs + Previews!):**
```python
from google.colab import files
import os
z = "/content/diorama_work/diorama_batch.zip"
print("ZIP size:", round(os.path.getsize(z) / 1024, 1), "KB")
files.download(z)
```

**Step 4B (Tiny Chunked Preview for Chicky's Visual QC — only ~2–3 chunks for the whole batch!):**
```python
import base64, io, math, textwrap
from PIL import Image

im = Image.open("/content/diorama_work/renders/batch_qc_grid.jpg").convert("RGB")
buf = io.BytesIO()
im.save(buf, format="WEBP", quality=84, method=6)
qc_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
CHUNK = 60000
print("qc_chunks:", math.ceil(len(qc_b64) / CHUNK), "len:", len(qc_b64))
```
Then print each chunk (`<=60,000` chars wrapped at 160 chars/line) and stitch locally with `scripts/stitch_colab_chunks.py --mode image`.
*(If Drive was mounted, `diorama_batch.zip` and all `final_glb/*.glb` are ALSO already copied to `/content/drive/MyDrive/diorama_exports/`!)*
