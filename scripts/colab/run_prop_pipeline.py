#!/usr/bin/env python3
"""
Stage-Batched Turbo Synthetic Studio Image -> 3D PBR WebP GLB Prop Pipeline (Colab L4/A100 GPU):
  1. Pass 1 (1 BiRefNet load): Alpha cutout for ALL props -> exit subprocess (100% free VRAM)
  2. Pass 2 (1 Shape load):    Hunyuan3D-2.1 Shape for ALL props (default 30 steps) -> exit subprocess
  3. Pass 3 (1 Paint load):    Hunyuan3D-2.1 Full 360° PBR Paint for ALL props (save_glb=False,
                               1024px texture by default -> skips redundant Blender launch & 2048px waste!)
  4. Pass 4 (1 Blender 4.5 launch): Direct OBJ import, manifold weld BEFORE decimation, normalize
                               height/grounding, wire PBR maps, export WebP GLB, fast denoised
                               Cycles CUDA AgX preview (20 samples @ 384px) + master batch QC grid
  5. Pass 5 (gltf-transform):  WebP resize + KHR_mesh_quantization (ZERO Draco/Meshopt WASM)
                               + 1-click diorama_batch.zip (auto-mirrors to Google Drive if mounted)

IMPORTANT: ONLY feed freshly generated synthetic studio images (NEVER upload reference-photos/).

Single-prop usage (backward compatible):
  MPLBACKEND=Agg /content/hy3d_venv/bin/python run_prop_pipeline.py \
    --input /content/diorama_work/inputs/ngo_carry_bag.png \
    --name ngo_carry_bag --height 0.082 --tris 12000

Turbo Stage-Batched usage (2x-3x faster across 4-10 props!):
  MPLBACKEND=Agg /content/hy3d_venv/bin/python run_prop_pipeline.py \
    --batch /content/diorama_work/batch_manifest.json --resume
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from collections import defaultdict

VENV_PY = "/content/hy3d_venv/bin/python"
HY_ROOT = "/content/Hunyuan3D-2.1"
WORK_ROOT = "/content/diorama_work"


def load_env_overrides() -> dict:
    env = os.environ.copy()
    env["MPLBACKEND"] = "Agg"
    env_sh = os.path.join(WORK_ROOT, "env.sh")
    if os.path.exists(env_sh):
        with open(env_sh, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line.startswith("export ") and "=" in line:
                    k, v = line[7:].split("=", 1)
                    env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def run_stage(code: str, cwd: str = HY_ROOT):
    env = load_env_overrides()
    py = VENV_PY if os.path.exists(VENV_PY) else sys.executable
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as tf:
        tf.write(code)
        script = tf.name
    try:
        subprocess.run([py, script], cwd=cwd, env=env, check=True)
    finally:
        try:
            os.remove(script)
        except OSError:
            pass


def stage_cutout_batch(items: list[dict], resume: bool = False):
    todo = []
    for it in items:
        if it.get("skip_cutout"):
            continue
        if resume and os.path.exists(it["cutout"]):
            print(f"  [skip cutout] {it['name']} (already exists)")
            continue
        todo.append(it)
    if not todo:
        print("[1/5] BiRefNet alpha cutout: nothing to do (all ready).")
        return

    print(f"[1/5] BiRefNet alpha cutout batch ({len(todo)} props, single model load)...")
    payload = json.dumps(todo)
    run_stage(f"""
import json, time, torch, numpy as np
from PIL import Image

