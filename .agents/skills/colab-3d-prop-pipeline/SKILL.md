---
name: colab-3d-prop-pipeline
description: >-
  Generates hyper-realistic 360-degree PBR 3D miniature prop .glb assets on Google Colab GPU
  (L4/A100) from locally synthesized studio concept images using BiRefNet, Tencent Hunyuan3D-2.1
  (Shape + PBR Paint), Headless Blender 4.5 LTS (on Colab, not local PC), and zero-WASM
  gltf-transform WebP + KHR_mesh_quantization, then wires them into the Three.js diorama showcase
  and verifies offline single-file HTML and 3D-print readiness. Use whenever the user asks to create,
  convert, upgrade, or batch-generate 3D props/characters/assets via Google Colab for this project.
---

# Colab GPU 3D Prop Pipeline (Stage-Batched Turbo Mode)

End-to-end battle-tested workflow for turning local visual reference studies into lightweight,
3D-printable, offline-HTML-compatible PBR `.glb` props using **Google Colab A100/L4 GPU**
(all heavy AI models and **Headless Blender 4.5 LTS** run 100% on the Colab VM — zero local Blender needed).

> **Turbo Speed Profile:** Stage-batched execution (`--batch`), `shape_steps=30`, `paint_tex_size=1024`,
> `save_glb=False` (direct OBJ import in Blender), single-launch Blender cleanup + fast denoised Cycles AgX
> (`20 spp @ 384px`), live single-arch CUDA compilation, optional Google Drive persistent cache (`~40s` repeat setup),
> and 1-click `diorama_batch.zip` export (**~1.1 min/prop on A100**, **~1.8 min/prop on L4** in 5–8 prop batches!).

## Non-Negotiable Rules

1. **STRICT SYNTHETIC-ONLY RULE (NEVER VIOLATE):**
   - `reference-photos/` and `reference-photos/catalog-products/` are **strictly for local agent inspection via `read_file` only**.
   - **NEVER** upload, pass, encode, or transmit any file from `reference-photos/` to Google Colab, Hugging Face, or external 3D pipelines.
   - Always generate brand-new synthetic studio images first via `image-generator` (pure `#FFFFFF` seamless backdrop, even diffused studio lighting, clean 3/4 view, compact geometry, ~15% margin), inspect locally, and get user approval before sending ONLY those synthetic images to Colab.
2. **Offline Single-File HTML Compatibility:**
   - Final `.glb` files MUST use embedded **WebP textures** (`EXT_texture_webp`) + **`KHR_mesh_quantization`** with **ZERO Draco or Meshopt WASM decoders**.
3. **Scale Convention:**
   - `1.0` Three.js scene unit = `1.0 ft` = `304.8 mm` (`MM_PER_UNIT` in `src/core/printExporter.js`).
   - Right / Left dioramas are ~`1:20` scale; Middle Ideal Home is ~`1:40` scale.
   - Measure the existing procedural prop height before running Blender normalization so the GLB matches 1:1.

---

## Step-by-Step Workflow (Turbo Batch Preferred!)

### 1. Local Visual Study & Parallel Synthetic Concept Generation (Zero GPU Wait!)
1. Inspect relevant local references in `reference-photos/` (local eyes only!) and measure target heights in `src/builders/` or `src/models/`.
2. **Generate 4–8 synthetic concepts in parallel BEFORE connecting Colab GPU** via `image-generator` (pure text brief, `#FFFFFF` seamless backdrop, even softbox lighting, clean 3/4 view, ~15% empty margin, compact solid limbs/handles).
3. Inspect every generated image via `read_file`, show them to the user, and wait for approval.

### 2. Connect Google Colab GPU via `colab-mcp`
1. Call `colab-mcp` tool `open_colab_browser_connection`.
2. **Do NOT run any cell yet** — ask the user to switch **that exact connected Colab tab** to **A100 GPU** (preferred, 40 GB VRAM — ~2.5× faster!) or **L4 GPU** (23 GB VRAM) via **Runtime → Change runtime type → Save → Connect**.
3. *(Optional speed boost for repeat sessions)* Ask if the user wants to mount Google Drive (`drive.mount('/content/drive')`) so `setup_pipeline.sh` caches HF weights, Blender tarball, RealESRGAN, and compiled `.so` wheels in `/content/drive/MyDrive/diorama_cache` (cuts future setups from ~3.5 min → ~40s!) and auto-syncs `diorama_batch.zip` to Drive!

