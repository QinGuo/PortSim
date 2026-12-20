#!/usr/bin/env python3
"""
Blender 5.3 generator for PortSim Phase 3 Task C:
Single shared 17-bone armature (`HarborHuman_Rig`, 1 glTF skin) driving:
  - Char_AhTang       (breakfast shop owner: cream tee, coral apron, hair bun)
  - Char_OldZhou      (harbor worker: navy jacket, hi-vis stripes + toggleable helmets)
      - OldZhou_Helmet_Head  (weighted 100% to Head)
      - OldZhou_Helmet_Arm   (weighted 100% to ForeArm_L)
  - Char_Resident     (market resident: sage blouse, straw sun hat w/ coral band, bamboo basket on Hand_L)
  - Prop_BunnyBag     (kraft paper bag w/ white bunny-head relief, weighted 100% to Root for clean runtime hand-blend)

Zero raster textures (+0.00 MB extra texture VRAM): linear COLOR_0 vertex colors only.
Scale: 1.0 m in Blender = 1/4.5 (0.222222) Three.js world units.
Axis:  Blender -Y = Three.js +Z (forward); Blender +Z = Three.js +Y (up).
Actions exported via NLA tracks: Idle, Walk, ServeBag, ReceiveBag.
"""
import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Vector, Matrix, Euler

ROOT = "/home/x1-lite/agy/PortSim"
BLEND_PATH = os.path.join(ROOT, "art", "source", "harbor_characters.blend")
GLB_RAW_PATH = os.path.join(ROOT, "art", "source", "harbor_characters_raw.glb")
GLB_OUT_PATH = os.path.join(ROOT, "art", "runtime", "harbor_characters.glb")
SHEET_PATH = os.path.join(ROOT, "art", "docs", "harbor_characters_sheet.png")
RENDER_DIR = os.path.join(ROOT, "art", "source", "_char_renders")

os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
os.makedirs(os.path.dirname(SHEET_PATH), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Color helpers (sRGB hex -> linear RGBA for Blender COLOR_0 / Principled)
# ---------------------------------------------------------------------------
def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_lin(h: int, a: float = 1.0):
    r = ((h >> 16) & 0xFF) / 255.0
    g = ((h >> 8) & 0xFF) / 255.0
    b = (h & 0xFF) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)

# Exact 17-bone hierarchy (matching collectible East-Asian miniature proportions ~1.68 m tall)
# Hip height ~0.66 m -> 0.66 / 4.5 = 0.1467 Three.js world units (matches street.ts hip=0.146!)
# Forward = -Y in Blender (+Z in Three.js)
BONE_SPECS = [
    # (name, parent, head, tail)
    ("Root",        None,          (0.0,    0.0,   0.0),   (0.0,   -0.18,  0.0)),
    ("Hips",        "Root",        (0.0,    0.0,   0.66),  (0.0,    0.0,   0.82)),
    ("Spine",       "Hips",        (0.0,    0.0,   0.82),  (0.0,    0.0,   1.02)),
    ("Chest",       "Spine",       (0.0,    0.0,   1.02),  (0.0,    0.0,   1.22)),
    ("Head",        "Chest",       (0.0,    0.0,   1.22),  (0.0,    0.0,   1.64)),

    ("UpperArm_L",  "Chest",       (0.24,   0.0,   1.16),  (0.30,   0.0,   0.92)),
    ("ForeArm_L",   "UpperArm_L",  (0.30,   0.0,   0.92),  (0.31,  -0.05,  0.70)),
    ("Hand_L",      "ForeArm_L",   (0.31,  -0.05,  0.70),  (0.31,  -0.10,  0.60)),

    ("UpperArm_R",  "Chest",       (-0.24,  0.0,   1.16),  (-0.30,  0.0,   0.92)),
    ("ForeArm_R",   "UpperArm_R",  (-0.30,  0.0,   0.92),  (-0.31, -0.05,  0.70)),
    ("Hand_R",      "ForeArm_R",   (-0.31, -0.05,  0.70),  (-0.31, -0.10,  0.60)),

    ("Thigh_L",     "Hips",        (0.115,  0.0,   0.66),  (0.115,  0.0,   0.36)),
    ("Shin_L",      "Thigh_L",     (0.115,  0.0,   0.36),  (0.115,  0.01,  0.09)),
    ("Foot_L",      "Shin_L",      (0.115,  0.01,  0.09),  (0.115, -0.18,  0.04)),

    ("Thigh_R",     "Hips",        (-0.115, 0.0,   0.66),  (-0.115, 0.0,   0.36)),
    ("Shin_R",      "Thigh_R",     (-0.115, 0.0,   0.36),  (-0.115, 0.01,  0.09)),
    ("Foot_R",      "Shin_R",      (-0.115, 0.01,  0.09),  (-0.115, -0.18, 0.04)),
]
assert len(BONE_SPECS) == 17, f"Expected 17 bones, got {len(BONE_SPECS)}"

# ---------------------------------------------------------------------------
# Mesh Builder Helpers (single material, vertex COLOR_0, clean bone weights)
# ---------------------------------------------------------------------------
class PartBuilder:
    def __init__(self, name: str, bone_names):
        self.name = name
        self.bm = bmesh.new()
        self.bone_names = bone_names
        self.vert_weights = []  # parallel to bm.verts: dict[bone_name, float]
        self.color_layer = self.bm.loops.layers.color.new("Color")

    def _finish_geom(self, verts, color_hex: int, weights: dict, shade_smooth=True):
        rgba = hex_lin(color_hex)
        vset = set(verts)
        for f in self.bm.faces:
            if all(v in vset for v in f.verts):
                f.smooth = shade_smooth
                for loop in f.loops:
                    loop[self.color_layer] = rgba
        for v in verts:
            self.vert_weights.append(weights)

    def box(self, center, size, color_hex: int, weights: dict, rot=(0.0, 0.0, 0.0), bevel=0.0):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = res["verts"]
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bv = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            verts = list(set(verts) | {g for g in bv["verts"]})
        self._finish_geom(verts, color_hex, weights, shade_smooth=(bevel > 0.0))

    def sphere(self, center, radii, color_hex: int, weights: dict, segs=12, rings=8, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=mat)
        self._finish_geom(res["verts"], color_hex, weights, shade_smooth=True)

    def cyl(self, center, radius1, radius2, depth, color_hex: int, weights: dict, segs=12, rot=(0.0, 0.0, 0.0), cap=True):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=radius1, radius2=radius2, depth=depth, matrix=mat
        )
        self._finish_geom(res["verts"], color_hex, weights, shade_smooth=True)

    def to_object(self, armature_obj, mat):
        # Ensure vertex count aligns with vert_weights (bevel can create verts)
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        # Assign bone weights via vertex attribute? Better: build clean temp index map before freeing
        self.bm.verts.ensure_lookup_table()
        weight_by_idx = {}
        # Store weights on a temporary bmesh int/layer? Even cleaner: match during create.
        # Because box(..., bevel=...) appends all new verts inside _finish_geom, wait if bevel removed/merged verts!
        # Let's avoid bevel mismatches by using a dict keyed by BMVert inside the builder.
        raise RuntimeError("Use to_object_safe")


