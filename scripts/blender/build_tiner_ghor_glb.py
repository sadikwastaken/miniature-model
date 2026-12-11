"""
Production Blender 4.5 LTS Asset Builder & PBR Baker:
Handmade Bangladeshi Full Tin-Shed Village Home (Tiner Ghor) for Middle Model.

Exact 1:1 dimensions matching src/models/middleIdealHome.js:
  width = 0.84, depth = 0.38, wallH = 0.24, verandaDepth = 0.15, plinthH = 0.056

Pipeline:
  1. Build authentic high-detail geometry (3D corrugated tin, sculpted clay bhita & steps,
     woven bamboo chatai frieze, gravity-settled cloth-simulated veranda towels, rope lashings,
     wooden piri stool, hammered aluminum kolshi pitchers, fixed side window recesses).
  2. Join into a single web-optimized mesh (~18k-28k tris), orient front -> +Z (Three.js),
     and generate a clean non-overlapping Smart UV atlas.
  3. Bake full PBR textures via Cycles:
       - Base Color (EMIT pass -> handles both metallic zinc/aluminum & dielectrics accurately!)
       - Ambient Occlusion (AO pass -> real cross-object contact crevices)
       - Roughness (EMIT pass)
       - Metallic (EMIT pass)
       - Tangent-Space Normal Map (NORMAL pass -> chatai weave, rust pitting, clay grit, timber grain)
  4. Pack ORM (R=AO, G=Roughness, B=Metallic) & attach a single glTF-native Principled BSDF
     material (1 WebGL draw call!).
  5. Export src/assets/tiner-ghor-middle.glb with embedded WebP textures (zero external Draco WASM,
     100% offline-compatible with vite-plugin-singlefile!).
  6. Render a fast Cycles verification shot of the FINAL BAKED MESH to verify texture fidelity.
"""

import bpy
import bmesh
import math
import os
import random
import numpy as np
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_GLB = os.path.join(PROJECT_ROOT, "src", "assets", "tiner-ghor-middle.glb")

SCRATCH_DIR = r"C:\Users\prime\.gemini\antigravity\brain\636ff5b4-51b2-495a-a27d-b35b4b3ebe83\scratch"
os.makedirs(SCRATCH_DIR, exist_ok=True)
VERIFY_PNG = os.path.join(SCRATCH_DIR, "tiner_ghor_baked_verify.png")

BAKE_RES = 1536
random.seed(17)


# ---------------------------------------------------------------------------
# 1. SCENE SETUP
# ---------------------------------------------------------------------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    house_col = bpy.data.collections.new("TinerGhor_Asset")
    scene.collection.children.link(house_col)
    return scene, house_col


def link_to(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj, smooth=True):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = smooth


