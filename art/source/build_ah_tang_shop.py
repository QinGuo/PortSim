#!/usr/bin/env python3
"""
Blender 5.3 unified generator for PortSim Task B ("同一条街的三个早晨"):
  - AhTangShop_Root     (Lot 1 j=2 Front-West, "阿棠早点", terracotta roof, red/ivory awning)
  - Shop0_Root          (Lot 1 j=0 Back-West,  "海风粥铺", terrace pergola + South clerestory monitor, green/ivory West awning)
  - Shop1_Root          (Lot 1 j=1 Back-East,  "潮音豆浆", ochre gable roof, amber/ivory East awning)
  - Shop3_Root          (Lot 1 j=3 Front-East, "临湾云吞", pine-teal gable roof, green/ivory South awning + scooter)
  - BoardwalkStall_Root (Lot 8 home promenade overflow stalls for stores 5..7, 3 swappable striped canopies)

Single shared 1024x1024 PBR texture atlas (albedo / normal / ORM) -> WebP q=78 + Meshopt GLB.
Metric scale: 1.0 unit = 1.0 meter (Three.js applies scale = 1/4.5 = 0.222222).
Axis convention: Blender -Y = Three.js +Z (South streetfront); Blender +Z = Three.js +Y (Up).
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
SHEET_SHOP_PATH = os.path.join(ROOT, "art", "docs", "ah_tang_shop_dimensions.png")
SHEET_ENSEMBLE_PATH = os.path.join(ROOT, "art", "docs", "breakfast_street_ensemble.png")

os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
os.makedirs(os.path.dirname(SHEET_SHOP_PATH), exist_ok=True)

ATLAS_W = ATLAS_H = 1024

def uv_px(x0, y0, x1, y1, margin=3):
    """Convert Pillow top-left pixel rect to Blender bottom-left UV rect."""
    u0 = (x0 + margin) / ATLAS_W
    u1 = (x1 - margin) / ATLAS_W
    v0 = 1.0 - (y1 - margin) / ATLAS_H
    v1 = 1.0 - (y0 + margin) / ATLAS_H
    return (u0, v0, u1, v1)

# Non-overlapping shared 1024x1024 atlas regions
UV_TILES = {
    "ivory_tile":   uv_px(0,   0,   512, 256, 4),
    "green_tile":   uv_px(512, 0,   768, 256, 4),
    "navy_tile":    uv_px(768, 0,   1024, 256, 4),

    "roof_tile":    uv_px(0,   256, 256, 512, 4),
    "roof_ochre":   uv_px(256, 256, 512, 512, 4),
    "roof_pine":    uv_px(512, 256, 768, 512, 4),
    "oak_wood":     uv_px(768, 256, 1024, 512, 4),

    "awning_red":   uv_px(0,   512, 256, 768, 2),
    "awning_green": uv_px(256, 512, 512, 768, 2),
    "awning_amber": uv_px(512, 512, 768, 768, 2),
    "shutter":      uv_px(768, 512, 1024, 768, 4),

    "bamboo":       uv_px(0,   768, 192, 1024, 4),
    "menu":         uv_px(192, 768, 384, 1024, 3),
    "bag":          uv_px(384, 768, 512, 896, 3),
    "plaque":       uv_px(384, 896, 512, 1024, 3),
    "sign_shop0":   uv_px(512, 768, 768, 853, 2),
    "sign_shop1":   uv_px(512, 853, 768, 938, 2),
    "sign_shop2":   uv_px(512, 938, 768, 1024, 2),
    "sign_shop3":   uv_px(768, 768, 1024, 896, 2),
    "sign_stall":   uv_px(768, 896, 1024, 1024, 2),
}

# ---------------------------------------------------------------------------
# 1. Shared 1024x1024 PBR Atlas Generator (Pillow)
# ---------------------------------------------------------------------------
def build_textures():
    from PIL import Image, ImageDraw, ImageFont
    W = H = ATLAS_W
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
                    f = ImageFont.truetype(p, size)
                    try:
                        f.set_variation_by_axes([700])
                    except Exception:
                        try:
                            f.set_variation_by_name("Bold")
                        except Exception:
                            pass
                    return f
                except Exception:
                    pass
        return ImageFont.load_default()

    def draw_centered_text(rect, text, fill, font):
        x0, y0, x1, y1 = rect
        bb = da.textbbox((0, 0), text, font=font)
        tw = bb[2] - bb[0]
        th = bb[3] - bb[1]
        tx = x0 + (x1 - x0 - tw) / 2 - bb[0]
        ty = y0 + (y1 - y0 - th) / 2 - bb[1]
        da.text((tx, ty), text, fill=fill, font=font)

    def draw_roof_tiles(x0, y0, x1, y1, base_rgb, ridge_gain, mortar_rgb):
        rw, rh = 32, 32
        for row in range((y1 - y0) // rh):
            for col in range((x1 - x0) // rw):
                px = x0 + col * rw
                py = y0 + row * rh
                v = rng.randint(-9, 9)
                for dx in range(rw):
                    arch = math.sin((dx / (rw - 1)) * math.pi)
                    c = tuple(
                        int(min(255, max(0, base_rgb[ch] + ridge_gain[ch] * arch + v)))
                        for ch in range(3)
                    )
                    da.line((px + dx, py, px + dx, py + rh - 2), fill=c)
                    dh.line((px + dx, py, px + dx, py + rh - 2), fill=int(88 + 130 * arch))
                    dao.line((px + dx, py, px + dx, py + rh - 2), fill=int(180 + 75 * arch))
                da.line((px, py + rh - 2, px + rw, py + rh - 2), fill=mortar_rgb, width=2)
                dao.line((px, py + rh - 2, px + rw, py + rh - 2), fill=145, width=2)
                dh.line((px, py + rh - 2, px + rw, py + rh - 2), fill=65, width=2)
                dr.rectangle((px, py, px + rw, py + rh), fill=rng.randint(135, 172))

    def draw_dado_tiles(x0, y0, x1, y1, base_rgb, hi_rgb):
        gt = 32
        for row in range((y1 - y0) // gt):
            for col in range((x1 - x0) // gt):
                px = x0 + col * gt + 1
                py = y0 + row * gt + 1
                v = rng.randint(-10, 10)
                c0 = tuple(max(0, min(255, base_rgb[ch] + v)) for ch in range(3))
                c1 = tuple(max(0, min(255, hi_rgb[ch] + v)) for ch in range(3))
                da.rectangle((px, py, px + gt - 3, py + gt - 3), fill=c0)
                da.rectangle((px + 2, py + 2, px + gt - 5, py + gt - 5), fill=c1)
                dr.rectangle((px, py, px + gt - 3, py + gt - 3), fill=rng.randint(46, 76))
                dh.rectangle((px, py, px + gt - 3, py + gt - 3), fill=190)
                dao.rectangle((px, py, px + gt - 3, py + gt - 3), fill=250)
                dao.rectangle((px, py, px + gt - 3, py + gt - 3), outline=185, width=1)
                dh.rectangle((px, py, px + gt - 3, py + gt - 3), outline=80, width=1)

    def draw_awning(x0, y0, x1, y1, stripe_rgb):
        sw = 32
        cream_rgb = (244, 236, 222)
        for col in range((x1 - x0) // sw):
            px = x0 + col * sw
            base = stripe_rgb if (col % 2 == 0) else cream_rgb
            da.rectangle((px, y0, px + sw, y1), fill=base)
            dr.rectangle((px, y0, px + sw, y1), fill=216)
            for wy in range(y0, y1, 4):
                weave = rng.randint(-6, 6)
                c = tuple(max(0, min(255, ch + weave)) for ch in base)
                da.line((px, wy, px + sw, wy), fill=c, width=1)
                dh.line((px, wy, px + sw, wy), fill=128 + weave * 2, width=1)
            for wy in range(y1 - 24, y1):
                f = (wy - (y1 - 24)) / 24.0
                c = tuple(int(ch * (1.0 - 0.14 * f)) for ch in base)
                da.line((px, wy, px + sw, wy), fill=c)

    # Row 0: Ivory glazed brick wall, Pine-Green dado, Harbor-Navy dado
    tw, th = 64, 32
    for row in range(256 // th):
        off = (tw // 2) if (row % 2) else 0
        for col in range(-1, 512 // tw + 2):
            px0 = col * tw + off
            py0 = row * th
            px1 = min(512, px0 + tw - 3)
            py1 = min(256, py0 + th - 3)
            px0c = max(0, px0)
            if px1 <= px0c or py1 <= py0:
                continue
            v = rng.randint(-8, 7)
            col_rgb = (max(0, min(255, 241 + v)), max(0, min(255, 231 + v)), max(0, min(255, 214 + v)))
            da.rectangle((px0c, py0, px1, py1), fill=col_rgb)
            dr.rectangle((px0c, py0, px1, py1), fill=rng.randint(85, 118))
            dh.rectangle((px0c, py0, px1, py1), fill=rng.randint(155, 185))
            dao.rectangle((px0c, py0, px1, py1), fill=255)
            da.rectangle((px0c, py0, px1, py1), outline=(198, 184, 165), width=1)
            dh.rectangle((px0c, py0, px1, py1), outline=95, width=1)
            dao.rectangle((px0c, py0, px1, py1), outline=195, width=1)

    draw_dado_tiles(512, 0, 768, 256, (35, 99, 90), (42, 114, 102))
    draw_dado_tiles(768, 0, 1024, 256, (33, 55, 77), (44, 72, 98))

    # Row 1: 3 roof barrel-tile strips + oiled oak wood
    draw_roof_tiles(0,   256, 256, 512, (152, 62, 38),  (60, 32, 20), (116, 44, 28))
    draw_roof_tiles(256, 256, 512, 512, (176, 112, 40), (54, 42, 18), (128, 76, 24))
    draw_roof_tiles(512, 256, 768, 512, (34, 88, 82),   (28, 48, 44), (24, 62, 58))

    da.rectangle((768, 256, 1024, 512), fill=(182, 128, 78))
    dr.rectangle((768, 256, 1024, 512), fill=112)
    dh.rectangle((768, 256, 1024, 512), fill=142)
    for p_idx in range(8):
        py = 256 + p_idx * 32
        da.line((768, py, 1024, py), fill=(115, 76, 44), width=2)
        dh.line((768, py, 1024, py), fill=88, width=2)
        dao.line((768, py, 1024, py), fill=190, width=2)
        for _ in range(16):
            gy = py + 2 + rng.randint(0, 27)
            shade = rng.randint(-16, 14)
            da.line((768, gy, 1024, gy), fill=(max(0, 178 + shade), max(0, 124 + shade), max(0, 74 + shade)), width=1)
            dh.line((768, gy, 1024, gy), fill=142 + shade // 2, width=1)

    # Row 2: 3 striped canvas awnings + corrugated steel shutter
    draw_awning(0,   512, 256, 768, (205, 89, 51))   # Persimmon red
    draw_awning(256, 512, 512, 768, (47, 133, 119))  # Pine green
    draw_awning(512, 512, 768, 768, (222, 152, 48))  # Amber gold

    for y in range(512, 768):
        slat = (y - 512) % 16
        wave = math.sin((slat / 15.0) * math.pi)
        base_v = int(112 + 48 * wave)
        da.line((768, y, 1024, y), fill=(base_v - 4, base_v + 4, base_v + 12))
        dh.line((768, y, 1024, y), fill=int(75 + 140 * wave))
        dao.line((768, y, 1024, y), fill=int(180 + 75 * wave))
        dr.line((768, y, 1024, y), fill=int(105 + 32 * (1.0 - wave)))
        dm.line((768, y, 1024, y), fill=195)
    da.rectangle((768, 740, 1024, 768), fill=(68, 80, 92))
    da.rectangle((868, 746, 924, 756), fill=(195, 202, 208))

    # Row 3: Bamboo weave, menu chalkboard, kraft bag, closed plaque, 5 signboards
    da.rectangle((0, 768, 192, 1024), fill=(214, 166, 98))
    dr.rectangle((0, 768, 192, 1024), fill=192)
    for y in range(768, 1024, 16):
        da.rectangle((0, y, 192, y + 6), fill=(182, 132, 70))
        dh.rectangle((0, y, 192, y + 6), fill=158)
        for x in range(0, 192, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                da.rectangle((x, y + 6, x + 14, y + 15), fill=(224, 180, 112))
                dh.rectangle((x, y + 6, x + 14, y + 15), fill=148)
            else:
                da.rectangle((x, y + 6, x + 14, y + 15), fill=(196, 146, 82))
                dh.rectangle((x, y + 6, x + 14, y + 15), fill=118)

    # Chalkboard menu
    da.rectangle((192, 768, 384, 1024), fill=(38, 62, 56))
    da.rectangle((200, 776, 376, 1016), outline=(235, 224, 198), width=3)
    dr.rectangle((192, 768, 384, 1024), fill=228)
    da.text((216, 792), "阿棠早点", fill=(248, 222, 152), font=load_cjk_font(30))
    da.line((210, 838, 366, 838), fill=(224, 110, 68), width=3)
    f_sm = load_cjk_font(20)
    da.text((212, 854), "• 兔子肉包", fill=(248, 242, 228), font=f_sm)
    da.text((212, 892), "• 豆浆油条", fill=(248, 242, 228), font=f_sm)
    da.text((212, 930), "• 鲜蒸小笼", fill=(248, 242, 228), font=f_sm)
    da.ellipse((326, 956, 360, 990), fill=(248, 242, 228))
    da.ellipse((330, 934, 342, 962), fill=(248, 242, 228))
    da.ellipse((344, 934, 356, 962), fill=(248, 242, 228))

    # Kraft takeout bunny bag
    da.rectangle((384, 768, 512, 896), fill=(196, 154, 108))
    dr.rectangle((384, 768, 512, 896), fill=215)
    da.ellipse((424, 824, 472, 872), fill=(252, 248, 240))
    da.ellipse((430, 792, 444, 830), fill=(252, 248, 240))
    da.ellipse((450, 792, 464, 830), fill=(252, 248, 240))

    # Closed plaque ("今日店休") — bold vermilion for crisp street-distance readability
    da.rectangle((384, 896, 512, 1024), fill=(242, 228, 206))
    da.rectangle((390, 902, 506, 1018), outline=(178, 42, 22), width=7)
    dr.rectangle((384, 896, 512, 1024), fill=185)
    draw_centered_text((392, 904, 504, 1016), "今日店休", (166, 36, 18), load_cjk_font(26))

    # 5 Crisp CJK Signboards
    f_sign_sm = load_cjk_font(44)
    f_sign_lg = load_cjk_font(48)

    def draw_sign(rect, bg, border, fg, text, font):
        x0, y0, x1, y1 = rect
        da.rectangle(rect, fill=bg)
        da.rectangle((x0 + 5, y0 + 5, x1 - 5, y1 - 5), outline=border, width=4)
        dr.rectangle(rect, fill=145)
        draw_centered_text(rect, text, fg, font)

    draw_sign((512, 768, 768, 853),  (33, 55, 77),   (245, 181, 82), (248, 228, 178), "海风粥铺", f_sign_sm)
    draw_sign((512, 853, 768, 938),  (92, 56, 36),   (238, 184, 96), (252, 236, 198), "潮音豆浆", f_sign_sm)
    draw_sign((512, 938, 768, 1024), (35, 99, 90),   (245, 200, 120),(252, 244, 224), "阿棠早点", f_sign_sm)
    draw_sign((768, 768, 1024, 896), (235, 224, 204),(30, 86, 78),   (20, 62, 56),    "临湾云吞", f_sign_lg)
    draw_sign((768, 896, 1024, 1024),(142, 84, 46),  (245, 212, 138),(254, 244, 220), "临湾早市", f_sign_lg)

    # Height -> tangent-space normal map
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
    albedo.save(albedo_path)
    normal.save(normal_path)
    orm.save(orm_path)
    return albedo_path, normal_path, orm_path


# ---------------------------------------------------------------------------
# 2. Scene & Mesh Helpers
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

def make_glow_material(name, base_rgb, emissive_rgb, strength=2.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.35
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emissive_rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat


class MeshBuilder:
    def __init__(self, name, material, use_vcol=False):
        self.name = name
        self.material = material
        self.use_vcol = use_vcol
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.col_layer = self.bm.loops.layers.color.new("Color") if use_vcol else None

    def box_local(self, center, size, rot=(0, 0, 0), uv_rect=(0, 0, 1, 1), vcol=(1, 1, 1, 1), bevel=0.0, segments=1):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel >= 0.045:
            bmesh.ops.bevel(tmp, geom=tmp.edges, offset=bevel, segments=segments, affect='EDGES', clamp_overlap=True)
        rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=rot_m, verts=tmp.verts)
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

    def sign_quad(self, center, width, height, facing, uv_rect):
        """Create an outward-facing quad with guaranteed upright, un-mirrored text UVs."""
        cx, cy, cz = center
        hw, hh = width * 0.5, height * 0.5
        if facing == "-Y":   # South face (viewed from -Y looking +Y: left=-X, right=+X)
            pts = [
                (cx - hw, cy, cz - hh),
                (cx + hw, cy, cz - hh),
                (cx + hw, cy, cz + hh),
                (cx - hw, cy, cz + hh),
            ]
        elif facing == "+X": # East face (viewed from +X looking -X: left=-Y, right=+Y)
            pts = [
                (cx, cy - hw, cz - hh),
                (cx, cy + hw, cz - hh),
                (cx, cy + hw, cz + hh),
                (cx, cy - hw, cz + hh),
            ]
        elif facing == "-X": # West face (viewed from -X looking +X: left=+Y, right=-Y)
            pts = [
                (cx, cy + hw, cz - hh),
                (cx, cy - hw, cz - hh),
                (cx, cy - hw, cz + hh),
                (cx, cy + hw, cz + hh),
            ]
        else:                # North +Y face (viewed from +Y looking -Y: left=+X, right=-X)
            pts = [
                (cx + hw, cy, cz - hh),
                (cx - hw, cy, cz - hh),
                (cx - hw, cy, cz + hh),
                (cx + hw, cy, cz + hh),
            ]
        u0, v0, u1, v1 = uv_rect
        uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        verts = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(verts)
        for loop, uv in zip(f.loops, uvs):
            loop[self.uv_layer].uv = uv
            if self.col_layer:
                loop[self.col_layer] = (1, 1, 1, 1)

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

    def to_object(self, parent=None, col=None, smooth=False, recalc_normals=True):
        if len(self.bm.verts) == 0:
            self.bm.free()
            return None
        if recalc_normals:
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
# 3. Palette Constants (Linear approximation)
# ---------------------------------------------------------------------------
def srgb_to_lin(hex_rgb):
    r = ((hex_rgb >> 16) & 255) / 255.0
    g = ((hex_rgb >> 8) & 255) / 255.0
    b = (hex_rgb & 255) / 255.0
    conv = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)

C_PINE      = srgb_to_lin(0x2F8577)
C_NAVY      = srgb_to_lin(0x21374D)
C_DARK_IRON = srgb_to_lin(0x364B5A)
C_COPPER    = srgb_to_lin(0xC26B3F)
C_BRASS     = srgb_to_lin(0xDDA94D)
C_IVORY     = srgb_to_lin(0xF3EBDD)
C_STONE     = srgb_to_lin(0xCBC0AC)
C_OAK       = srgb_to_lin(0xB47743)
C_CORAL     = srgb_to_lin(0xC95732)
C_OCHRE     = srgb_to_lin(0xD89238)
C_CLAY      = srgb_to_lin(0xA4553A)
C_BUN_WHITE = srgb_to_lin(0xFAF3E6)
C_BUN_GOLD  = srgb_to_lin(0xF0C982)
C_PINK      = srgb_to_lin(0xEE8EA2)
C_LEAF_1    = srgb_to_lin(0x4C8C68)
C_LEAF_2    = srgb_to_lin(0x88AE5B)
C_AC_BODY   = srgb_to_lin(0xD6D8D3)
C_POTTERY   = srgb_to_lin(0x6BA195)
C_MINT      = srgb_to_lin(0x62B8AF)
C_EAR_PINK  = srgb_to_lin(0xF2B2AA)
C_SIGN_BACK = srgb_to_lin(0x2C3F4D)

def add_lantern_pair(prefix, positions, arm_rot_z, parent, col, mat_glow, mat_vcol):
    """Build batched lantern frame & glow meshes while preserving Lantern_L/R Empty anchors."""
    anchors = []
    for suffix, loc in zip(["L", "R"], positions):
        anchors.append(make_empty(f"{prefix}Lantern_{suffix}", loc, parent=parent, col=col, display_size=0.20))
    # Individual named glow meshes so runtime can toggle per-shop Lantern_*_Glow reliably
    lt_glow = MeshBuilder(f"{prefix}Lantern_Glow", mat_glow)
    lt_cap  = MeshBuilder(f"{prefix}Lantern_Frame", mat_vcol, use_vcol=True)
    for loc in positions:
        lx, ly, lz = loc
        lt_glow.cyl((lx, ly, lz - 0.10), 0.20, 0.20, 0.54, segs=10)
        lt_cap.cyl((lx, ly, lz + 0.20), 0.24, 0.14, 0.10, segs=10, vcol=C_DARK_IRON)
        lt_cap.cyl((lx, ly, lz - 0.40), 0.20, 0.10, 0.08, segs=10, vcol=C_DARK_IRON)
        ax = math.sin(arm_rot_z) * 0.54
        ay = math.cos(arm_rot_z) * 0.54
        lt_cap.cyl((lx + ax, ly + ay, lz + 0.26), 0.035, 0.035, 1.08, segs=6, rot=(math.pi / 2, 0, -arm_rot_z), vcol=C_BRASS)
    lt_glow.to_object(parent=parent, col=col, smooth=True)
    lt_cap.to_object(parent=parent, col=col)
    return anchors

def add_signboard(b_atlas, b_vcol, center, width, height, depth, facing, uv_key, frame_col=C_DARK_IRON):
    """3D wooden signboard backing + guaranteed upright front sign quad."""
    cx, cy, cz = center
    if facing in ("-Y", "+Y"):
        b_vcol.box_local((cx, cy, cz), (width + 0.16, depth, height + 0.14), vcol=frame_col)
        off = -depth * 0.5 - 0.015 if facing == "-Y" else depth * 0.5 + 0.015
        b_atlas.sign_quad((cx, cy + off, cz), width, height, facing, UV_TILES[uv_key])
    else:
        b_vcol.box_local((cx, cy, cz), (depth, width + 0.16, height + 0.14), vcol=frame_col)
        off = depth * 0.5 + 0.015 if facing == "+X" else -depth * 0.5 - 0.015
        b_atlas.sign_quad((cx + off, cy, cz), width, height, facing, UV_TILES[uv_key])

def build_pendant_lamps(vc, em, positions, z_rod=3.04, z_shade=2.70):
    for (lx, ly) in positions:
        vc.cyl((lx, ly, z_rod), 0.03, 0.03, 0.56, segs=5, vcol=C_DARK_IRON)
        vc.cyl((lx, ly, z_shade), 0.34, 0.12, 0.22, segs=7, vcol=C_IVORY)
        em.sphere((lx, ly, z_shade - 0.10), (0.14, 0.14, 0.12), segs=5, rings=3)

def build_awning_south(prefix, pivot_loc, uv_key, mat_atlas, mat_vcol, parent, col, width=5.46):
    piv = make_empty(f"{prefix}Awning_Pivot", pivot_loc, parent=parent, col=col, display_size=0.22)
    aw_a = MeshBuilder(f"{prefix}Awning_Canvas", mat_atlas)
    aw_v = MeshBuilder(f"{prefix}Awning_Frame", mat_vcol, use_vcol=True)
    uv = UV_TILES[uv_key]
    aw_a.box_local((0.0, -0.78, -0.26), (width, 1.66, 0.10), rot=(0.32, 0.0, 0.0), uv_rect=uv)
    u0, v0, u1, v1 = uv
    aw_a.box_local((0.0, -1.56, -0.64), (width, 0.08, 0.24), uv_rect=(u0, v0, u1, v0 + (v1 - v0) * 0.34))
    for k in range(7):
        sx = -width * 0.425 + k * (width * 0.85 / 6.0)
        us0 = u0 + (k / 7.0) * (u1 - u0)
        us1 = u0 + ((k + 1) / 7.0) * (u1 - u0)
        aw_a.box_local((sx, -1.56, -0.80), (width * 0.112, 0.075, 0.12), uv_rect=(us0, v0, us1, v0 + (v1 - v0) * 0.22))
    for sx in [-width * 0.48, width * 0.48]:
        aw_v.cyl((sx, -0.72, -0.45), 0.045, 0.045, 1.56, segs=6, rot=(1.32, 0, 0), vcol=C_BRASS)
        aw_v.sphere((sx, -1.56, -0.56), (0.09, 0.09, 0.09), segs=6, rings=4, vcol=C_BRASS)
    aw_a.to_object(parent=piv, col=col)
    aw_v.to_object(parent=piv, col=col)
    return piv

def build_awning_side(prefix, pivot_loc, side, uv_key, mat_atlas, mat_vcol, parent, col, span=5.06):
    """Side awning sloping outward along +X (side=+1) or -X (side=-1)."""
    piv = make_empty(f"{prefix}Awning_Pivot", pivot_loc, parent=parent, col=col, display_size=0.22)
    aw_a = MeshBuilder(f"{prefix}Awning_Canvas", mat_atlas)
    aw_v = MeshBuilder(f"{prefix}Awning_Frame", mat_vcol, use_vcol=True)
    uv = UV_TILES[uv_key]
    u0, v0, u1, v1 = uv
    aw_a.box_local((side * 0.72, 0.0, -0.24), (1.52, span, 0.10), rot=(0.0, side * 0.32, 0.0), uv_rect=uv)
    aw_a.box_local((side * 1.44, 0.0, -0.60), (0.08, span, 0.24), uv_rect=(u0, v0, u1, v0 + (v1 - v0) * 0.34))
    for k in range(7):
        sy = -span * 0.425 + k * (span * 0.85 / 6.0)
        us0 = u0 + (k / 7.0) * (u1 - u0)
        us1 = u0 + ((k + 1) / 7.0) * (u1 - u0)
        aw_a.box_local((side * 1.44, sy, -0.76), (0.075, span * 0.112, 0.12), uv_rect=(us0, v0, us1, v0 + (v1 - v0) * 0.22))
    for sy in [-span * 0.48, span * 0.48]:
        aw_v.cyl((side * 0.68, sy, -0.43), 0.045, 0.045, 1.46, segs=6, rot=(0.0, side * 1.32, 0.0), vcol=C_BRASS)
        aw_v.sphere((side * 1.44, sy, -0.54), (0.09, 0.09, 0.09), segs=6, rings=4, vcol=C_BRASS)
    aw_a.to_object(parent=piv, col=col)
    aw_v.to_object(parent=piv, col=col)
    return piv

def build_planter(pr_vcol, px, py, rad=0.33, blossom_col=C_PINK):
    pr_vcol.cyl((px, py, 0.24), rad * 0.78, rad, 0.48, segs=7, vcol=C_POTTERY)
    pr_vcol.sphere((px, py, 0.56), (rad * 0.95, rad * 0.95, 0.28), segs=6, rings=4, vcol=C_LEAF_1)
    pr_vcol.sphere((px - 0.13, py - 0.09, 0.70), (0.14, 0.14, 0.12), segs=5, rings=3, vcol=blossom_col)
    pr_vcol.sphere((px + 0.14, py - 0.07, 0.72), (0.12, 0.12, 0.11), segs=5, rings=3, vcol=blossom_col)
    pr_vcol.sphere((px, py + 0.11, 0.66), (0.15, 0.15, 0.12), segs=5, rings=3, vcol=C_LEAF_2)

def build_chimney(vc, cx=1.35, cy=-0.855, z_base=4.97, height=1.56, segs=8):
    vc.cyl((cx, cy, z_base + height * 0.5), 0.50, 0.46, height, segs=segs, vcol=C_DARK_IRON)
    vc.cyl((cx, cy, 6.56), 0.66, 0.60, 0.20, segs=segs, vcol=C_IVORY)

# ---------------------------------------------------------------------------
# 4. Shop Prototypes
# ---------------------------------------------------------------------------
def build_shop2_ahtang(mat_atlas, mat_vcol, mat_glass, mat_glow, col):
    """j=2 Front-West: 阿棠早点 (preserves all 17 Task A node names + adds overhead signboard)."""
    root = make_empty("AhTangShop_Root", (0, 0, 0), col=col, display_size=0.6)
    anchors = {
        "RollerShutter_Pivot":   (0.0,   -2.89,  2.95),
        "Interior_Light_Anchor": (0.0,   -1.60,  2.65),
        "ServiceCounter_Anchor": (0.0,   -3.00,  0.85),
        "RoofChimney_Steam":     ( 1.35, -0.855, 6.651),
        "Basket_Steam":          ( 1.35, -3.128, 1.228),
        "Queue_Slot_0":          (-2.27, -4.00,  0.05),
        "Queue_Slot_1":          (-1.00, -4.00,  0.05),
        "Queue_Slot_2":          ( 0.27, -4.00,  0.05),
        "Queue_Slot_3":          ( 1.55, -4.00,  0.05),
    }
    anchor_objs = {nm: make_empty(nm, loc, parent=root, col=col, display_size=0.22) for nm, loc in anchors.items()}

    # Shutter
    sh_a = MeshBuilder("RollerShutter_Mesh", mat_atlas)
    sh_a.box_local((0.0, 0.0, -1.45), (4.86, 0.14, 2.90), uv_rect=UV_TILES["shutter"], bevel=0.02)
    sh_a.box_local((0.0, -0.09, -1.25), (1.35, 0.06, 0.68), uv_rect=UV_TILES["plaque"], bevel=0.015)
    sh_a.sign_quad((0.0, -0.135, -1.25), 1.24, 0.58, "-Y", UV_TILES["plaque"])
    sh_a.to_object(parent=anchor_objs["RollerShutter_Pivot"], col=col)

    # Awning (persimmon red & ivory)
    aw_piv = build_awning_south("", (0.0, -2.75, 3.35), "awning_red", mat_atlas, mat_vcol, root, col, width=5.52)

    # Lanterns (preserving Lantern_L/R Empties & Lantern_*_Glow naming)
    for side_name, lx in [("Lantern_L", -2.16), ("Lantern_R", 2.16)]:
        ln_p = make_empty(side_name, (lx, -3.915, 2.421), parent=root, col=col, display_size=0.22)
        lt_g = MeshBuilder(f"{side_name}_Glow", mat_glow)
        lt_c = MeshBuilder(f"{side_name}_Frame", mat_vcol, use_vcol=True)
        lt_g.cyl((0, 0, -0.10), 0.20, 0.20, 0.54, segs=10)
        lt_c.cyl((0, 0, 0.20), 0.24, 0.14, 0.10, segs=10, vcol=C_DARK_IRON)
        lt_c.cyl((0, 0, -0.40), 0.20, 0.10, 0.08, segs=10, vcol=C_DARK_IRON)
        lt_c.cyl((0, 0.54, 0.26), 0.035, 0.035, 1.08, segs=6, rot=(math.pi / 2, 0, 0), vcol=C_BRASS)
        lt_g.to_object(parent=ln_p, col=col, smooth=True)
        lt_c.to_object(parent=ln_p, col=col)

    # Props_OpenOnly
    props = make_empty("Props_OpenOnly", (0, 0, 0), parent=root, col=col, display_size=0.2)
    pr_a = MeshBuilder("Props_OpenOnly_Atlas", mat_atlas)
    pr_v = MeshBuilder("Props_OpenOnly_Color", mat_vcol, use_vcol=True)
    bx, by = 1.35, -3.128
    pr_a.cyl((bx, by, 1.12), 0.46, 0.46, 0.24, segs=12, uv_rect=UV_TILES["bamboo"])
    pr_a.cyl((bx, by, 1.34), 0.46, 0.46, 0.22, segs=12, uv_rect=UV_TILES["bamboo"])
    pr_a.cyl((bx + 0.56, by - 0.14, 1.30), 0.44, 0.44, 0.08, segs=10, rot=(0.2, 0.92, -0.3), uv_rect=UV_TILES["bamboo"])
    for ox, oy in [(-0.16, -0.10), (0.14, -0.12), (0.0, 0.14)]:
        pr_v.sphere((bx + ox, by + oy, 1.48), (0.135, 0.12, 0.105), segs=8, rings=5, vcol=C_BUN_WHITE)
        for ex in [-0.045, 0.045]:
            pr_v.sphere((bx + ox + ex, by + oy + 0.02, 1.60), (0.032, 0.025, 0.085), segs=5, rings=4, rot=(0.15, 0.2 if ex > 0 else -0.2, 0), vcol=C_BUN_WHITE)
            pr_v.sphere((bx + ox + ex, by + oy - 0.015, 1.60), (0.018, 0.012, 0.055), segs=4, rings=3, vcol=C_EAR_PINK)
    pr_a.cyl((-1.78, -3.05, 1.14), 0.36, 0.36, 0.22, segs=10, uv_rect=UV_TILES["bamboo"])
    pr_a.cyl((-1.78, -3.05, 1.36), 0.36, 0.36, 0.22, segs=10, uv_rect=UV_TILES["bamboo"])
    pr_a.cyl((-1.78, -3.05, 1.54), 0.38, 0.34, 0.10, segs=10, uv_rect=UV_TILES["bamboo"])
    pr_a.box_local((0.0, -3.06, 1.16), (0.42, 0.24, 0.44), rot=(0, 0, 0.12), uv_rect=UV_TILES["bag"], bevel=0.015)

    # Chalkboard menu A-frame
    mx, my = -2.92, -3.62
    pr_v.box_local((mx, my, 0.56), (0.76, 0.10, 1.08), rot=(0.16, 0, 0.28), vcol=C_OAK, bevel=0.02)
    pr_v.box_local((mx + 0.08, my + 0.26, 0.56), (0.76, 0.08, 1.08), rot=(-0.16, 0, 0.28), vcol=C_OAK, bevel=0.02)
    pr_a.box_local((mx - 0.03, my - 0.055, 0.59), (0.64, 0.03, 0.88), rot=(0.16, 0, 0.28), uv_rect=UV_TILES["menu"])

    # Sidewalk bistro table + stools
    tx, ty = -0.35, -4.18
    pr_a.cyl((tx, ty, 0.62), 0.48, 0.48, 0.07, segs=10, uv_rect=UV_TILES["oak_wood"])
    pr_v.cyl((tx, ty, 0.31), 0.06, 0.06, 0.60, segs=6, vcol=C_DARK_IRON)
    pr_v.cyl((tx, ty, 0.03), 0.26, 0.26, 0.05, segs=8, vcol=C_DARK_IRON)
    for ox in [-0.66, 0.66]:
        pr_a.cyl((tx + ox, ty + 0.04, 0.42), 0.22, 0.22, 0.06, segs=8, uv_rect=UV_TILES["oak_wood"])
        pr_v.cyl((tx + ox, ty + 0.04, 0.21), 0.05, 0.05, 0.40, segs=6, vcol=C_DARK_IRON)
    build_planter(pr_v, -2.78, -2.96, 0.34, C_PINK)
    build_planter(pr_v,  2.78, -3.45, 0.32, C_PINK)
    pr_a.to_object(parent=props, col=col)
    pr_v.to_object(parent=props, col=col, smooth=True)

    # LOD0
    lod0 = make_empty("Shop_LOD0", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l0_a = MeshBuilder("LOD0_Atlas", mat_atlas)
    l0_v = MeshBuilder("LOD0_Trim", mat_vcol, use_vcol=True)
    l0_g = MeshBuilder("LOD0_Glass", mat_glass)
    l0_e = MeshBuilder("LOD0_WarmGlow", mat_glow)

    l0_v.box_local((0, 0, 0.06), (6.08, 5.68, 0.12), bevel=0.04, vcol=C_STONE)
    l0_a.box_local((0, -0.05, 0.14), (5.68, 5.18, 0.08), uv_rect=UV_TILES["ivory_tile"])
    l0_a.box_local((0, 2.52, 2.24), (5.94, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((-2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((2.75, 1.38, 2.24), (0.44, 2.68, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((2.75, -1.45, 0.56), (0.44, 2.54, 0.92), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    l0_a.box_local((2.75, -1.45, 3.88), (0.44, 2.54, 1.02), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    l0_a.box_local((-2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local(( 2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((0.0, -2.52, 3.82), (5.94, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)

    # Overhead "阿棠早点" lintel signboard clearly visible from street camera
    add_signboard(l0_a, l0_v, (0.0, -2.90, 3.92), 2.90, 0.86, 0.14, "-Y", "sign_shop2", C_PINE)

    l0_v.box_local((0, -2.83, 3.30), (6.02, 0.16, 0.18), bevel=0.02, vcol=C_PINE)
    l0_v.box_local((0, 0, 4.44), (6.18, 5.72, 0.24), bevel=0.04, vcol=C_PINE)
    l0_a.box_local((0, -2.68, 0.48), (4.68, 0.64, 0.78), uv_rect=UV_TILES["green_tile"], bevel=0.02)
    l0_a.box_local((0, -2.92, 0.94), (5.16, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"], bevel=0.03)
    for rx in [-2.0, -1.2, -0.4, 0.4, 1.2, 2.0]:
        l0_v.box_local((rx, -3.02, 0.48), (0.09, 0.08, 0.76), vcol=C_OAK)

    l0_a.box_local((0, 1.88, 1.15), (4.90, 0.72, 0.22), uv_rect=UV_TILES["oak_wood"])
    for sz in [1.92, 2.68]:
        l0_a.box_local((0, 2.12, sz), (4.65, 0.36, 0.09), uv_rect=UV_TILES["oak_wood"])
        for jx in [-1.6, -0.7, 0.4, 1.3]:
            l0_a.cyl((jx, 2.08, sz + 0.22), 0.26, 0.26, 0.36, segs=8, uv_rect=UV_TILES["bamboo" if jx < 0 else "ivory_tile"])
    l0_e.box_local((0, 2.26, 2.20), (4.45, 0.08, 2.25))
    l0_g.box_local((-0.95, -2.28, 1.38), (1.42, 0.72, 0.76))
    l0_v.box_local((-0.95, -2.28, 1.04), (1.48, 0.78, 0.08), vcol=C_OAK)
    for px in [-1.42, -1.0, -0.58]:
        l0_v.sphere((px, -2.28, 1.24), (0.14, 0.14, 0.10), segs=6, rings=4, vcol=C_BUN_GOLD)
        l0_v.sphere((px, -2.28, 1.50), (0.13, 0.13, 0.09), segs=6, rings=4, vcol=C_BUN_WHITE)
    build_pendant_lamps(l0_v, l0_e, [(-1.45, -1.85), (0.0, -1.85), (1.45, -1.85)])

    for mx in [-2.35, -0.80, 0.80, 2.35]:
        l0_v.box_local((mx, -2.74, 2.15), (0.13, 0.16, 2.28), bevel=0.015, vcol=C_PINE)
    l0_v.box_local((0.0, -2.74, 2.98), (4.86, 0.18, 0.12), vcol=C_PINE)

    # Signature East pine-green bay window
    l0_v.box_local((3.04, -1.45, 1.08), (0.48, 2.48, 0.18), bevel=0.03, vcol=C_PINE)
    l0_v.box_local((3.04, -1.45, 3.28), (0.48, 2.48, 0.18), bevel=0.03, vcol=C_PINE)
    for wz in [1.96, 2.74]:
        l0_v.box_local((3.22, -1.45, wz), (0.12, 2.38, 0.08), vcol=C_PINE)
    for wy in [-2.62, -1.84, -1.06, -0.28]:
        l0_v.box_local((3.22, wy, 2.18), (0.14, 0.12, 2.24), vcol=C_PINE)
    l0_g.box_local((3.14, -1.45, 2.18), (0.08, 2.28, 2.08))
    l0_e.box_local((2.68, -1.45, 2.18), (0.10, 2.08, 1.88))

    # Copper steam pipe & brass valve wheel
    l0_v.cyl((2.50, -2.92, 2.45), 0.085, 0.085, 2.70, segs=8, vcol=C_COPPER)
    l0_v.cyl((2.50, -2.72, 3.78), 0.085, 0.085, 0.44, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)
    l0_v.sphere((2.50, -2.92, 3.78), (0.11, 0.11, 0.11), segs=6, rings=4, vcol=C_COPPER)
    l0_v.cyl((2.50, -2.72, 1.12), 0.085, 0.085, 0.44, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)
    l0_v.sphere((2.50, -2.92, 1.12), (0.11, 0.11, 0.11), segs=6, rings=4, vcol=C_COPPER)
    l0_v.cyl((2.50, -3.05, 2.18), 0.22, 0.22, 0.05, segs=10, rot=(math.pi / 2, 0, 0), vcol=C_BRASS)
    l0_v.cyl((2.50, -2.98, 2.18), 0.06, 0.06, 0.18, segs=6, rot=(math.pi / 2, 0, 0), vcol=C_COPPER)

    roof_slope = 0.42
    for side in [-1, 1]:
        rx = side * 1.58
        l0_a.box_local((rx, 0.0, 5.10), (3.48, 6.24, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"], bevel=0.03)
        for k in range(10):
            ty = -2.70 + k * 0.60
            l0_v.cyl((rx, ty, 5.23), 0.072, 0.072, 3.42, segs=5, rot=(0, math.pi / 2 + side * roof_slope, 0), vcol=C_CORAL)
    for gy in [-2.62, 2.62]:
        l0_a.prism_gable(gy, 2.86, 0.40, 4.46, 5.82, uv_rect=UV_TILES["ivory_tile"])
    l0_v.box_local((0, 0, 5.90), (0.42, 6.38, 0.26), bevel=0.04, vcol=C_IVORY)
    build_chimney(l0_v)
    l0_v.box_local((-1.62, 1.15, 5.48), (1.10, 0.84, 0.72), bevel=0.04, vcol=C_AC_BODY)
    l0_v.cyl((-1.62, 0.71, 5.48), 0.26, 0.26, 0.08, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_DARK_IRON)

    l0_a.to_object(parent=lod0, col=col)
    l0_v.to_object(parent=lod0, col=col)
    l0_g.to_object(parent=lod0, col=col)
    l0_e.to_object(parent=lod0, col=col)

    # LOD1
    lod1 = make_empty("Shop_LOD1", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l1_a = MeshBuilder("LOD1_Atlas", mat_atlas)
    l1_v = MeshBuilder("LOD1_Trim", mat_vcol, use_vcol=True)
    l1_e = MeshBuilder("LOD1_WarmGlow", mat_glow)
    l1_v.box_local((0, 0, 0.06), (6.08, 5.68, 0.12), vcol=C_STONE)
    l1_a.box_local((0, 2.52, 2.24), (5.94, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((-2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((2.75, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((-2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local(( 2.64, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, -2.52, 3.82), (5.94, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"])
    add_signboard(l1_a, l1_v, (0.0, -2.90, 3.92), 2.90, 0.86, 0.14, "-Y", "sign_shop2", C_PINE)
    l1_a.box_local((0, -2.68, 0.48), (4.68, 0.64, 0.78), uv_rect=UV_TILES["green_tile"])
    l1_a.box_local((0, -2.92, 0.94), (5.16, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"])
    l1_e.box_local((0, 2.24, 2.20), (4.45, 0.10, 2.25))
    l1_e.box_local((2.98, -1.45, 2.18), (0.12, 2.10, 1.88))
    l1_v.box_local((3.04, -1.45, 1.08), (0.48, 2.48, 0.18), vcol=C_PINE)
    l1_v.box_local((3.04, -1.45, 3.28), (0.48, 2.48, 0.18), vcol=C_PINE)
    for side in [-1, 1]:
        l1_a.box_local((side * 1.58, 0.0, 5.10), (3.48, 6.24, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"])
    for gy in [-2.62, 2.62]:
        l1_a.prism_gable(gy, 2.86, 0.40, 4.46, 5.82, uv_rect=UV_TILES["ivory_tile"])
    l1_v.box_local((0, 0, 5.90), (0.42, 6.38, 0.26), vcol=C_IVORY)
    build_chimney(l1_v, segs=8)
    l1_a.to_object(parent=lod1, col=col)
    l1_v.to_object(parent=lod1, col=col)
    l1_e.to_object(parent=lod1, col=col)

    # LOD2
    lod2 = make_empty("Shop_LOD2", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l2_a = MeshBuilder("LOD2_Atlas", mat_atlas)
    l2_v = MeshBuilder("LOD2_Trim", mat_vcol, use_vcol=True)
    l2_e = MeshBuilder("LOD2_WarmGlow", mat_glow)
    l2_a.box_local((0, 0, 2.24), (5.94, 5.45, 4.48), uv_rect=UV_TILES["ivory_tile"])
    l2_e.box_local((0, -2.74, 1.95), (4.45, 0.08, 1.95))
    l2_e.box_local((2.98, -1.25, 2.15), (0.08, 2.05, 1.85))
    for side in [-1, 1]:
        l2_a.box_local((side * 1.58, 0.0, 5.10), (3.48, 6.24, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_tile"])
    l2_v.box_local((0, 0, 5.90), (0.42, 6.38, 0.26), vcol=C_IVORY)
    build_chimney(l2_v, segs=6)
    l2_a.to_object(parent=lod2, col=col)
    l2_v.to_object(parent=lod2, col=col)
    l2_e.to_object(parent=lod2, col=col)

    return root, lod0, lod1, lod2, anchor_objs["RollerShutter_Pivot"], aw_piv, props


def build_shop3_wonton(mat_atlas, mat_vcol, mat_glass, mat_glow, col):
    """j=3 Front-East: 临湾云吞 (sea-pine teal barrel roof, green/ivory awning, navy dado, mint vintage scooter)."""
    pfx = "Shop3_"
    root = make_empty("Shop3_Root", (0, 0, 0), col=col, display_size=0.6)
    sh_piv = make_empty(f"{pfx}RollerShutter_Pivot", (0.0, -2.89, 2.95), parent=root, col=col, display_size=0.22)
    make_empty(f"{pfx}RoofChimney_Steam", (1.35, -0.855, 6.651), parent=root, col=col, display_size=0.22)
    make_empty(f"{pfx}Basket_Steam", (1.35, -3.128, 1.228), parent=root, col=col, display_size=0.22)

    sh_a = MeshBuilder(f"{pfx}RollerShutter_Mesh", mat_atlas)
    sh_a.box_local((0.0, 0.0, -1.45), (4.86, 0.14, 2.90), uv_rect=UV_TILES["shutter"], bevel=0.02)
    sh_a.box_local((0.0, -0.09, -1.25), (1.35, 0.06, 0.68), uv_rect=UV_TILES["plaque"], bevel=0.015)
    sh_a.sign_quad((0.0, -0.135, -1.25), 1.24, 0.58, "-Y", UV_TILES["plaque"])
    sh_a.to_object(parent=sh_piv, col=col)

    aw_piv = build_awning_south(pfx, (0.0, -2.75, 3.35), "awning_green", mat_atlas, mat_vcol, root, col, width=5.42)
    add_lantern_pair(pfx, [(-2.16, -3.915, 2.421), (2.16, -3.915, 2.421)], 0.0, root, col, mat_glow, mat_vcol)

    # Props_OpenOnly: wonton boiler + steamer, stools, planter, vintage mint scooter on East (+X) side
    props = make_empty(f"{pfx}Props_OpenOnly", (0, 0, 0), parent=root, col=col, display_size=0.2)
    pr_a = MeshBuilder(f"{pfx}Props_Atlas", mat_atlas)
    pr_v = MeshBuilder(f"{pfx}Props_Color", mat_vcol, use_vcol=True)
    bx, by = 1.35, -3.128
    pr_v.cyl((bx, by, 1.12), 0.44, 0.42, 0.28, segs=12, vcol=C_BRASS)
    pr_a.cyl((bx, by, 1.36), 0.42, 0.42, 0.22, segs=12, uv_rect=UV_TILES["bamboo"])
    pr_v.sphere((bx, by, 1.49), (0.28, 0.28, 0.08), segs=8, rings=4, vcol=C_BUN_GOLD)
    # Ceramic bowl row
    for ox in [-1.55, -0.95, -0.35]:
        pr_v.cyl((ox, -3.02, 1.10), 0.14, 0.22, 0.18, segs=8, vcol=C_IVORY)
    # Front stools
    for sx in [-1.35, 0.05]:
        pr_a.cyl((sx, -4.12, 0.42), 0.22, 0.22, 0.06, segs=8, uv_rect=UV_TILES["oak_wood"])
        pr_v.cyl((sx, -4.12, 0.21), 0.05, 0.05, 0.40, segs=6, vcol=C_DARK_IRON)
    build_planter(pr_v, -2.74, -3.38, 0.30, C_OCHRE)
    build_planter(pr_v,  2.74, -3.38, 0.32, C_PINK)

    # Signature miniature mint-green vintage scooter parked beside East wall (+X)
    scx, scy = 3.55, -0.75
    for dy in [-0.52, 0.52]:
        pr_v.cyl((scx, scy + dy, 0.30), 0.28, 0.28, 0.14, segs=10, rot=(0, math.pi / 2, 0), vcol=C_DARK_IRON)
        pr_v.cyl((scx, scy + dy, 0.30), 0.15, 0.15, 0.16, segs=8, rot=(0, math.pi / 2, 0), vcol=C_IVORY)
    pr_v.box_local((scx, scy - 0.10, 0.56), (0.34, 0.96, 0.32), bevel=0.04, vcol=C_MINT)
    pr_v.box_local((scx, scy + 0.40, 0.88), (0.30, 0.24, 0.56), rot=(-0.22, 0, 0), bevel=0.03, vcol=C_MINT)
    pr_v.box_local((scx, scy - 0.16, 0.78), (0.32, 0.52, 0.12), bevel=0.03, vcol=C_OAK)
    pr_v.cyl((scx, scy + 0.48, 1.18), 0.045, 0.045, 0.58, segs=6, rot=(0, math.pi / 2, 0), vcol=C_DARK_IRON)
    pr_v.sphere((scx, scy + 0.52, 1.06), (0.11, 0.08, 0.11), segs=6, rings=4, vcol=C_IVORY)
    pr_a.to_object(parent=props, col=col)
    pr_v.to_object(parent=props, col=col, smooth=True)

    # LOD0
    lod0 = make_empty(f"{pfx}LOD0", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l0_a = MeshBuilder(f"{pfx}LOD0_Atlas", mat_atlas)
    l0_v = MeshBuilder(f"{pfx}LOD0_Trim", mat_vcol, use_vcol=True)
    l0_g = MeshBuilder(f"{pfx}LOD0_Glass", mat_glass)
    l0_e = MeshBuilder(f"{pfx}LOD0_WarmGlow", mat_glow)

    l0_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), bevel=0.04, vcol=C_STONE)
    l0_a.box_local((0, -0.05, 0.14), (5.56, 5.18, 0.08), uv_rect=UV_TILES["ivory_tile"])
    l0_a.box_local((0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((-2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((2.70, 1.25, 2.24), (0.44, 2.94, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((2.70, -1.45, 0.56), (0.44, 2.54, 0.92), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    l0_a.box_local((2.70, -1.45, 3.88), (0.44, 2.54, 1.02), uv_rect=UV_TILES["ivory_tile"], bevel=0.03)
    l0_a.box_local((-2.58, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local(( 2.58, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((0.0, -2.52, 3.82), (5.84, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)

    add_signboard(l0_a, l0_v, (0.0, -2.90, 3.92), 2.90, 0.86, 0.14, "-Y", "sign_shop3", C_PINE)

    l0_v.box_local((0, -2.83, 3.30), (5.92, 0.16, 0.18), bevel=0.02, vcol=C_NAVY)
    l0_v.box_local((0, 0, 4.44), (6.02, 5.72, 0.24), bevel=0.04, vcol=C_NAVY)
    l0_a.box_local((0, -2.68, 0.48), (4.58, 0.64, 0.78), uv_rect=UV_TILES["navy_tile"], bevel=0.02)
    l0_a.box_local((0, -2.92, 0.94), (5.06, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"], bevel=0.03)

    # Interior depth
    l0_a.box_local((0, 1.88, 1.15), (4.80, 0.72, 0.22), uv_rect=UV_TILES["oak_wood"])
    for sz in [1.96, 2.72]:
        l0_a.box_local((0, 2.12, sz), (4.50, 0.36, 0.09), uv_rect=UV_TILES["oak_wood"])
    l0_e.box_local((0, 2.26, 2.20), (4.35, 0.08, 2.25))
    build_pendant_lamps(l0_v, l0_e, [(-1.35, -1.85), (0.0, -1.85), (1.35, -1.85)])
    for mx in [-2.25, -0.75, 0.75, 2.25]:
        l0_v.box_local((mx, -2.74, 2.15), (0.13, 0.16, 2.28), vcol=C_NAVY)

    # East mullioned window
    l0_v.box_local((2.98, -1.45, 1.08), (0.42, 2.48, 0.16), vcol=C_NAVY)
    l0_v.box_local((2.98, -1.45, 3.28), (0.42, 2.48, 0.16), vcol=C_NAVY)
    for wy in [-2.58, -1.45, -0.32]:
        l0_v.box_local((3.12, wy, 2.18), (0.12, 0.12, 2.20), vcol=C_NAVY)
    l0_g.box_local((3.08, -1.45, 2.18), (0.08, 2.24, 2.04))
    l0_e.box_local((2.64, -1.45, 2.18), (0.10, 2.04, 1.84))

    # Sea-pine teal barrel-tile gable roof (slightly tighter West edge for >=0.18m clearance to j=2 bay window)
    roof_slope = 0.42
    for side in [-1, 1]:
        rx = side * 1.48
        l0_a.box_local((rx, 0.0, 5.10), (3.30, 6.22, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_pine"], bevel=0.03)
        for k in range(10):
            ty = -2.70 + k * 0.60
            l0_v.cyl((rx, ty, 5.23), 0.072, 0.072, 3.24, segs=5, rot=(0, math.pi / 2 + side * roof_slope, 0), vcol=C_PINE)
    for gy in [-2.62, 2.62]:
        l0_a.prism_gable(gy, 2.78, 0.40, 4.46, 5.76, uv_rect=UV_TILES["ivory_tile"])
    l0_v.box_local((0, 0, 5.84), (0.42, 6.34, 0.26), bevel=0.04, vcol=C_IVORY)
    build_chimney(l0_v)

    l0_a.to_object(parent=lod0, col=col)
    l0_v.to_object(parent=lod0, col=col)
    l0_g.to_object(parent=lod0, col=col)
    l0_e.to_object(parent=lod0, col=col)

    # LOD1
    lod1 = make_empty(f"{pfx}LOD1", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l1_a = MeshBuilder(f"{pfx}LOD1_Atlas", mat_atlas)
    l1_v = MeshBuilder(f"{pfx}LOD1_Trim", mat_vcol, use_vcol=True)
    l1_e = MeshBuilder(f"{pfx}LOD1_WarmGlow", mat_glow)
    l1_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), vcol=C_STONE)
    l1_a.box_local((0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((-2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((-2.58, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local(( 2.58, -2.52, 2.24), (0.68, 0.62, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, -2.52, 3.82), (5.84, 0.58, 1.12), uv_rect=UV_TILES["ivory_tile"])
    add_signboard(l1_a, l1_v, (0.0, -2.90, 3.92), 2.90, 0.86, 0.14, "-Y", "sign_shop3", C_PINE)
    l1_a.box_local((0, -2.68, 0.48), (4.58, 0.64, 0.78), uv_rect=UV_TILES["navy_tile"])
    l1_a.box_local((0, -2.92, 0.94), (5.06, 1.08, 0.14), uv_rect=UV_TILES["oak_wood"])
    l1_e.box_local((0, 2.24, 2.20), (4.35, 0.10, 2.25))
    l1_e.box_local((2.94, -1.45, 2.18), (0.12, 2.04, 1.84))
    for side in [-1, 1]:
        l1_a.box_local((side * 1.48, 0.0, 5.10), (3.30, 6.22, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_pine"])
    for gy in [-2.62, 2.62]:
        l1_a.prism_gable(gy, 2.78, 0.40, 4.46, 5.76, uv_rect=UV_TILES["ivory_tile"])
    l1_v.box_local((0, 0, 5.84), (0.42, 6.34, 0.26), vcol=C_IVORY)
    build_chimney(l1_v, segs=8)
    l1_a.to_object(parent=lod1, col=col)
    l1_v.to_object(parent=lod1, col=col)
    l1_e.to_object(parent=lod1, col=col)

    # LOD2
    lod2 = make_empty(f"{pfx}LOD2", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l2_a = MeshBuilder(f"{pfx}LOD2_Atlas", mat_atlas)
    l2_v = MeshBuilder(f"{pfx}LOD2_Trim", mat_vcol, use_vcol=True)
    l2_e = MeshBuilder(f"{pfx}LOD2_WarmGlow", mat_glow)
    l2_a.box_local((0, 0, 2.24), (5.84, 5.45, 4.48), uv_rect=UV_TILES["ivory_tile"])
    l2_e.box_local((0, -2.74, 1.95), (4.35, 0.08, 1.95))
    l2_e.box_local((2.94, -1.25, 2.15), (0.08, 2.00, 1.80))
    for side in [-1, 1]:
        l2_a.box_local((side * 1.48, 0.0, 5.10), (3.30, 6.22, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_pine"])
    l2_v.box_local((0, 0, 5.84), (0.42, 6.34, 0.26), vcol=C_IVORY)
    build_chimney(l2_v, segs=6)
    l2_a.to_object(parent=lod2, col=col)
    l2_v.to_object(parent=lod2, col=col)
    l2_e.to_object(parent=lod2, col=col)

    return root, lod0, lod1, lod2, sh_piv, aw_piv, props


def build_shop1_soymilk(mat_atlas, mat_vcol, mat_glass, mat_glow, col):
    """j=1 Back-East: 潮音豆浆 (amber-ochre gable roof, hollowed East (+X) streetfront, amber/ivory awning)."""
    pfx = "Shop1_"
    root = make_empty("Shop1_Root", (0, 0, 0), col=col, display_size=0.6)
    sh_piv = make_empty(f"{pfx}RollerShutter_Pivot", (2.89, 0.0, 2.95), parent=root, col=col, display_size=0.22)
    make_empty(f"{pfx}RoofChimney_Steam", (1.35, -0.855, 6.651), parent=root, col=col, display_size=0.22)

    sh_a = MeshBuilder(f"{pfx}RollerShutter_Mesh", mat_atlas)
    sh_a.box_local((0.0, 0.0, -1.45), (0.14, 4.46, 2.90), uv_rect=UV_TILES["shutter"], bevel=0.02)
    sh_a.box_local((0.09, 0.0, -1.25), (0.06, 1.35, 0.68), uv_rect=UV_TILES["plaque"], bevel=0.015)
    sh_a.sign_quad((0.135, 0.0, -1.25), 1.24, 0.58, "+X", UV_TILES["plaque"])
    sh_a.to_object(parent=sh_piv, col=col)

    aw_piv = build_awning_side(pfx, (2.75, 0.0, 3.35), +1, "awning_amber", mat_atlas, mat_vcol, root, col, span=5.06)
    add_lantern_pair(pfx, [(3.60, -1.85, 2.421), (3.60, 1.85, 2.421)], -math.pi / 2, root, col, mat_glow, mat_vcol)

    # Props_OpenOnly on East sidewalk
    props = make_empty(f"{pfx}Props_OpenOnly", (0, 0, 0), parent=root, col=col, display_size=0.2)
    pr_a = MeshBuilder(f"{pfx}Props_Atlas", mat_atlas)
    pr_v = MeshBuilder(f"{pfx}Props_Color", mat_vcol, use_vcol=True)
    # Brass soy-milk cauldron & woven basket of youtiao
    pr_v.cyl((3.04, -1.05, 1.18), 0.44, 0.42, 0.36, segs=12, vcol=C_BRASS)
    pr_v.cyl((3.04, -1.05, 1.38), 0.36, 0.36, 0.08, segs=10, vcol=C_OAK)
    pr_a.cyl((3.04, 0.58, 1.12), 0.40, 0.44, 0.24, segs=10, uv_rect=UV_TILES["bamboo"])
    for oy in [-0.14, 0.0, 0.14]:
        pr_v.cyl((3.04, 0.58 + oy, 1.28), 0.055, 0.055, 0.46, segs=6, rot=(0, math.pi / 2, 0.18), vcol=C_BUN_GOLD)
    for sy in [-0.85, 0.95]:
        pr_a.cyl((3.92, sy, 0.42), 0.22, 0.22, 0.06, segs=8, uv_rect=UV_TILES["oak_wood"])
        pr_v.cyl((3.92, sy, 0.21), 0.05, 0.05, 0.40, segs=6, vcol=C_DARK_IRON)
    build_planter(pr_v, 3.22, -2.62, 0.30, C_OCHRE)
    pr_a.to_object(parent=props, col=col)
    pr_v.to_object(parent=props, col=col, smooth=True)

    # LOD0
    lod0 = make_empty(f"{pfx}LOD0", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l0_a = MeshBuilder(f"{pfx}LOD0_Atlas", mat_atlas)
    l0_v = MeshBuilder(f"{pfx}LOD0_Trim", mat_vcol, use_vcol=True)
    l0_e = MeshBuilder(f"{pfx}LOD0_WarmGlow", mat_glow)

    l0_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), bevel=0.04, vcol=C_STONE)
    l0_a.box_local((0, -0.05, 0.14), (5.56, 5.18, 0.08), uv_rect=UV_TILES["ivory_tile"])
    # Closed West/North/South walls, hollowed East (+X) storefront!
    l0_a.box_local((-2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((0.0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((0.0, -2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((2.58, -2.42, 2.24), (0.62, 0.64, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((2.58,  2.42, 2.24), (0.62, 0.64, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((2.58, 0.0, 3.82), (0.58, 5.45, 1.12), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)

    # Prominent East-facing fascia signboard AND South-facing gable signboard for Breakfast Street readability
    add_signboard(l0_a, l0_v, (2.92, 0.0, 3.92), 2.86, 0.84, 0.14, "+X", "sign_shop1", C_OAK)
    add_signboard(l0_a, l0_v, (0.0, -2.84, 4.92), 2.60, 0.78, 0.14, "-Y", "sign_shop1", C_OAK)

    l0_v.box_local((2.83, 0, 3.30), (0.16, 5.62, 0.18), vcol=C_OAK)
    l0_v.box_local((0, 0, 4.44), (6.02, 5.72, 0.24), bevel=0.04, vcol=C_OAK)
    l0_a.box_local((2.68, 0.0, 0.48), (0.64, 4.30, 0.78), uv_rect=UV_TILES["oak_wood"], bevel=0.02)
    l0_a.box_local((2.92, 0.0, 0.94), (1.08, 4.78, 0.14), uv_rect=UV_TILES["oak_wood"], bevel=0.03)
    l0_e.box_local((-1.60, 0.0, 2.20), (0.10, 4.05, 2.25))
    build_pendant_lamps(l0_v, l0_e, [(1.95, -1.25), (1.95, 0.0), (1.95, 1.25)])
    for my in [-1.85, -0.60, 0.60, 1.85]:
        l0_v.box_local((2.74, my, 2.15), (0.16, 0.13, 2.28), vcol=C_OAK)

    # Amber-ochre barrel-tile gable roof
    roof_slope = 0.42
    for side in [-1, 1]:
        rx = side * 1.48
        l0_a.box_local((rx, 0.0, 5.10), (3.30, 6.18, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_ochre"], bevel=0.03)
        for k in range(10):
            ty = -2.70 + k * 0.60
            l0_v.cyl((rx, ty, 5.23), 0.072, 0.072, 3.24, segs=5, rot=(0, math.pi / 2 + side * roof_slope, 0), vcol=C_OCHRE)
    for gy in [-2.62, 2.62]:
        l0_a.prism_gable(gy, 2.78, 0.40, 4.46, 5.76, uv_rect=UV_TILES["ivory_tile"])
    l0_v.box_local((0, 0, 5.84), (0.42, 6.30, 0.26), bevel=0.04, vcol=C_IVORY)
    build_chimney(l0_v)

    l0_a.to_object(parent=lod0, col=col)
    l0_v.to_object(parent=lod0, col=col)
    l0_e.to_object(parent=lod0, col=col)

    # LOD1
    lod1 = make_empty(f"{pfx}LOD1", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l1_a = MeshBuilder(f"{pfx}LOD1_Atlas", mat_atlas)
    l1_v = MeshBuilder(f"{pfx}LOD1_Trim", mat_vcol, use_vcol=True)
    l1_e = MeshBuilder(f"{pfx}LOD1_WarmGlow", mat_glow)
    l1_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), vcol=C_STONE)
    l1_a.box_local((-2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, -2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((2.58, 0.0, 3.82), (0.58, 5.45, 1.12), uv_rect=UV_TILES["ivory_tile"])
    add_signboard(l1_a, l1_v, (2.92, 0.0, 3.92), 2.86, 0.84, 0.14, "+X", "sign_shop1", C_OAK)
    add_signboard(l1_a, l1_v, (0.0, -2.84, 4.92), 2.60, 0.78, 0.14, "-Y", "sign_shop1", C_OAK)
    l1_a.box_local((2.68, 0.0, 0.48), (0.64, 4.30, 0.78), uv_rect=UV_TILES["oak_wood"])
    l1_e.box_local((-1.60, 0.0, 2.20), (0.10, 4.05, 2.25))
    for side in [-1, 1]:
        l1_a.box_local((side * 1.48, 0.0, 5.10), (3.30, 6.18, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_ochre"])
    for gy in [-2.62, 2.62]:
        l1_a.prism_gable(gy, 2.78, 0.40, 4.46, 5.76, uv_rect=UV_TILES["ivory_tile"])
    l1_v.box_local((0, 0, 5.84), (0.42, 6.30, 0.26), vcol=C_IVORY)
    build_chimney(l1_v, segs=8)
    l1_a.to_object(parent=lod1, col=col)
    l1_v.to_object(parent=lod1, col=col)
    l1_e.to_object(parent=lod1, col=col)

    # LOD2
    lod2 = make_empty(f"{pfx}LOD2", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l2_a = MeshBuilder(f"{pfx}LOD2_Atlas", mat_atlas)
    l2_v = MeshBuilder(f"{pfx}LOD2_Trim", mat_vcol, use_vcol=True)
    l2_e = MeshBuilder(f"{pfx}LOD2_WarmGlow", mat_glow)
    l2_a.box_local((0, 0, 2.24), (5.84, 5.45, 4.48), uv_rect=UV_TILES["ivory_tile"])
    l2_e.box_local((2.94, 0.0, 1.95), (0.08, 4.25, 1.95))
    for side in [-1, 1]:
        l2_a.box_local((side * 1.48, 0.0, 5.10), (3.30, 6.18, 0.24), rot=(0, side * roof_slope, 0), uv_rect=UV_TILES["roof_ochre"])
    l2_v.box_local((0, 0, 5.84), (0.42, 6.30, 0.26), vcol=C_IVORY)
    build_chimney(l2_v, segs=6)
    l2_a.to_object(parent=lod2, col=col)
    l2_v.to_object(parent=lod2, col=col)
    l2_e.to_object(parent=lod2, col=col)

    return root, lod0, lod1, lod2, sh_piv, aw_piv, props


def build_shop0_congee(mat_atlas, mat_vcol, mat_glass, mat_glow, col):
    """j=0 Back-West: 海风粥铺 (flat terrace pergola + elevated South clerestory monitor w/ readable signboard, hollowed West (-X) streetfront)."""
    pfx = "Shop0_"
    root = make_empty("Shop0_Root", (0, 0, 0), col=col, display_size=0.6)
    sh_piv = make_empty(f"{pfx}RollerShutter_Pivot", (-2.89, 0.0, 2.95), parent=root, col=col, display_size=0.22)
    make_empty(f"{pfx}RoofChimney_Steam", (1.35, -0.855, 6.651), parent=root, col=col, display_size=0.22)

    sh_a = MeshBuilder(f"{pfx}RollerShutter_Mesh", mat_atlas)
    sh_a.box_local((0.0, 0.0, -1.45), (0.14, 4.46, 2.90), uv_rect=UV_TILES["shutter"], bevel=0.02)
    sh_a.box_local((-0.09, 0.0, -1.25), (0.06, 1.35, 0.68), uv_rect=UV_TILES["plaque"], bevel=0.015)
    sh_a.sign_quad((-0.135, 0.0, -1.25), 1.24, 0.58, "-X", UV_TILES["plaque"])
    sh_a.to_object(parent=sh_piv, col=col)

    aw_piv = build_awning_side(pfx, (-2.75, 0.0, 3.35), -1, "awning_green", mat_atlas, mat_vcol, root, col, span=5.06)
    add_lantern_pair(pfx, [(-3.60, -1.85, 2.421), (-3.60, 1.85, 2.421)], math.pi / 2, root, col, mat_glow, mat_vcol)

    # Props_OpenOnly on West sidewalk
    props = make_empty(f"{pfx}Props_OpenOnly", (0, 0, 0), parent=root, col=col, display_size=0.2)
    pr_a = MeshBuilder(f"{pfx}Props_Atlas", mat_atlas)
    pr_v = MeshBuilder(f"{pfx}Props_Color", mat_vcol, use_vcol=True)
    for cy in [-0.95, 0.45]:
        pr_v.cyl((-3.02, cy, 1.18), 0.36, 0.42, 0.36, segs=10, vcol=C_CLAY)
        pr_v.cyl((-3.02, cy, 1.39), 0.32, 0.14, 0.08, segs=10, vcol=C_OAK)
    for sy in [-1.05, 0.85]:
        pr_a.cyl((-3.88, sy, 0.42), 0.22, 0.22, 0.06, segs=8, uv_rect=UV_TILES["oak_wood"])
        pr_v.cyl((-3.88, sy, 0.21), 0.05, 0.05, 0.40, segs=6, vcol=C_DARK_IRON)
    build_planter(pr_v, -3.22, -2.62, 0.30, C_PINK)
    pr_a.to_object(parent=props, col=col)
    pr_v.to_object(parent=props, col=col, smooth=True)

    # LOD0
    lod0 = make_empty(f"{pfx}LOD0", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l0_a = MeshBuilder(f"{pfx}LOD0_Atlas", mat_atlas)
    l0_v = MeshBuilder(f"{pfx}LOD0_Trim", mat_vcol, use_vcol=True)
    l0_e = MeshBuilder(f"{pfx}LOD0_WarmGlow", mat_glow)

    l0_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), bevel=0.04, vcol=C_STONE)
    l0_a.box_local((0, -0.05, 0.14), (5.56, 5.18, 0.08), uv_rect=UV_TILES["ivory_tile"])
    # Closed East/North/South walls, hollowed West (-X) streetfront
    l0_a.box_local((2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((0.0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((0.0, -2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.04)
    l0_a.box_local((-2.58, -2.42, 2.24), (0.62, 0.64, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((-2.58,  2.42, 2.24), (0.62, 0.64, 4.30), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)
    l0_a.box_local((-2.58, 0.0, 3.82), (0.58, 5.45, 1.12), uv_rect=UV_TILES["ivory_tile"], bevel=0.05)

    l0_v.box_local((-2.83, 0, 3.30), (0.16, 5.62, 0.18), vcol=C_NAVY)
    l0_v.box_local((0, 0, 4.44), (6.02, 5.72, 0.24), bevel=0.04, vcol=C_NAVY)
    l0_a.box_local((-2.68, 0.0, 0.48), (0.64, 4.30, 0.78), uv_rect=UV_TILES["navy_tile"], bevel=0.02)
    l0_a.box_local((-2.92, 0.0, 0.94), (1.08, 4.78, 0.14), uv_rect=UV_TILES["oak_wood"], bevel=0.03)
    l0_e.box_local((1.60, 0.0, 2.20), (0.10, 4.05, 2.25))
    build_pendant_lamps(l0_v, l0_e, [(-1.95, -1.25), (-1.95, 0.0), (-1.95, 1.25)])
    for my in [-1.85, -0.60, 0.60, 1.85]:
        l0_v.box_local((-2.74, my, 2.15), (0.16, 0.13, 2.28), vcol=C_NAVY)

    # Rooftop oak pergola slats on North terrace deck
    for kx in range(5):
        l0_a.box_local((-1.80 + kx * 0.90, 1.15, 4.72), (0.42, 2.25, 0.18), uv_rect=UV_TILES["oak_wood"])

    # Elevated South-facing clerestory monitor w/ readable "海风粥铺" signboard & glowing transom (peeks cleanly above j=2 ridge!)
    l0_a.box_local((0.0, -1.20, 5.38), (4.20, 1.75, 1.72), uv_rect=UV_TILES["ivory_tile"])
    l0_v.box_local((0.0, -1.20, 6.32), (4.54, 2.10, 0.22), bevel=0.03, vcol=C_NAVY)
    l0_e.box_local((0.0, -2.09, 5.05), (3.60, 0.08, 0.42))
    add_signboard(l0_a, l0_v, (0.0, -2.14, 5.82), 2.94, 0.84, 0.14, "-Y", "sign_shop0", C_NAVY)
    add_signboard(l0_a, l0_v, (-2.92, 0.0, 3.92), 2.86, 0.84, 0.14, "-X", "sign_shop0", C_NAVY)

    # Chimney capped at exact Blender (1.35, -0.855, 6.651)
    build_chimney(l0_v, z_base=4.52, height=2.01)

    l0_a.to_object(parent=lod0, col=col)
    l0_v.to_object(parent=lod0, col=col)
    l0_e.to_object(parent=lod0, col=col)

    # LOD1
    lod1 = make_empty(f"{pfx}LOD1", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l1_a = MeshBuilder(f"{pfx}LOD1_Atlas", mat_atlas)
    l1_v = MeshBuilder(f"{pfx}LOD1_Trim", mat_vcol, use_vcol=True)
    l1_e = MeshBuilder(f"{pfx}LOD1_WarmGlow", mat_glow)
    l1_v.box_local((0, 0, 0.06), (5.92, 5.68, 0.12), vcol=C_STONE)
    l1_a.box_local((2.70, 0.0, 2.24), (0.44, 5.45, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, 2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((0.0, -2.52, 2.24), (5.84, 0.44, 4.30), uv_rect=UV_TILES["ivory_tile"])
    l1_a.box_local((-2.58, 0.0, 3.82), (0.58, 5.45, 1.12), uv_rect=UV_TILES["ivory_tile"])
    l1_v.box_local((0, 0, 4.44), (6.02, 5.72, 0.24), vcol=C_NAVY)
    l1_a.box_local((-2.68, 0.0, 0.48), (0.64, 4.30, 0.78), uv_rect=UV_TILES["navy_tile"])
    l1_e.box_local((1.60, 0.0, 2.20), (0.10, 4.05, 2.25))
    l1_a.box_local((0.0, -1.20, 5.38), (4.20, 1.75, 1.72), uv_rect=UV_TILES["ivory_tile"])
    l1_v.box_local((0.0, -1.20, 6.32), (4.54, 2.10, 0.22), vcol=C_NAVY)
    l1_e.box_local((0.0, -2.09, 5.05), (3.60, 0.08, 0.42))
    add_signboard(l1_a, l1_v, (0.0, -2.14, 5.82), 2.94, 0.84, 0.14, "-Y", "sign_shop0", C_NAVY)
    build_chimney(l1_v, z_base=4.52, height=2.01, segs=8)
    l1_a.to_object(parent=lod1, col=col)
    l1_v.to_object(parent=lod1, col=col)
    l1_e.to_object(parent=lod1, col=col)

    # LOD2
    lod2 = make_empty(f"{pfx}LOD2", (0, 0, 0), parent=root, col=col, display_size=0.35)
    l2_a = MeshBuilder(f"{pfx}LOD2_Atlas", mat_atlas)
    l2_v = MeshBuilder(f"{pfx}LOD2_Trim", mat_vcol, use_vcol=True)
    l2_e = MeshBuilder(f"{pfx}LOD2_WarmGlow", mat_glow)
    l2_a.box_local((0, 0, 2.24), (5.84, 5.45, 4.48), uv_rect=UV_TILES["ivory_tile"])
    l2_e.box_local((-2.94, 0.0, 1.95), (0.08, 4.25, 1.95))
    l2_v.box_local((0.0, -1.20, 5.20), (4.20, 1.75, 1.24), vcol=C_NAVY)
    build_chimney(l2_v, z_base=4.52, height=2.01, segs=6)
    l2_a.to_object(parent=lod2, col=col)
    l2_v.to_object(parent=lod2, col=col)
    l2_e.to_object(parent=lod2, col=col)

    return root, lod0, lod1, lod2, sh_piv, aw_piv, props


def build_boardwalk_stall(mat_atlas, mat_vcol, mat_glow, col):
    """Overflow boardwalk wheeled breakfast stall (Lot 8 home promenade, stores=5..7)."""
    root = make_empty("BoardwalkStall_Root", (0, 0, 0), col=col, display_size=0.4)

    # 3 swappable striped canopies (Stall_Canopy_0..2)
    canopy_keys = ["awning_red", "awning_green", "awning_amber"]
    for idx, key in enumerate(canopy_keys):
        cp = MeshBuilder(f"Stall_Canopy_{idx}", mat_atlas)
        cp.box_local((0, 0.0, 3.45), (3.46, 2.15, 0.14), rot=(0.14, 0, 0), uv_rect=UV_TILES[key], bevel=0.02)
        u0, v0, u1, v1 = UV_TILES[key]
        cp.box_local((0, -1.04, 3.22), (3.46, 0.08, 0.24), uv_rect=(u0, v0, u1, v0 + (v1 - v0) * 0.32), bevel=0.015)
        cp.to_object(parent=root, col=col)

    # LOD0
    lod0 = make_empty("Stall_LOD0", (0, 0, 0), parent=root, col=col, display_size=0.25)
    s0_a = MeshBuilder("Stall_LOD0_Atlas", mat_atlas)
    s0_v = MeshBuilder("Stall_LOD0_Trim", mat_vcol, use_vcol=True)
    s0_e = MeshBuilder("Stall_LOD0_WarmGlow", mat_glow)
    # Wheeled oak cart body
    s0_a.box_local((0, 0, 0.96), (3.10, 1.44, 1.48), uv_rect=UV_TILES["oak_wood"], bevel=0.03)
    s0_v.box_local((0, 0, 1.72), (3.30, 1.62, 0.14), bevel=0.02, vcol=C_IVORY)
    # Spoked wheels on front corners
    for sx in [-1.10, 1.10]:
        s0_v.cyl((sx, -0.78, 0.38), 0.36, 0.36, 0.14, segs=12, rot=(math.pi / 2, 0, 0), vcol=C_DARK_IRON)
        s0_v.cyl((sx, -0.78, 0.38), 0.20, 0.20, 0.16, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_OAK)
        s0_v.cyl((sx, 0.0, 2.55), 0.07, 0.07, 1.75, segs=6, vcol=C_DARK_IRON)
        s0_v.cyl((sx, -0.72, 2.55), 0.05, 0.05, 1.75, segs=6, vcol=C_DARK_IRON)
        s0_v.cyl((sx,  0.72, 2.55), 0.05, 0.05, 1.75, segs=6, vcol=C_DARK_IRON)
    # Signboard facing +Z Three.js (-Y Blender)
    add_signboard(s0_a, s0_v, (0.0, -0.76, 1.02), 1.92, 0.68, 0.08, "-Y", "sign_stall", C_OAK)
    # Counter steamers & buns
    for sx in [-0.72, 0.0, 0.72]:
        s0_a.cyl((sx, -0.15, 1.94), 0.32, 0.32, 0.32, segs=10, uv_rect=UV_TILES["bamboo"])
    s0_v.sphere((-0.72, -0.15, 2.16), (0.16, 0.16, 0.12), segs=6, rings=4, vcol=C_BUN_WHITE)
    s0_v.sphere(( 0.72, -0.15, 2.16), (0.16, 0.16, 0.12), segs=6, rings=4, vcol=C_BUN_GOLD)
    # Warm festoon light bar beneath canopy
    s0_e.box_local((0, -0.45, 3.04), (2.40, 0.16, 0.18))
    s0_a.to_object(parent=lod0, col=col)
    s0_v.to_object(parent=lod0, col=col)
    s0_e.to_object(parent=lod0, col=col)

    # LOD1
    lod1 = make_empty("Stall_LOD1", (0, 0, 0), parent=root, col=col, display_size=0.25)
    s1_a = MeshBuilder("Stall_LOD1_Atlas", mat_atlas)
    s1_v = MeshBuilder("Stall_LOD1_Trim", mat_vcol, use_vcol=True)
    s1_e = MeshBuilder("Stall_LOD1_WarmGlow", mat_glow)
    s1_a.box_local((0, 0, 0.96), (3.10, 1.44, 1.48), uv_rect=UV_TILES["oak_wood"])
    for sx in [-1.10, 1.10]:
        s1_v.cyl((sx, -0.78, 0.38), 0.36, 0.36, 0.14, segs=8, rot=(math.pi / 2, 0, 0), vcol=C_DARK_IRON)
        s1_v.cyl((sx, 0.0, 2.55), 0.07, 0.07, 1.75, segs=6, vcol=C_DARK_IRON)
    s1_e.box_local((0, -0.45, 3.04), (2.40, 0.16, 0.18))
    s1_a.to_object(parent=lod1, col=col)
    s1_v.to_object(parent=lod1, col=col)
    s1_e.to_object(parent=lod1, col=col)

    # LOD2
    lod2 = make_empty("Stall_LOD2", (0, 0, 0), parent=root, col=col, display_size=0.25)
    s2_a = MeshBuilder("Stall_LOD2_Atlas", mat_atlas)
    s2_e = MeshBuilder("Stall_LOD2_WarmGlow", mat_glow)
    s2_a.box_local((0, 0, 0.96), (3.10, 1.44, 1.48), uv_rect=UV_TILES["oak_wood"])
    s2_e.box_local((0, -0.45, 3.04), (2.40, 0.16, 0.18))
    s2_a.to_object(parent=lod2, col=col)
    s2_e.to_object(parent=lod2, col=col)

    return root, lod0, lod1, lod2


# ---------------------------------------------------------------------------
# 5. Build, Audit, Export & Render Ensemble Sheet
# ---------------------------------------------------------------------------
def count_tris(group_obj):
    total = 0
    for child in group_obj.children_recursive:
        if child.type == 'MESH':
            for poly in child.data.polygons:
                total += max(0, len(poly.vertices) - 2)
    return total

def build_all():
    clear_scene()
    albedo_p, normal_p, orm_p = build_textures()
    mat_atlas = make_atlas_material(albedo_p, normal_p, orm_p)
    mat_vcol  = make_vcol_material()
    mat_glass = make_glass_material()
    mat_glow  = make_glow_material("Mat_WarmGlow_Open", (1.0, 0.84, 0.56), (1.0, 0.72, 0.34), strength=2.4)

    col_all = ensure_collection("BreakfastStreetEnsemble")
    s0 = build_shop0_congee(mat_atlas, mat_vcol, mat_glass, mat_glow, col_all)
    s1 = build_shop1_soymilk(mat_atlas, mat_vcol, mat_glass, mat_glow, col_all)
    s2 = build_shop2_ahtang(mat_atlas, mat_vcol, mat_glass, mat_glow, col_all)
    s3 = build_shop3_wonton(mat_atlas, mat_vcol, mat_glass, mat_glow, col_all)
    st = build_boardwalk_stall(mat_atlas, mat_vcol, mat_glow, col_all)

    # Offset roots in Blender scene ONLY for clean visual inspection sheet, then reset to (0,0,0) before GLB export!
    print("=== TRIANGLE BUDGET AUDIT ===")
    for nm, (rt, l0, l1, l2, *_) in [("Shop0_Congee", s0), ("Shop1_Soymilk", s1), ("Shop2_AhTang", s2), ("Shop3_Wonton", s3), ("BoardwalkStall", st)]:
        print(f"  {nm:16s}  LOD0={count_tris(l0):4d}  LOD1={count_tris(l1):4d}  LOD2={count_tris(l2):4d}  TOTAL={count_tris(rt):4d}")

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print("Saved .blend:", BLEND_PATH)

    # Export RAW GLB (size check)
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
        export_image_quality=72,
        export_meshopt_compression_enable=True,
    )
    opt_bytes = os.path.getsize(GLB_OUT_PATH)
    os.remove(GLB_RAW_PATH)
    print(f"GLB RAW: {raw_bytes:,} B | MESHOPT+WEBP: {opt_bytes:,} B ({opt_bytes/raw_bytes*100:.1f}%)")

    # Verify required nodes in exported GLB JSON chunk
    with open(GLB_OUT_PATH, "rb") as f:
        data = f.read()
    chunk_len = struct.unpack_from("<I", data, 12)[0]
    gltf_json = json.loads(data[20:20 + chunk_len].decode("utf-8"))
    node_names = {n.get("name", "") for n in gltf_json.get("nodes", [])}
    required = [
        # Task A AhTang contract
        "AhTangShop_Root", "Shop_LOD0", "Shop_LOD1", "Shop_LOD2",
        "RollerShutter_Pivot", "Awning_Pivot", "Interior_Light_Anchor",
        "Lantern_L", "Lantern_R", "ServiceCounter_Anchor",
        "RoofChimney_Steam", "Basket_Steam", "Props_OpenOnly",
        "Queue_Slot_0", "Queue_Slot_1", "Queue_Slot_2", "Queue_Slot_3",
        # Task B ensemble contract
        "Shop0_Root", "Shop0_LOD0", "Shop0_LOD1", "Shop0_LOD2", "Shop0_RollerShutter_Pivot", "Shop0_Awning_Pivot", "Shop0_Props_OpenOnly", "Shop0_Lantern_L", "Shop0_Lantern_R", "Shop0_RoofChimney_Steam",
        "Shop1_Root", "Shop1_LOD0", "Shop1_LOD1", "Shop1_LOD2", "Shop1_RollerShutter_Pivot", "Shop1_Awning_Pivot", "Shop1_Props_OpenOnly", "Shop1_Lantern_L", "Shop1_Lantern_R", "Shop1_RoofChimney_Steam",
        "Shop3_Root", "Shop3_LOD0", "Shop3_LOD1", "Shop3_LOD2", "Shop3_RollerShutter_Pivot", "Shop3_Awning_Pivot", "Shop3_Props_OpenOnly", "Shop3_Lantern_L", "Shop3_Lantern_R", "Shop3_RoofChimney_Steam", "Shop3_Basket_Steam",
        "BoardwalkStall_Root", "Stall_LOD0", "Stall_LOD1", "Stall_LOD2", "Stall_Canopy_0", "Stall_Canopy_1", "Stall_Canopy_2",
    ]
    missing = [r for r in required if r not in node_names]
    print("GLB node check:", f"ALL {len(required)} PRESENT" if not missing else f"MISSING {missing}")
    assert not missing, f"Missing required GLB nodes: {missing}"

    # Render technical ensemble sheet (temporarily arrange 2x2 lot + stall)
    render_ensemble_sheet(s0, s1, s2, s3, st)

def render_ensemble_sheet(s0, s1, s2, s3, st):
    from PIL import Image, ImageDraw, ImageFont
    for (rt, l0, l1, l2, sh, *_) in [s0, s1, s2, s3]:
        l1.hide_render = True
        l2.hide_render = True
        sh.scale = (1.0, 1.0, 0.05)
    st[2].hide_render = True
    st[3].hide_render = True
    # Show Canopy 0 for stall preview
    for c_idx in [1, 2]:
        obj = bpy.data.objects.get(f"Stall_Canopy_{c_idx}")
        if obj: obj.hide_render = True

    # Place at exact 2x2 metric offsets matching Lot 1 (1.45*4.5=6.525, 1.52*4.5=6.84)
    s0[0].location = (-3.2625,  3.42, 0.0)
    s1[0].location = ( 3.2625,  3.42, 0.0)
    s2[0].location = (-3.2625, -3.42, 0.0)
    s3[0].location = ( 3.2625, -3.42, 0.0)
    st[0].location = (-9.5, -3.42, 0.0)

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
        ("2x2 Breakfast Street (3/4 Hero)", (13.5, -18.5, 15.0), (0.96, 0, 0.62), False, 20.0),
        ("Top Plan (Clearance Audit)",      (0.0, 0.0, 26.0),     (0, 0, 0),          True,  22.0),
        ("East Elevation (j=1 + j=3)",      (20.0, 0.0, 4.0),     (math.pi/2, 0, math.pi/2), True, 17.0),
        ("Boardwalk Stall (LOD0)",          (-9.5, -12.0, 2.5),   (1.42, 0, 0),       True,  5.6),
    ]
    tmp_imgs = []
    for i, (label, loc, rot, ortho, scale) in enumerate(views):
        cam.location = loc
        cam.rotation_euler = rot
        cam_data.type = 'ORTHO' if ortho else 'PERSP'
        if ortho:
            cam_data.ortho_scale = scale
        else:
            cam_data.lens = 45
        p = os.path.join(TEX_DIR, f"_ens_{i}.png")
        scene.render.filepath = p
        bpy.ops.render.render(write_still=True)
        tmp_imgs.append((label, Image.open(p).convert("RGB")))

    sheet = Image.new("RGB", (1340, 1080), (244, 240, 232))
    draw = ImageDraw.Draw(sheet)
    try:
        f_title = ImageFont.truetype("/usr/share/fonts/google-noto/NotoSans-Bold.ttf", 22)
        f_sub = ImageFont.truetype("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc", 14)
    except Exception:
        f_title = ImageFont.load_default()
        f_sub = ImageFont.load_default()

    draw.text((24, 16), "PortSim Task B  |  Breakfast Street 4-Shop Ensemble & Boardwalk Stall  (1024x1024 Shared Atlas)", fill=(24, 52, 62), font=f_title)
    draw.text((24, 46), "j=0 海风粥铺 (West)  |  j=1 潮音豆浆 (East)  |  j=2 阿棠早点 (South-West)  |  j=3 临湾云吞 (South-East)  |  Stall 临湾早市", fill=(160, 74, 42), font=f_sub)
    positions = [(24, 78), (676, 78), (24, 576), (676, 576)]
    for (label, img), (x, y) in zip(tmp_imgs, positions):
        sheet.paste(img, (x, y))
        draw.rectangle((x, y, x + 640, y + 480), outline=(45, 78, 86), width=2)
        draw.rectangle((x + 8, y + 8, x + 310, y + 32), fill=(24, 52, 62))
        draw.text((x + 14, y + 12), label, fill=(248, 240, 224), font=f_sub)
    sheet.save(SHEET_ENSEMBLE_PATH, optimize=True)
    for i in range(4):
        os.remove(os.path.join(TEX_DIR, f"_ens_{i}.png"))
    print("Saved ensemble sheet:", SHEET_ENSEMBLE_PATH)

if __name__ == "__main__":
    build_all()