class SafeCharMesh:
    """Builds a multi-part vertex-colored character mesh with exact per-BMVert skin weights."""
    def __init__(self, name: str):
        self.name = name
        self.bm = bmesh.new()
        self.color_layer = self.bm.loops.layers.color.new("Color")
        self.w_map = {}  # BMVert -> dict[str, float]

    def _paint_and_weight(self, verts, color_hex: int, weights: dict, smooth=True):
        rgba = hex_lin(color_hex)
        vset = set(verts)
        for v in vset:
            self.w_map[v] = weights
        for f in self.bm.faces:
            if f.verts[0] in vset and all(v in vset for v in f.verts):
                f.smooth = smooth
                for loop in f.loops:
                    loop[self.color_layer] = rgba

    def box(self, center, size, color_hex: int, weights: dict, rot=(0.0, 0.0, 0.0), bevel=0.0, smooth=False):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bv = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            verts = {v for v in verts if v.is_valid} | {v for v in bv["verts"] if isinstance(v, bmesh.types.BMVert) and v.is_valid}
            smooth = True
        self._paint_and_weight(verts, color_hex, weights, smooth=smooth)

    def sphere(self, center, radii, color_hex: int, weights: dict, segs=12, rings=8, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=mat)
        self._paint_and_weight(res["verts"], color_hex, weights, smooth=True)

    def cyl(self, center, r1, r2, depth, color_hex: int, weights: dict, segs=12, rot=(0.0, 0.0, 0.0), cap=True, smooth=True):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=depth, matrix=mat
        )
        self._paint_and_weight(res["verts"], color_hex, weights, smooth=smooth)

    def finalize(self, armature_obj, mat):
        # Assign exact vertex indices -> weights BEFORE freeing bmesh
        self.bm.verts.index_update()
        indexed_weights = [self.w_map.get(v, {"Root": 1.0}) for v in self.bm.verts]
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()

        # Make sure the color attribute is marked active for glTF COLOR_0 export
        if mesh.color_attributes:
            mesh.color_attributes.active_color_index = 0
            mesh.color_attributes.render_color_index = 0
            bpy.context.view_layer.update()

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.data.materials.append(mat)
        obj.parent = armature_obj

        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = armature_obj
        mod.use_vertex_groups = True

        # Create vertex groups only for bones used by this mesh
        vgroups = {}
        for bname, _, _, _ in BONE_SPECS:
            vgroups[bname] = obj.vertex_groups.new(name=bname)
        for v_idx, wdict in enumerate(indexed_weights):
            total = sum(wdict.values()) or 1.0
            for bname, w in wdict.items():
                if w > 0.0001:
                    vgroups[bname].add([v_idx], w / total, "REPLACE")
        return obj


