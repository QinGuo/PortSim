#!/usr/bin/env python3
"""
Blender 5.3 generator for PortSim Phase 3 Task D high-precision landmarks:
  - Landmark_Lighthouse  (world (-2.6, 0, 10.65), lens glow at y=2.57 -> Blender z=11.565 m)
  - Landmark_Home        (Lot 8 stepped East-Asian garden apartments, x,y in [-6.2, +6.2] m)
  - Landmark_Power       (Lot 3 twin hyperbolic cooling towers: Base/Upgraded + PV solar array)
  - Landmark_Compute     (Lot k===0 edge compute station: twin modular halls, wind-duct louvers, skybridge)

Zero raster textures (images: 0): pure linear COLOR_0 vertex colors + Meshopt compression.
Scale: 1.0 m in Blender = 1/4.5 (0.222222) Three.js world units.
Axis:  Blender -Y = Three.js +Z (South); Blender +Z = Three.js +Y (Up).
"""
import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Vector, Matrix, Euler

ROOT = "/home/x1-lite/agy/PortSim"
BLEND_PATH = os.path.join(ROOT, "art", "source", "harbor_landmarks.blend")
GLB_RAW_PATH = os.path.join(ROOT, "art", "source", "harbor_landmarks_raw.glb")
GLB_OUT_PATH = os.path.join(ROOT, "art", "runtime", "harbor_landmarks.glb")
SHEET_PATH = os.path.join(ROOT, "art", "docs", "harbor_landmarks_sheet.png")
RENDER_DIR = os.path.join(ROOT, "art", "source", "_landmark_renders")

