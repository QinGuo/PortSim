#!/usr/bin/env python3
"""
Blender 5.3 generator for Ah Tang's Corner Breakfast Shop (阿棠的早餐铺).
Metric scale: 1.0 unit = 1.0 meter (Three.js applies scale = 1/4.5 = 0.222222).
Origin: (0, 0, 0) at shop interior floor center (lot plinth top y=0.062).
Front streetface: Blender -Y (exported as Three.js +Z with export_yup=True).
"""
import bpy
import bmesh
import math
import os
import json
import struct
import random
from mathutils import Vector, Matrix, Euler

ROOT = "/home/x1-lite/agy/PortSim"
TEX_DIR = os.path.join(ROOT, "art", "source", "textures")
BLEND_PATH = os.path.join(ROOT, "art", "source", "ah_tang_shop.blend")
GLB_RAW_PATH = os.path.join(ROOT, "art", "source", "ah_tang_shop_raw.glb")
GLB_OUT_PATH = os.path.join(ROOT, "art", "runtime", "ah_tang_shop.glb")
SHEET_PATH = os.path.join(ROOT, "art", "docs", "ah_tang_shop_dimensions.png")

os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
os.makedirs(os.path.dirname(SHEET_PATH), exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Procedural 1024x1024 PBR Atlas Generator (Pillow)
# ---------------------------------------------------------------------------
def build_textures():
    from PIL import Image, ImageDraw, ImageFont
    W = H = 1024
    albedo = Image.new("RGB", (W, H), (243, 235, 221))
    rough = Image.new("L", (W, H), 160)
    metal = Image.new("L", (W, H), 0)
    ao = Image.new("L", (W, H), 255)
    height = Image.new("L", (W, H), 128)

    da = ImageDraw.Draw(albedo)
    dr = ImageDraw.Draw(rough)
    dm = ImageDraw.Draw(metal)
    dao = ImageDraw.Draw(ao)
    dh = ImageDraw.Draw(height)
    rng = random.Random(2026)

    def load_cjk_font(size):
        for p in [
            "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc",
            "/usr/share/fonts/google-noto-sans-mono-cjk-vf-fonts/NotoSansMonoCJK-VF.ttc",
            "/usr/share/fonts/google-droid-sans-fonts/DroidSansFallbackFull.ttf",
            "/usr/share/fonts/google-noto-cjk/NotoSansCJK-Bold.ttc",
        ]:
            if os.path.exists(p):
                try:
                    return ImageFont.truetype(p, size)
                except Exception:
                    pass
        return ImageFont.load_default()

    # Tile A: Ivory Glazed Ceramic Wall Tiles [0..512, 0..512]
    tw, th = 64, 32
    for row in range(512 // th):
        off = (tw // 2) if (row % 2) else 0
        for col in range(-1, 512 // tw + 2):
            x0 = col * tw + off
            y0 = row * th
            x1 = min(512, x0 + tw - 3)
            y1 = min(512, y0 + th - 3)
            x0c = max(0, x0)
            if x1 <= x0c or y1 <= y0:
                continue
            v = rng.randint(-9, 7)
            col_rgb = (max(0, min(255, 241 + v)), max(0, min(255, 231 + v)), max(0, min(255, 214 + v)))
            da.rectangle((x0c, y0, x1, y1), fill=col_rgb)
            dr.rectangle((x0c, y0, x1, y1), fill=rng.randint(85, 118))
            dh.rectangle((x0c, y0, x1, y1), fill=rng.randint(155, 185))
            dao.rectangle((x0c, y0, x1, y1), fill=255)
            # Mortar groove outline
            da.rectangle((x0c, y0, x1, y1), outline=(198, 184, 165), width=1)
            dh.rectangle((x0c, y0, x1, y1), outline=95, width=1)
            dao.rectangle((x0c, y0, x1, y1), outline=195, width=1)

    # Tile B: Pine-Green Glazed Dado Tiles [512..1024, 0..256]
    gt = 32
    for row in range(256 // gt):
        for col in range(512 // gt):
            x0 = 512 + col * gt + 1
            y0 = row * gt + 1
            x1 = x0 + gt - 3
            y1 = y0 + gt - 3
            v = rng.randint(-12, 12)
            # Rich emerald/pine glazed variation
            da.rectangle((x0, y0, x1, y1), fill=(max(0, 35 + v), max(0, 99 + v), max(0, 90 + v)))
            da.rectangle((x0 + 2, y0 + 2, x1 - 2, y1 - 2), fill=(max(0, 40 + v), max(0, 108 + v), max(0, 98 + v)))
            dr.rectangle((x0, y0, x1, y1), fill=rng.randint(48, 78))
            dh.rectangle((x0, y0, x1, y1), fill=190)
            dao.rectangle((x0, y0, x1, y1), fill=250)
            dao.rectangle((x0, y0, x1, y1), outline=185, width=1)
            dh.rectangle((x0, y0, x1, y1), outline=80, width=1)

    # Tile C: Warm Oiled Oak Counter & Trim Wood [512..1024, 256..512]
    da.rectangle((512, 256, 1024, 512), fill=(182, 128, 78))
    dr.rectangle((512, 256, 1024, 512), fill=112)
    dh.rectangle((512, 256, 1024, 512), fill=142)
    for p_idx in range(8):
        py = 256 + p_idx * 32
        da.line((512, py, 1024, py), fill=(115, 76, 44), width=2)
        dh.line((512, py, 1024, py), fill=88, width=2)
        dao.line((512, py, 1024, py), fill=190, width=2)
        for g in range(18):
            gy = py + 2 + rng.randint(0, 27)
            shade = rng.randint(-18, 16)
            da.line((512, gy, 1024, gy), fill=(max(0, 178 + shade), max(0, 124 + shade), max(0, 74 + shade)), width=1)
            dh.line((512, gy, 1024, gy), fill=142 + shade // 2, width=1)

    # Tile D: Terracotta Barrel Roof Tiles [0..512, 512..768]
    rw, rh = 32, 32
    for row in range(256 // rh):
        for col in range(512 // rw):
            x0 = col * rw
            y0 = 512 + row * rh
            v = rng.randint(-10, 10)
            for dx in range(rw):
                arch = math.sin((dx / (rw - 1)) * math.pi)
                r_c = int(min(255, max(0, 152 + 60 * arch + v)))
                g_c = int(min(255, max(0, 62 + 32 * arch + v // 2)))
                b_c = int(min(255, max(0, 38 + 20 * arch + v // 2)))
                da.line((x0 + dx, y0, x0 + dx, y0 + rh - 2), fill=(r_c, g_c, b_c))
                dh.line((x0 + dx, y0, x0 + dx, y0 + rh - 2), fill=int(88 + 130 * arch))
                dao.line((x0 + dx, y0, x0 + dx, y0 + rh - 2), fill=int(180 + 75 * arch))
            # Horizontal overlap shadow lip
            da.line((x0, y0 + rh - 2, x0 + rw, y0 + rh - 2), fill=(116, 44, 28), width=2)
            dao.line((x0, y0 + rh - 2, x0 + rw, y0 + rh - 2), fill=145, width=2)
            dh.line((x0, y0 + rh - 2, x0 + rw, y0 + rh - 2), fill=65, width=2)
            dr.rectangle((x0, y0, x0 + rw, y0 + rh), fill=rng.randint(140, 178))

    # Tile E: Striped Persimmon & Ivory Canvas Awning [512..1024, 512..768]
    sw = 64
    for col in range(512 // sw):
        x0 = 512 + col * sw
        is_red = (col % 2 == 0)
        base = (205, 89, 51) if is_red else (244, 236, 222)
        da.rectangle((x0, 512, x0 + sw, 768), fill=base)
        dr.rectangle((x0, 512, x0 + sw, 768), fill=218)
        for wy in range(512, 768, 4):
            weave = rng.randint(-6, 6)
            c = tuple(max(0, min(255, ch + weave)) for ch in base)
            da.line((x0, wy, x0 + sw, wy), fill=c, width=1)
            dh.line((x0, wy, x0 + sw, wy), fill=128 + weave * 2, width=1)
        # Subtle weathering near bottom hem
        for wy in range(740, 768):
            f = (wy - 740) / 28.0
            c = tuple(int(ch * (1.0 - 0.14 * f)) for ch in base)
            da.line((x0, wy, x0 + sw, wy), fill=c)

    # Tile F: Corrugated Steel Roller Shutter [0..256, 768..1024]
    for y in range(768, 1024):
        slat = (y - 768) % 16
        wave = math.sin((slat / 15.0) * math.pi)
        base_v = int(112 + 48 * wave)
        da.line((0, y, 256, y), fill=(base_v - 4, base_v + 4, base_v + 12))
        dh.line((0, y, 256, y), fill=int(75 + 140 * wave))
        dao.line((0, y, 256, y), fill=int(180 + 75 * wave))
        dr.line((0, y, 256, y), fill=int(105 + 32 * (1.0 - wave)))
        dm.line((0, y, 256, y), fill=195)
    # Lock bar & subtle handle crease
    da.rectangle((0, 996, 256, 1024), fill=(68, 80, 92))
    da.rectangle((100, 1002, 156, 1012), fill=(195, 202, 208))

    # Tile G: Woven Bamboo Steamer Texture [256..512, 768..1024]
    da.rectangle((256, 768, 512, 1024), fill=(214, 166, 98))
    dr.rectangle((256, 768, 512, 1024), fill=192)
    for y in range(768, 1024, 16):
        da.rectangle((256, y, 512, y + 6), fill=(182, 132, 70))
        dh.rectangle((256, y, 512, y + 6), fill=158)
        for x in range(256, 512, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                da.rectangle((x, y + 6, x + 14, y + 15), fill=(224, 180, 112))
                dh.rectangle((x, y + 6, x + 14, y + 15), fill=148)
            else:
                da.rectangle((x, y + 6, x + 14, y + 15), fill=(196, 146, 82))
                dh.rectangle((x, y + 6, x + 14, y + 15), fill=118)

    # Tile H: Chalkboard Menu [512..768, 768..1024]
    da.rectangle((512, 768, 768, 1024), fill=(38, 62, 56))
    da.rectangle((522, 778, 758, 1014), outline=(235, 224, 198), width=4)
    dr.rectangle((512, 768, 768, 1024), fill=228)
    f_big = load_cjk_font(36)
    f_sm = load_cjk_font(24)
    da.text((548, 796), "阿棠早点", fill=(248, 222, 152), font=f_big)
    da.line((542, 848, 738, 848), fill=(224, 110, 68), width=3)
    da.text((546, 864), "• 兔子肉包", fill=(248, 242, 228), font=f_sm)
    da.text((546, 904), "• 咸豆浆油条", fill=(248, 242, 228), font=f_sm)
    da.text((546, 944), "• 鲜蒸小笼", fill=(248, 242, 228), font=f_sm)
    # Little chalk bunny doodle
    da.ellipse((690, 956, 728, 992), fill=(248, 242, 228))
    da.ellipse((696, 932, 708, 962), fill=(248, 242, 228))
    da.ellipse((712, 932, 724, 962), fill=(248, 242, 228))

    # Tile I Top: Kraft Takeout Bag w/ Bunny Emblem [768..1024, 768..896]
    da.rectangle((768, 768, 1024, 896), fill=(196, 154, 108))
    dr.rectangle((768, 768, 1024, 896), fill=215)
    # Crisp white bunny emblem centered
    da.ellipse((868, 818, 924, 872), fill=(252, 248, 240))
    da.ellipse((876, 782, 892, 826), fill=(252, 248, 240))
    da.ellipse((900, 782, 916, 826), fill=(252, 248, 240))

    # Tile I Bottom: Closed Plaque ("今日店休") [768..1024, 896..1024]
    da.rectangle((768, 896, 1024, 1024), fill=(243, 235, 221))
    da.rectangle((780, 908, 1012, 1012), outline=(201, 87, 50), width=6)
    dr.rectangle((768, 896, 1024, 1024), fill=175)
    da.text((812, 932), "今日店休", fill=(201, 87, 50), font=load_cjk_font(38))

    # Convert height map to tangent-space normal map
    h_px = height.load()
    normal = Image.new("RGB", (W, H), (128, 128, 255))
    dn = normal.load()
    strength = 2.6
    for y in range(H):
        ym = max(0, y - 1)
        yp = min(H - 1, y + 1)
        for x in range(W):
            xm = max(0, x - 1)
            xp = min(W - 1, x + 1)
            dx = (h_px[xp, y] - h_px[xm, y]) / 255.0 * strength
            dy = (h_px[x, yp] - h_px[x, ym]) / 255.0 * strength
            nx, ny, nz = -dx, dy, 1.0
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            dn[x, y] = (
                int((nx / ln * 0.5 + 0.5) * 255),
                int((ny / ln * 0.5 + 0.5) * 255),
                int((nz / ln * 0.5 + 0.5) * 255),
            )

    orm = Image.merge("RGB", (ao, rough, metal))

    albedo_path = os.path.join(TEX_DIR, "albedo.png")
    normal_path = os.path.join(TEX_DIR, "normal.png")
    orm_path = os.path.join(TEX_DIR, "orm.png")
    # Downscale cleanly to 768x768 for compact crisp WebP atlas
    albedo.resize((768, 768), Image.Resampling.LANCZOS).save(albedo_path)
    normal.resize((768, 768), Image.Resampling.LANCZOS).save(normal_path)
    orm.resize((768, 768), Image.Resampling.LANCZOS).save(orm_path)
    return albedo_path, normal_path, orm_path

# UV atlas rects in Blender UV coordinates: (u0, v0, u1, v1) with slight margin
UV_TILES = {
    "ivory_tile": (0.01, 0.51, 0.49, 0.99),
    "green_tile": (0.51, 0.76, 0.99, 0.99),
    "oak_wood":   (0.51, 0.51, 0.99, 0.74),
    "roof_tile":  (0.01, 0.26, 0.49, 0.49),
    "awning":     (0.505, 0.26, 0.995, 0.49),
    "shutter":    (0.01, 0.01, 0.24, 0.24),
    "bamboo":     (0.26, 0.01, 0.49, 0.24),
    "menu":       (0.51, 0.01, 0.74, 0.24),
    "bag":        (0.76, 0.135, 0.99, 0.24),
    "plaque":     (0.76, 0.01, 0.99, 0.115),
}

# ---------------------------------------------------------------------------
# 2. Scene Helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def ensure_collection(name, parent=None):
    col = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(col)
    return col

def link_obj(obj, parent=None, col=None):
    target = col or bpy.context.scene.collection
    if obj.name not in target.objects:
        target.objects.link(obj)
    for c in list(obj.users_collection):
        if c != target:
            c.objects.unlink(obj)
    if parent:
        obj.parent = parent
    return obj

def make_empty(name, loc, parent=None, col=None, display_size=0.25):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = 'PLAIN_AXES'
    e.empty_display_size = display_size
    e.location = loc
    return link_obj(e, parent, col)

def make_atlas_material(albedo_path, normal_path, orm_path):
    mat = bpy.data.materials.new("Mat_Shop_Atlas")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    img_a = bpy.data.images.load(albedo_path)
    img_a.colorspace_settings.name = 'sRGB'
    img_a.pack()
    ta = nt.nodes.new("ShaderNodeTexImage")
    ta.image = img_a
    nt.links.new(ta.outputs["Color"], bsdf.inputs["Base Color"])

    img_orm = bpy.data.images.load(orm_path)
    img_orm.colorspace_settings.name = 'Non-Color'
    img_orm.pack()
    to = nt.nodes.new("ShaderNodeTexImage")
    to.image = img_orm
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(to.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    img_n = bpy.data.images.load(normal_path)
    img_n.colorspace_settings.name = 'Non-Color'
    img_n.pack()
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = img_n
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.85
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat

def make_vcol_material():
    mat = bpy.data.materials.new("Mat_Shop_TrimProps")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.56
    bsdf.inputs["Metallic"].default_value = 0.04
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Color"
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat

def make_glass_material():
    mat = bpy.data.materials.new("Mat_WindowGlass")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.28, 0.48, 0.56, 0.34)
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Metallic"].default_value = 0.15
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = 0.34
    mat.blend_method = 'BLEND' if hasattr(mat, "blend_method") else 'OPAQUE'
    return mat

def make_glow_material(name, base_rgb, emissive_rgb, strength=2.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.35
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emissive_rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat

# Helper class to batch static geometry into crisp single-material meshes
class MeshBuilder:
    def __init__(self, name, material, use_vcol=False):
        self.name = name
        self.material = material
        self.use_vcol = use_vcol
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.col_layer = self.bm.loops.layers.color.new("Color") if use_vcol else None

    def _finish_faces(self, faces, uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1), front_proj=False):
        u0, v0, u1, v1 = uv_rect
        for f in faces:
            if self.col_layer:
                for loop in f.loops:
                    loop[self.col_layer] = vcol
            if not self.use_vcol:
                n = f.normal
                # Choose dominant projection plane
                coords = []
                for loop in f.loops:
                    p = loop.vert.co
                    if front_proj:
                        coords.append((p.x, p.z))
                    elif abs(n.z) >= abs(n.x) and abs(n.z) >= abs(n.y):
                        coords.append((p.x, p.y))
                    elif abs(n.x) >= abs(n.y):
                        coords.append((p.y, p.z))
                    else:
                        coords.append((p.x, p.z))
                xs = [c[0] for c in coords]
                ys = [c[1] for c in coords]
                min_x, max_x = min(xs), max(xs)
                min_y, max_y = min(ys), max(ys)
                sx = max(0.001, max_x - min_x)
                sy = max(0.001, max_y - min_y)
                for loop, (cx, cy) in zip(f.loops, coords):
                    u = u0 + ((cx - min_x) / sx) * (u1 - u0)
                    v = v0 + ((cy - min_y) / sy) * (v1 - v0)
                    loop[self.uv_layer].uv = (u, v)

    def box(self, center, size, rot=(0, 0, 0), bevel=0.0, uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1), front_proj=False):
        mat = Matrix.Translation(center) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = res["verts"]
        edges = list({e for v in verts for e in v.link_edges})
        faces = list({f for v in verts for f in v.link_faces})
        if bevel > 0.0:
            bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
            faces = list({f for v in verts for f in v.link_faces})
            # Re-gather all faces belonging to newly beveled geometry
            all_f = set(faces)
            for f in list(all_f):
                for e in f.edges:
                    for nf in e.link_faces:
                        all_f.add(nf)
            faces = list(all_f)
        self._finish_faces(faces, uv_rect=uv_rect, vcol=vcol, front_proj=front_proj)

    def box_local(self, center, size, rot=(0, 0, 0), uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1), bevel=0.0, segments=1):
        # Cleaner isolated cube -> optional bevel -> transform -> merge into main bm
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel > 0.0:
            bmesh.ops.bevel(tmp, geom=tmp.edges, offset=bevel, segments=segments, affect='EDGES', clamp_overlap=True)
        rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=rot_m, verts=tmp.verts)
        # Assign local UV in axis-aligned space before world translation
        tmp_uv = tmp.loops.layers.uv.new("UVMap")
        u0, v0, u1, v1 = uv_rect
        for f in tmp.faces:
            n = f.normal
            coords = []
            for loop in f.loops:
                p = loop.vert.co
                if abs(n.z) >= abs(n.x) and abs(n.z) >= abs(n.y):
                    coords.append((p.x, p.y))
                elif abs(n.x) >= abs(n.y):
                    coords.append((p.y, p.z))
                else:
                    coords.append((p.x, p.z))
            xs = [c[0] for c in coords]
            ys = [c[1] for c in coords]
            min_x, max_x = min(xs), max(xs)
            min_y, max_y = min(ys), max(ys)
            sx = max(0.001, max_x - min_x)
            sy = max(0.001, max_y - min_y)
            for loop, (cx, cy) in zip(f.loops, coords):
                loop[tmp_uv].uv = (u0 + ((cx - min_x) / sx) * (u1 - u0), v0 + ((cy - min_y) / sy) * (v1 - v0))
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center), verts=tmp.verts)
        self._merge_tmp(tmp, tmp_uv, vcol)
        tmp.free()

    def cyl(self, center, radius_bottom, radius_top, depth, segs=12, rot=(0, 0, 0), uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1), cap=True):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=cap, cap_tris=False, segments=segs, radius1=radius_bottom, radius2=radius_top, depth=depth)
        tmp_uv = tmp.loops.layers.uv.new("UVMap")
        u0, v0, u1, v1 = uv_rect
        for f in tmp.faces:
            for loop in f.loops:
                p = loop.vert.co
                ang = (math.atan2(p.y, p.x) / (2 * math.pi) + 0.5)
                vv = (p.z / max(0.001, depth) + 0.5)
                loop[tmp_uv].uv = (u0 + ang * (u1 - u0), v0 + vv * (v1 - v0))
        mat = Matrix.Translation(center) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)
        self._merge_tmp(tmp, tmp_uv, vcol)
        tmp.free()

    def sphere(self, center, scale, segs=10, rings=7, rot=(0, 0, 0), uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1)):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(tmp, vec=scale, verts=tmp.verts)
        tmp_uv = tmp.loops.layers.uv.new("UVMap")
        u0, v0, u1, v1 = uv_rect
        for f in tmp.faces:
            for loop in f.loops:
                loop[tmp_uv].uv = ((u0 + u1) * 0.5, (v0 + v1) * 0.5)
        mat = Matrix.Translation(center) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)
        self._merge_tmp(tmp, tmp_uv, vcol)
        tmp.free()

    def prism_gable(self, y_center, half_w, depth, z_base, z_peak, uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1)):
        tmp = bmesh.new()
        hy = depth * 0.5
        v0 = tmp.verts.new((-half_w, y_center - hy, z_base))
        v1 = tmp.verts.new(( half_w, y_center - hy, z_base))
        v2 = tmp.verts.new(( 0.0,    y_center - hy, z_peak))
        v3 = tmp.verts.new((-half_w, y_center + hy, z_base))
        v4 = tmp.verts.new(( half_w, y_center + hy, z_base))
        v5 = tmp.verts.new(( 0.0,    y_center + hy, z_peak))
        tmp.faces.new((v0, v2, v1))
        tmp.faces.new((v3, v4, v5))
        tmp.faces.new((v0, v1, v4, v3))
        tmp.faces.new((v1, v2, v5, v4))
        tmp.faces.new((v2, v0, v3, v5))
        tmp_uv = tmp.loops.layers.uv.new("UVMap")
        u0, v0t, u1, v1t = uv_rect
        for f in tmp.faces:
            for loop in f.loops:
                p = loop.vert.co
                u = u0 + ((p.x + half_w) / (2.0 * half_w)) * (u1 - u0)
                v = v0t + ((p.z - z_base) / max(0.001, z_peak - z_base)) * (v1t - v0t)
                loop[tmp_uv].uv = (u, v)
        self._merge_tmp(tmp, tmp_uv, vcol)
        tmp.free()

    def _merge_tmp(self, tmp, tmp_uv, vcol):
        vmap = {}
        for v in tmp.verts:
            vmap[v] = self.bm.verts.new(v.co)
        for f in tmp.faces:
            nf = self.bm.faces.new([vmap[v] for v in f.verts])
            for nl, ol in zip(nf.loops, f.loops):
                nl[self.uv_layer].uv = ol[tmp_uv].uv
                if self.col_layer:
                    nl[self.col_layer] = vcol

    def to_object(self, parent=None, col=None, smooth=False):
        if len(self.bm.verts) == 0:
            self.bm.free()
            return None
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        if smooth:
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.materials.append(self.material)
        obj = bpy.data.objects.new(self.name, mesh)
        return link_obj(obj, parent, col)

# ---------------------------------------------------------------------------
# 3. Color Palette Constants (Linear approximation for Blender Vertex Colors)
# ---------------------------------------------------------------------------
def srgb_to_lin(hex_rgb):
    r = ((hex_rgb >> 16) & 255) / 255.0
    g = ((hex_rgb >> 8) & 255) / 255.0
    b = (hex_rgb & 255) / 255.0
    conv = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)

C_PINE      = srgb_to_lin(0x2F8577)
C_DARK_IRON = srgb_to_lin(0x364B5A)
C_COPPER    = srgb_to_lin(0xC26B3F)
C_BRASS     = srgb_to_lin(0xDDA94D)
C_IVORY     = srgb_to_lin(0xF3EBDD)
C_STONE     = srgb_to_lin(0xCBC0AC)
C_OAK       = srgb_to_lin(0xB47743)
C_CORAL     = srgb_to_lin(0xC95732)
C_BUN_WHITE = srgb_to_lin(0xFAF3E6)
C_BUN_GOLD  = srgb_to_lin(0xF0C982)
C_PINK      = srgb_to_lin(0xEE8EA2)
C_LEAF_1    = srgb_to_lin(0x4C8C68)
C_LEAF_2    = srgb_to_lin(0x88AE5B)
C_AC_BODY   = srgb_to_lin(0xD6D8D3)
C_POTTERY   = srgb_to_lin(0x6BA195)
C_BAMBOO    = srgb_to_lin(0xD29A56)
C_EAR_PINK  = srgb_to_lin(0xF2B2AA)

# ---------------------------------------------------------------------------
# 4. Build Complete Shop Hierarchy (Metric meters)
# ---------------------------------------------------------------------------
def build_shop():
    clear_scene()
    albedo_p, normal_p, orm_p = build_textures()

    mat_atlas = make_atlas_material(albedo_p, normal_p, orm_p)
    mat_vcol  = make_vcol_material()
    mat_glass = make_glass_material()
    mat_glow  = make_glow_material("Mat_WarmGlow_Open", (1.0, 0.84, 0.56), (1.0, 0.72, 0.34), strength=2.4)

    col_root = ensure_collection("AhTangCornerShop")
    root = make_empty("AhTangShop_Root", (0, 0, 0), col=col_root, display_size=0.6)

    # Required Anchor Empties (exact match to PortSim world coordinates * 4.5)
    anchors = {
        "RollerShutter_Pivot":   (0.0,   -2.89,  2.95),
        "Awning_Pivot":          (0.0,   -2.75,  3.35),
        "Interior_Light_Anchor": (0.0,   -1.60,  2.65),
        "Lantern_L":             (-2.16, -3.915, 2.421),
        "Lantern_R":             ( 2.16, -3.915, 2.421),
        "ServiceCounter_Anchor": (0.0,   -3.00,  0.85),
        "RoofChimney_Steam":     ( 1.35, -0.855, 6.651),
        "Basket_Steam":          ( 1.35, -3.128, 1.228),
        "Queue_Slot_0":          (-2.27, -4.00,  0.05),
        "Queue_Slot_1":          (-1.00, -4.00,  0.05),
        "Queue_Slot_2":          ( 0.27, -4.00,  0.05),
        "Queue_Slot_3":          ( 1.55, -4.00,  0.05),
    }
    anchor_objs = {}
    for name, loc in anchors.items():
        anchor_objs[name] = make_empty(name, loc, parent=root, col=col_root, display_size=0.22)

    # ------------------------------------------------------------------
    # Dynamic Node 1: Roller Shutter (child of RollerShutter_Pivot)
    # Pivot sits at top lintel Z=2.95; shutter hangs DOWN to Z=0.05 (height=2.90)
    # ------------------------------------------------------------------
    sh_atlas = MeshBuilder("RollerShutter_Mesh", mat_atlas)
    sh_atlas.box_local((0.0, 0.0, -1.45), (4.86, 0.14, 2.90), uv_rect=UV_TILES["shutter"], bevel=0.02)
    # Closed plaque mounted on lower half of shutter
    sh_atlas.box_local((0.0, -0.09, -1.25), (1.35, 0.04, 0.62), uv_rect=UV_TILES["plaque"], bevel=0.015)
    sh_atlas.to_object(parent=anchor_objs["RollerShutter_Pivot"], col=col_root)

    # ------------------------------------------------------------------
    # Dynamic Node 2: Striped Scalloped Canvas Awning (child of Awning_Pivot)
    # Pivot sits at front facade top Z=3.35, Y=-2.75; slopes forward to Y=-4.25
    # ------------------------------------------------------------------
    aw_atlas = MeshBuilder("Awning_Canvas", mat_atlas)
    aw_trim  = MeshBuilder("Awning_Frame", mat_vcol, use_vcol=True)
    # Sloped main canvas (starts right at front facade y=0, z=0 in pivot space)
    aw_atlas.box_local((0.0, -0.78, -0.26), (5.58, 1.66, 0.10), rot=(0.32, 0.0, 0.0), uv_rect=UV_TILES["awning"], bevel=0.02)
    # Clean front hanging valance skirt tucked strictly BELOW the awning front lip
    aw_atlas.box_local((0.0, -1.56, -0.64), (5.58, 0.08, 0.24), uv_rect=(0.505, 0.26, 0.995, 0.34), bevel=0.015)
    for k in range(7):
        sx = -2.38 + k * 0.793
        u_sub = (0.505 + (k / 7.0) * 0.49, 0.26, 0.505 + ((k + 1) / 7.0) * 0.49, 0.30)
        aw_atlas.box_local((sx, -1.56, -0.80), (0.64, 0.075, 0.12), uv_rect=u_sub, bevel=0.02)
    # Brass awning side arms
    for sx in [-2.68, 2.68]:
        aw_trim.cyl((sx, -0.72, -0.45), 0.045, 0.045, 1.56, segs=6, rot=(1.32, 0, 0), vcol=C_BRASS)
        aw_trim.sphere((sx, -1.56, -0.56), (0.09, 0.09, 0.09), segs=6, rings=5, vcol=C_BRASS)
    aw_atlas.to_object(parent=anchor_objs["Awning_Pivot"], col=col_root)
    aw_trim.to_object(parent=anchor_objs["Awning_Pivot"], col=col_root)

    # ------------------------------------------------------------------
    # Dynamic Node 3: Hanging Front Lanterns (children of Lantern_L / Lantern_R)
    # ------------------------------------------------------------------
    for side_name in ["Lantern_L", "Lantern_R"]:
        ln_p = anchor_objs[side_name]
        lt_glow = MeshBuilder(f"{side_name}_Glow", mat_glow)
        lt_cap  = MeshBuilder(f"{side_name}_Frame", mat_vcol, use_vcol=True)
        lt_glow.cyl((0, 0, -0.10), 0.20, 0.20, 0.54, segs=10, uv_rect=(0, 0, 1, 1))
        lt_cap.cyl((0, 0, 0.20), 0.24, 0.14, 0.10, segs=10, vcol=C_DARK_IRON)
        lt_cap.cyl((0, 0, -0.40), 0.20, 0.10, 0.08, segs=10, vcol=C_DARK_IRON)
        lt_cap.cyl((0, 0.54, 0.26), 0.035, 0.035, 1.08, segs=6, rot=(math.pi / 2, 0, 0), vcol=C_BRASS)
        lt_glow.to_object(parent=ln_p, col=col_root, smooth=True)
        lt_cap.to_object(parent=ln_p, col=col_root)

    # ------------------------------------------------------------------
    # Dynamic Node 4: Open-Only Storytelling Props (Props_OpenOnly)
    # Bamboo steamers w/ sculpted bunny buns, kraft bag, chalkboard menu,
    # outdoor bistro table & stools, corner ceramic flower planters.
    # ------------------------------------------------------------------
    props_group = make_empty("Props_OpenOnly", (0, 0, 0), parent=root, col=col_root, display_size=0.2)
    pr_atlas = MeshBuilder("Props_OpenOnly_Atlas", mat_atlas)
    pr_vcol  = MeshBuilder("Props_OpenOnly_Color", mat_vcol, use_vcol=True)

    # Steamer stack directly under Basket_Steam (1.35, -3.128, 1.228)
    bx, by = 1.35, -3.128
    pr_atlas.cyl((bx, by, 1.12), 0.46, 0.46, 0.24, segs=14, uv_rect=UV_TILES["bamboo"])
    pr_atlas.cyl((bx, by, 1.34), 0.46, 0.46, 0.22, segs=14, uv_rect=UV_TILES["bamboo"])
    # Slightly tilted open woven bamboo lid beside steamer
    pr_atlas.cyl((bx + 0.56, by - 0.14, 1.30), 0.44, 0.44, 0.08, segs=12, rot=(0.2, 0.92, -0.3), uv_rect=UV_TILES["bamboo"])
    # Plump white bunny buns (兔子包) peeking out of the open top basket!
    for idx, (ox, oy) in enumerate([(-0.16, -0.10), (0.14, -0.12), (0.0, 0.14)]):
        pr_vcol.sphere((bx + ox, by + oy, 1.48), (0.135, 0.12, 0.105), segs=8, rings=6, vcol=C_BUN_WHITE)
        for ex in [-0.045, 0.045]:
            pr_vcol.sphere((bx + ox + ex, by + oy + 0.02, 1.60), (0.032, 0.025, 0.085), segs=6, rings=4, rot=(0.15, 0.2 if ex > 0 else -0.2, 0), vcol=C_BUN_WHITE)
            pr_vcol.sphere((bx + ox + ex, by + oy - 0.015, 1.60), (0.018, 0.012, 0.055), segs=4, rings=3, vcol=C_EAR_PINK)

    # Second warm steamer tower on left edge of counter
    pr_atlas.cyl((-1.78, -3.05, 1.14), 0.36, 0.36, 0.22, segs=12, uv_rect=UV_TILES["bamboo"])
    pr_atlas.cyl((-1.78, -3.05, 1.36), 0.36, 0.36, 0.22, segs=12, uv_rect=UV_TILES["bamboo"])
    pr_atlas.cyl((-1.78, -3.05, 1.54), 0.38, 0.34, 0.10, segs=12, uv_rect=UV_TILES["bamboo"])

    # Kraft takeout paper bag with bunny logo resting at ServiceCounter_Anchor
    pr_atlas.box_local((0.0, -3.06, 1.16), (0.42, 0.24, 0.44), rot=(0, 0, 0.12), uv_rect=UV_TILES["bag"], bevel=0.015)

    # Sidewalk chalkboard A-frame menu sign on west corner
    mx, my = -2.92, -3.62
    pr_vcol.box_local((mx, my, 0.56), (0.76, 0.10, 1.08), rot=(0.16, 0, 0.28), vcol=C_OAK, bevel=0.02)
    pr_vcol.box_local((mx + 0.08, my + 0.26, 0.56), (0.76, 0.08, 1.08), rot=(-0.16, 0, 0.28), vcol=C_OAK, bevel=0.02)
    pr_atlas.box_local((mx - 0.03, my - 0.055, 0.59), (0.64, 0.03, 0.88), rot=(0.16, 0, 0.28), uv_rect=UV_TILES["menu"])

    # Cozy bistro round oak table + 2 wooden stools at center sidewalk
    tx, ty = -0.35, -4.18
    pr_atlas.cyl((tx, ty, 0.62), 0.48, 0.48, 0.07, segs=12, uv_rect=UV_TILES["oak_wood"])
    pr_vcol.cyl((tx, ty, 0.31), 0.06, 0.06, 0.60, segs=8, vcol=C_DARK_IRON)
    pr_vcol.cyl((tx, ty, 0.03), 0.26, 0.26, 0.05, segs=10, vcol=C_DARK_IRON)
    for ox in [-0.66, 0.66]:
        pr_atlas.cyl((tx + ox, ty + 0.04, 0.42), 0.22, 0.22, 0.06, segs=10, uv_rect=UV_TILES["oak_wood"])
        pr_vcol.cyl((tx + ox, ty + 0.04, 0.21), 0.05, 0.05, 0.40, segs=6, vcol=C_DARK_IRON)

    # Ceramic corner flower planters with pink blossoms
    for (px, py, rad) in [(-2.78, -2.96, 0.34), (2.78, -3.45, 0.32)]:
        pr_vcol.cyl((px, py, 0.24), rad * 0.78, rad, 0.48, segs=10, vcol=C_POTTERY)
        pr_vcol.sphere((px, py, 0.56), (rad * 0.95, rad * 0.95, 0.28), segs=8, rings=5, vcol=C_LEAF_1)
        pr_vcol.sphere((px - 0.14, py - 0.10, 0.70), (0.14, 0.14, 0.12), segs=6, rings=4, vcol=C_PINK)
        pr_vcol.sphere((px + 0.15, py - 0.08, 0.72), (0.13, 0.13, 0.11), segs=6, rings=4, vcol=C_PINK)
        pr_vcol.sphere((px, py + 0.12, 0.66), (0.16, 0.16, 0.12), segs=6, rings=4, vcol=C_LEAF_2)

    pr_atlas.to_object(parent=props_group, col=col_root)
    pr_vcol.to_object(parent=props_group, col=col_root, smooth=True)

    # ------------------------------------------------------------------
    # LOD0: Hero Detail (<= 6,000 tris)
    # ------------------------------------------------------------------
    lod0 = make_empty("Shop_LOD0", (0, 0, 0), parent=root, col=col_root, display_size=0.35)
    l0_at = MeshBuilder("LOD0_Atlas", mat_atlas)
    l0_vc = MeshBuilder("LOD0_Trim", mat_vcol, use_vcol=True)
    l0_gl = MeshBuilder("LOD0_Glass", mat_glass)
    l0_em = MeshBuilder("LOD0_WarmGlow", mat_glow)

    # Beveled stone plinth curb & recessed interior tiled floor
    l0_vc.box_local((0, 0, 0.06), (6.16, 5.76, 0.12), bevel=0.04, vcol=C_STONE)
    l0_at.box_local((0, -0.05, 0.14), (5.68, 5.18, 0.08), uv_rect=UV_TILES["ivory_tile"])

    # Outer ivory ceramic structural walls (leaving front streetface open!)
    # Rear wall
    l0_at.box_local((0, 2.52, 2.24), (5.94, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    # West wall
    l0_at.box_local((-2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    # East wall (carved framing around side bay window)
    l0_at.box_local((2.75, 1.38, 2.24), (0.44, 2.68, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_at.box_local((2.75, -1.45, 0.56), (0.44, 2.54, 0.92), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    l0_at.box_local((2.75, -1.45, 3.88), (0.44, 2.54, 1.02), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    # Front corner pilasters + upper lintel beam
    l0_at.box_local((-2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_at.box_local(( 2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_at.box_local((0.0, -2.52, 3.82), (5.94, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)

    # Front pine-green cornice trim & corner window casing
    l0_vc.box_local((0, -2.83, 3.30), (6.06, 0.16, 0.18), bevel=0.02, vcol=C_PINE)
    l0_vc.box_local((0, 0, 4.44), (6.26, 5.76, 0.24), bevel=0.04, vcol=C_PINE)

    # Front emerald glazed dado + overhanging warm oiled oak service counter
    l0_at.box_local((0, -2.68, 0.48), (4.68, 0.64, 0.78), uv_rect=UV_TILES["green_tile"], bevel=0.02)
    l0_at.box_local((0, -2.92, 0.94), (5.16, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"], bevel=0.03)
    # Vertical oak molding ribs beneath counter edge
    for rx in [-2.0, -1.2, -0.4, 0.4, 1.2, 2.0]:
        l0_vc.box_local((rx, -3.02, 0.48), (0.09, 0.08, 0.76), vcol=C_OAK)

    # Interior depth: rear wooden backsplash, shelves, stacked jars, glass pastry case
    l0_at.box_local((0, 1.88, 1.15), (4.90, 0.72, 0.22), uv_rect=UV_TILES["oak_wood"])
    for sz in [1.92, 2.68]:
        l0_at.box_local((0, 2.12, sz), (4.65, 0.36, 0.09), uv_rect=UV_TILES["oak_wood"])
        for jx in [-1.6, -0.7, 0.4, 1.3]:
            l0_atlas_tile = UV_TILES["bamboo"] if (jx < 0) else UV_TILES["ivory_tile"]
            l0_at.cyl((jx, 2.08, sz + 0.22), 0.26, 0.26, 0.36, segs=8, uv_rect=l0_atlas_tile)
    # Interior warm glowing backdrop panel (subtle recessed bounce, NOT blocking the front!)
    l0_em.box_local((0, 2.26, 2.20), (4.45, 0.08, 2.25))
    # Interior glass pastry display case with golden buns inside
    l0_gl.box_local((-0.95, -2.28, 1.38), (1.42, 0.72, 0.76))
    l0_vc.box_local((-0.95, -2.28, 1.04), (1.48, 0.78, 0.08), vcol=C_OAK)
    for px in [-1.42, -1.0, -0.58]:
        l0_vc.sphere((px, -2.28, 1.24), (0.14, 0.14, 0.10), segs=6, rings=4, vcol=C_BUN_GOLD)
        l0_vc.sphere((px, -2.28, 1.50), (0.13, 0.13, 0.09), segs=6, rings=4, vcol=C_BUN_WHITE)

    # 3 enamel & brass pendant lamps hanging inside open shopfront
    for lx in [-1.45, 0.0, 1.45]:
        l0_vc.cyl((lx, -1.85, 3.04), 0.03, 0.03, 0.56, segs=6, vcol=C_DARK_IRON)
        l0_vc.cyl((lx, -1.85, 2.70), 0.34, 0.12, 0.22, segs=10, vcol=C_IVORY)
        l0_em.sphere((lx, -1.85, 2.60), (0.14, 0.14, 0.12), segs=6, rings=4)

    # Pine-green front clerestory mullion frame & glass panes
    for mx in [-2.35, -0.80, 0.80, 2.35]:
        l0_vc.box_local((mx, -2.74, 2.15), (0.13, 0.16, 2.28), bevel=0.015, vcol=C_PINE)
    l0_vc.box_local((0.0, -2.74, 2.98), (4.86, 0.18, 0.12), vcol=C_PINE)

    # Signature chamfered +X (East) pine-green bay window (02.png hero detail!)
    l0_vc.box_local((3.04, -1.45, 1.08), (0.48, 2.48, 0.18), bevel=0.03, vcol=C_PINE)
    l0_vc.box_local((3.04, -1.45, 3.28), (0.48, 2.48, 0.18), bevel=0.03, vcol=C_PINE)
    # Horizontal transom bars across bay window
    for wz in [1.96, 2.74]:
        l0_vc.box_local((3.22, -1.45, wz), (0.12, 2.38, 0.08), vcol=C_PINE)
    for wy in [-2.62, -1.84, -1.06, -0.28]:
        l0_vc.box_local((3.22, wy, 2.18), (0.14, 0.12, 2.24), vcol=C_PINE)
    l0_gl.box_local((3.14, -1.45, 2.18), (0.08, 2.28, 2.08))
    l0_em.box_local((2.68, -1.45, 2.18), (0.10, 2.08, 1.88))

    # Exposed copper steam pipe & spoked brass valve wheel on front-right pilaster (02.png!)
    l0_vc.cyl((2.50, -2.92, 2.45), 0.085, 0.085, 2.70, segs=8, vcol=C_COPPER)
    # Clean inward 90-degree elbow into wall pilaster (+Y direction)
    l0_vc.cyl((2.50, -2.72, 3.78), 0.085, 0.085, 0.44, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)
    l0_vc.sphere((2.50, -2.92, 3.78), (0.11, 0.11, 0.11), segs=6, rings=4, vcol=C_COPPER)
    # Bottom inward pipe collar
    l0_vc.cyl((2.50, -2.72, 1.12), 0.085, 0.085, 0.44, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)
    l0_vc.sphere((2.50, -2.92, 1.12), (0.11, 0.11, 0.11), segs=6, rings=4, vcol=C_COPPER)
    # Brass valve handwheel
    l0_vc.cyl((2.50, -3.05, 2.18), 0.22, 0.22, 0.05, segs=10, rot=(math.pi / 2, 0, 0), vcol=C_BRASS)
    l0_vc.cyl((2.50, -2.98, 2.18), 0.06, 0.06, 0.18, segs=6, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)

    # Gabled Terracotta Roof with 3D barrel-tile ridge courses + rafters + ridge beam
    roof_slope = 0.42
    for side in [-1, 1]:
        rx = side * 1.62
        l0_at.box_local((rx, 0.0, 5.10), (3.62, 6.32, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"], bevel=0.03)
        # Sculpted terracotta barrel-tile ridge ribs along eave slope (visual crispness!)
        for k in range(11):
            ty = -2.85 + k * 0.57
            l0_vc.cyl((rx, ty, 5.23), 0.075, 0.075, 3.56, segs=5, rot=(0, math.pi / 2 + side * roof_slope, 0), vcol=C_CORAL)
    # True triangular prism gable end walls (zero poking corners!)
    for gy in [-2.62, 2.62]:
        l0_at.prism_gable(gy, 2.86, 0.40, 4.46, 5.82, uv_rect=UV_TILES["ivory_tile"])
    # Ivory ridge cap beam
    l0_vc.box_local((0, 0, 5.90), (0.42, 6.46, 0.26), bevel=0.04, vcol=C_IVORY)

    # Roof Chimney capped right at RoofChimney_Steam (1.35, -0.855, 6.651)
    cx, cy = 1.35, -0.855
    l0_vc.cyl((cx, cy, 5.75), 0.50, 0.46, 1.56, segs=12, vcol=C_DARK_IRON)
    l0_vc.cyl((cx, cy, 6.56), 0.66, 0.60, 0.20, segs=12, vcol=C_IVORY)

    # Compact rooftop AC condenser unit with grille on west slope rear
    l0_vc.box_local((-1.62, 1.15, 5.48), (1.10, 0.84, 0.72), bevel=0.04, vcol=C_AC_BODY)
    l0_vc.cyl((-1.62, 0.71, 5.48), 0.26, 0.26, 0.08, segs=10, rot=(math.pi / 2, 0, 0), vcol=C_DARK_IRON)

    l0_at.to_object(parent=lod0, col=col_root)
    l0_vc.to_object(parent=lod0, col=col_root, smooth=False)
    l0_gl.to_object(parent=lod0, col=col_root)
    l0_em.to_object(parent=lod0, col=col_root)

    # ------------------------------------------------------------------
    # LOD1: Mid-Distance (<= 2,200 tris) — keeps roof silhouette, bay window, open counter
    # ------------------------------------------------------------------
    lod1 = make_empty("Shop_LOD1", (0, 0, 0), parent=root, col=col_root, display_size=0.35)
    l1_at = MeshBuilder("LOD1_Atlas", mat_atlas)
    l1_vc = MeshBuilder("LOD1_Trim", mat_vcol, use_vcol=True)
    l1_em = MeshBuilder("LOD1_WarmGlow", mat_glow)
    l1_vc.box_local((0, 0, 0.06), (6.16, 5.76, 0.12), vcol=C_STONE)
    l1_at.box_local((0, 2.52, 2.24), (5.94, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local((-2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local((2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local((-2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local(( 2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local((0.0, -2.52, 3.82), (5.94, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"])
    l1_at.box_local((0, -2.68, 0.48), (4.68, 0.64, 0.78), uv_rect=UV_TILES["green_tile"])
    l1_at.box_local((0, -2.92, 0.94), (5.16, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"])
    l1_em.box_local((0, 2.24, 2.20), (4.45, 0.10, 2.25))
    l1_em.box_local((2.98, -1.45, 2.18), (0.12, 2.10, 1.88))
    l1_vc.box_local((3.04, -1.45, 1.08), (0.48, 2.48, 0.18), vcol=C_PINE)
    l1_vc.box_local((3.04, -1.45, 3.28), (0.48, 2.48, 0.18), vcol=C_PINE)
    for side in [-1, 1]:
        l1_at.box_local((side * 1.62, 0.0, 5.10), (3.62, 6.32, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"])
    for gy in [-2.62, 2.62]:
        l1_at.prism_gable(gy, 2.86, 0.40, 4.46, 5.82, uv_rect=UV_TILES["ivory_tile"])
    l1_vc.box_local((0, 0, 5.90), (0.42, 6.46, 0.26), vcol=C_IVORY)
    l1_vc.cyl((cx, cy, 5.75), 0.50, 0.46, 1.56, segs=8, vcol=C_DARK_IRON)
    l1_vc.cyl((cx, cy, 6.56), 0.66, 0.60, 0.20, segs=8, vcol=C_IVORY)
    l1_at.to_object(parent=lod1, col=col_root)
    l1_vc.to_object(parent=lod1, col=col_root)
    l1_em.to_object(parent=lod1, col=col_root)

    # ------------------------------------------------------------------
    # LOD2: Overview Massing (<= 600 tris) — ultra-lightweight for panorama/shadow/mirror
    # ------------------------------------------------------------------
    lod2 = make_empty("Shop_LOD2", (0, 0, 0), parent=root, col=col_root, display_size=0.35)
    l2_at = MeshBuilder("LOD2_Atlas", mat_atlas)
    l2_vc = MeshBuilder("LOD2_Trim", mat_vcol, use_vcol=True)
    l2_em = MeshBuilder("LOD2_WarmGlow", mat_glow)
    l2_at.box_local((0, 0, 2.24), (5.94, 5.45, 4.48), uv_rect=UV_TILES["ivory_tile"])
    l2_em.box_local((0, -2.74, 1.95), (4.45, 0.08, 1.95))
    l2_em.box_local((2.98, -1.25, 2.15), (0.08, 2.05, 1.85))
    for side in [-1, 1]:
        l2_at.box_local((side * 1.62, 0.0, 5.10), (3.62, 6.32, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"])
    l2_vc.box_local((0, 0, 5.90), (0.42, 6.46, 0.26), vcol=C_IVORY)
    l2_vc.cyl((cx, cy, 5.85), 0.48, 0.44, 1.48, segs=6, vcol=C_DARK_IRON)
    l2_at.to_object(parent=lod2, col=col_root)
    l2_vc.to_object(parent=lod2, col=col_root)
    l2_em.to_object(parent=lod2, col=col_root)

    # Triangle audit
    def count_tris(group_obj):
        total = 0
        for child in group_obj.children_recursive:
            if child.type == 'MESH':
                for poly in child.data.polygons:
                    total += max(0, len(poly.vertices) - 2)
        return total

    print("=== TRIANGLE BUDGET AUDIT ===")
    for nm, g in [("Shop_LOD0", lod0), ("Shop_LOD1", lod1), ("Shop_LOD2", lod2), ("Props_OpenOnly", props_group), ("RollerShutter_Pivot", anchor_objs["RollerShutter_Pivot"]), ("Awning_Pivot", anchor_objs["Awning_Pivot"]), ("Lantern_L+R", anchor_objs["Lantern_L"])]:
        print(f"  {nm:22s}: {count_tris(g):5d} tris")

    # Save .blend
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print("Saved .blend:", BLEND_PATH)

    # Export RAW GLB (size comparison only)
    bpy.ops.export_scene.gltf(
        filepath=GLB_RAW_PATH,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_image_format='AUTO',
        export_meshopt_compression_enable=False,
    )
    raw_bytes = os.path.getsize(GLB_RAW_PATH)

    # Export Production Meshopt + WebP GLB
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT_PATH,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_image_format='WEBP',
        export_image_quality=78,
        export_meshopt_compression_enable=True,
    )
    opt_bytes = os.path.getsize(GLB_OUT_PATH)
    os.remove(GLB_RAW_PATH)
    print(f"GLB RAW: {raw_bytes:,} B | MESHOPT+WEBP: {opt_bytes:,} B ({opt_bytes/raw_bytes*100:.1f}%)")

    # Verify GLB JSON chunk contains every required anchor & LOD node
    with open(GLB_OUT_PATH, "rb") as f:
        data = f.read()
    chunk_len = struct.unpack_from("<I", data, 12)[0]
    gltf_json = json.loads(data[20:20 + chunk_len].decode("utf-8"))
    node_names = {n.get("name", "") for n in gltf_json.get("nodes", [])}
    required = [
        "AhTangShop_Root", "Shop_LOD0", "Shop_LOD1", "Shop_LOD2",
        "RollerShutter_Pivot", "Awning_Pivot", "Interior_Light_Anchor",
        "Lantern_L", "Lantern_R", "ServiceCounter_Anchor",
        "RoofChimney_Steam", "Basket_Steam", "Props_OpenOnly",
        "Queue_Slot_0", "Queue_Slot_1", "Queue_Slot_2", "Queue_Slot_3",
    ]
    missing = [r for r in required if r not in node_names]
    print("GLB node check:", "ALL PRESENT" if not missing else f"MISSING {missing}")
    assert not missing, f"Missing required GLB nodes: {missing}"

    # Render technical dimension sheet (Front / Side / Top / 3/4 Iso) using Workbench/EEVEE
    render_sheet(lod0, lod1, lod2, anchor_objs["RollerShutter_Pivot"], props_group)

def render_sheet(lod0, lod1, lod2, shutter, props_group):
    from PIL import Image, ImageDraw, ImageFont
    lod1.hide_render = True
    lod2.hide_render = True
    # Raise roller shutter so open front reads clearly
    shutter.scale = (1.0, 1.0, 0.05)

    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480
    scene.render.image_settings.file_format = 'PNG'
    scene.world = bpy.data.worlds.new("SheetWorld")
    scene.world.color = (0.94, 0.92, 0.88)

    cam_data = bpy.data.cameras.new("SheetCam")
    cam = bpy.data.objects.new("SheetCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    views = [
        ("Front (+Z Three.js / -Y Blender)", (0.0, -14.0, 3.3), (math.pi / 2, 0, 0), True, 9.6),
        ("East Side (+X Bay Window)",        (14.0, -0.4, 3.3), (math.pi / 2, 0, math.pi / 2), True, 9.6),
        ("Top Plan (Footprint & Anchors)",   (0.0, -0.4, 16.0), (0, 0, 0), True, 9.8),
        ("3/4 Hero Isometric (LOD0)",        (10.5, -11.5, 9.8), (0.96, 0, 0.72), False, 9.2),
    ]
    tmp_imgs = []
    for i, (label, loc, rot, ortho, scale) in enumerate(views):
        cam.location = loc
        cam.rotation_euler = rot
        cam_data.type = 'ORTHO' if ortho else 'PERSP'
        if ortho:
            cam_data.ortho_scale = scale
        else:
            cam_data.lens = 50
        p = os.path.join(TEX_DIR, f"_sheet_{i}.png")
        scene.render.filepath = p
        bpy.ops.render.render(write_still=True)
        tmp_imgs.append((label, Image.open(p).convert("RGB")))

    sheet = Image.new("RGB", (1340, 1080), (244, 240, 232))
    draw = ImageDraw.Draw(sheet)
    try:
        f_title = ImageFont.truetype("/usr/share/fonts/google-noto/NotoSans-Bold.ttf", 22)
        f_sub = ImageFont.truetype("/usr/share/fonts/google-noto/NotoSans-Regular.ttf", 14)
    except Exception:
        f_title = ImageFont.load_default()
        f_sub = ImageFont.load_default()

    draw.text((24, 16), "PortSim Task A  |  Ah Tang's Corner Breakfast Shop  (Metric Scale: 1.0 m = 0.2222 Three.js units)", fill=(24, 52, 62), font=f_title)
    draw.text((24, 46), "Footprint: 5.94 m (W) x 5.45 m (D)   |   Eave: 4.54 m   |   Ridge: 5.90 m   |   Chimney Steam: 6.651 m   |   Origin (0,0,0): Shop Floor Center", fill=(160, 74, 42), font=f_sub)

    positions = [(24, 78), (676, 78), (24, 576), (676, 576)]
    for (label, img), (x, y) in zip(tmp_imgs, positions):
        sheet.paste(img, (x, y))
        draw.rectangle((x, y, x + 640, y + 480), outline=(45, 78, 86), width=2)
        draw.rectangle((x + 8, y + 8, x + 280, y + 32), fill=(24, 52, 62))
        draw.text((x + 14, y + 12), label, fill=(248, 240, 224), font=f_sub)

    sheet.save(SHEET_PATH, optimize=True)
    for i in range(4):
        os.remove(os.path.join(TEX_DIR, f"_sheet_{i}.png"))
    print("Saved dimension sheet:", SHEET_PATH)

if __name__ == "__main__":
    build_shop()