def add_common_body(m: SafeCharMesh, skin_hex, hair_hex, shirt_hex, pants_hex, shoe_hex, blush_hex=0xf29f8f):
    """Shared silhouette body matching miniature collectible East-Asian figurine proportions."""
    # Torso (Hips + Spine + Chest)
    m.cyl((0.0, 0.0, 0.72), 0.215, 0.205, 0.20, pants_hex, {"Hips": 0.85, "Spine": 0.15}, segs=8)
    m.cyl((0.0, 0.0, 0.96), 0.215, 0.225, 0.34, shirt_hex, {"Hips": 0.15, "Spine": 0.55, "Chest": 0.30}, segs=8)
    m.sphere((0.0, 0.0, 1.13), (0.245, 0.175, 0.13), shirt_hex, {"Chest": 1.0}, segs=8, rings=4)
    # Rounded shoulder caps
    for side, bn in [(1.0, "UpperArm_L"), (-1.0, "UpperArm_R")]:
        m.sphere((side * 0.235, 0.0, 1.155), (0.095, 0.092, 0.095), shirt_hex, {"Chest": 0.45, bn: 0.55}, segs=6, rings=4)

    # Neck + Stylized Head (facing -Y!)
    m.cyl((0.0, 0.0, 1.245), 0.075, 0.072, 0.10, skin_hex, {"Chest": 0.3, "Head": 0.7}, segs=6)
    m.sphere((0.0, -0.015, 1.445), (0.232, 0.224, 0.235), skin_hex, {"Head": 1.0}, segs=10, rings=7)
    # Ears
    for side in (-1.0, 1.0):
        m.sphere((side * 0.224, 0.005, 1.425), (0.044, 0.048, 0.056), skin_hex, {"Head": 1.0}, segs=6, rings=3)
    # Eyes, subtle blush, tiny nose, warm smile (on -Y face!)
    for side in (-1.0, 1.0):
        m.box((side * 0.088, -0.214, 1.462), (0.050, 0.028, 0.058), 0x2c1d1c, {"Head": 1.0}, smooth=True)
        m.box((side * 0.080, -0.228, 1.476), (0.016, 0.012, 0.016), 0xfff8f0, {"Head": 1.0}, smooth=True)
        m.box((side * 0.132, -0.194, 1.404), (0.058, 0.020, 0.032), blush_hex, {"Head": 1.0}, smooth=True)
    m.box((0.0, -0.236, 1.424), (0.032, 0.028, 0.028), skin_hex, {"Head": 1.0}, smooth=True)
    m.box((0.0, -0.224, 1.376), (0.068, 0.016, 0.016), 0x9e4c42, {"Head": 1.0}, smooth=True)

    # Hair cap (rounded back & fringe)
    m.sphere((0.0, 0.018, 1.505), (0.246, 0.238, 0.205), hair_hex, {"Head": 1.0}, segs=10, rings=6)
    m.sphere((0.0, -0.125, 1.565), (0.212, 0.125, 0.095), hair_hex, {"Head": 1.0}, segs=8, rings=4)

    # Arms & Hands
    for side, ua, fa, ha in [
        (1.0, "UpperArm_L", "ForeArm_L", "Hand_L"),
        (-1.0, "UpperArm_R", "ForeArm_R", "Hand_R"),
    ]:
        m.cyl((side * 0.27, 0.0, 1.04), 0.080, 0.072, 0.25, shirt_hex, {ua: 1.0}, segs=7, rot=(0.0, -side * 0.22, 0.0))
        m.sphere((side * 0.30, 0.0, 0.92), (0.073, 0.073, 0.073), shirt_hex, {ua: 0.5, fa: 0.5}, segs=6, rings=4)
        m.cyl((side * 0.305, -0.025, 0.81), 0.068, 0.062, 0.23, skin_hex, {fa: 1.0}, segs=7, rot=(0.21, 0.0, 0.0))
        m.sphere((side * 0.31, -0.068, 0.655), (0.068, 0.064, 0.074), skin_hex, {ha: 1.0}, segs=6, rings=4)

    # Legs & Shoes
    for side, th, sh, ft in [
        (1.0, "Thigh_L", "Shin_L", "Foot_L"),
        (-1.0, "Thigh_R", "Shin_R", "Foot_R"),
    ]:
        m.cyl((side * 0.115, 0.0, 0.51), 0.095, 0.086, 0.32, pants_hex, {th: 1.0}, segs=7)
        m.sphere((side * 0.115, 0.0, 0.36), (0.085, 0.085, 0.085), pants_hex, {th: 0.5, sh: 0.5}, segs=6, rings=3)
        m.cyl((side * 0.115, 0.005, 0.225), 0.082, 0.072, 0.28, pants_hex, {sh: 1.0}, segs=7)
        # Chunky diorama sneakers/boots
        m.box((side * 0.115, -0.055, 0.062), (0.155, 0.265, 0.118), shoe_hex, {ft: 1.0}, bevel=0.0, smooth=True)
        m.box((side * 0.115, -0.055, 0.020), (0.162, 0.274, 0.040), 0xf6efe0, {ft: 1.0}, bevel=0.0, smooth=True)


def build_ah_tang(armature_obj, mat):
    m = SafeCharMesh("Char_AhTang")
    add_common_body(
        m,
        skin_hex=0xfbd0a6,
        hair_hex=0x2c2020,
        shirt_hex=0xfff2dc,   # warm cream short-sleeve tee
        pants_hex=0x364f63,   # dark slate trousers
        shoe_hex=0x6b4736,    # comfy brown kitchen shoes
    )
    # Coral canvas apron (chest bib + skirt + strap ties)
    m.box((0.0, -0.205, 1.02), (0.30, 0.045, 0.26), 0xd85b41, {"Spine": 0.35, "Chest": 0.65}, bevel=0.015)
    m.cyl((0.0, -0.025, 0.72), 0.232, 0.242, 0.42, 0xd85b41, {"Hips": 0.75, "Spine": 0.25}, segs=12)
    m.box((0.0, -0.215, 0.84), (0.38, 0.055, 0.055), 0xf7e7ca, {"Hips": 0.3, "Spine": 0.7}, bevel=0.01)
    m.box((0.0, -0.232, 0.74), (0.18, 0.026, 0.11), 0xf7e7ca, {"Hips": 1.0}, bevel=0.008)
    for side in (-1.0, 1.0):
        m.box((side * 0.125, -0.135, 1.18), (0.042, 0.18, 0.032), 0xd85b41, {"Chest": 1.0}, rot=(0.2, 0.0, 0.0))
    # Rear hair bun + coral scrunchie (signature silhouette of Ah Tang!)
    m.sphere((0.0, 0.235, 1.565), (0.115, 0.112, 0.115), 0x2c2020, {"Head": 1.0}, segs=10, rings=8)
    m.cyl((0.0, 0.195, 1.560), 0.088, 0.088, 0.036, 0xd85b41, {"Head": 1.0}, segs=10, rot=(math.pi * 0.5, 0.0, 0.0))
    # Rolled apron bandana headband
    m.cyl((0.0, 0.0, 1.575), 0.248, 0.232, 0.055, 0xf2e1c4, {"Head": 1.0}, segs=14)
    return m.finalize(armature_obj, mat)