# ---------------------------------------------------------------------------
# 2. PROCEDURAL PBR SHADERS (MATCHING ref-03 HANDMADE REALISM)
# ---------------------------------------------------------------------------
def make_weathered_tin_material(name="Mat_WeatheredTin", rust_strength=0.48, seed_shift=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    texcoord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Location"].default_value = (seed_shift, seed_shift * 0.7, 0.0)
    nt.links.new(texcoord.outputs["Object"], mapping.inputs["Vector"])

    # Vertical rainwater rust streaks
    streak_map = nt.nodes.new("ShaderNodeMapping")
    streak_map.inputs["Scale"].default_value = (14.5, 2.3, 2.5)
    streak_map.inputs["Location"].default_value = (seed_shift * 1.3, 0.0, 0.0)
    nt.links.new(texcoord.outputs["Object"], streak_map.inputs["Vector"])

    noise_rust = nt.nodes.new("ShaderNodeTexNoise")
    noise_rust.inputs["Scale"].default_value = 3.4
    noise_rust.inputs["Detail"].default_value = 10.0
    noise_rust.inputs["Roughness"].default_value = 0.68
    nt.links.new(streak_map.outputs["Vector"], noise_rust.inputs["Vector"])

    noise_fine = nt.nodes.new("ShaderNodeTexNoise")
    noise_fine.inputs["Scale"].default_value = 58.0
    noise_fine.inputs["Detail"].default_value = 8.0
    noise_fine.inputs["Roughness"].default_value = 0.6
    nt.links.new(mapping.outputs["Vector"], noise_fine.inputs["Vector"])

    mix_rust_mask = nt.nodes.new("ShaderNodeMix")
    mix_rust_mask.data_type = 'FLOAT'
    mix_rust_mask.inputs["Factor"].default_value = 0.28
    nt.links.new(noise_rust.outputs["Fac"], mix_rust_mask.inputs["A"])
    nt.links.new(noise_fine.outputs["Fac"], mix_rust_mask.inputs["B"])

    rust_ramp = nt.nodes.new("ShaderNodeValToRGB")
    rust_ramp.color_ramp.elements[0].position = max(0.22, 0.70 - rust_strength * 0.55)
    rust_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    rust_ramp.color_ramp.elements[1].position = min(0.88, 0.88 - rust_strength * 0.30)
    rust_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(mix_rust_mask.outputs["Result"], rust_ramp.inputs["Fac"])

    # Oxidized galvanized zinc base
    zinc_ramp = nt.nodes.new("ShaderNodeValToRGB")
    zinc_ramp.color_ramp.elements[0].position = 0.22
    zinc_ramp.color_ramp.elements[0].color = (0.24, 0.23, 0.215, 1.0)
    zinc_ramp.color_ramp.elements[1].position = 0.78
    zinc_ramp.color_ramp.elements[1].color = (0.58, 0.56, 0.525, 1.0)
    nt.links.new(noise_fine.outputs["Fac"], zinc_ramp.inputs["Fac"])

    # Warm terracotta / iron oxide rust palette
    rust_col_ramp = nt.nodes.new("ShaderNodeValToRGB")
    rust_col_ramp.color_ramp.elements[0].position = 0.20
    rust_col_ramp.color_ramp.elements[0].color = (0.14, 0.052, 0.022, 1.0)
    e_mid = rust_col_ramp.color_ramp.elements.new(0.55)
    e_mid.color = (0.33, 0.12, 0.042, 1.0)
    rust_col_ramp.color_ramp.elements[2].position = 0.85
    rust_col_ramp.color_ramp.elements[2].color = (0.48, 0.21, 0.082, 1.0)
    nt.links.new(noise_fine.outputs["Fac"], rust_col_ramp.inputs["Fac"])

    col_mix = nt.nodes.new("ShaderNodeMix")
    col_mix.data_type = 'RGBA'
    nt.links.new(rust_ramp.outputs["Color"], col_mix.inputs["Factor"])
    nt.links.new(zinc_ramp.outputs["Color"], col_mix.inputs["A"])
    nt.links.new(rust_col_ramp.outputs["Color"], col_mix.inputs["B"])

    # Local groove AO baked directly into surface patina
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.055
    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.14
    ao_ramp.color_ramp.elements[0].color = (0.42, 0.35, 0.28, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    ao_mul = nt.nodes.new("ShaderNodeMix")
    ao_mul.data_type = 'RGBA'
    ao_mul.blend_type = 'MULTIPLY'
    ao_mul.inputs["Factor"].default_value = 0.65
    nt.links.new(col_mix.outputs["Result"], ao_mul.inputs["A"])
    nt.links.new(ao_ramp.outputs["Color"], ao_mul.inputs["B"])
    nt.links.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    # Metallic: shiny zinc ridges vs matte rust
    metal_map = nt.nodes.new("ShaderNodeMapRange")
    metal_map.inputs["To Min"].default_value = 0.78
    metal_map.inputs["To Max"].default_value = 0.06
    nt.links.new(rust_ramp.outputs["Color"], metal_map.inputs["Value"])
    nt.links.new(metal_map.outputs["Result"], bsdf.inputs["Metallic"])

    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.inputs["To Min"].default_value = 0.36
    rough_map.inputs["To Max"].default_value = 0.88
    nt.links.new(rust_ramp.outputs["Color"], rough_map.inputs["Value"])
    nt.links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.24
    bump.inputs["Distance"].default_value = 0.0020
    nt.links.new(mix_rust_mask.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_bamboo_chatai_material(name="Mat_BambooChatai"):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")

    brick_h = nt.nodes.new("ShaderNodeTexWave")
    brick_h.wave_type = 'BANDS'
    brick_h.bands_direction = 'Z'
    brick_h.wave_profile = 'SAW'
    brick_h.inputs["Scale"].default_value = 44.0
    brick_h.inputs["Distortion"].default_value = 0.5
    nt.links.new(tc.outputs["Object"], brick_h.inputs["Vector"])

    brick_v = nt.nodes.new("ShaderNodeTexWave")
    brick_v.wave_type = 'BANDS'
    brick_v.bands_direction = 'X'
    brick_v.wave_profile = 'SAW'
    brick_v.inputs["Scale"].default_value = 44.0
    brick_v.inputs["Distortion"].default_value = 0.5
    nt.links.new(tc.outputs["Object"], brick_v.inputs["Vector"])

    checker = nt.nodes.new("ShaderNodeTexChecker")
    checker.inputs["Scale"].default_value = 34.0
    nt.links.new(tc.outputs["Object"], checker.inputs["Vector"])

    weave_mix = nt.nodes.new("ShaderNodeMix")
    weave_mix.data_type = 'FLOAT'
    nt.links.new(checker.outputs["Fac"], weave_mix.inputs["Factor"])
    nt.links.new(brick_h.outputs["Fac"], weave_mix.inputs["A"])
    nt.links.new(brick_v.outputs["Fac"], weave_mix.inputs["B"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    comb = nt.nodes.new("ShaderNodeMix")
    comb.data_type = 'FLOAT'
    comb.inputs["Factor"].default_value = 0.35
    nt.links.new(weave_mix.outputs["Result"], comb.inputs["A"])
    nt.links.new(noise.outputs["Fac"], comb.inputs["B"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.30, 0.215, 0.14, 1.0)
    e1 = ramp.color_ramp.elements.new(0.55)
    e1.color = (0.48, 0.37, 0.26, 1.0)
    ramp.color_ramp.elements[2].position = 0.90
    ramp.color_ramp.elements[2].color = (0.62, 0.50, 0.37, 1.0)
    nt.links.new(comb.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.45
    bump.inputs["Distance"].default_value = 0.0022
    nt.links.new(weave_mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_mud_plinth_material(name="Mat_MudBhita"):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.94
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")

    noise_macro = nt.nodes.new("ShaderNodeTexNoise")
    noise_macro.inputs["Scale"].default_value = 7.5
    noise_macro.inputs["Detail"].default_value = 9.0
    noise_macro.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], noise_macro.inputs["Vector"])

    noise_grit = nt.nodes.new("ShaderNodeTexNoise")
    noise_grit.inputs["Scale"].default_value = 115.0
    noise_grit.inputs["Detail"].default_value = 10.0
    noise_grit.inputs["Roughness"].default_value = 0.75
    nt.links.new(tc.outputs["Object"], noise_grit.inputs["Vector"])

    base_ramp = nt.nodes.new("ShaderNodeValToRGB")
    base_ramp.color_ramp.elements[0].position = 0.18
    base_ramp.color_ramp.elements[0].color = (0.24, 0.165, 0.095, 1.0)
    e1 = base_ramp.color_ramp.elements.new(0.55)
    e1.color = (0.37, 0.26, 0.155, 1.0)
    base_ramp.color_ramp.elements[2].position = 0.88
    base_ramp.color_ramp.elements[2].color = (0.49, 0.355, 0.22, 1.0)
    nt.links.new(noise_macro.outputs["Fac"], base_ramp.inputs["Fac"])

    # Subtle damp darker moisture darkening right near Z = 0 footing!
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    damp_map = nt.nodes.new("ShaderNodeMapRange")
    damp_map.inputs["From Min"].default_value = 0.0
    damp_map.inputs["From Max"].default_value = 0.022
    damp_map.inputs["To Min"].default_value = 0.62
    damp_map.inputs["To Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], damp_map.inputs["Value"])

    damp_mul = nt.nodes.new("ShaderNodeMix")
    damp_mul.data_type = 'RGBA'
    damp_mul.blend_type = 'MULTIPLY'
    damp_mul.inputs["Factor"].default_value = 1.0
    nt.links.new(base_ramp.outputs["Color"], damp_mul.inputs["A"])
    nt.links.new(damp_map.outputs["Result"], damp_mul.inputs["B"])
    nt.links.new(damp_mul.outputs["Result"], bsdf.inputs["Base Color"])

    bump_mix = nt.nodes.new("ShaderNodeMix")
    bump_mix.data_type = 'FLOAT'
    bump_mix.inputs["Factor"].default_value = 0.50
    nt.links.new(noise_macro.outputs["Fac"], bump_mix.inputs["A"])
    nt.links.new(noise_grit.outputs["Fac"], bump_mix.inputs["B"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.58
    bump.inputs["Distance"].default_value = 0.0034
    nt.links.new(bump_mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_wood_material(name, dark_col, light_col, roughness=0.86, scale_z=2.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (14.0, 14.0, scale_z)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6.5
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Distortion"].default_value = 1.2
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (*dark_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (*light_col, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.48
    bump.inputs["Distance"].default_value = 0.0026
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_cloth_material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.92
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave_x = nt.nodes.new("ShaderNodeTexWave")
    wave_x.inputs["Scale"].default_value = 78.0
    wave_x.bands_direction = 'X'
    nt.links.new(tc.outputs["Object"], wave_x.inputs["Vector"])

    wave_y = nt.nodes.new("ShaderNodeTexWave")
    wave_y.inputs["Scale"].default_value = 78.0
    wave_y.bands_direction = 'Z'
    nt.links.new(tc.outputs["Object"], wave_y.inputs["Vector"])

    weave = nt.nodes.new("ShaderNodeMix")
    weave.data_type = 'FLOAT'
    weave.inputs["Factor"].default_value = 0.5
    nt.links.new(wave_x.outputs["Fac"], weave.inputs["A"])
    nt.links.new(wave_y.outputs["Fac"], weave.inputs["B"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 22.0
    noise.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    dark = tuple(c * 0.78 for c in rgb)
    light = tuple(min(1.0, c * 1.14) for c in rgb)
    col_ramp = nt.nodes.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.elements[0].position = 0.25
    col_ramp.color_ramp.elements[0].color = (*dark, 1.0)
    col_ramp.color_ramp.elements[1].position = 0.80
    col_ramp.color_ramp.elements[1].color = (*light, 1.0)
    nt.links.new(noise.outputs["Fac"], col_ramp.inputs["Fac"])
    nt.links.new(col_ramp.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.26
    bump.inputs["Distance"].default_value = 0.0014
    nt.links.new(weave.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_aluminum_kolshi_material(name="Mat_AluminumKolshi"):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.86
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 46.0
    noise.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (0.44, 0.45, 0.47, 1.0)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = (0.74, 0.76, 0.78, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = 0.28
    rmap.inputs["To Max"].default_value = 0.54
    nt.links.new(noise.outputs["Fac"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.0012
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# ---------------------------------------------------------------------------
# 3. WEB-OPTIMIZED HIGH-DETAIL GEOMETRY BUILDERS
# ---------------------------------------------------------------------------
def create_corrugated_panel(name, width, height, wave_pitch=0.0125, amp=0.0029, thickness=0.0016, col=None, mat=None):
    """Single-sided clean corrugated CI tin sheet with mathematically flat non-overlapping UVs."""
    nx = max(16, int(round((width / wave_pitch) * 4)))
    nz = 3
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    grid = []
    for iz in range(nz + 1):
        vz = -height * 0.5 + (iz / nz) * height
        row = []
        for ix in range(nx + 1):
            vx = -width * 0.5 + (ix / nx) * width
            vy = math.sin((vx / wave_pitch) * math.tau) * amp
            if iz in (0, nz):
                vy += math.sin(vx * 35.0) * 0.00035
            row.append((bm.verts.new((vx, vy, vz)), (ix / nx) * width, (iz / nz) * height))
        grid.append(row)

    for iz in range(nz):
        for ix in range(nx):
            pts = (grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1])
            f = bm.faces.new(tuple(p[0] for p in pts))
            for loop, p in zip(f.loops, pts):
                loop[uv_layer].uv = (p[1], p[2])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    link_to(obj, col)
    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_corrugated_trapezoid_slope(name, bot_w, top_w, slope_len, wave_pitch=0.0125, amp=0.0032, thickness=0.0018, col=None, mat=None):
    """Single-sided clean corrugated roof slope with flat non-overlapping trapezoid UVs (ZERO overlap!)."""
    nx = max(18, int(round((bot_w / wave_pitch) * 4)))
    nz = 4
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    grid = []
    for iz in range(nz + 1):
        t = iz / nz
        w_row = bot_w * (1.0 - t) + top_w * t
        vz = t * slope_len
        row = []
        for ix in range(nx + 1):
            u = ix / nx
            vx = (u - 0.5) * w_row
            vy = math.sin((vx / wave_pitch) * math.tau) * amp
            row.append((bm.verts.new((vx, vy, vz)), vx, vz))
        grid.append(row)

    for iz in range(nz):
        for ix in range(nx):
            pts = (grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1])
            f = bm.faces.new(tuple(p[0] for p in pts))
            for loop, p in zip(f.loops, pts):
                loop[uv_layer].uv = (p[1], p[2])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    link_to(obj, col)
    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_hand_sculpted_box(name, size, loc, bevel_w=0.004, disp_strength=0.0022, col=None, mat=None, subsurf_levels=0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    link_to(obj, col)

    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = bevel_w
    bev.segments = 2

    if subsurf_levels > 0:
        sub = obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.subdivision_type = 'SIMPLE'
        sub.levels = subsurf_levels
        sub.render_levels = subsurf_levels

        tex = bpy.data.textures.new(f"{name}_DispTex", type='CLOUDS')
        tex.noise_scale = 0.09
        tex.noise_depth = 3

        disp = obj.modifiers.new("Displace", 'DISPLACE')
        disp.texture = tex
        disp.texture_coords = 'OBJECT'
        disp.strength = disp_strength

    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_wood_pole(name, p_start, p_end, r_bot=0.011, r_top=0.0095, crook=0.0035, col=None, mat=None):
    p0 = Vector(p_start)
    p1 = Vector(p_end)
    mid = (p0 + p1) * 0.5 + Vector((
        random.uniform(-crook, crook),
        random.uniform(-crook, crook),
        random.uniform(-crook * 0.4, crook * 0.4),
    ))

    curve_data = bpy.data.curves.new(f"{name}_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = 6
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = 2
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(2)
    pts = [p0, mid, p1]
    radii = [r_bot, (r_bot + r_top) * 0.52, r_top]
    for i, (pt, rad) in enumerate(zip(pts, radii)):
        spline.points[i].co = (pt.x, pt.y, pt.z, 1.0)
        spline.points[i].radius = rad
    spline.use_endpoint_u = True

    obj = bpy.data.objects.new(name, curve_data)
    link_to(obj, col)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.active_object
    obj.select_set(False)
    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_rope_lashing(name, center, radius=0.015, turns=4, col=None, mat=None):
    bm = bmesh.new()
    for t in range(turns):
        angle_tilt = (t - (turns - 1) * 0.5) * 0.28
        mat_rot = Euler((0.45 + angle_tilt, 0.35 - angle_tilt * 0.7, t * 0.6)).to_matrix().to_4x4()
        segs = 12
        ring_verts = []
        r_tube = 0.0024
        for i in range(segs):
            a = (i / segs) * math.tau
            cx = math.cos(a) * radius
            cy = math.sin(a) * radius
            sub_ring = []
            for j in range(5):
                b = (j / 5) * math.tau
                lx = cx + math.cos(a) * math.cos(b) * r_tube
                ly = cy + math.sin(a) * math.cos(b) * r_tube
                lz = math.sin(b) * r_tube
                v = mat_rot @ Vector((lx, ly, lz)) + Vector(center)
                sub_ring.append(bm.verts.new(v))
            ring_verts.append(sub_ring)
        for i in range(segs):
            ni = (i + 1) % segs
            for j in range(5):
                nj = (j + 1) % 5
                bm.faces.new((ring_verts[i][j], ring_verts[ni][j], ring_verts[ni][nj], ring_verts[i][nj]))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_to(obj, col)
    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_simulated_hanging_cloth(name, center_x, pole_y, pole_z, width, drop_h, pole_r, col, mat, wind_seed=1.0):
    segs_x = 12
    segs_arc = 6
    segs_hang = 12

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    profile = []
    back_drop = drop_h * 0.86
    r_wrap = pole_r + 0.0018
    for i in range(segs_hang, 0, -1):
        frac = i / segs_hang
        profile.append((pole_y - r_wrap, pole_z - frac * back_drop, False, frac, -1.0))

    for i in range(segs_arc + 1):
        ang = math.pi - (i / segs_arc) * math.pi
        profile.append((pole_y + math.cos(ang) * r_wrap, pole_z + math.sin(ang) * r_wrap, True, 0.0, 0.0))

    for i in range(1, segs_hang + 1):
        frac = i / segs_hang
        profile.append((pole_y + r_wrap, pole_z - frac * drop_h, False, frac, 1.0))

    n_prof = len(profile)
    grid = []
    for ip, (py, pz, is_pin, frac, side_sgn) in enumerate(profile):
        row = []
        v_coord = (ip / max(1, n_prof - 1)) * (drop_h * 2.0)
        for ix in range(segs_x + 1):
            u = ix / segs_x
            edge_gather = 1.0 - 0.035 * math.sin(frac * math.pi)
            px = center_x + (u - 0.5) * width * edge_gather
            if is_pin:
                dy = 0.0
                dz = 0.0
            else:
                fold1 = math.sin(u * math.tau * 2.5 + wind_seed) * 0.0030 * (frac ** 0.85)
                fold2 = math.sin(u * math.tau * 5.0 + wind_seed * 1.9 + frac * 1.6) * 0.0013 * frac
                sway = side_sgn * math.sin(frac * math.pi) * 0.0024 + math.sin(frac * 2.2 + wind_seed) * 0.0020 * frac
                dy = fold1 + fold2 + sway
                dz = math.sin(u * math.tau * 2.0 + wind_seed) * 0.0016 * (frac ** 1.2)
            row.append((bm.verts.new((px, py + dy, pz + dz)), u * width, v_coord))
        grid.append(row)

    for ip in range(n_prof - 1):
        for ix in range(segs_x):
            pts = (grid[ip][ix], grid[ip][ix + 1], grid[ip + 1][ix + 1], grid[ip + 1][ix])
            f = bm.faces.new(tuple(p[0] for p in pts))
            for loop, p in zip(f.loops, pts):
                loop[uv_layer].uv = (p[1], p[2])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    link_to(obj, col)
    set_smooth(obj, True)

    pin_vg = obj.vertex_groups.new(name="PinTop")
    for idx, v in enumerate(obj.data.vertices):
        if v.co.z >= pole_z - 0.006:
            pin_vg.add([idx], 1.0, 'REPLACE')

    cloth = obj.modifiers.new("Cloth", 'CLOTH')
    cloth.settings.quality = 5
    cloth.settings.mass = 0.30
    cloth.settings.tension_stiffness = 18.0
    cloth.settings.compression_stiffness = 18.0
    cloth.settings.bending_stiffness = 2.2
    cloth.settings.air_damping = 4.5
    cloth.settings.vertex_group_mass = "PinTop"
    cloth.collision_settings.use_collision = False

    if mat:
        obj.data.materials.append(mat)
    return obj


def create_aluminum_kolshi(name, loc, radius=0.022, col=None, mat=None):
    profile_pts = [
        (0.000, 0.000),
        (0.48 * radius, 0.000),
        (0.95 * radius, 0.42 * radius),
        (1.02 * radius, 0.88 * radius),
        (0.76 * radius, 1.38 * radius),
        (0.45 * radius, 1.62 * radius),
        (0.64 * radius, 1.86 * radius),
        (0.56 * radius, 1.92 * radius),
        (0.38 * radius, 1.62 * radius),
    ]
    bm = bmesh.new()
    segs = 20
    rings = []
    for r, z in profile_pts:
        if r == 0.0:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            rings.append([bm.verts.new((math.cos((i / segs) * math.tau) * r, math.sin((i / segs) * math.tau) * r, z)) for i in range(segs)])

    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((rings[0][0], rings[1][ni], rings[1][i]))
    for k in range(1, len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    link_to(obj, col)
    set_smooth(obj, True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_wooden_piri_stool(name, loc, col, mat):
    create_hand_sculpted_box(f"{name}_Top", (0.064, 0.040, 0.009), (loc[0], loc[1], loc[2] + 0.016), 0.0016, 0.0, col, mat)
    create_hand_sculpted_box(f"{name}_LegL", (0.009, 0.034, 0.014), (loc[0] - 0.022, loc[1], loc[2] + 0.007), 0.0012, 0.0, col, mat)
    create_hand_sculpted_box(f"{name}_LegR", (0.009, 0.034, 0.014), (loc[0] + 0.022, loc[1], loc[2] + 0.007), 0.0012, 0.0, col, mat)


# ---------------------------------------------------------------------------
# 4. ASSEMBLE EXACT MIDDLE MODEL TINER GHOR (0.84 × 0.38 × 0.24 + 0.15 veranda)
# ---------------------------------------------------------------------------
def build_tiner_ghor(house_col):
    # Exact Middle Model dimensions (src/models/middleIdealHome.js lines 347-357)
    width = 0.84
    depth = 0.38
    wall_h = 0.24
    veranda_d = 0.15
    plinth_h = 0.056
    lower_wall_h = wall_h * 0.74
    frieze_h = wall_h - lower_wall_h
    wave_pitch = 0.0125

    mat_tin_wall = make_weathered_tin_material("Mat_TinWall", rust_strength=0.45, seed_shift=1.2)
    mat_tin_roof = make_weathered_tin_material("Mat_TinRoof", rust_strength=0.58, seed_shift=4.7)
    mat_flashing = make_weathered_tin_material("Mat_TinFlashing", rust_strength=0.68, seed_shift=8.1)
    mat_chatai = make_bamboo_chatai_material("Mat_BambooChatai")
    mat_mud = make_mud_plinth_material("Mat_MudBhita")
    mat_dark_wood = make_wood_material("Mat_DarkTimber", (0.065, 0.038, 0.020), (0.16, 0.095, 0.052), roughness=0.88)
    mat_post_wood = make_wood_material("Mat_VerandaPost", (0.16, 0.09, 0.042), (0.35, 0.215, 0.105), roughness=0.86)
    mat_rope = make_wood_material("Mat_CoirRope", (0.075, 0.045, 0.022), (0.16, 0.10, 0.05), roughness=0.96)
    mat_kolshi = make_aluminum_kolshi_material("Mat_AluminumKolshi")

    mat_dark_interior = bpy.data.materials.new("Mat_DarkInterior")
    mat_dark_interior.use_nodes = True
    mat_dark_interior.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.028, 0.020, 0.014, 1.0)
    mat_dark_interior.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.98
    mat_dark_interior.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.0

    # 1. HAND-PLASTERED CLAY MUD BHITA PLINTH + 2 STEPS
    total_d = depth + veranda_d
    plinth_y = veranda_d * 0.5
    create_hand_sculpted_box(
        "Bhita_Plinth",
        (width + 0.075, total_d + 0.055, plinth_h),
        (0.0, plinth_y, plinth_h * 0.5),
        bevel_w=0.0055,
        disp_strength=0.0032,
        col=house_col,
        mat=mat_mud,
        subsurf_levels=1,
    )

    front_plinth_y = depth * 0.5 + veranda_d + 0.027
    step_x = width * 0.10
    step_w = width * 0.24
    create_hand_sculpted_box(
        "Bhita_Step1",
        (step_w, 0.044, plinth_h * 0.56),
        (step_x, front_plinth_y + 0.020, plinth_h * 0.28),
        bevel_w=0.004,
        disp_strength=0.0020,
        col=house_col,
        mat=mat_mud,
        subsurf_levels=1,
    )
    create_hand_sculpted_box(
        "Bhita_Step2",
        (step_w * 1.04, 0.042, plinth_h * 0.28),
        (step_x, front_plinth_y + 0.055, plinth_h * 0.14),
        bevel_w=0.0035,
        disp_strength=0.0018,
        col=house_col,
        mat=mat_mud,
        subsurf_levels=1,
    )

    # 2. DARK INTERIOR CORE
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, plinth_h + wall_h * 0.5))
    core = bpy.context.active_object
    core.name = "House_InteriorCore"
    core.scale = (width - 0.016, depth - 0.016, wall_h - 0.008)
    bpy.ops.object.transform_apply(scale=True)
    link_to(core, house_col)
    core.data.materials.append(mat_dark_interior)

    # 3. 3D CORRUGATED GALVANIZED TIN WALLS
    front_wall = create_corrugated_panel("Wall_Front_Tin", width, lower_wall_h, wave_pitch, 0.0029, 0.0017, house_col, mat_tin_wall)
    front_wall.location = (0.0, depth * 0.5, plinth_h + lower_wall_h * 0.5)

    back_wall = create_corrugated_panel("Wall_Back_Tin", width, lower_wall_h, wave_pitch, 0.0029, 0.0017, house_col, mat_tin_wall)
    back_wall.location = (0.0, -depth * 0.5, plinth_h + lower_wall_h * 0.5)
    back_wall.rotation_euler = (0.0, 0.0, math.pi)

    left_wall = create_corrugated_panel("Wall_Left_Tin", depth, wall_h, wave_pitch, 0.0029, 0.0017, house_col, mat_tin_wall)
    left_wall.location = (-width * 0.5, 0.0, plinth_h + wall_h * 0.5)
    left_wall.rotation_euler = (0.0, 0.0, math.pi * 0.5)

    right_wall = create_corrugated_panel("Wall_Right_Tin", depth, wall_h, wave_pitch, 0.0029, 0.0017, house_col, mat_tin_wall)
    right_wall.location = (width * 0.5, 0.0, plinth_h + wall_h * 0.5)
    right_wall.rotation_euler = (0.0, 0.0, -math.pi * 0.5)

    # 4. WOVEN BAMBOO MAT FRIEZE (Chatai)
    create_hand_sculpted_box(
        "Frieze_BambooChatai",
        (width + 0.008, depth + 0.008, frieze_h + 0.006),
        (0.0, 0.0, plinth_h + lower_wall_h + frieze_h * 0.5),
        bevel_w=0.0014,
        disp_strength=0.0,
        col=house_col,
        mat=mat_chatai,
    )

    create_hand_sculpted_box(
        "Beam_FrontTie",
        (width + 0.016, 0.015, 0.011),
        (0.0, depth * 0.5 + 0.004, plinth_h + lower_wall_h),
        0.0014, 0.0, house_col, mat_dark_wood
    )
    for sx in (-1, 1):
        for sy in (-1, 1):
            create_hand_sculpted_box(
                f"Post_Corner_{sx}_{sy}",
                (0.014, 0.014, wall_h),
                (sx * (width * 0.5 + 0.003), sy * (depth * 0.5 + 0.003), plinth_h + wall_h * 0.5),
                0.0014, 0.0, house_col, mat_dark_wood
            )

    # 5. RECESSED DOORWAY & SHUTTERED WINDOWS (Side recess offset proud of corrugated crests -> ZERO clipping!)
    door_x = width * 0.10
    door_w = width * 0.165
    door_h = lower_wall_h * 0.89
    wy = depth * 0.5 + 0.006

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(door_x, wy - 0.001, plinth_h + door_h * 0.5))
    d_rec = bpy.context.active_object
    d_rec.name = "Door_Recess"
    d_rec.scale = (door_w, 0.014, door_h)
    bpy.ops.object.transform_apply(scale=True)
    link_to(d_rec, house_col)
    d_rec.data.materials.append(mat_dark_interior)

    create_hand_sculpted_box("Door_FrameL", (0.012, 0.022, door_h + 0.008), (door_x - door_w * 0.5, wy + 0.002, plinth_h + door_h * 0.5), 0.0014, 0.0, house_col, mat_dark_wood)
    create_hand_sculpted_box("Door_FrameR", (0.012, 0.022, door_h + 0.008), (door_x + door_w * 0.5, wy + 0.002, plinth_h + door_h * 0.5), 0.0014, 0.0, house_col, mat_dark_wood)
    create_hand_sculpted_box("Door_FrameTop", (door_w + 0.024, 0.022, 0.013), (door_x, wy + 0.002, plinth_h + door_h + 0.003), 0.0014, 0.0, house_col, mat_dark_wood)
    door_leaf = create_hand_sculpted_box("Door_Leaf", (door_w * 0.84, 0.010, door_h * 0.94), (door_x + 0.003, wy - 0.002, plinth_h + door_h * 0.48), 0.0012, 0.0, house_col, mat_dark_wood)
    door_leaf.rotation_euler = (0.0, 0.0, 0.14)

    def add_window(wname, wx, wy_pos, wz, rot_z=0.0):
        win_w = width * 0.125
        win_h = lower_wall_h * 0.44
        piv = bpy.data.objects.new(wname, None)
        piv.location = (wx, wy_pos, wz)
        piv.rotation_euler = (0.0, 0.0, rot_z)
        link_to(piv, house_col)

        # Dark backing sits strictly proud of the corrugated tin wall crest (+0.0045 locally)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0025, 0.0))
        rec = bpy.context.active_object
        rec.name = f"{wname}_Recess"
        rec.scale = (win_w, 0.010, win_h)
        bpy.ops.object.transform_apply(scale=True)
        link_to(rec, house_col)
        rec.data.materials.append(mat_dark_interior)
        rec.parent = piv

        ft = 0.010
        parts = [
            (f"{wname}_Top", (win_w + ft * 2, 0.020, ft), (0.0, 0.006, win_h * 0.5)),
            (f"{wname}_Bot", (win_w + ft * 2, 0.022, ft), (0.0, 0.007, -win_h * 0.5)),
            (f"{wname}_L", (ft, 0.020, win_h), (-win_w * 0.5, 0.006, 0.0)),
            (f"{wname}_R", (ft, 0.020, win_h), (win_w * 0.5, 0.006, 0.0)),
            (f"{wname}_MullionV", (0.0055, 0.012, win_h), (0.0, 0.005, 0.0)),
            (f"{wname}_MullionH", (win_w, 0.012, 0.0055), (0.0, 0.005, 0.0)),
        ]
        for pname, psize, ploc in parts:
            p = create_hand_sculpted_box(pname, psize, ploc, 0.001, 0.0, house_col, mat_dark_wood)
            p.parent = piv

    add_window("Win_FrontL", -width * 0.21, depth * 0.5 + 0.004, plinth_h + lower_wall_h * 0.58, 0.0)
    add_window("Win_FrontR", width * 0.34, depth * 0.5 + 0.004, plinth_h + lower_wall_h * 0.58, 0.0)
    add_window("Win_SideL", -width * 0.5 - 0.004, 0.0, plinth_h + lower_wall_h * 0.56, math.pi * 0.5)
    add_window("Win_SideR", width * 0.5 + 0.004, 0.0, plinth_h + lower_wall_h * 0.56, -math.pi * 0.5)

    # 6. AUTHENTIC 4-SLOPED CHAR-CHALA CORRUGATED TIN MAIN ROOF
    roof_h = wall_h * 0.58
    overhang = 0.056
    r_w = width + overhang * 2.0
    r_d = depth + overhang * 2.0
    ridge_len = max(width * 0.52, width - depth * 0.68)
    eave_z = plinth_h + wall_h - 0.005

    fb_run = r_d * 0.5
    fb_slope = math.hypot(fb_run, roof_h)
    fb_pitch = math.atan2(fb_run, roof_h)

    r_front = create_corrugated_trapezoid_slope("Roof_Main_Front", r_w, ridge_len, fb_slope, wave_pitch, 0.0032, 0.0018, house_col, mat_tin_roof)
    r_front.location = (0.0, r_d * 0.5, eave_z)
    r_front.rotation_euler = (fb_pitch, 0.0, 0.0)

    r_back = create_corrugated_trapezoid_slope("Roof_Main_Back", r_w, ridge_len, fb_slope, wave_pitch, 0.0032, 0.0018, house_col, mat_tin_roof)
    r_back.location = (0.0, -r_d * 0.5, eave_z)
    r_back.rotation_euler = (fb_pitch, 0.0, math.pi)

    lr_run = (r_w - ridge_len) * 0.5
    lr_slope = math.hypot(lr_run, roof_h)
    lr_pitch = math.atan2(lr_run, roof_h)

    r_left = create_corrugated_trapezoid_slope("Roof_Main_Left", r_d, 0.004, lr_slope, wave_pitch, 0.0032, 0.0018, house_col, mat_tin_roof)
    r_left.location = (-r_w * 0.5, 0.0, eave_z)
    r_left.rotation_euler = (lr_pitch, 0.0, math.pi * 0.5)

    r_right = create_corrugated_trapezoid_slope("Roof_Main_Right", r_d, 0.004, lr_slope, wave_pitch, 0.0032, 0.0018, house_col, mat_tin_roof)
    r_right.location = (r_w * 0.5, 0.0, eave_z)
    r_right.rotation_euler = (lr_pitch, 0.0, -math.pi * 0.5)

    create_hand_sculpted_box(
        "Roof_RidgeCap",
        (ridge_len + 0.016, 0.020, 0.011),
        (0.0, 0.0, eave_z + roof_h + 0.003),
        0.0028, 0.0, house_col, mat_flashing
    )
    hip_ends = [
        ((-ridge_len * 0.5, 0.0, eave_z + roof_h), (-r_w * 0.5, r_d * 0.5, eave_z)),
        ((-ridge_len * 0.5, 0.0, eave_z + roof_h), (-r_w * 0.5, -r_d * 0.5, eave_z)),
        ((ridge_len * 0.5, 0.0, eave_z + roof_h), (r_w * 0.5, r_d * 0.5, eave_z)),
        ((ridge_len * 0.5, 0.0, eave_z + roof_h), (r_w * 0.5, -r_d * 0.5, eave_z)),
    ]
    for hi, (pa, pb) in enumerate(hip_ends):
        create_wood_pole(f"Roof_HipFlashing_{hi}", pa, pb, 0.007, 0.007, crook=0.0004, col=house_col, mat=mat_flashing)

    # 7. FRONT COVERED VERANDA (Baranda) + CORRUGATED VERANDA ROOF
    vy = depth * 0.5 + veranda_d
    v_post_h = lower_wall_h * 0.90
    post_xs = [-width * 0.45, -width * 0.14, width * 0.18, width * 0.45]

    for i, px in enumerate(post_xs):
        create_wood_pole(
            f"Veranda_Post_{i}",
            (px, vy - 0.010, plinth_h - 0.004),
            (px, vy - 0.010, plinth_h + v_post_h - 0.004),
            r_bot=0.0108, r_top=0.0092, crook=0.0028, col=house_col, mat=mat_post_wood
        )

    # Header beam sits cleanly UNDER the sloped veranda roof sheet!
    create_wood_pole(
        "Veranda_HeaderBeam",
        (post_xs[0] - 0.018, vy - 0.010, plinth_h + v_post_h - 0.006),
        (post_xs[-1] + 0.018, vy - 0.010, plinth_h + v_post_h - 0.006),
        r_bot=0.0075, r_top=0.0072, crook=0.0014, col=house_col, mat=mat_post_wood
    )

    v_drop = lower_wall_h * 0.18
    v_run = veranda_d + 0.062
    v_slope = math.hypot(v_run, v_drop)
    v_pitch = math.atan2(v_run, v_drop)

    v_roof = create_corrugated_trapezoid_slope(
        "Roof_Veranda_Tin",
        width + overhang * 1.25,
        width + overhang * 1.25,
        v_slope,
        wave_pitch,
        0.0030,
        0.0017,
        house_col,
        mat_tin_roof,
    )
    v_roof.location = (0.0, vy + 0.044, plinth_h + v_post_h + 0.004)
    v_roof.rotation_euler = (v_pitch, 0.0, 0.0)

    # 8. ROPE-LASHED DRYING POLE + 3 GRAVITY-DRAPED COTTON TOWELS (ref-03!)
    pole_y = vy + 0.048
    pole_z = plinth_h + v_post_h * 0.72
    pole_left_x = -width * 0.44
    pole_right_x = width * 0.44

    for side, rx in (("L", pole_left_x), ("R", pole_right_x)):
        create_wood_pole(
            f"Drying_Post_{side}",
            (rx, pole_y, 0.0),
            (rx, pole_y, pole_z + 0.022),
            r_bot=0.0118, r_top=0.0098, crook=0.0030, col=house_col, mat=mat_post_wood
        )
        create_rope_lashing(f"Rope_Lashing_{side}", (rx, pole_y, pole_z), radius=0.0145, turns=4, col=house_col, mat=mat_rope)

    create_wood_pole(
        "Drying_Pole_Horizontal",
        (pole_left_x - 0.028, pole_y, pole_z),
        (pole_right_x + 0.028, pole_y, pole_z),
        r_bot=0.0092, r_top=0.0086, crook=0.0016, col=house_col, mat=mat_post_wood
    )

    cloth_specs = [
        ("Cloth_Teal", -width * 0.28, 0.098, 0.110, (0.020, 0.34, 0.26), 1.3),
        ("Cloth_Yellow", -width * 0.04, 0.082, 0.088, (0.78, 0.54, 0.025), 2.7),
        ("Cloth_Crimson", width * 0.25, 0.110, 0.104, (0.46, 0.048, 0.052), 4.1),
    ]
    cloth_objs = []
    for cname, cx, cw, ch, rgb, wseed in cloth_specs:
        cmat = make_cloth_material(f"Mat_{cname}", rgb)
        cobj = create_simulated_hanging_cloth(cname, cx, pole_y, pole_z, cw, ch, 0.0092, house_col, cmat, wseed)
        cloth_objs.append(cobj)

    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 22
    for f in range(1, 22):
        scene.frame_set(f)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    for cobj in cloth_objs:
        eval_obj = cobj.evaluated_get(depsgraph)
        baked_mesh = bpy.data.meshes.new_from_object(eval_obj)
        cobj.modifiers.clear()
        old_mesh = cobj.data
        cobj.data = baked_mesh
        bpy.data.meshes.remove(old_mesh)
        set_smooth(cobj, True)

    # 9. VERANDA PROPS (Piri stool + 2 hammered aluminum kolshi pitchers)
    create_wooden_piri_stool("Veranda_PiriStool", (-width * 0.18, depth * 0.5 + 0.062, plinth_h), house_col, mat_dark_wood)
    create_aluminum_kolshi("Veranda_Kolshi_Small", (-width * 0.05, depth * 0.5 + 0.056, plinth_h), radius=0.019, col=house_col, mat=mat_kolshi)
    create_aluminum_kolshi("Veranda_Kolshi_Large", (width * 0.01, depth * 0.5 + 0.052, plinth_h), radius=0.025, col=house_col, mat=mat_kolshi)


# ---------------------------------------------------------------------------
# 5. APPLY MODIFIERS, JOIN TO SINGLE MESH, ORIENT (+Z FRONT IN THREE.JS), UV UNWRAP
# ---------------------------------------------------------------------------
def merge_and_prepare_uv(house_col):
    # Clear parent keeping world transform on all child objects (windows)
    for obj in list(house_col.objects):
        if obj.parent is not None:
            mw = obj.matrix_world.copy()
            obj.parent = None
            obj.matrix_world = mw

    # Remove empties
    for obj in list(house_col.objects):
        if obj.type != 'MESH':
            bpy.data.objects.remove(obj, do_unlink=True)

    # Apply all modifiers via evaluated depsgraph; generate clean non-overlapping UVs on parts lacking explicit UVs
    depsgraph = bpy.context.evaluated_depsgraph_get()
    meshes_to_join = []
    for obj in list(house_col.objects):
        if obj.type != 'MESH':
            continue
        if len(obj.modifiers) > 0:
            eval_obj = obj.evaluated_get(depsgraph)
            new_mesh = bpy.data.meshes.new_from_object(eval_obj)
            obj.modifiers.clear()
            old_mesh = obj.data
            obj.data = new_mesh
            bpy.data.meshes.remove(old_mesh)

        # Objects without our explicit flat bmesh UVs (boxes, posts, kolshi, rope) get crisp 60-deg Smart UV!
        has_custom_uv = obj.name.startswith(("Wall_", "Roof_Main_", "Roof_Veranda_", "Cloth_")) and len(obj.data.uv_layers) > 0
        if not has_custom_uv:
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            if len(obj.data.uv_layers) == 0:
                obj.data.uv_layers.new(name="UVMap")
            else:
                obj.data.uv_layers[0].name = "UVMap"
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(angle_limit=math.radians(60.0), island_margin=0.004, correct_aspect=True, scale_to_bounds=False)
            bpy.ops.object.mode_set(mode='OBJECT')
        else:
            obj.data.uv_layers[0].name = "UVMap"
        meshes_to_join.append(obj)

    bpy.ops.object.select_all(action='DESELECT')
    for obj in meshes_to_join:
        obj.select_set(True)
    active = meshes_to_join[0]
    bpy.context.view_layer.objects.active = active
    bpy.ops.object.join()

    merged = bpy.context.active_object
    merged.name = "TinerGhor_Middle"

    # Set origin to world (0,0,0), apply transforms
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Pack all non-overlapping UV islands cleanly into [0, 1] with balanced texel density!
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.0045, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    tris = sum(len(p.vertices) - 2 for p in merged.data.polygons)
    print(f"MERGED HOUSE MESH: {merged.name} | Triangles: {tris} | Materials: {len(merged.data.materials)}")
    return merged


# ---------------------------------------------------------------------------
# 6. FULL CYCLES PBR TEXTURE BAKING (BASE COLOR + AO + ROUGHNESS + METALLIC + NORMAL)
# ---------------------------------------------------------------------------
def bake_pbr_maps(scene, obj, res=BAKE_RES):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 6
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = True

    def make_bake_img(name, is_data=True):
        img = bpy.data.images.new(name, width=res, height=res, alpha=False, float_buffer=False)
        img.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
        return img

    img_albedo = make_bake_img("Bake_Albedo", is_data=False)
    img_ao = make_bake_img("Bake_AO", is_data=True)
    img_rough = make_bake_img("Bake_Roughness", is_data=True)
    img_metal = make_bake_img("Bake_Metallic", is_data=True)
    img_normal = make_bake_img("Bake_Normal", is_data=True)

    # Add an active Image Texture target node to EVERY material on the merged mesh
    tex_nodes = []
    saved_links = []
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        out_node = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not out_node or not bsdf:
            continue
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.name = "__BAKE_TARGET__"
        nt.nodes.active = tn
        tex_nodes.append((mat, nt, out_node, bsdf, tn))
        # Remember original Surface link
        orig_from = out_node.inputs["Surface"].links[0].from_socket if out_node.inputs["Surface"].is_linked else None
        saved_links.append((nt, out_node, bsdf, orig_from))

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    def set_target_image(img):
        for _, nt, _, _, tn in tex_nodes:
            tn.image = img
            nt.nodes.active = tn

    def wire_channel_to_emit(socket_name):
        """Temporarily route a Principled BSDF input directly to Emission -> Surface for exact data/albedo baking."""
        temp_nodes = []
        for _, nt, out_node, bsdf, _ in tex_nodes:
            inp = bsdf.inputs[socket_name]
            emit = nt.nodes.new("ShaderNodeEmission")
            temp_nodes.append((nt, emit))
            if inp.is_linked:
                src = inp.links[0].from_socket
                nt.links.new(src, emit.inputs["Color"])
            else:
                val = inp.default_value
                if isinstance(val, (float, int)):
                    emit.inputs["Color"].default_value = (val, val, val, 1.0)
                else:
                    emit.inputs["Color"].default_value = (val[0], val[1], val[2], 1.0)
            nt.links.new(emit.outputs["Emission"], out_node.inputs["Surface"])
        return temp_nodes

    def restore_surface_links(temp_nodes):
        for nt, out_node, bsdf, orig_from in saved_links:
            if orig_from:
                nt.links.new(orig_from, out_node.inputs["Surface"])
        for nt, node in temp_nodes:
            nt.nodes.remove(node)

    # 1) Bake TRUE Base Color (handles metals + dielectrics!)
    print("Baking Base Color (EMIT pass)...")
    scene.cycles.samples = 6
    set_target_image(img_albedo)
    tmp = wire_channel_to_emit("Base Color")
    bpy.ops.object.bake(type='EMIT')
    restore_surface_links(tmp)

    # 2) Bake Roughness
    print("Baking Roughness (EMIT pass)...")
    scene.cycles.samples = 2
    set_target_image(img_rough)
    tmp = wire_channel_to_emit("Roughness")
    bpy.ops.object.bake(type='EMIT')
    restore_surface_links(tmp)

    # 3) Bake Metallic
    print("Baking Metallic (EMIT pass)...")
    scene.cycles.samples = 2
    set_target_image(img_metal)
    tmp = wire_channel_to_emit("Metallic")
    bpy.ops.object.bake(type='EMIT')
    restore_surface_links(tmp)

    # 4) Bake Scene-Wide Ambient Occlusion
    print("Baking Ambient Occlusion (AO pass)...")
    scene.cycles.samples = 16
    scene.world = bpy.data.worlds.new("BakeWorld")
    scene.world.light_settings.distance = 0.14
    set_target_image(img_ao)
    bpy.ops.object.bake(type='AO')

    # 5) Bake Tangent-Space Normal Map (captures chatai weave, clay grit, rust pitting, timber bark, cloth weave!)
    print("Baking Tangent-Space Normal Map...")
    scene.cycles.samples = 4
    set_target_image(img_normal)
    bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')

    # Composite gentle AO into Albedo AND pack glTF ORM (R=AO, G=Roughness, B=Metallic) via NumPy!
    print("Packing ORM (R=AO, G=Roughness, B=Metallic) & enhancing Albedo crevices...")
    n_px = res * res
    albedo_arr = np.empty(n_px * 4, dtype=np.float32)
    ao_arr = np.empty(n_px * 4, dtype=np.float32)
    rough_arr = np.empty(n_px * 4, dtype=np.float32)
    metal_arr = np.empty(n_px * 4, dtype=np.float32)

    img_albedo.pixels.foreach_get(albedo_arr)
    img_ao.pixels.foreach_get(ao_arr)
    img_rough.pixels.foreach_get(rough_arr)
    img_metal.pixels.foreach_get(metal_arr)

    albedo_rgba = albedo_arr.reshape((n_px, 4))
    ao_val = np.clip(ao_arr.reshape((n_px, 4))[:, 0], 0.0, 1.0)
    rough_val = np.clip(rough_arr.reshape((n_px, 4))[:, 0], 0.08, 1.0)
    metal_val = np.clip(metal_arr.reshape((n_px, 4))[:, 0], 0.0, 1.0)

    # Subtle contact AO baked into albedo (0.58 + 0.42 * ao) so Three.js looks deep & handcrafted!
    ao_soft = 0.56 + 0.44 * ao_val
    albedo_rgba[:, 0] = np.clip(albedo_rgba[:, 0] * ao_soft, 0.0, 1.0)
    albedo_rgba[:, 1] = np.clip(albedo_rgba[:, 1] * ao_soft, 0.0, 1.0)
    albedo_rgba[:, 2] = np.clip(albedo_rgba[:, 2] * ao_soft, 0.0, 1.0)
    img_albedo.pixels.foreach_set(albedo_rgba.ravel())
    img_albedo.pack()

    orm_rgba = np.ones((n_px, 4), dtype=np.float32)
    orm_rgba[:, 0] = np.clip(0.35 + 0.65 * ao_val, 0.0, 1.0)   # R = Occlusion
    orm_rgba[:, 1] = rough_val                                  # G = Roughness
    orm_rgba[:, 2] = metal_val                                  # B = Metallic
    img_orm = make_bake_img("Bake_ORM", is_data=True)
    img_orm.pixels.foreach_set(orm_rgba.ravel())
    img_orm.pack()
    img_normal.pack()

    # Build ONE clean glTF-native Principled BSDF material (double-sided for thin corrugated eaves, 1 WebGL draw call!)
    baked_mat = bpy.data.materials.new("Mat_TinerGhor_BakedPBR")
    baked_mat.use_nodes = True
    baked_mat.use_backface_culling = False
    nt = baked_mat.node_tree
    nt.nodes.clear()

    m_out = nt.nodes.new("ShaderNodeOutputMaterial")
    m_bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(m_bsdf.outputs["BSDF"], m_out.inputs["Surface"])

    n_alb = nt.nodes.new("ShaderNodeTexImage")
    n_alb.image = img_albedo
    nt.links.new(n_alb.outputs["Color"], m_bsdf.inputs["Base Color"])

    n_orm = nt.nodes.new("ShaderNodeTexImage")
    n_orm.image = img_orm
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(n_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], m_bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], m_bsdf.inputs["Metallic"])

    # Native glTF Occlusion group so glTF exporter writes occlusionTexture sharing ORM image!
    gltf_ng = bpy.data.node_groups.new("glTF Material Output", 'ShaderNodeTree')
    gltf_ng.interface.new_socket(name="Occlusion", in_out='INPUT', socket_type='NodeSocketFloat')
    g_node = nt.nodes.new("ShaderNodeGroup")
    g_node.node_tree = gltf_ng
    nt.links.new(sep.outputs["Red"], g_node.inputs["Occlusion"])

    n_nrm = nt.nodes.new("ShaderNodeTexImage")
    n_nrm.image = img_normal
    nrm_map = nt.nodes.new("ShaderNodeNormalMap")
    nrm_map.inputs["Strength"].default_value = 0.85
    nt.links.new(n_nrm.outputs["Color"], nrm_map.inputs["Color"])
    nt.links.new(nrm_map.outputs["Normal"], m_bsdf.inputs["Normal"])

    # Replace all material slots on merged mesh with ONE single baked material!
    obj.data.materials.clear()
    obj.data.materials.append(baked_mat)

    # Clean unused temp images
    for tmp_img in (img_ao, img_rough, img_metal):
        bpy.data.images.remove(tmp_img)

    return baked_mat


# ---------------------------------------------------------------------------
# 7. ORIENT FOR THREE.JS (+Z FRONT), EXPORT WEBP GLB, AND RENDER VERIFY SHOT
# ---------------------------------------------------------------------------
def orient_export_and_verify(scene, obj):
    # Currently front of house is +Y in Blender.
    # glTF export (export_yup=True) maps Blender (x, y, z) -> Three.js (x, z, -y).
    # Rotate 180 deg around Z so front faces -Y in Blender -> +Z in Three.js!
    obj.rotation_euler = (0.0, 0.0, math.pi)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

    # Compute exact Three.js bounding box verification
    xs = [v.co.x for v in obj.data.vertices]
    ys = [-v.co.y for v in obj.data.vertices]  # Three.js Z
    zs = [v.co.z for v in obj.data.vertices]   # Three.js Y
    print(f"THREE.JS BOUNDS -> X:[{min(xs):.3f}, {max(xs):.3f}] Y(up):[{min(zs):.3f}, {max(zs):.3f}] Z(front+):[{min(ys):.3f}, {max(ys):.3f}]")

    # Export clean offline-compatible GLB with embedded WebP textures (NO Draco required!)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials='EXPORT',
        export_image_format='WEBP',
        export_image_quality=84,
        export_draco_mesh_compression_enable=False,
    )
    size_kb = os.path.getsize(OUT_GLB) / 1024.0
    print(f"EXPORTED BAKED PBR GLB: {OUT_GLB} | Size: {size_kb:.1f} KB")

    # Render fast verification image of the FINAL BAKED MESH (using real Poly Haven HDRI!)
    hdr_path = os.path.join(PROJECT_ROOT, "src", "assets", "env-daylight.hdr")
    world = bpy.data.worlds.new("VerifyHDRI")
    scene.world = world
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    wout = wnt.nodes.new("ShaderNodeOutputWorld")
    wbg = wnt.nodes.new("ShaderNodeBackground")
    wbg.inputs["Strength"].default_value = 0.85
    wenv = wnt.nodes.new("ShaderNodeTexEnvironment")
    wenv.image = bpy.data.images.load(hdr_path)
    wnt.links.new(wenv.outputs["Color"], wbg.inputs["Color"])
    wnt.links.new(wbg.outputs["Background"], wout.inputs["Surface"])

    # Warm sun key matching Three.js studio light
    sun_data = bpy.data.lights.new("VerifySun", type='SUN')
    sun_data.energy = 2.6
    sun_data.color = (1.0, 0.94, 0.82)
    sun_obj = bpy.data.objects.new("VerifySun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(12), math.radians(-145))
    scene.collection.objects.link(sun_obj)

    # Neutral ground plane for shadow verification
    bpy.ops.mesh.primitive_plane_add(size=3.0, location=(0.0, 0.0, 0.0))
    gnd = bpy.context.active_object
    gmat = bpy.data.materials.new("VerifyGround")
    gmat.use_nodes = True
    gmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.42, 0.31, 0.16, 1.0)
    gmat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    gnd.data.materials.append(gmat)

    # Camera looking at -Y (which is now front of house!)
    cam_data = bpy.data.cameras.new("VerifyCam")
    cam_data.lens = 54.0
    cam = bpy.data.objects.new("VerifyCam", cam_data)
    cam.location = (0.92, -1.28, 0.52)
    cam.rotation_euler = (Vector((0.0, -0.06, 0.18)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam

    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 650
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = -0.35
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = VERIFY_PNG
    bpy.ops.render.render(write_still=True)
    print(f"VERIFICATION RENDER SAVED: {VERIFY_PNG}")


def main():
    scene, house_col = reset_scene()
    build_tiner_ghor(house_col)
    merged = merge_and_prepare_uv(house_col)
    bake_pbr_maps(scene, merged, res=BAKE_RES)
    orient_export_and_verify(scene, merged)
    print("ALL DONE!")


if __name__ == "__main__":
    main()