os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
os.makedirs(os.path.dirname(SHEET_PATH), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

# Unified harbor palette (aligned with models.ts)
IVORY = 0xf3ebdd
CORAL = 0xd16d4b
CORAL_DK = 0xb85839
PINE = 0x3b867a
LEAF_LT = 0x7cb05a
LEAF_DK = 0x457d52
SLATE = 0x344e60
SLATE_MD = 0x416e7e
STEEL = 0x7c8e99
STEEL_LT = 0xa8b8c2
CONCRETE = 0xcbd0c8
STONE = 0xd2b38c
STONE_DK = 0xb89a74
TIMBER = 0x9a643c
TIMBER_LT = 0xc68e5a
MINT = 0x71b7af
AMBER = 0xecab59
GOLD_GLOW = 0xffcf70
CYAN_GLOW = 0x68fff3
WIN_WARM = 0xffd580
SOLAR_DK = 0x355b70
BRASS = 0xd29c46
COPPER = 0x3d887e

def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_srgb(h: int, a: float = 1.0):
    return (
        ((h >> 16) & 0xFF) / 255.0,
        ((h >> 8) & 0xFF) / 255.0,
        (h & 0xFF) / 255.0,
        a,
    )

def hex_lin(h: int, a: float = 1.0):
    return (
        srgb_to_linear(((h >> 16) & 0xFF) / 255.0),
        srgb_to_linear(((h >> 8) & 0xFF) / 255.0),
        srgb_to_linear((h & 0xFF) / 255.0),
        a,
    )

class VCMesh:
    def __init__(self, name: str):
        self.name = name
        self.bm = bmesh.new()
        self.cl = self.bm.loops.layers.color.new("Color")

    def _paint(self, verts, color_hex: int, smooth=False):
        rgba = hex_srgb(color_hex)
        vset = set(verts)
        for f in self.bm.faces:
            if f.verts[0] in vset and all(v in vset for v in f.verts):
                f.smooth = smooth
                for lp in f.loops:
                    lp[self.cl] = rgba

    def box(self, center, size, color_hex: int, rot=(0.0, 0.0, 0.0), bevel=0.0, smooth=False):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bv = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            verts = {v for v in verts if v.is_valid} | {v for v in bv["verts"] if isinstance(v, bmesh.types.BMVert) and v.is_valid}
            smooth = True
        self._paint(verts, color_hex, smooth=smooth)

    def cyl(self, center, r1, r2, depth, color_hex: int, segs=12, rot=(0.0, 0.0, 0.0), cap=True, smooth=True):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=depth, matrix=mat,
        )
        self._paint(res["verts"], color_hex, smooth=smooth)

    def quad(self, p0, p1, p2, p3, color_hex: int):
        v = [self.bm.verts.new(p) for p in (p0, p1, p2, p3)]
        f = self.bm.faces.new(v)
        f.smooth = False
        rgba = hex_srgb(color_hex)
        for lp in f.loops:
            lp[self.cl] = rgba
        return v

    def sphere(self, center, radii, color_hex: int, segs=8, rings=4, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=mat)
        self._paint(res["verts"], color_hex, smooth=True)

    def ring_lathe(self, center_xy, profile_rz, color_hex: int, segs=16, cap_top=False, cap_bot=False, smooth=True):
        """Revolve list of (radius, z) around vertical axis at center_xy."""
        cx, cy = center_xy
        rings = []
        created = []
        for r, z in profile_rz:
            ring = []
            for s in range(segs):
                a = (2.0 * math.pi * s) / segs
                v = self.bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, z))
                ring.append(v)
                created.append(v)
            rings.append(ring)
        rgba = hex_srgb(color_hex)
        for j in range(len(rings) - 1):
            r0, r1 = rings[j], rings[j + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                f = self.bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                f.smooth = smooth
                for lp in f.loops:
                    lp[self.cl] = rgba
        if cap_bot:
            f = self.bm.faces.new(list(reversed(rings[0])))
            f.smooth = False
            for lp in f.loops:
                lp[self.cl] = rgba
        if cap_top:
            f = self.bm.faces.new(rings[-1])
            f.smooth = False
            for lp in f.loops:
                lp[self.cl] = rgba
        return created

    def finalize(self, parent, mat, with_vc=True):
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()
        if with_vc and mesh.color_attributes:
            mesh.color_attributes.active_color_index = 0
            mesh.color_attributes.render_color_index = 0
        elif not with_vc and mesh.color_attributes:
            while len(mesh.color_attributes) > 0:
                mesh.color_attributes.remove(mesh.color_attributes[0])
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.data.materials.append(mat)
        obj.parent = parent
        return obj


def make_empty(name: str):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    return o


def make_materials():
    # 1. Vertex-colored solid PBR material
    m_solid = bpy.data.materials.new("Mat_Landmark_Solid")
    m_solid.use_nodes = True
    nt = m_solid.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.65
    bsdf.inputs["Metallic"].default_value = 0.08
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Color"
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 2. Translucent architectural glass
    m_glass = bpy.data.materials.new("Mat_Landmark_Glass")
    m_glass.use_nodes = True
    bsdf_g = m_glass.node_tree.nodes.get("Principled BSDF")
    bsdf_g.inputs["Base Color"].default_value = hex_lin(0xaad6df)
    bsdf_g.inputs["Roughness"].default_value = 0.10
    bsdf_g.inputs["Metallic"].default_value = 0.15
    bsdf_g.inputs["Alpha"].default_value = 0.30
    m_glass.blend_method = "BLEND" if hasattr(m_glass, "blend_method") else "HASHED"

    # 3. Warm emissive glow (cloned per-instance at runtime for occupancy / lighthouse / cottage)
    def make_glow(name, col_hex, strength=1.2):
        mg = bpy.data.materials.new(name)
        mg.use_nodes = True
        b = mg.node_tree.nodes.get("Principled BSDF")
        b.inputs["Base Color"].default_value = hex_lin(col_hex)
        b.inputs["Roughness"].default_value = 0.35
        b.inputs["Emission Color"].default_value = hex_lin(col_hex)
        b.inputs["Emission Strength"].default_value = strength
        return mg

    return {
        "solid": m_solid,
        "glass": m_glass,
        "glow_lens": make_glow("Mat_Glow_Lens", GOLD_GLOW, 2.2),
        "glow_cottage": make_glow("Mat_Glow_Cottage", WIN_WARM, 1.3),
        "glow_home": make_glow("Mat_Glow_Home", WIN_WARM, 1.1),
        "glow_power": make_glow("Mat_Glow_Power", CYAN_GLOW, 1.1),
        "glow_compute": make_glow("Mat_Glow_Compute", CYAN_GLOW, 1.3),
    }


# ---------------------------------------------------------------------------
# 1. Landmark_Lighthouse (world (-2.6, 0, 10.65), lens glow center z = 11.565 m)
# ---------------------------------------------------------------------------
def build_lighthouse(mats):
    root = make_empty("Landmark_Lighthouse")
    body = VCMesh("Lighthouse_Body")
    det = VCMesh("Lighthouse_Detail")
    glass = VCMesh("Lighthouse_Lantern_Glass")
    lens = VCMesh("Lighthouse_Lens_Glow")
    cottage_glow = VCMesh("Lighthouse_Cottage_Glow")

    # Two-tier circular masonry seawall base
    body.cyl((0, 0, -0.18), 3.45, 3.25, 2.25, STONE, segs=16, smooth=False)
    body.cyl((0, 0, 1.00), 2.75, 2.65, 0.55, CONCRETE, segs=16, smooth=False)
    # Stone coping rim & curved landing steps on +X / -Y facing harbor
    for st in range(4):
        body.box((3.0 + st * 0.65, -1.25, 0.60 - st * 0.42), (0.85, 1.85, 0.46), STONE_DK if st % 2 else STONE)
    det.cyl((2.75, 1.15, 1.48), 0.22, 0.18, 0.48, SLATE, segs=8)
    det.cyl((2.75, 1.15, 1.72), 0.28, 0.28, 0.12, SLATE, segs=8)
    # Coastal shrub tufts on terrace edge
    for sx, sy, r in [(1.6, 2.1, 0.55), (-1.9, 2.2, 0.62), (2.1, -2.0, 0.48)]:
        det.sphere((sx, sy, 1.38), (r, r * 0.9, r * 0.65), LEAF_LT, segs=6, rings=3)

    # Tapered 12-sided alternating coral/ivory striped tower (z=1.1..10.0)
    bands = [
        (1.10, 2.35, 2.15, 2.08, IVORY),
        (2.35, 4.15, 2.08, 1.96, CORAL),
        (4.15, 6.00, 1.96, 1.84, IVORY),
        (6.00, 7.80, 1.84, 1.74, CORAL),
        (7.80, 9.55, 1.74, 1.65, IVORY),
        (9.55, 10.05, 1.65, 1.64, CORAL_DK),
    ]
    for z0, z1, r0, r1, col in bands:
        body.cyl((0, 0, (z0 + z1) * 0.5), r0, r1, z1 - z0, col, segs=12, smooth=True)

    # Maritime recessed timber door on +X/-Y side + stone lintel
    body.box((1.98, -0.58, 2.05), (0.38, 0.95, 1.65), TIMBER, rot=(0, 0, -0.28))
    det.box((2.02, -0.58, 2.94), (0.48, 1.15, 0.24), STONE, rot=(0, 0, -0.28))
    det.box((2.18, -0.25, 1.98), (0.10, 0.12, 0.12), BRASS, rot=(0, 0, -0.28))

    # 3 vertical brass-framed porthole slit windows ascending tower
    for wz, wr in [(3.6, 1.96), (5.5, 1.85), (7.4, 1.75)]:
        body.box((wr, 0.0, wz), (0.28, 0.56, 0.95), SLATE)
        det.box((wr + 0.06, 0.0, wz), (0.22, 0.68, 0.10), BRASS)
        det.box((wr + 0.06, 0.0, wz + 0.48), (0.22, 0.68, 0.10), BRASS)
        det.box((wr + 0.06, 0.0, wz - 0.48), (0.22, 0.68, 0.10), BRASS)

    # Cantilevered gallery deck + dark iron railing
    body.cyl((0, 0, 9.95), 1.85, 2.48, 0.48, IVORY, segs=12)
    body.cyl((0, 0, 10.30), 2.55, 2.55, 0.34, SLATE, segs=12)
    for j in range(8):
        a = (j * 2.0 * math.pi) / 8.0
        px, py = math.cos(a) * 2.38, math.sin(a) * 2.38
        det.box((px, py, 10.95), (0.12, 0.12, 1.15), SLATE)
        det.box((px, py, 11.52), (0.14, 1.92, 0.12), SLATE, rot=(0, 0, a))

    # Lantern room mullions + transparent glass cylinder
    glass.cyl((0, 0, 11.565), 1.54, 1.54, 2.30, 0xaad6df, segs=10, cap=False, smooth=True)
    for j in range(5):
        a = (j * 2.0 * math.pi) / 5.0
        det.box((math.cos(a) * 1.56, math.sin(a) * 1.56, 11.565), (0.14, 0.14, 2.38), SLATE)

    # Glowing multi-ring Fresnel lens drum centered at z = 11.565 m (Three.js y = 2.57!)
    lens.cyl((0, 0, 11.565), 1.05, 1.05, 1.65, GOLD_GLOW, segs=12)
    lens.cyl((0, 0, 11.565), 1.18, 1.18, 0.48, GOLD_GLOW, segs=12)

    # Ribbed coral-copper cupola dome + vent ball + spire + weathervane
    dome_prof = [(1.72, 12.70), (2.22, 12.88), (2.05, 13.45), (1.35, 14.12), (0.55, 14.55), (0.08, 14.70)]
    body.ring_lathe((0, 0), dome_prof, CORAL, segs=14, cap_top=True, cap_bot=True)
    det.sphere((0, 0, 14.78), (0.38, 0.38, 0.34), BRASS, segs=8, rings=5)
    det.cyl((0, 0, 15.60), 0.08, 0.05, 1.65, SLATE, segs=6)
    det.box((0.55, 0.0, 15.95), (1.10, 0.08, 0.52), CORAL)

    # Whitewashed keeper's cottage beside lighthouse (x = -3.5, y = -0.63)
    cx, cy = -3.55, -0.63
    body.box((cx, cy, 1.48), (3.05, 2.65, 2.15), IVORY, bevel=0.0)
    body.box((cx, cy - 0.72, 2.82), (3.45, 1.75, 0.34), CORAL, rot=(0.48, 0, 0))
    body.box((cx, cy + 0.72, 2.82), (3.45, 1.75, 0.34), CORAL, rot=(-0.48, 0, 0))
    body.box((cx, cy, 3.16), (3.48, 0.24, 0.20), IVORY)
    body.box((cx - 0.95, cy + 0.35, 3.15), (0.48, 0.48, 0.98), STONE_DK)
    cottage_glow.box((cx, cy - 1.34, 1.52), (0.98, 0.14, 0.85), WIN_WARM)
    cottage_glow.box((cx - 1.54, cy, 1.52), (0.14, 0.82, 0.72), WIN_WARM)

    body.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    glass.finalize(root, mats["glass"], with_vc=False)
    lens.finalize(root, mats["glow_lens"], with_vc=False)
    cottage_glow.finalize(root, mats["glow_cottage"], with_vc=False)
    return root


# ---------------------------------------------------------------------------
# 2. Landmark_Home (Lot 8 stepped East-Asian garden apartments, x,y in [-6.2, +6.2] m)
# ---------------------------------------------------------------------------
def build_home(mats):
    root = make_empty("Landmark_Home")
    body = VCMesh("Home_Body")
    det = VCMesh("Home_Detail")
    win = VCMesh("Home_Windows_Glow")

    # Three stepped residential volumes matching 01.png silhouette
    volumes = [
        (-2.85,  2.40, 6.10, 6.40, 7, PINE),      # NW 7-story tower
        ( 3.45,  1.35, 5.10, 5.80, 5, AMBER),     # NE 5-story wing
        ( 1.05, -4.15, 6.10, 3.60, 2, CORAL),     # South 2-story harbor-view podium
    ]
    for cx, cy, w, d, floors, accent in volumes:
        fh = 1.98
        # Dark stone ground plinth
        body.box((cx, cy, 0.85), (w, d, 1.70), SLATE)
        for i in range(floors):
            z = 1.75 + i * fh
            cut = 0.78 if (floors >= 5 and i >= floors - 2) else 1.0
            bw, bd = w * cut, d * cut
            # Core body + crisp architectural cornice slab
            body.box((cx, cy, z), (bw, bd, fh - 0.14), SLATE_MD)
            body.box((cx, cy, z + fh * 0.44), (bw + 0.48, bd + 0.48, 0.42), accent if i == floors - 1 else IVORY, bevel=0.0)
            # Pine-teal vertical frame pilasters & glowing recessed window quads on South (-Y) & East (+X)
            for k in (-1, 1):
                wx = cx + k * bw * 0.28
                wy = cy + k * bd * 0.28
                det.box((wx, cy - bd * 0.5 - 0.06, z), (0.24, 0.16, fh - 0.28), IVORY)
                det.box((cx + bw * 0.5 + 0.06, wy, z), (0.16, 0.24, fh - 0.28), IVORY)
            for k in (-1, 0, 1):
                wx = cx + k * bw * 0.28
                wy = cy + k * bd * 0.28
                if (i * 3 + k + floors) % 3 != 0:
                    qx = wx + bw * 0.11
                    qy = cy - bd * 0.5 - 0.03
                    hw, hh = bw * 0.08, 0.46
                    win.quad((qx - hw, qy, z - 0.04 - hh), (qx + hw, qy, z - 0.04 - hh), (qx + hw, qy, z - 0.04 + hh), (qx - hw, qy, z - 0.04 + hh), WIN_WARM)
                if (i * 5 + k) % 2 == 0:
                    qx = cx + bw * 0.5 + 0.03
                    qy = wy + bd * 0.10
                    hd, hh = bd * 0.075, 0.46
                    win.quad((qx, qy - hd, z - 0.04 - hh), (qx, qy + hd, z - 0.04 - hh), (qx, qy + hd, z - 0.04 + hh), (qx, qy - hd, z - 0.04 + hh), WIN_WARM)
            # Garden terrace balcony + timber louver railing + continuous lush planter box
            if i % 2 == 1:
                by = cy - bd * 0.5 - 0.55
                body.box((cx, by, z - 0.62), (bw * 0.94, 1.15, 0.28), IVORY, bevel=0.0)
                det.box((cx, by - 0.52, z - 0.22), (bw * 0.92, 0.12, 0.14), TIMBER)
                det.box((cx, by - 0.15, z - 0.08), (bw * 0.78, 0.66, 0.64), LEAF_LT if i % 4 == 1 else LEAF_DK)
        # Rooftop garden, timber shade pergola & solar hot-water panels
        top_z = 1.75 + floors * fh - 0.85
        body.box((cx, cy, top_z + 0.32), (w * 0.60, d * 0.58, 0.65), IVORY, bevel=0.0)
        body.box((cx - w * 0.12, cy + 0.1, top_z + 0.95), (w * 0.30, d * 0.28, 0.95), accent)
        if floors >= 5:
            det.box((cx + w * 0.14, cy - 0.35, top_z + 0.72), (w * 0.26, d * 0.30, 0.18), LEAF_LT)
            # Timber shade pergola
            for ox in (-0.55, 0.55):
                for oy in (-0.55, 0.55):
                    det.box((cx - w * 0.10 + ox, cy - d * 0.20 + oy, top_z + 1.85), (0.15, 0.15, 1.45), TIMBER)
            for s in range(4):
                det.box((cx - w * 0.10 - 0.65 + s * 0.44, cy - d * 0.20, top_z + 2.58), (0.16, 1.45, 0.10), TIMBER_LT)
        else:
            # Tilted rooftop solar panel on South podium
            for s in range(3):
                det.box((cx - 1.35 + s * 1.35, cy, top_z + 1.05), (1.12, 1.75, 0.12), SOLAR_DK, rot=(0.35, 0, 0))

    # Streetfront trees along West garden edge (staying clear of Lot 8 sidewalks)
    for ty, sc in [(-1.8, 1.0), (0.6, 1.15), (3.1, 0.95)]:
        det.cyl((-5.6, ty, 0.85), 0.18, 0.14, 1.70, TIMBER, segs=6)
        det.sphere((-5.6, ty, 2.25), (1.05 * sc, 0.95 * sc, 1.25 * sc), LEAF_LT if ty > 0 else LEAF_DK, segs=7, rings=5)

    body.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    win.finalize(root, mats["glow_home"], with_vc=False)
    return root


# ---------------------------------------------------------------------------
# 3. Landmark_Power (Lot 3 twin hyperbolic cooling towers + PV solar bay)
# ---------------------------------------------------------------------------
def build_power(mats):
    root = make_empty("Landmark_Power")
    apron = VCMesh("Power_Apron")
    # Single shared hyperbolic towers mesh (runtime sets scale.y = 0.68 for Base / 1.0 for Upgraded!)
    base_t = None
    upg_t = VCMesh("Power_Towers")
    det = VCMesh("Power_Detail")
    glow = VCMesh("Power_Tower_Glow")

    # Unified concrete foundation apron (matches Lot 3 footprint)
    apron.box((0.0, -0.22, 0.18), (13.4, 12.6, 0.36), CONCRETE, bevel=0.0)

    def add_hyperbolic_tower(vm: VCMesh, tx: float, ty: float, h: float):
        # Classic flared base -> narrow throat -> slight flare top
        prof = [
            (2.70, 0.55),
            (2.22, h * 0.28),
            (1.90, h * 0.60),
            (2.14, h * 0.88),
            (2.24, h),
            (1.88, h),
            (1.75, h - 0.55),
        ]
        vm.ring_lathe((tx, ty), prof, IVORY, segs=10, cap_top=False, cap_bot=False, smooth=True)
        # Crisp coral & mint warning bands standing proud of the concave hyperbolic shell
        vm.cyl((tx, ty, h - 0.52), 2.30, 2.34, 0.56, CORAL, segs=10, smooth=True)
        vm.cyl((tx, ty, h - 1.75), 2.18, 2.24, 0.52, MINT, segs=10, smooth=True)
        # Dark base concrete collar & diagonal air-intake V-struts
        vm.cyl((tx, ty, 0.45), 2.85, 2.75, 0.46, STEEL, segs=10, smooth=False)
        for j in range(6):
            a = (j * 2.0 * math.pi) / 6.0
            sx, sy = tx + math.cos(a) * 2.52, ty + math.sin(a) * 2.52
            vm.box((sx, sy, 0.52), (0.20, 0.20, 0.88), STEEL, rot=(0.25, 0.0, a))
        # Dark recessed interior fan hub & radial blades
        vm.cyl((tx, ty, h - 0.38), 1.72, 1.72, 0.14, SLATE, segs=10)
        vm.cyl((tx, ty, h - 0.22), 0.45, 0.42, 0.32, IVORY, segs=6)
        for b in range(3):
            a = (b * 2.0 * math.pi) / 3.0
            vm.box((tx + math.cos(a) * 0.92, ty + math.sin(a) * 0.92, h - 0.26), (1.15, 0.28, 0.10), STEEL_LT, rot=(0.18, 0, a))

    # Twin towers at Three.js x = -0.75, +0.65, z = -0.46 -> Blender x = -3.375, +2.925, y = +2.07
    for tx in (-3.375, 2.925):
        add_hyperbolic_tower(upg_t, tx, 2.07, 12.2)
        # Cyan-mint status ring glow near base throat (proud of shell so clearly readable)
        glow.cyl((tx, 2.07, 3.2), 2.24, 2.24, 0.26, CYAN_GLOW, segs=12, cap=False)

    # Overhead mint coolant bridge pipe + flange collars
    apron.cyl((-0.225, 2.07, 4.95), 0.32, 0.32, 4.85, MINT, segs=8, rot=(0, math.pi * 0.5, 0))
    for fx in (-1.35, -0.225, 0.90):
        det.cyl((fx, 2.07, 4.95), 0.42, 0.42, 0.18, SLATE, segs=8, rot=(0, math.pi * 0.5, 0))

    # East transformer substation with ceramic HV insulators & beacon
    apron.box((5.65, 0.35, 1.38), (1.52, 2.25, 1.98), STEEL, bevel=0.0)
    for iy in (-0.30, 0.35, 1.00):
        det.cyl((5.65, iy, 2.65), 0.18, 0.14, 0.72, IVORY, segs=6)
    det.box((5.65, -0.60, 3.05), (0.36, 0.36, 0.36), AMBER, smooth=True)

    # South 4-bay tilted PV solar array facing South (-Y in Blender -> rot +0.40!)
    apron.box((0.0, -4.32, 0.72), (12.6, 4.2, 0.78), CONCRETE, bevel=0.0)
    for a in range(4):
        sx = -4.86 + a * 3.20
        det.box((sx, -4.32, 2.02), (2.92, 4.78, 0.16), SOLAR_DK, rot=(0.40, 0, 0))
        det.box((sx, -4.32, 2.12), (2.94, 0.08, 0.08), IVORY, rot=(0.40, 0, 0))
        det.box((sx, -2.58, 1.32), (0.24, 0.24, 1.75), SLATE)
        det.box((sx, -5.94, 0.85), (0.24, 0.24, 0.88), SLATE)

    apron.finalize(root, mats["solid"])
    upg_t.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    glow.finalize(root, mats["glow_power"], with_vc=False)
    return root


# ---------------------------------------------------------------------------
# 4. Landmark_Compute (Lot k===0 edge compute station: wind ducts, louvers, skybridge)
# ---------------------------------------------------------------------------
def build_compute(mats):
    root = make_empty("Landmark_Compute")
    body = VCMesh("Compute_Body")
    det = VCMesh("Compute_Detail")
    glass = VCMesh("Compute_Skybridge_Glass")
    glow = VCMesh("Compute_Status_Glow")

    # Stepped chamfered concrete foundation plinth + shadow reveal + entry steps
    body.box((0.0, 0.0, 0.28), (13.4, 12.9, 0.56), IVORY, bevel=0.0)
    body.box((0.0, 0.0, 0.68), (12.8, 12.3, 0.26), SLATE)
    for st in range(2):
        body.box((-4.3 + st * 0.55, -6.55, 0.18 + st * 0.22), (2.05, 0.95 - st * 0.35, 0.28), IVORY)

    # Twin asymmetric modular server wings with recessed acoustic wind ducts & vertical louvers
    wings = [
        (-3.87, 0.22, 4.30, 10.6, 9.6),
        ( 3.87, -0.54, 4.30, 9.3, 7.3),
    ]
    for wx, wy, ww, wd, wh in wings:
        body.box((wx, wy, 0.82 + wh * 0.5), (ww, wd, wh), SLATE, bevel=0.0)
        # Anodized ivory cornice crown & steel base skirt
        body.box((wx, wy, 0.82 + wh + 0.34), (ww + 0.52, wd + 0.52, 0.68), IVORY, bevel=0.0)
        body.box((wx, wy, 1.16), (ww + 0.30, wd + 0.30, 0.52), STEEL)
        # Acoustic wind-duct intake recess on front (-Y) face
        body.box((wx, wy - wd * 0.5 - 0.08, 0.82 + wh * 0.52), (1.75, 0.22, wh * 0.68), STEEL_LT)
        # Vertical cooling louver fins along outer flank
        out_x = wx - (ww * 0.5 + 0.12) if wx < 0 else wx + (ww * 0.5 + 0.12)
        for q in (-2, -1, 0, 1, 2):
            det.box((out_x, wy + q * (wd * 0.16), 0.82 + wh * 0.52), (0.22, 0.26, wh - 1.4), IVORY)
        # Glowing horizontal compute status bars
        n_bars = int(wh // 1.9)
        for a in range(n_bars):
            glow.box((wx, wy, 1.95 + a * 1.68), (ww + 0.18, wd + 0.18, 0.22), CYAN_GLOW)

    # Translucent glass skybridge gallery joining twin wings
    glass.box((0.0, -0.18, 5.20), (4.10, 3.85, 2.25), 0xaad6df)
    body.box((0.0, -0.18, 6.45), (4.25, 4.10, 0.36), IVORY, bevel=0.0)
    body.box((0.0, -0.18, 3.95), (4.25, 4.10, 0.36), IVORY, bevel=0.0)
    for bx in (-1.05, 0.0, 1.05):
        det.box((bx, -2.14, 5.20), (0.16, 0.16, 2.15), IVORY)

    # Rooftop eco-planter on lower East wing
    det.box((3.87, -3.75, 8.85), (3.30, 1.85, 0.42), LEAF_LT)
    for t in range(4):
        det.box((2.8 + t * 0.72, -3.75, 9.25), (0.62, 0.58, 0.56), LEAF_DK if t % 2 else LEAF_LT, smooth=True)

    # 3 cylindrical adiabatic rooftop chillers with recessed wells & intake fans
    for cx, cy, cz in [(-3.87, 2.52, 10.95), (-3.87, -1.98, 10.95), (3.87, 1.44, 8.65)]:
        body.cyl((cx, cy, cz + 0.60), 1.52, 1.52, 1.15, IVORY, segs=10)
        body.cyl((cx, cy, cz + 1.22), 1.22, 1.22, 0.22, SLATE, segs=10)
        det.cyl((cx, cy, cz + 1.32), 0.35, 0.35, 0.24, CORAL, segs=6)
        for b in range(3):
            det.box((cx, cy, cz + 1.30), (2.05, 0.32, 0.09), STEEL_LT, rot=(0, 0, b * math.pi / 3.0))

    # Overhead mint/copper coolant pipe manifold bridging the wings
    for py in (0.99, -1.08):
        det.cyl((0.0, py, 7.65), 0.22, 0.22, 7.8, MINT, segs=6, rot=(0, math.pi * 0.5, 0))
        for px in (-1.85, 1.85):
            det.cyl((px, py, 6.95), 0.14, 0.14, 1.40, SLATE, segs=6)

    # Corner telemetry mast + status beacon tip
    det.cyl((-5.65, 4.25, 13.0), 0.12, 0.10, 4.8, SLATE, segs=6)
    glow.box((-5.65, 4.25, 15.65), (0.52, 0.52, 0.52), CYAN_GLOW, smooth=True)

    body.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    glass.finalize(root, mats["glass"], with_vc=False)
    glow.finalize(root, mats["glow_compute"], with_vc=False)
    return root


# ---------------------------------------------------------------------------
# Studio Contact Sheet Render (2x2 Bold CJK)
# ---------------------------------------------------------------------------
def render_sheet(roots):
    from PIL import Image, ImageDraw, ImageFont
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("LMStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.88, 0.90, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    def add_sun(name, loc, rot, e, c):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = e
        ld.color = c
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot
        return lo

    lights = [
        add_sun("Key", (12, -16, 18), (0.82, 0.22, 0.56), 2.8, (1.0, 0.93, 0.82)),
        add_sun("Fill", (-14, -8, 10), (1.12, -0.2, -0.82), 1.0, (0.76, 0.88, 1.0)),
    ]
    cam_d = bpy.data.cameras.new("LMCam")
    cam_d.lens = 42
    cam = bpy.data.objects.new("LMCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def set_only(root_name):
        for r in roots:
            vis = r.name == root_name
            r.hide_render = not vis
            for ch in r.children_recursive:
                ch.hide_render = not vis

    shots = [
        ("Landmark_Lighthouse", (14, -17, 13.5), (0, 0, 6.2), "红白灯塔 + 菲涅尔透镜玻璃灯笼 + 守塔人小屋"),
        ("Landmark_Home",       (18, -22, 16.5), (0, 0, 6.0), "花园退台公寓（7/5/2 层 + 屋顶木廊与光伏）"),
        ("Landmark_Power",      (18, -21, 14.5), (0, 0, 4.6), "双曲线冷却塔电站（升级版 + 冷却桥 + 光伏阵）"),
        ("Landmark_Compute",    (19, -22, 15.0), (0, 0, 5.2), "边缘算力站（风道/百叶/玻璃连廊/冷水机组）"),
    ]
    imgs = []
    for rname, loc, tgt, label in shots:
        set_only(rname)
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        fp = os.path.join(RENDER_DIR, rname + ".png")
        scene.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        imgs.append((fp, label))

    for r in roots:
        r.hide_render = False
        for ch in r.children_recursive:
            ch.hide_render = False
    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)

    sheet = Image.new("RGB", (1320, 1400), (246, 241, 232))
    draw = ImageDraw.Draw(sheet)
    fp_font = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
    f_t = ImageFont.truetype(fp_font, 32); f_t.set_variation_by_axes([700])
    f_s = ImageFont.truetype(fp_font, 20); f_s.set_variation_by_axes([700])
    draw.text((24, 18), "PortSim Task D · 四大核心地标精模设定图（零贴图顶点色 COLOR_0 + Meshopt）", fill=(28, 42, 54), font=f_t)
    for i, (fp, label) in enumerate(imgs):
        im = Image.open(fp).convert("RGB")
        col, row = i % 2, i // 2
        x0, y0 = 16 + col * 648, 76 + row * 658
        sheet.paste(im, (x0, y0))
        draw.rectangle((x0, y0 + 592, x0 + 640, y0 + 640), fill=(26, 42, 56))
        draw.text((x0 + 16, y0 + 603), label, fill=(255, 245, 228), font=f_s)
    sheet.save(SHEET_PATH)
    print(f"Saved landmarks contact sheet: {SHEET_PATH}")


def export_glb(roots):
    bpy.ops.object.select_all(action="DESELECT")
    for r in roots:
        r.select_set(True)
        for ch in r.children_recursive:
            ch.select_set(True)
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
        export_meshopt_compression_enable=False,
    )
    raw_b = os.path.getsize(GLB_RAW_PATH)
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
        export_meshopt_compression_enable=True,
    )
    opt_b = os.path.getsize(GLB_OUT_PATH)
    if os.path.exists(GLB_RAW_PATH):
        os.remove(GLB_RAW_PATH)
    print(f"LANDMARKS GLB RAW: {raw_b:,} B | MESHOPT: {opt_b:,} B ({opt_b / raw_b * 100:.1f}%)")

    with open(GLB_OUT_PATH, "rb") as f:
        data = f.read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20:20 + jlen].decode("utf-8"))
    nodes = [n.get("name", "") for n in js.get("nodes", [])]
    images = len(js.get("images", []))
    print("GLB_INSPECT:", json.dumps({"bytes": opt_b, "images": images, "nodes": nodes}, ensure_ascii=False))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = make_materials()
    roots = [
        build_lighthouse(mats),
        build_home(mats),
        build_power(mats),
        build_compute(mats),
    ]
    render_sheet(roots)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    export_glb(roots)


if __name__ == "__main__":
    main()