def build_old_zhou(armature_obj, mat):
    m = SafeCharMesh("Char_OldZhou")
    add_common_body(
        m,
        skin_hex=0xe5ae82,
        hair_hex=0x262c36,
        shirt_hex=0x284f75,   # harbor-navy night-shift jacket (readable blue under AgX)
        pants_hex=0x223b56,
        shoe_hex=0x242a34,
    )
    # Hi-vis reflective lime/yellow stripes & chest harness
    m.cyl((0.0, 0.0, 0.87), 0.228, 0.228, 0.058, 0xffe86b, {"Hips": 0.25, "Spine": 0.75}, segs=12)
    m.cyl((0.0, 0.0, 1.05), 0.234, 0.234, 0.048, 0xffe86b, {"Spine": 0.25, "Chest": 0.75}, segs=12)
    for side in (-1.0, 1.0):
        m.box((side * 0.115, -0.175, 1.04), (0.048, 0.055, 0.30), 0xfff4aa, {"Chest": 1.0})
        # Reflective cuff band
        m.cyl((side * 0.285, -0.008, 0.96), 0.078, 0.078, 0.038, 0xffe86b, {"UpperArm_L" if side > 0 else "UpperArm_R": 1.0}, segs=10, rot=(0.0, -side * 0.22, 0.0))
    # Radio/tool pouch at hip
    m.box((-0.21, 0.06, 0.76), (0.085, 0.14, 0.14), 0x222834, {"Hips": 1.0}, bevel=0.015)
    # Short sleeve cuff badge on left arm
    m.box((0.235, -0.02, 1.11), (0.06, 0.08, 0.05), 0xe86c3a, {"UpperArm_L": 1.0})
    body = m.finalize(armature_obj, mat)

    # Toggleable Helmet 1: worn on Head (crisp safety yellow under AgX)
    mh = SafeCharMesh("OldZhou_Helmet_Head")
    mh.sphere((0.0, -0.005, 1.545), (0.280, 0.275, 0.215), 0xffdc36, {"Head": 1.0}, segs=12, rings=8)
    mh.cyl((0.0, -0.025, 1.515), 0.315, 0.305, 0.038, 0xffdc36, {"Head": 1.0}, segs=12)
    mh.box((0.0, -0.245, 1.515), (0.23, 0.14, 0.034), 0xffcc22, {"Head": 1.0}, bevel=0.010)
    mh.box((0.0, -0.02, 1.72), (0.09, 0.36, 0.055), 0xffe864, {"Head": 1.0}, bevel=0.010)
    helmet_head = mh.finalize(armature_obj, mat)

    # Toggleable Helmet 2: tucked snugly under Left arm/forearm (for breakfast window!)
    ma = SafeCharMesh("OldZhou_Helmet_Arm")
    ma.sphere((0.32, -0.05, 0.87), (0.19, 0.22, 0.21), 0xffdc36, {"ForeArm_L": 1.0}, segs=10, rings=7, rot=(0.25, 0.0, 0.22))
    ma.cyl((0.345, -0.05, 0.87), 0.23, 0.224, 0.032, 0xffdc36, {"ForeArm_L": 1.0}, segs=10, rot=(0.25, 1.35, 0.22))
    ma.box((0.37, -0.15, 0.87), (0.06, 0.12, 0.15), 0xffe864, {"ForeArm_L": 1.0}, bevel=0.008)
    helmet_arm = ma.finalize(armature_obj, mat)

    return body, helmet_head, helmet_arm


def build_resident(armature_obj, mat):
    m = SafeCharMesh("Char_Resident")
    add_common_body(
        m,
        skin_hex=0xfad3b0,
        hair_hex=0x3a2a24,
        shirt_hex=0x4f916c,   # warm sage-mint market blouse
        pants_hex=0xefe2c6,   # cream linen wide trousers
        shoe_hex=0xb57548,    # tan flat shoes
    )
    # Cardigan collar + soft shoulder shawl
    m.cyl((0.0, 0.0, 1.15), 0.238, 0.215, 0.085, 0xf2e3c4, {"Chest": 1.0}, segs=12)
    # Wide-brim woven straw sun hat with coral ribbon (signature Task B/C market silhouette!)
    m.cyl((0.0, 0.0, 1.565), 0.435, 0.425, 0.034, 0xe8c17a, {"Head": 1.0}, segs=18)
    m.cyl((0.0, 0.0, 1.655), 0.260, 0.225, 0.165, 0xebc682, {"Head": 1.0}, segs=16)
    m.cyl((0.0, 0.0, 1.600), 0.266, 0.258, 0.044, 0xe05d44, {"Head": 1.0}, segs=16)
    # Bamboo produce basket hanging cleanly from Left hand (Hand_L), leaving Hand_R free for bunny-bun bag!
    bx, by, bz = 0.405, -0.075, 0.455
    m.cyl((bx, by, bz), 0.145, 0.195, 0.245, 0xd4964a, {"Hand_L": 1.0}, segs=12)
    m.cyl((bx, by, bz + 0.125), 0.205, 0.205, 0.032, 0xb87a38, {"Hand_L": 1.0}, segs=12)
    # Arched handle up to Hand_L
    for k in range(5):
        a = -0.9 + k * 0.45
        m.box((bx + math.sin(a) * 0.14, by, bz + 0.21 + math.cos(a) * 0.11), (0.048, 0.034, 0.036), 0x8e5b34, {"Hand_L": 1.0}, rot=(0.0, a, 0.0))
    # Leafy greens + coral tomatoes peeking out of basket
    m.sphere((bx - 0.06, by + 0.03, bz + 0.155), (0.10, 0.095, 0.09), 0x5ca450, {"Hand_L": 1.0}, segs=8, rings=6)
    m.sphere((bx + 0.07, by - 0.02, bz + 0.145), (0.078, 0.075, 0.078), 0xe65c40, {"Hand_L": 1.0}, segs=8, rings=6)
    m.sphere((bx + 0.02, by + 0.07, bz + 0.155), (0.072, 0.072, 0.068), 0x72b65c, {"Hand_L": 1.0}, segs=8, rings=6)
    return m.finalize(armature_obj, mat)