items = json.loads({payload!r})
t_load = time.time()
use_birefnet = False
model = None
tf = None
device = "cuda" if torch.cuda.is_available() else "cpu"
try:
    from transformers import AutoModelForImageSegmentation
    from torchvision import transforms
    model = AutoModelForImageSegmentation.from_pretrained("ZhengPeng7/BiRefNet", trust_remote_code=True).to(device).eval()
    tf = transforms.Compose([
        transforms.Resize((1024, 1024)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    use_birefnet = True
    print(f"  -> BiRefNet loaded once in {{time.time()-t_load:.1f}}s")
except Exception as e:
    print("  -> BiRefNet fallback to rembg:", e)
    from rembg import remove

for it in items:
    t0 = time.time()
    img = Image.open(it["input"]).convert("RGB")
    if use_birefnet:
        with torch.no_grad():
            preds = model(tf(img).unsqueeze(0).to(device))[-1].sigmoid().cpu()
        mask = transforms.ToPILImage()(preds[0].squeeze()).resize(img.size, Image.LANCZOS)
        rgba = img.convert("RGBA")
        rgba.putalpha(mask)
    else:
        rgba = remove(img).convert("RGBA")

    alpha = np.array(rgba)[:, :, 3]
    ys, xs = np.where(alpha > 25)
    if len(xs) > 0 and len(ys) > 0:
        crop = rgba.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
        side = int(max(crop.width, crop.height) * 1.15)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))
        rgba = canvas
    rgba.save(it["cutout"])
    print(f"  -> [cutout] {{it['name']}} done in {{time.time()-t0:.1f}}s | size={{rgba.size}}")
""")


def stage_shape_batch(items: list[dict], shape_steps: int = 30, resume: bool = False):
    todo = []
    for it in items:
        if resume and os.path.exists(it["shape_glb"]):
            print(f"  [skip shape] {it['name']} (already exists)")
            continue
        todo.append(it)
    if not todo:
        print("[2/5] Hunyuan3D-2.1 Shape: nothing to do (all ready).")
        return

    print(f"[2/5] Hunyuan3D-2.1 3D Shape batch ({len(todo)} props, single model load, steps={shape_steps})...")
    payload = json.dumps(todo)
    run_stage(f"""
import gc, inspect, json, sys, time, torch
sys.path.insert(0, "{HY_ROOT}/hy3dshape")
from PIL import Image
from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline

items = json.loads({payload!r})
t_load = time.time()
pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
call_params = set(inspect.signature(pipe.__call__).parameters.keys())
print(f"  -> Shape pipeline loaded once in {{time.time()-t_load:.1f}}s")

for it in items:
    t0 = time.time()
    img = Image.open(it["cutout"]).convert("RGBA")
    kwargs = {{"image": img}}
    steps = int(it.get("shape_steps", {shape_steps}))
    if "num_inference_steps" in call_params and steps > 0:
        kwargs["num_inference_steps"] = steps
    mesh = pipe(**kwargs)[0]
    mesh.export(it["shape_glb"])
    print(f"  -> [shape] {{it['name']}} done in {{time.time()-t0:.1f}}s | faces={{len(mesh.faces)}} watertight={{mesh.is_watertight}}")
    del mesh, img
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
""", cwd=f"{HY_ROOT}/hy3dshape")


def stage_paint_batch(
    items: list[dict],
    paint_tex_size: int = 1024,
    paint_render_size: int = 1024,
    resume: bool = False,
):
    groups = defaultdict(list)
    for it in items:
        if resume and os.path.exists(it["pbr_obj"]) and os.path.exists(f"{it['pbr_prefix']}.jpg"):
            print(f"  [skip paint] {it['name']} (already exists)")
            continue
        key = (
            int(it.get("views", 6)),
            int(it.get("res", 512)),
            int(it.get("paint_tex_size", paint_tex_size)),
            int(it.get("paint_render_size", paint_render_size)),
        )
        groups[key].append(it)

    if not groups:
        print("[3/5] Hunyuan3D-2.1 PBR Paint: nothing to do (all ready).")
        return

    for (views, res, tex_sz, rnd_sz), grp in groups.items():
        print(
            f"[3/5] Hunyuan3D-2.1 Full 360° PBR Paint batch ({len(grp)} props, single load | "
            f"views={views}, res={res}, tex={tex_sz}, render={rnd_sz}, save_glb=False)..."
        )
        payload = json.dumps(grp)
        run_stage(f"""
import gc, json, sys, time, torch
sys.path.insert(0, "{HY_ROOT}/hy3dpaint")
from textureGenPipeline import Hunyuan3DPaintPipeline, Hunyuan3DPaintConfig

items = json.loads({payload!r})
t_load = time.time()
conf = Hunyuan3DPaintConfig(max_num_view={views}, resolution={res})
conf.realesrgan_ckpt_path = "{HY_ROOT}/hy3dpaint/ckpt/RealESRGAN_x4plus.pth"
conf.multiview_cfg_path = "{HY_ROOT}/hy3dpaint/cfgs/hunyuan-paint-pbr.yaml"
conf.custom_pipeline = "{HY_ROOT}/hy3dpaint/hunyuanpaintpbr"
conf.render_size = {rnd_sz}
conf.texture_size = {tex_sz}

paint_pipe = Hunyuan3DPaintPipeline(conf)
print(f"  -> PBR Paint pipeline loaded once in {{time.time()-t_load:.1f}}s")

for it in items:
    t0 = time.time()
    out_obj = paint_pipe(
        mesh_path=it["shape_glb"],
        image_path=it["cutout"],
        output_mesh_path=it["pbr_obj"],
        save_glb=False,
    )
    print(f"  -> [paint] {{it['name']}} done in {{time.time()-t0:.1f}}s -> {{out_obj}}")
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
""", cwd=HY_ROOT)


def stage_blender_batch(
    items: list[dict],
    preview_samples: int = 20,
    preview_res: int = 384,
    skip_render: bool = False,
):
    print(
        f"[4/5] Headless Blender 4.5 single-launch batch ({len(items)} props | "
        f"direct OBJ import, manifold weld, Cycles AgX {preview_samples}spp @ {preview_res}px)..."
    )
    bpy_manifest = os.path.join(WORK_ROOT, "scripts", "blender_batch_manifest.json")
    bpy_script = os.path.join(WORK_ROOT, "scripts", "clean_batch.py")
    with open(bpy_manifest, "w", encoding="utf-8") as f:
        json.dump(
            {
                "items": items,
                "preview_samples": preview_samples,
                "preview_res": preview_res,
                "skip_render": skip_render,
            },
            f,
            indent=2,
        )

    with open(bpy_script, "w", encoding="utf-8") as f:
        f.write(f"""
import bpy, bmesh, json, math, os, time
from mathutils import Vector

with open({bpy_manifest!r}, "r", encoding="utf-8") as f:
    cfg = json.load(f)

items = cfg["items"]
preview_samples = int(cfg["preview_samples"])
preview_res = int(cfg["preview_res"])
global_skip_render = bool(cfg["skip_render"])

def repair_manifold(me, passes=4):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    for _ in range(passes):
        bad_faces = set()
        for e in bm.edges:
            if len(e.link_faces) > 2:
                for face in e.link_faces:
                    bad_faces.add(face)
        if bad_faces:
            bmesh.ops.delete(bm, geom=list(bad_faces), context='FACES')
        loose_e = [e for e in bm.edges if len(e.link_faces) == 0]
        if loose_e:
            bmesh.ops.delete(bm, geom=loose_e, context='EDGES')
        loose_v = [v for v in bm.verts if len(v.link_faces) == 0]
        if loose_v:
            bmesh.ops.delete(bm, geom=loose_v, context='VERTS')
        open_e = [e for e in bm.edges if len(e.link_faces) == 1]
        if open_e:
            bmesh.ops.holes_fill(bm, edges=open_e, sides=32)
        bmesh.ops.triangulate(bm, faces=[face for face in bm.faces if len(face.verts) > 3])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        b = sum(1 for e in bm.edges if len(e.link_faces) == 1)
        nm = sum(1 for e in bm.edges if len(e.link_faces) > 2)
        if b == 0 and nm == 0:
            break
    bm.to_mesh(me)
    b = sum(1 for e in bm.edges if len(e.link_faces) == 1)
    nm = sum(1 for e in bm.edges if len(e.link_faces) > 2)
    vol = bm.calc_volume(signed=True)
    bm.free()
    me.update()
    return b, nm, vol

report = []

for it in items:
    t0 = time.time()
    prop_name = it["name"]
    pbr_prefix = it["pbr_prefix"]
    in_obj = f"{{pbr_prefix}}.obj"
    in_glb = f"{{pbr_prefix}}.glb"
    out_glb = it["baked_glb"]
    render_dir = os.path.dirname(it["render_sheet"])
    target_height = float(it["height"])
    target_tris = int(it["tris"])
    do_render = (not global_skip_render) and (not bool(it.get("skip_render", False)))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if os.path.exists(in_obj):
        bpy.ops.wm.obj_import(filepath=in_obj)
    elif os.path.exists(in_glb):
        bpy.ops.import_scene.gltf(filepath=in_glb)
    else:
        raise FileNotFoundError(f"Neither {{in_obj}} nor {{in_glb}} found!")

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f"No meshes imported for {{prop_name}}!")

    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = prop_name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    b0, nm0, v0 = repair_manifold(obj.data)
    tri_before = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    if tri_before > target_tris:
        mod = obj.modifiers.new("Decimate", 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = max(0.05, float(target_tris) / float(tri_before))
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)

    b1, nm1, v1 = repair_manifold(obj.data)
    tri_after = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)

    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    cx = 0.5 * (min(v.x for v in verts) + max(v.x for v in verts))
    cy = 0.5 * (min(v.y for v in verts) + max(v.y for v in verts))
    zmin = min(v.z for v in verts)
    cur_h = max(1e-5, max(v.z for v in verts) - zmin)
    scale = target_height / cur_h
    for v in obj.data.vertices:
        v.co.x = (v.co.x - cx) * scale
        v.co.y = (v.co.y - cy) * scale
        v.co.z = (v.co.z - zmin) * scale
    obj.data.update()

    verts2 = [obj.matrix_world @ v.co for v in obj.data.vertices]
    bx = max(v.x for v in verts2) - min(v.x for v in verts2)
    by = max(v.y for v in verts2) - min(v.y for v in verts2)
    bz = max(v.z for v in verts2) - min(v.z for v in verts2)

    for p in obj.data.polygons:
        p.use_smooth = True

    mat = bpy.data.materials.new(name=f"{{prop_name}}_PBR")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out_node = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])

    for path, cs, inp in [
        (f"{{pbr_prefix}}.jpg", 'sRGB', "Base Color"),
        (f"{{pbr_prefix}}_roughness.jpg", 'Non-Color', "Roughness"),
        (f"{{pbr_prefix}}_metallic.jpg", 'Non-Color', "Metallic"),
    ]:
        if os.path.exists(path):
            tn = nodes.new("ShaderNodeTexImage")
            img = bpy.data.images.load(path)
            img.colorspace_settings.name = cs
            tn.image = img
            links.new(tn.outputs["Color"], bsdf.inputs[inp])

    obj.data.materials.clear()
    obj.data.materials.append(mat)

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='WEBP',
        export_image_quality=86,
        export_draco_mesh_compression_enable=False,
    )

    if do_render:
        scene = bpy.context.scene
        scene.render.engine = 'CYCLES'
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'CUDA'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = (d.type == 'CUDA')
        scene.cycles.device = 'GPU'
        scene.cycles.samples = preview_samples
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 4
        scene.render.resolution_x = preview_res
        scene.render.resolution_y = preview_res
        scene.render.image_settings.file_format = 'PNG'
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'

        world = bpy.data.worlds.new("StudioWorld")
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        bg.inputs[0].default_value = (0.92, 0.93, 0.95, 1.0)
        bg.inputs[1].default_value = 0.85

        max_dim = max(bx, by, bz)
        bpy.ops.mesh.primitive_plane_add(size=max_dim * 14.0, location=(0, 0, -0.0005 * max_dim))
        floor = bpy.context.active_object
        fmat = bpy.data.materials.new("FloorMat")
        fmat.use_nodes = True
        fmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.93, 0.93, 0.94, 1.0)
        fmat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85
        floor.data.materials.append(fmat)

        def add_light(name, loc_scale, rot_deg, energy_base, size_scale, color=(1, 1, 1)):
            ldata = bpy.data.lights.new(name=name, type='AREA')
            ldata.energy = energy_base * (max_dim / 0.09) ** 2
            ldata.size = max_dim * size_scale
            ldata.color = color
            lobj = bpy.data.objects.new(name, ldata)
            scene.collection.objects.link(lobj)
            lobj.location = tuple(c * max_dim for c in loc_scale)
            lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)

        add_light("Key",  (3.1, -2.8, 3.3), (50, 0, 48), 4.5, 2.8, (1.0, 0.98, 0.95))
        add_light("Fill", (-3.3, -2.0, 2.2), (62, 0, -55), 2.2, 3.8, (0.92, 0.96, 1.0))
        add_light("Rim",  (0.0, 3.5, 2.9), (55, 0, 180), 2.8, 3.0, (1.0, 1.0, 1.0))

        cam_data = bpy.data.cameras.new("Cam")
        cam_data.lens = 58
        cam_data.clip_start = max(1e-4, max_dim * 0.05)
        cam_data.clip_end = max(10.0, max_dim * 50.0)
        cam_obj = bpy.data.objects.new("Cam", cam_data)
        scene.collection.objects.link(cam_obj)
        scene.camera = cam_obj

        center = Vector((0.0, 0.0, bz * 0.48))
        radius = max_dim * 2.05
        for label, az_deg, el_deg in [("front_3q", 35, 20), ("back_3q", 215, 22), ("side_r", 95, 18), ("side_l", -85, 18)]:
            az, el = math.radians(az_deg), math.radians(el_deg)
            cam_obj.location = (
                center.x + radius * math.cos(el) * math.sin(az),
                center.y - radius * math.cos(el) * math.cos(az),
                center.z + radius * math.sin(el),
            )
            cam_obj.rotation_euler = (center - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
            scene.render.filepath = os.path.join(render_dir, f"{{prop_name}}_{{label}}.png")
            bpy.ops.render.render(write_still=True)

    rec = {{
        "name": prop_name,
        "tris": tri_after,
        "boundary_edges": b1,
        "non_manifold_edges": nm1,
        "mm": [round(bx * 304.8, 1), round(by * 304.8, 1), round(bz * 304.8, 1)],
        "elapsed_s": round(time.time() - t0, 1),
    }}
    report.append(rec)
    print(f"  -> [blender] {{prop_name}} done in {{rec['elapsed_s']}}s | tris={{tri_after}} b={{b1}} nm={{nm1}} mm={{rec['mm']}}")

with open("/content/diorama_work/batch_report.json", "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2)
""")
    subprocess.run(["blender", "--background", "--python", bpy_script], check=True)

    rendered = [it for it in items if (not skip_render) and (not it.get("skip_render", False))]
    if rendered:
        payload = json.dumps(rendered)
        run_stage(f"""
import json, math, os
from PIL import Image, ImageDraw

items = json.loads({payload!r})
tile = {preview_res}
qc_pairs = []

for it in items:
    name = it["name"]
    rdir = os.path.dirname(it["render_sheet"])
    panels = [
        ("Front-Right 3/4", f"{{rdir}}/{{name}}_front_3q.png"),
        ("Back-Left 3/4 (AI 360)", f"{{rdir}}/{{name}}_back_3q.png"),
        ("Right Side", f"{{rdir}}/{{name}}_side_r.png"),
        ("Left Side (AI 360)", f"{{rdir}}/{{name}}_side_l.png"),
    ]
    sheet = Image.new("RGB", (tile * 2, tile * 2), (240, 240, 242))
    draw = ImageDraw.Draw(sheet)
    for idx, (title, p) in enumerate(panels):
        im = Image.open(p).convert("RGB").resize((tile, tile), Image.LANCZOS)
        x, y = (idx % 2) * tile, (idx // 2) * tile
        sheet.paste(im, (x, y))
        draw.rectangle([x + 6, y + 6, x + 230, y + 28], fill=(20, 30, 48))
        draw.text((x + 12, y + 11), title, fill=(255, 255, 255))
    sheet.save(it["render_sheet"], quality=90)
    qc_pairs.append((name, panels[0][1], panels[1][1]))
    print("  -> Saved 4-angle sheet:", it["render_sheet"])

# Master batch contact sheet (2 panels per prop: Front 3/4 + Back 3/4)
if qc_pairs:
    thumb = 320
    cols = 2 if len(qc_pairs) <= 3 else 4
    rows = math.ceil((len(qc_pairs) * 2) / cols)
    grid = Image.new("RGB", (cols * thumb, rows * thumb), (236, 238, 242))
    gdraw = ImageDraw.Draw(grid)
    slot = 0
    for name, f_path, b_path in qc_pairs:
        for lbl, path in [(f"{{name}} (Front)", f_path), (f"{{name}} (Back)", b_path)]:
            im = Image.open(path).convert("RGB").resize((thumb, thumb), Image.LANCZOS)
            gx, gy = (slot % cols) * thumb, (slot // cols) * thumb
            grid.paste(im, (gx, gy))
            gdraw.rectangle([gx + 4, gy + 4, gx + thumb - 4, gy + 24], fill=(20, 30, 48))
            gdraw.text((gx + 10, gy + 8), lbl, fill=(255, 255, 255))
            slot += 1
    master_qc = "/content/diorama_work/renders/batch_qc_grid.jpg"
    grid.save(master_qc, quality=86)
    print("  -> Saved master batch QC grid:", master_qc, grid.size)
""")


def stage_optimize_and_zip_batch(items: list[dict], default_tex_size: int = 1024, webp_quality: int = 84, zip_out: str = ""):
    print(f"[5/5] Zero-WASM gltf-transform optimization ({len(items)} props) + ZIP packaging...")
    has_gt = shutil.which("gltf-transform") is not None
    for it in items:
        in_glb = it["baked_glb"]
        final_glb = it["final_glb"]
        tex_sz = int(it.get("tex_size", default_tex_size))
        if has_gt:
            tmp1 = f"/tmp/{it['name']}_r.glb"
            tmp2 = f"/tmp/{it['name']}_w.glb"
            subprocess.run(["gltf-transform", "resize", in_glb, tmp1, "--width", str(tex_sz), "--height", str(tex_sz)], check=True)
            subprocess.run(["gltf-transform", "webp", tmp1, tmp2, "--quality", str(webp_quality)], check=True)
            subprocess.run(["gltf-transform", "quantize", tmp2, final_glb], check=True)
            for t in (tmp1, tmp2):
                if os.path.exists(t):
                    os.remove(t)
        else:
            shutil.copy2(in_glb, final_glb)
        kb = os.path.getsize(final_glb) / 1024.0
        print(f"  -> READY: {final_glb} ({kb:.1f} KB)")

    if zip_out:
        with zipfile.ZipFile(zip_out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for it in items:
                if os.path.exists(it["final_glb"]):
                    zf.write(it["final_glb"], arcname=f"final_glb/{os.path.basename(it['final_glb'])}")
                if os.path.exists(it["render_sheet"]):
                    zf.write(it["render_sheet"], arcname=f"renders/{os.path.basename(it['render_sheet'])}")
            master_qc = os.path.join(WORK_ROOT, "renders", "batch_qc_grid.jpg")
            if os.path.exists(master_qc):
                zf.write(master_qc, arcname="renders/batch_qc_grid.jpg")
            rep = os.path.join(WORK_ROOT, "batch_report.json")
            if os.path.exists(rep):
                zf.write(rep, arcname="batch_report.json")
        zip_kb = os.path.getsize(zip_out) / 1024.0
        print(f"  -> Packed 1-click ZIP: {zip_out} ({zip_kb:.1f} KB)")

        # Auto-mirror to Google Drive if mounted
        if os.path.isdir("/content/drive/MyDrive"):
            drv_dir = "/content/drive/MyDrive/diorama_exports"
            os.makedirs(drv_dir, exist_ok=True)
            shutil.copy2(zip_out, os.path.join(drv_dir, os.path.basename(zip_out)))
            for it in items:
                if os.path.exists(it["final_glb"]):
                    shutil.copy2(it["final_glb"], os.path.join(drv_dir, os.path.basename(it["final_glb"])))
            print(f"  -> Synced to Google Drive: {drv_dir}")


def normalize_item(raw: dict, defaults: dict) -> dict:
    name = raw["name"]
    inp = raw.get("input", os.path.join(WORK_ROOT, "inputs", f"{name}.png"))
    skip_cutout = bool(raw.get("skip_cutout", defaults["skip_cutout"]))
    return {
        "name": name,
        "input": inp,
        "height": float(raw.get("height", defaults["height"])),
        "tris": int(raw.get("tris", defaults["tris"])),
        "views": int(raw.get("views", defaults["views"])),
        "res": int(raw.get("res", defaults["res"])),
        "tex_size": int(raw.get("tex_size", defaults["tex_size"])),
        "paint_tex_size": int(raw.get("paint_tex_size", defaults["paint_tex_size"])),
        "paint_render_size": int(raw.get("paint_render_size", defaults["paint_render_size"])),
        "shape_steps": int(raw.get("shape_steps", defaults["shape_steps"])),
        "skip_cutout": skip_cutout,
        "skip_render": bool(raw.get("skip_render", defaults["skip_render"])),
        "cutout": inp if skip_cutout else os.path.join(WORK_ROOT, "cutouts", f"{name}.png"),
        "shape_glb": os.path.join(WORK_ROOT, "raw_glb", f"{name}_shape.glb"),
        "pbr_prefix": os.path.join(WORK_ROOT, "raw_glb", f"{name}_pbr"),
        "pbr_obj": os.path.join(WORK_ROOT, "raw_glb", f"{name}_pbr.obj"),
        "baked_glb": os.path.join(WORK_ROOT, "baked_glb", f"{name}_watertight.glb"),
        "final_glb": os.path.join(WORK_ROOT, "final_glb", f"{name}.glb"),
        "render_sheet": os.path.join(WORK_ROOT, "renders", f"{name}_4angle_sheet.jpg"),
    }


def main():
    p = argparse.ArgumentParser(description="Stage-Batched Turbo Colab 3D Prop Pipeline")
    p.add_argument("--batch", help="Path to batch manifest JSON (stage-batched turbo mode)")
    p.add_argument("--input", help="Single-prop mode: synthetic studio image path")
    p.add_argument("--name", help="Single-prop mode: snake_case prop identifier")
    p.add_argument("--height", type=float, default=0.10, help="Target height in Three.js scene units (1.0 = 304.8 mm)")
    p.add_argument("--tris", type=int, default=12000, help="Target triangle budget")
    p.add_argument("--views", type=int, default=6, help="Paint multiview count (6 hero, 4 secondary)")
    p.add_argument("--res", type=int, default=512, help="Multiview diffusion resolution")
    p.add_argument("--shape-steps", type=int, default=30, help="Hunyuan3D-2.1 shape flow-matching steps (default: 30)")
    p.add_argument("--paint-tex-size", type=int, default=1024, help="PBR texture bake size (default: 1024)")
    p.add_argument("--paint-render-size", type=int, default=1024, help="PBR render size (default: 1024)")
    p.add_argument("--tex-size", type=int, default=1024, help="Final gltf-transform WebP max texture size")
    p.add_argument("--preview-samples", type=int, default=20, help="Cycles CUDA denoised preview samples (default: 20)")
    p.add_argument("--preview-res", type=int, default=384, help="Preview tile resolution (default: 384)")
    p.add_argument("--zip-out", default=os.path.join(WORK_ROOT, "diorama_batch.zip"), help="Output 1-click ZIP path")
    p.add_argument("--skip-cutout", action="store_true")
    p.add_argument("--skip-render", action="store_true")
    p.add_argument("--resume", action="store_true", help="Skip stages whose outputs already exist")
    args = p.parse_args()

    for d in ("inputs", "cutouts", "raw_glb", "baked_glb", "final_glb", "renders", "scripts"):
        os.makedirs(os.path.join(WORK_ROOT, d), exist_ok=True)

    defaults = {
        "height": args.height,
        "tris": args.tris,
        "views": args.views,
        "res": args.res,
        "tex_size": args.tex_size,
        "paint_tex_size": args.paint_tex_size,
        "paint_render_size": args.paint_render_size,
        "shape_steps": args.shape_steps,
        "skip_cutout": args.skip_cutout,
        "skip_render": args.skip_render,
    }

    shape_steps = args.shape_steps
    paint_tex_size = args.paint_tex_size
    paint_render_size = args.paint_render_size
    preview_samples = args.preview_samples
    preview_res = args.preview_res
    zip_out = args.zip_out

    if args.batch:
        with open(args.batch, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        shape_steps = int(manifest.get("shape_steps", shape_steps))
        paint_tex_size = int(manifest.get("paint_tex_size", paint_tex_size))
        paint_render_size = int(manifest.get("paint_render_size", paint_render_size))
        preview_samples = int(manifest.get("preview_samples", preview_samples))
        preview_res = int(manifest.get("preview_res", preview_res))
        zip_out = manifest.get("zip_out", zip_out)
        defaults.update({
            "shape_steps": shape_steps,
            "paint_tex_size": paint_tex_size,
            "paint_render_size": paint_render_size,
        })
        items = [normalize_item(r, defaults) for r in manifest["props"]]
    elif args.input and args.name:
        items = [normalize_item({"name": args.name, "input": args.input}, defaults)]
    else:
        p.error("Provide either --batch <manifest.json> OR both --input and --name.")

    t_all = time.time()
    print(f"=== TURBO STAGE-BATCHED PIPELINE START ({len(items)} prop(s)) ===")
    stage_cutout_batch(items, resume=args.resume)
    stage_shape_batch(items, shape_steps=shape_steps, resume=args.resume)
    stage_paint_batch(items, paint_tex_size=paint_tex_size, paint_render_size=paint_render_size, resume=args.resume)
    stage_blender_batch(items, preview_samples=preview_samples, preview_res=preview_res, skip_render=args.skip_render)
    stage_optimize_and_zip_batch(items, default_tex_size=args.tex_size, zip_out=zip_out)
    total_s = time.time() - t_all
    print(f"=== ALL {len(items)} PROP(S) DONE in {total_s:.1f}s ({total_s / max(1, len(items)):.1f}s/prop) ===")


if __name__ == "__main__":
    main()