### 3. One-Time Colab Environment Setup (~3 min cold / ~40 sec with Drive cache)
Run **Cell 0** (GPU check) and **Cell 1** (or `scripts/colab/setup_pipeline.sh`) from [colab-cell-templates.md](./references/colab-cell-templates.md):
- **Headless Blender 4.5 LTS** (`/usr/local/bin/blender`) + **`@gltf-transform/cli`**
- Isolated `uv` Python 3.11 venv (`/content/hy3d_venv`) with PyTorch `cu130` matching `nvcc 13.0`
- **Live single-GPU CUDA arch detection** (`8.0` for A100 or `8.9` for L4 — halves compile time!)
- **4 required compatibility patches** (applied automatically):
  1. `basicsr/data/degradations.py`: `functional_tensor` → `functional`
  2. `hy3dpaint/utils/simplify_mesh_utils.py`: `simplify_quadric_decimation(face_count=target_count)`
  3. `hy3dpaint/DifferentiableRenderer/mesh_utils.py`: headless `/usr/local/bin/blender --background` fallback
  4. `export MPLBACKEND=Agg` + `HF_HOME` saved in `/content/diorama_work/env.sh`

### 4. Upload Approved Synthetic Image(s) + Manifest to Colab
Run the local encoder helper (refuses ANY path inside `reference-photos/`):
```powershell
# Batch mode (recommended — packs all approved props + batch_manifest.json into 1 cell!)
python .agents/skills/colab-3d-prop-pipeline/scripts/encode_synthetic_webp.py `
  --batch-json "<ARTIFACT_DIR>/local_batch.json" `
  --out "<ARTIFACT_DIR>/colab_upload_batch.py"

# Single-prop mode
python .agents/skills/colab-3d-prop-pipeline/scripts/encode_synthetic_webp.py `
  --input "<APPROVED_SYNTHETIC_IMAGE_PATH>" `
  --name "<prop_snake_name>" `
  --out "<ARTIFACT_DIR>/colab_upload_<prop_snake_name>.py"
```

### 5. Run Stage-Batched Turbo GPU Pipeline (`scripts/colab/run_prop_pipeline.py --batch ... --resume`)
Each heavy model loads **ONLY ONCE** per batch (still isolated in separate subprocesses so L4 23 GB VRAM stays 100% clean!):
1. **Pass 1 (1 BiRefNet load):** Cut out ALL props → free VRAM.
2. **Pass 2 (1 Shape load):** Hunyuan3D-2.1 Shape (`num_inference_steps=30` default) for ALL props → free VRAM.
3. **Pass 3 (1 Paint load):** Hunyuan3D-2.1 Full 360° PBR Paint (`texture_size=1024`, `save_glb=False`, `views=6` hero / `views=4` secondary props) → skips redundant Blender `.obj→.glb` launch!
4. **Pass 4 (1 Headless Blender 4.5 launch):** Direct `wm.obj_import`, manifold weld (`remove_doubles` + non-manifold pinch cleanup + `holes_fill`) **BEFORE** `DECIMATE`, ground at `Z=0`, normalize exact height, wire PBR maps, export WebP GLB, and render fast denoised Cycles CUDA AgX (`20 spp @ 384px`) + **Master Batch QC Contact Sheet** (`batch_qc_grid.jpg`).
5. **Pass 5 (gltf-transform + ZIP):** Resize + WebP Q84 + `KHR_mesh_quantization` (zero WASM!) → pack `/content/diorama_work/diorama_batch.zip` (and auto-copy to `/content/drive/MyDrive/diorama_exports/` if Drive is mounted).

### 6. QC & Pull Final `.glb` Files Back to Local Workspace
- **Fastest (Recommended for batches):**
  1. Chunk-pull ONLY the tiny `batch_qc_grid.jpg` (~2–3 chunks) via `stitch_colab_chunks.py --mode image` so Chicky inspects every prop visually.
  2. Download `/content/diorama_work/diorama_batch.zip` in **1 click** (`google.colab.files.download(...)` or from Google Drive) and unzip straight into `src/assets/`.
- **Headless Fallback (no Drive / single prop):** Use `<=60,000`-char chunks per cell + `stitch_colab_chunks.py --mode glb` (auto-validates glTF header, extensions, triangles, and manifold edges).

### 7. Wire into Three.js Showcase & Verify Builds
1. Import `../assets/<prop-kebab>.glb?url` in `src/core/blenderAssets.js` and add to `Promise.all` via `loadGlbAsset(...)`.
2. Destructure `models` in the target diorama builder (`leftGardening.js`, `middleIdealHome.js`, `rightNgoMeeting.js`) and clone `models?.<propCamel> ? models.<propCamel>.clone(true) : createProceduralFallback(...)`.
   - `src/core/printExporter.js` (`ensureFloat32Attribute`) automatically dequantizes `KHR_mesh_quantization` `Int16` buffers before `304.8 mm` STL scaling.
3. Verify both web and offline single-file builds pass with 0 errors:
   ```powershell
   npm run build; if ($LASTEXITCODE -eq 0) { npm run build:offline }
   ```
4. Remind the user to click **Runtime → Disconnect and delete runtime** when finished so zero Compute Units are wasted!