def build_bunny_bag(mat):
    """Separate prop centered at its handle grip (0,0,0) so runtime smoothly hands it from Ah Tang Hand_R -> Customer Hand_R."""
    bm = bmesh.new()
    cl = bm.loops.layers.color.new("Color")

    def add_box(center, size, hex_c, bevel=0.0):
        mt = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=mt)
        verts = set(res["verts"])
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bv = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            verts = {v for v in verts if v.is_valid} | {v for v in bv["verts"] if isinstance(v, bmesh.types.BMVert) and v.is_valid}
        rgba = hex_lin(hex_c)
        for f in bm.faces:
            if all(v in verts for v in f.verts):
                f.smooth = bevel > 0.0
                for lp in f.loops:
                    lp[cl] = rgba

    def add_sph(center, radii, hex_c):
        mt = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
        res = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1.0, matrix=mt)
        verts = set(res["verts"])
        rgba = hex_lin(hex_c)
        for f in bm.faces:
            if all(v in verts for v in f.verts):
                f.smooth = True
                for lp in f.loops:
                    lp[cl] = rgba

    # Kraft paper body hanging below handle origin
    add_box((0.0, 0.0, -0.175), (0.215, 0.135, 0.255), 0xc89a64, bevel=0.0)
    # Folded top rim
    add_box((0.0, 0.0, -0.055), (0.224, 0.145, 0.042), 0xdab07a, bevel=0.0)
    # Twisted cream paper handle loops
    for sx in (-0.068, 0.068):
        add_box((sx, 0.0, 0.018), (0.022, 0.024, 0.115), 0xfff3dc, bevel=0.0)
    add_box((0.0, 0.0, 0.068), (0.145, 0.026, 0.024), 0xfff3dc, bevel=0.0)
    # White bunny-head relief emblem on both front/back faces
    for sy in (-0.072, 0.072):
        add_box((0.0, sy, -0.185), (0.112, 0.028, 0.095), 0xfffbf4)
        add_box((-0.028, sy, -0.115), (0.032, 0.026, 0.088), 0xfffbf4)
        add_box((0.028, sy, -0.115), (0.032, 0.026, 0.088), 0xfffbf4)
        add_box((-0.028, sy * 1.09, -0.118), (0.016, 0.018, 0.046), 0xf39e9e)
        add_box((0.028, sy * 1.09, -0.118), (0.016, 0.018, 0.046), 0xf39e9e)

    mesh = bpy.data.meshes.new("Prop_BunnyBag_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    if mesh.color_attributes:
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0
    obj = bpy.data.objects.new("Prop_BunnyBag", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


# ---------------------------------------------------------------------------
# Armature & 4 NLA Actions
# ---------------------------------------------------------------------------
def build_armature():
    arm_data = bpy.data.armatures.new("HarborHuman_Rig_Data")
    arm_obj = bpy.data.objects.new("HarborHuman_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    ebones = arm_data.edit_bones
    created = {}
    for bname, parent, head, tail in BONE_SPECS:
        eb = ebones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent:
            eb.parent = created[parent]
            eb.use_connect = False
        created[bname] = eb
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def make_action(arm_obj, name: str, frame_end: int, key_fn):
    """Build a compact Euler XYZ pose action keying ONLY moving bones, pushed to an NLA strip."""
    act = bpy.data.actions.new(name=name)
    act.use_fake_user = True
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)

    def set_pose(frame, pose_dict, loc_dict=None):
        bpy.context.scene.frame_set(frame)
        for bname, rot in pose_dict.items():
            pb = arm_obj.pose.bones[bname]
            pb.rotation_euler = rot
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if loc_dict:
            for bname, loc in loc_dict.items():
                pb = arm_obj.pose.bones[bname]
                pb.location = loc
                pb.keyframe_insert(data_path="location", frame=frame)

    key_fn(set_pose, frame_end)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = frame_end
    arm_obj.animation_data.action = None
    return act


def build_actions(arm_obj):
    # First probe bone-local X sign so we guarantee +forward ALWAYS swings limbs toward Blender -Y (Three.js +Z)!
    # For bones pointing downward (-Z) with default roll, Blender's bone +Y axis runs along tail-head (-Z),
    # and rotating by -X around local X tilts -Z toward -Y (forward). Verify dynamically:
    def probe_forward_sign(bname):
        pb = arm_obj.pose.bones[bname]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        bpy.context.view_layer.update()
        y0 = (arm_obj.matrix_world @ pb.tail).y
        pb.rotation_euler = (0.6, 0.0, 0.0)
        bpy.context.view_layer.update()
        y1 = (arm_obj.matrix_world @ pb.tail).y
        pb.rotation_euler = (0.0, 0.0, 0.0)
        bpy.context.view_layer.update()
        # Want tail to move toward -Y (y1 < y0)
        return 1.0 if y1 < y0 else -1.0

    arm_fwd = probe_forward_sign("UpperArm_R")
    leg_fwd = probe_forward_sign("Thigh_L")
    spine_fwd = probe_forward_sign("Spine")
    print(f"BONE_SIGNS: arm_fwd={arm_fwd}, leg_fwd={leg_fwd}, spine_fwd={spine_fwd}")

    # 1. Idle (60 frames @ 30fps = 2.0s breathing sway)
    def idle_keys(set_pose, end):
        for f, s in [(0, 0.0), (15, 1.0), (30, 0.0), (45, -1.0), (end, 0.0)]:
            set_pose(f, {
                "Spine": (spine_fwd * 0.03 * s, 0.0, 0.02 * s),
                "Chest": (spine_fwd * 0.04 * s, 0.0, 0.0),
                "Head": (-spine_fwd * 0.03 * s, 0.0, 0.04 * s),
                "UpperArm_L": (arm_fwd * 0.04 * s, 0.0, 0.06),
                "UpperArm_R": (-arm_fwd * 0.04 * s, 0.0, -0.06),
                "ForeArm_L": (arm_fwd * 0.14, 0.0, 0.0),
                "ForeArm_R": (arm_fwd * 0.14, 0.0, 0.0),
            }, {"Hips": (0.0, 0.0, 0.015 * abs(s))})

    # 2. Walk (30 frames @ 30fps = 1.0s brisk miniature stride, matches street.ts gait!)
    def walk_keys(set_pose, end):
        samples = [
            (0,   1.0,  0.0),
            (7,   0.0,  1.0),
            (15, -1.0,  0.0),
            (22,  0.0, -1.0),
            (end, 1.0,  0.0),
        ]
        for f, swing, mid in samples:
            bob = 0.032 * (1.0 - abs(swing))
            l_knee = max(0.0, -swing * 0.45) + max(0.0, mid * 0.40)
            r_knee = max(0.0, swing * 0.45) + max(0.0, -mid * 0.40)
            set_pose(f, {
                "Spine": (spine_fwd * 0.06, 0.0, -0.05 * swing),
                "Chest": (spine_fwd * 0.04, 0.0, 0.08 * swing),
                "Head": (-spine_fwd * 0.05, 0.0, -0.03 * swing),
                "Thigh_L": (leg_fwd * 0.56 * swing, 0.0, 0.0),
                "Shin_L": (-leg_fwd * l_knee, 0.0, 0.0),
                "Foot_L": (leg_fwd * 0.15 * swing, 0.0, 0.0),
                "Thigh_R": (-leg_fwd * 0.56 * swing, 0.0, 0.0),
                "Shin_R": (-leg_fwd * r_knee, 0.0, 0.0),
                "Foot_R": (-leg_fwd * 0.15 * swing, 0.0, 0.0),
                "UpperArm_L": (-arm_fwd * 0.52 * swing, 0.0, 0.06),
                "ForeArm_L": (arm_fwd * (0.24 + max(0.0, -swing) * 0.22), 0.0, 0.0),
                "UpperArm_R": (arm_fwd * 0.52 * swing, 0.0, -0.06),
                "ForeArm_R": (arm_fwd * (0.24 + max(0.0, swing) * 0.22), 0.0, 0.0),
            }, {"Hips": (0.0, 0.0, bob)})

    # 3. ServeBag (72 frames @ 30fps = 2.4s: Ah Tang leans forward & extends Hand_R forward toward -Y)
    def serve_keys(set_pose, end):
        for f, reach, nod in [(0, 0.0, 0.0), (20, 1.0, 0.14), (44, 1.0, 0.16), (end, 0.0, 0.0)]:
            set_pose(f, {
                "Spine": (spine_fwd * 0.14 * reach, 0.0, 0.0),
                "Chest": (spine_fwd * 0.10 * reach, 0.0, -0.08 * reach),
                "Head": (spine_fwd * 0.12 * nod, 0.0, 0.0),
                "UpperArm_R": (arm_fwd * (0.22 + 0.96 * reach), 0.0, -0.06 + 0.12 * reach),
                "ForeArm_R": (arm_fwd * (0.36 + 0.30 * reach), 0.0, 0.0),
                "Hand_R": (-arm_fwd * 0.25 * reach, 0.0, 0.0),
                "UpperArm_L": (arm_fwd * (0.18 + 0.30 * reach), 0.0, 0.08),
                "ForeArm_L": (arm_fwd * (0.38 + 0.16 * reach), 0.0, 0.0),
            }, {"Hips": (0.0, -0.05 * reach, -0.015 * reach)})

    # 4. ReceiveBag (72 frames @ 30fps = 2.4s: OldZhou / Resident reaches Hand_R FORWARD to meet bag, then draws back)
    # Left arm stays neatly tucked (holds OldZhou helmet or Resident basket cleanly!)
    def receive_keys(set_pose, end):
        for f, reach, hold in [(0, 0.0, 0.0), (18, 0.98, 0.0), (36, 1.0, 0.0), (52, 0.22, 1.0), (end, 0.0, 0.0)]:
            set_pose(f, {
                "Spine": (spine_fwd * 0.10 * reach, 0.0, 0.0),
                "Chest": (spine_fwd * 0.06 * reach, 0.0, 0.08 * reach),
                "Head": (spine_fwd * (0.12 * hold - 0.05 * reach), 0.0, 0.0),
                "UpperArm_R": (arm_fwd * (0.18 + 0.98 * reach + 0.30 * hold), 0.0, -0.06 + 0.12 * reach),
                "ForeArm_R": (arm_fwd * (0.30 + 0.28 * reach + 0.65 * hold), 0.0, 0.0),
                "Hand_R": (-arm_fwd * 0.20 * reach, 0.0, 0.0),
                "UpperArm_L": (arm_fwd * 0.14, 0.0, 0.10),
                "ForeArm_L": (arm_fwd * 0.34, 0.0, -0.06),
            }, {"Hips": (0.0, -0.04 * reach, -0.01 * reach)})

    make_action(arm_obj, "Idle", 60, idle_keys)
    make_action(arm_obj, "Walk", 30, walk_keys)
    make_action(arm_obj, "ServeBag", 72, serve_keys)
    make_action(arm_obj, "ReceiveBag", 72, receive_keys)

    # Assert ServeBag Hand_R reaches strictly forward toward -Y!
    arm_obj.animation_data.action = bpy.data.actions["ServeBag"]
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True
    bpy.context.scene.frame_set(30)
    bpy.context.view_layer.update()
    hand_pos = arm_obj.matrix_world @ arm_obj.pose.bones["Hand_R"].tail
    print(f"SERVEBAG_HAND_R_WORLD: ({hand_pos.x:.3f}, {hand_pos.y:.3f}, {hand_pos.z:.3f})")
    assert hand_pos.y < -0.35, f"Expected ServeBag Hand_R forward toward -Y, got y={hand_pos.y:.3f}"
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False
    arm_obj.animation_data.action = None


# ---------------------------------------------------------------------------
# Material (Zero raster textures: pure vertex COLOR_0 -> Principled BSDF)
# ---------------------------------------------------------------------------
def build_vertex_color_material():
    mat = bpy.data.materials.new("Mat_HarborCharacter_VC")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Metallic"].default_value = 0.0
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Color"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ---------------------------------------------------------------------------
# Contact Sheet Render (4 clear studio angles composited via Pillow)
# ---------------------------------------------------------------------------
def render_contact_sheet(arm_obj, objs, bag_obj):
    from PIL import Image, ImageDraw, ImageFont
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Soft studio world
    world = bpy.data.worlds.new("CharStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.93, 0.90, 0.85, 1.0)
        bg.inputs["Strength"].default_value = 0.95

    # Key + fill + rim lights
    def add_light(name, kind, loc, rot, energy, color):
        ld = bpy.data.lights.new(name, type=kind)
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot
        return lo

    lights = [
        add_light("Key", "SUN", (4, -5, 6), (0.85, 0.25, 0.55), 3.0, (1.0, 0.94, 0.84)),
        add_light("Fill", "SUN", (-4, -3, 3), (1.15, -0.2, -0.85), 1.1, (0.78, 0.88, 1.0)),
    ]
    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = 55
    cam = bpy.data.objects.new("StudioCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def aim_cam(loc, target):
        cam.location = Vector(loc)
        d = Vector(target) - Vector(loc)
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

    def set_vis(visible_names, show_bag=False):
        for nm, o in objs.items():
            o.hide_render = nm not in visible_names
            o.hide_viewport = nm not in visible_names
        bag_obj.hide_render = not show_bag
        bag_obj.hide_viewport = not show_bag

    def apply_act(act_name, frame):
        act = bpy.data.actions.get(act_name)
        arm_obj.animation_data.action = act
        # Temporarily mute NLA so action drives pose cleanly
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
        scene.frame_set(frame)
        bpy.context.view_layer.update()

    shots = [
        ("ahtang",   ["Char_AhTang"],                              True,  "ServeBag",   30, (1.35, -3.45, 1.35), (0.0, -0.2, 0.92), "阿棠 · ServeBag (递兔子包)"),
        ("oldzhou",  ["Char_OldZhou", "OldZhou_Helmet_Arm"],       False, "ReceiveBag", 24, (1.35, -3.45, 1.35), (0.0, -0.2, 0.92), "老周 · 夹头盔 · ReceiveBag"),
        ("oldzhou_w",["Char_OldZhou", "OldZhou_Helmet_Head"],      False, "Walk",        7, (-2.6, -2.4, 1.30),  (0.0, 0.0, 0.88),  "老周 · 戴头盔 · Walk 步态"),
        ("resident", ["Char_Resident"],                            False, "ReceiveBag", 24, (1.45, -3.55, 1.35), (0.0, -0.1, 0.92), "提篮住户 · ReceiveBag"),
    ]

    imgs = []
    for sid, vis, show_bag, act_name, frame, cam_loc, cam_tgt, label in shots:
        set_vis(vis, show_bag)
        apply_act(act_name, frame)
        if show_bag:
            # Place bag right near Ah Tang's extended right hand for preview shot
            pb = arm_obj.pose.bones["Hand_R"]
            pos = arm_obj.matrix_world @ pb.tail
            bag_obj.location = (pos.x, pos.y - 0.06, pos.z - 0.02)
            bag_obj.rotation_euler = (0.0, 0.0, 0.0)
        aim_cam(cam_loc, cam_tgt)
        fp = os.path.join(RENDER_DIR, f"{sid}.png")
        scene.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        imgs.append((fp, label))

    # Restore NLA state & show all meshes
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False
    arm_obj.animation_data.action = None
    for o in objs.values():
        o.hide_render = False
        o.hide_viewport = False
    bag_obj.hide_render = False
    bag_obj.hide_viewport = False
    bag_obj.location = (0.0, 0.0, 0.0)

    # Clean temp studio objects
    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)

    # Composite 2x2 contact sheet with Bold CJK labels
    sheet = Image.new("RGB", (1320, 1400), (247, 241, 232))
    draw = ImageDraw.Draw(sheet)
    font_path = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
    try:
        f_title = ImageFont.truetype(font_path, 34)
        f_title.set_variation_by_axes([700])
        f_sub = ImageFont.truetype(font_path, 22)
        f_sub.set_variation_by_axes([700])
    except Exception:
        f_title = ImageFont.load_default()
        f_sub = ImageFont.load_default()

    draw.text((28, 18), "PortSim Task C · 共用 17 骨骨架角色设定图（零贴图顶点色 COLOR_0）", fill=(32, 46, 58), font=f_title)
    for idx, (fp, label) in enumerate(imgs):
        im = Image.open(fp).convert("RGB")
        col, row = idx % 2, idx // 2
        x0 = 16 + col * 648
        y0 = 76 + row * 658
        sheet.paste(im, (x0, y0))
        draw.rectangle((x0, y0 + 592, x0 + 640, y0 + 640), fill=(26, 42, 56))
        draw.text((x0 + 18, y0 + 602), label, fill=(255, 245, 228), font=f_sub)

    sheet.save(SHEET_PATH)
    print(f"Saved contact sheet: {SHEET_PATH}")


def _read_glb(path: str):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, _ = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67 and ver == 2
    jlen, _ = struct.unpack_from("<II", data, 12)
    js = json.loads(data[20:20 + jlen].decode("utf-8"))
    blen, _ = struct.unpack_from("<II", data, 20 + jlen)
    bin_data = data[28 + jlen:28 + jlen + blen]
    return magic, ver, js, bin_data, len(data)


def _accessor_varies(js, bin_data, ai: int, tol=1e-4) -> bool:
    acc = js["accessors"][ai]
    cnt = acc.get("count", 0)
    if cnt <= 1:
        return False
    bv = js["bufferViews"][acc["bufferView"]]
    comps = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[acc["type"]]
    assert acc["componentType"] == 5126, f"Expected float32 raw accessor, got {acc['componentType']}"
    stride = bv.get("byteStride") or (comps * 4)
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    first = struct.unpack_from(f"<{comps}f", bin_data, base)
    for k in range(1, cnt):
        vals = struct.unpack_from(f"<{comps}f", bin_data, base + k * stride)
        if any(abs(a - b) > tol for a, b in zip(first, vals)):
            return True
    return False


def prune_constant_anim_channels(raw_glb_path: str, opt_glb_path: str):
    """Use uncompressed raw GLB float32 values to detect moving channels, then strip all
    constant scale/translation/rotation channels from opt_glb_path and repack BIN + JSON."""
    _, _, rjs, rbin, _ = _read_glb(raw_glb_path)
    rnodes = rjs.get("nodes", [])
    moving_keys = set()
    for a_idx, anim in enumerate(rjs.get("animations", [])):
        for ch in anim["channels"]:
            sp = anim["samplers"][ch["sampler"]]
            t_idx = ch["target"]["node"]
            t_name = rnodes[t_idx].get("name", str(t_idx))
            path = ch["target"].get("path", "")
            if path == "scale":
                continue
            if path == "translation" and t_name != "Hips":
                continue
            if _accessor_varies(rjs, rbin, sp["output"], tol=1e-4):
                moving_keys.add((a_idx, t_name, path))

    magic, ver, js, bin_data, orig_len = _read_glb(opt_glb_path)
    nodes = js.get("nodes", [])
    acc_list = js["accessors"]
    bv_list = js["bufferViews"]

    kept_total = 0
    for a_idx, anim in enumerate(js.get("animations", [])):
        new_ch = []
        new_sp = []
        for ch in anim["channels"]:
            sp = anim["samplers"][ch["sampler"]]
            t_idx = ch["target"]["node"]
            t_name = nodes[t_idx].get("name", str(t_idx))
            path = ch["target"].get("path", "")
            if (a_idx, t_name, path) not in moving_keys:
                continue
            new_idx = len(new_sp)
            new_sp.append(sp)
            new_ch.append({"sampler": new_idx, "target": ch["target"]})
        anim["channels"] = new_ch
        anim["samplers"] = new_sp
        kept_total += len(new_ch)

    used_acc = set()
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            for ai in p["attributes"].values():
                used_acc.add(ai)
            if "indices" in p:
                used_acc.add(p["indices"])
    for sk in js.get("skins", []):
        if "inverseBindMatrices" in sk:
            used_acc.add(sk["inverseBindMatrices"])
    for anim in js.get("animations", []):
        for sp in anim["samplers"]:
            used_acc.add(sp["input"])
            used_acc.add(sp["output"])

    old_to_new_acc = {}
    new_acc = []
    used_bv = set()
    for ai in sorted(used_acc):
        old_to_new_acc[ai] = len(new_acc)
        ac = acc_list[ai]
        new_acc.append(ac)
        if "bufferView" in ac:
            used_bv.add(ac["bufferView"])

    old_to_new_bv = {}
    new_bv = []
    new_bin = bytearray()
    for bi in sorted(used_bv):
        bv = dict(bv_list[bi])
        off = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        ext = bv.get("extensions", {})
        if "EXT_meshopt_compression" in ext:
            mo = dict(ext["EXT_meshopt_compression"])
            mo_off = mo.get("byteOffset", 0)
            mo_len = mo["byteLength"]
            mo["byteOffset"] = len(new_bin)
            new_bin.extend(bin_data[mo_off:mo_off + mo_len])
            bv["extensions"] = dict(ext, EXT_meshopt_compression=mo)
            bv["byteOffset"] = 0
        else:
            bv["byteOffset"] = len(new_bin)
            new_bin.extend(bin_data[off:off + length])
        old_to_new_bv[bi] = len(new_bv)
        new_bv.append(bv)

    for ac in new_acc:
        if "bufferView" in ac:
            ac["bufferView"] = old_to_new_bv[ac["bufferView"]]
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            p["attributes"] = {k: old_to_new_acc[v] for k, v in p["attributes"].items()}
            if "indices" in p:
                p["indices"] = old_to_new_acc[p["indices"]]
    for sk in js.get("skins", []):
        if "inverseBindMatrices" in sk:
            sk["inverseBindMatrices"] = old_to_new_acc[sk["inverseBindMatrices"]]
    for anim in js.get("animations", []):
        for sp in anim["samplers"]:
            sp["input"] = old_to_new_acc[sp["input"]]
            sp["output"] = old_to_new_acc[sp["output"]]

    js["accessors"] = new_acc
    js["bufferViews"] = new_bv
    while len(new_bin) % 4 != 0:
        new_bin.append(0)
    js["buffers"] = [{"byteLength": len(new_bin)}]

    jb = json.dumps(js, separators=(",", ":")).encode("utf-8")
    while len(jb) % 4 != 0:
        jb += b" "
    total = 12 + 8 + len(jb) + 8 + len(new_bin)
    with open(opt_glb_path, "wb") as f:
        f.write(struct.pack("<III", magic, ver, total))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A))
        f.write(jb)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942))
        f.write(new_bin)
    print(f"ANIM_PRUNE: kept {kept_total} moving channels, json={len(jb):,} B, bin={len(new_bin):,} B")
    return orig_len, total


def export_and_optimize(arm_obj, objs, bag_obj):
    # Export clean GLB with 1 shared skin + 4 NLA actions + COLOR_0 vertex colors + Meshopt compression
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in objs.values():
        o.select_set(True)
    bag_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=GLB_RAW_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_bake_animation=False,
        export_optimize_animation_size=True,
        # Convert smooth loops to compact BYTE_COLOR? Wait: glTF exporter automatically packs
        # color attributes efficiently when vertex domain or flat-shaded single color per face.
        # Add clean quantized Meshopt export with zero unused channels.
        export_frame_step=2,
        export_force_sampling=False,
        export_meshopt_compression_enable=False,
    )
    raw_bytes = os.path.getsize(GLB_RAW_PATH)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_bake_animation=False,
        export_optimize_animation_size=True,
        export_frame_step=2,
        export_force_sampling=False,
        export_meshopt_compression_enable=True,
    )
    before_prune, opt_bytes = prune_constant_anim_channels(GLB_RAW_PATH, GLB_OUT_PATH)
    if os.path.exists(GLB_RAW_PATH):
        os.remove(GLB_RAW_PATH)
    print(f"GLB RAW: {raw_bytes:,} B | MESHOPT: {before_prune:,} B | PRUNED: {opt_bytes:,} B ({opt_bytes / raw_bytes * 100:.1f}%)")


def inspect_glb(glb_path: str):
    with open(glb_path, "rb") as f:
        magic, ver, length = struct.unpack("<III", f.read(12))
        chunk_len, chunk_type = struct.unpack("<II", f.read(8))
        js = json.loads(f.read(chunk_len).decode("utf-8"))
    skins = js.get("skins", [])
    anims = [a.get("name") for a in js.get("animations", [])]
    images = js.get("images", [])
    meshes = [m.get("name") for m in js.get("meshes", [])]
    joints = len(skins[0]["joints"]) if skins else 0
    has_color0 = all("COLOR_0" in p.get("attributes", {}) for m in js.get("meshes", []) for p in m.get("primitives", []))
    report = {
        "bytes": os.path.getsize(glb_path),
        "skins": len(skins),
        "joints": joints,
        "animations": anims,
        "images": len(images),
        "meshes": meshes,
        "allColor0": has_color0,
    }
    print("GLB_INSPECT:", json.dumps(report, ensure_ascii=False))
    return report


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30

    mat = build_vertex_color_material()
    arm_obj = build_armature()
    ah_tang = build_ah_tang(arm_obj, mat)
    old_zhou, helmet_head, helmet_arm = build_old_zhou(arm_obj, mat)
    resident = build_resident(arm_obj, mat)
    bag = build_bunny_bag(mat)

    objs = {
        "Char_AhTang": ah_tang,
        "Char_OldZhou": old_zhou,
        "OldZhou_Helmet_Head": helmet_head,
        "OldZhou_Helmet_Arm": helmet_arm,
        "Char_Resident": resident,
    }

    build_actions(arm_obj)
    render_contact_sheet(arm_obj, objs, bag)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"Saved blend: {BLEND_PATH}")

    export_and_optimize(arm_obj, objs, bag)
    inspect_glb(GLB_OUT_PATH)


if __name__ == "__main__":
    main()
