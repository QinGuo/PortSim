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
SAKURA = 0xf2a8b8
SAKURA_LT = 0xf6c2cf
TEAL_ROOF = 0x3b8682
TEAL_ROOF_DK = 0x2d6e6c
VERMILION = 0xb85234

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

    def finalize(self, parent, mat, with_vc=True, bake_ao=True):
        if with_vc and bake_ao and len(self.bm.faces) > 0:
            self.bm.verts.ensure_lookup_table()
            self.bm.faces.ensure_lookup_table()
            self.bm.normal_update()
            # Spatial hash of face centers for fast local crevice/overhang AO baking
            cell_sz = 0.85
            grid = {}
            for f in self.bm.faces:
                c = f.calc_center_median()
                key = (int(math.floor(c.x / cell_sz)), int(math.floor(c.y / cell_sz)), int(math.floor(c.z / cell_sz)))
                grid.setdefault(key, []).append((c, f.normal.copy()))
            for f in self.bm.faces:
                for lp in f.loops:
                    v = lp.vert
                    p = v.co
                    n = v.normal if v.normal.length > 1e-4 else f.normal
                    # 1. Soft ground contact AO (z < 0.90 m)
                    ao_g = 0.84 + 0.16 * min(1.0, max(0.0, p.z / 0.90))
                    # 2. Downward-facing soffit darkening
                    ao_s = 0.84 if n.z < -0.35 else (1.0 - 0.16 * max(0.0, -n.z - 0.05) / 0.30 if n.z < -0.05 else 1.0)
                    # 3. Local spatial neighbor crevice AO (max 0.20 attenuation)
                    kx, ky, kz = int(math.floor(p.x / cell_sz)), int(math.floor(p.y / cell_sz)), int(math.floor(p.z / cell_sz))
                    occ = 0.0
                    for ox in (-1, 0, 1):
                        for oy in (-1, 0, 1):
                            for oz in (0, 1):
                                bucket = grid.get((kx + ox, ky + oy, kz + oz))
                                if not bucket:
                                    continue
                                for fc, _fn in bucket:
                                    d = fc - p
                                    dist2 = d.length_squared
                                    if 0.04 < dist2 < 0.68:
                                        dotv = d.dot(n) / math.sqrt(dist2)
                                        if dotv > 0.28:
                                            occ += (dotv - 0.28) * (1.0 - dist2 / 0.68) * 0.045
                    ao = max(0.68, min(1.0, ao_g * ao_s * (1.0 - min(0.20, occ))))
                    col = lp[self.cl]
                    lp[self.cl] = (col[0] * ao, col[1] * ao, col[2] * ao, col[3])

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
        "glow_pavilion": make_glow("Mat_Glow_Pavilion", WIN_WARM, 1.5),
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

    # Two-tier circular masonry seawall base (smooth 24-seg)
    body.cyl((0, 0, -0.18), 3.45, 3.25, 2.25, STONE, segs=24, smooth=True)
    body.cyl((0, 0, 1.00), 2.75, 2.65, 0.55, CONCRETE, segs=24, smooth=True)
    # Beveled stone landing steps + brass handrail descending toward harbor
    for st in range(4):
        sx, sy, sz = 3.0 + st * 0.65, -1.25, 0.60 - st * 0.42
        body.box((sx, sy, sz), (0.85, 1.85, 0.46), STONE_DK if st % 2 else STONE, bevel=0.05)
        for ry in (-0.82, 0.82):
            det.cyl((sx, sy + ry, sz + 0.52), 0.055, 0.048, 0.82, BRASS, segs=6)
    for ry in (-0.82, 0.82):
        det.cyl((3.97, -1.25 + ry, 0.42), 0.05, 0.05, 2.45, BRASS, segs=6, rot=(0, 2.08, 0))
    det.cyl((2.75, 1.15, 1.48), 0.22, 0.18, 0.48, SLATE, segs=10)
    det.cyl((2.75, 1.15, 1.72), 0.28, 0.28, 0.12, SLATE, segs=10)
    # Lush coastal flowering pink hydrangea/oleander clusters hugging seawall (04.png motif)
    for sx, sy, sz, r in [
        (1.65, 2.15, 1.38, 0.62), (-1.95, 2.25, 1.38, 0.68), (2.25, -2.05, 1.36, 0.54),
        (-2.45, -2.35, 1.18, 0.58), (0.25, -2.75, 1.24, 0.46), (-0.85, -2.62, 1.30, 0.52),
    ]:
        det.sphere((sx, sy, sz), (r, r * 0.92, r * 0.62), LEAF_DK if sx < 0 else LEAF_LT, segs=7, rings=4)
        for bx, by, bz, br in [(0.18, -0.18, 0.26, 0.28), (-0.22, 0.14, 0.22, 0.24), (0.04, 0.22, 0.30, 0.22)]:
            det.sphere((sx + bx, sy + by, sz + bz), (br, br, br * 0.85), SAKURA if (int(abs(sx*10)) % 2 == 0) else SAKURA_LT, segs=6, rings=3)

    # Tapered 24-sided alternating coral/ivory striped tower (z=1.1..10.0)
    bands = [
        (1.10, 2.35, 2.15, 2.08, IVORY),
        (2.35, 4.15, 2.08, 1.96, CORAL),
        (4.15, 6.00, 1.96, 1.84, IVORY),
        (6.00, 7.80, 1.84, 1.74, CORAL),
        (7.80, 9.55, 1.74, 1.65, IVORY),
        (9.55, 10.05, 1.65, 1.64, CORAL_DK),
    ]
    for z0, z1, r0, r1, col in bands:
        body.cyl((0, 0, (z0 + z1) * 0.5), r0, r1, z1 - z0, col, segs=24, smooth=True)

    # Maritime recessed timber door on +X/-Y side + beveled stone lintel
    body.box((1.98, -0.58, 2.05), (0.38, 0.95, 1.65), TIMBER, rot=(0, 0, -0.28), bevel=0.04)
    det.box((2.02, -0.58, 2.94), (0.48, 1.15, 0.24), STONE, rot=(0, 0, -0.28), bevel=0.04)
    det.box((2.18, -0.25, 1.98), (0.10, 0.12, 0.12), BRASS, rot=(0, 0, -0.28))

    # 3 vertical brass-framed porthole slit windows ascending tower
    for wz, wr in [(3.6, 1.96), (5.5, 1.85), (7.4, 1.75)]:
        body.box((wr, 0.0, wz), (0.28, 0.56, 0.95), SLATE)
        det.box((wr + 0.06, 0.0, wz), (0.22, 0.68, 0.10), BRASS)
        det.box((wr + 0.06, 0.0, wz + 0.48), (0.22, 0.68, 0.10), BRASS)
        det.box((wr + 0.06, 0.0, wz - 0.48), (0.22, 0.68, 0.10), BRASS)

    # Cantilevered gallery deck (24-seg) + dark iron railing
    body.cyl((0, 0, 9.95), 1.85, 2.48, 0.48, IVORY, segs=24)
    body.cyl((0, 0, 10.30), 2.55, 2.55, 0.34, SLATE, segs=24)
    for j in range(10):
        a = (j * 2.0 * math.pi) / 10.0
        px, py = math.cos(a) * 2.38, math.sin(a) * 2.38
        det.box((px, py, 10.95), (0.10, 0.10, 1.15), SLATE)
        det.box((px, py, 11.52), (0.12, 1.56, 0.10), SLATE, rot=(0, 0, a))

    # Lantern room mullions + transparent glass cylinder
    glass.cyl((0, 0, 11.565), 1.54, 1.54, 2.30, 0xaad6df, segs=16, cap=False, smooth=True)
    for j in range(6):
        a = (j * 2.0 * math.pi) / 6.0
        det.box((math.cos(a) * 1.56, math.sin(a) * 1.56, 11.565), (0.12, 0.12, 2.38), SLATE)

    # Glowing multi-ring Fresnel lens drum centered at z = 11.565 m (Three.js y = 2.57!)
    lens.cyl((0, 0, 11.565), 1.05, 1.05, 1.65, GOLD_GLOW, segs=16)
    lens.cyl((0, 0, 11.565), 1.18, 1.18, 0.48, GOLD_GLOW, segs=16)

    # Smooth 24-seg ribbed coral-copper cupola dome + brass vent ball + weathervane
    dome_prof = [(1.72, 12.70), (2.22, 12.88), (2.05, 13.45), (1.35, 14.12), (0.55, 14.55), (0.08, 14.70)]
    body.ring_lathe((0, 0), dome_prof, CORAL, segs=24, cap_top=True, cap_bot=True)
    det.sphere((0, 0, 14.78), (0.38, 0.38, 0.34), BRASS, segs=10, rings=6)
    det.cyl((0, 0, 15.60), 0.08, 0.05, 1.65, SLATE, segs=8)
    det.box((0.55, 0.0, 15.95), (1.10, 0.08, 0.52), CORAL)

    # Beveled whitewashed keeper's cottage beside lighthouse + coral lifebuoy ring
    cx, cy = -3.55, -0.63
    body.box((cx, cy, 1.48), (3.05, 2.65, 2.15), IVORY, bevel=0.05)
    body.box((cx, cy - 0.72, 2.82), (3.45, 1.75, 0.34), CORAL, rot=(0.48, 0, 0), bevel=0.04)
    body.box((cx, cy + 0.72, 2.82), (3.45, 1.75, 0.34), CORAL, rot=(-0.48, 0, 0), bevel=0.04)
    body.box((cx, cy, 3.16), (3.48, 0.24, 0.20), IVORY, bevel=0.03)
    body.box((cx - 0.95, cy + 0.35, 3.15), (0.48, 0.48, 0.98), STONE_DK, bevel=0.03)
    # Coral/white lifebuoy ring mounted on harbor-facing keeper wall
    det.cyl((cx + 0.92, cy - 1.38, 1.56), 0.34, 0.34, 0.12, CORAL, segs=10, rot=(math.pi * 0.5, 0, 0))
    det.cyl((cx + 0.92, cy - 1.39, 1.56), 0.18, 0.18, 0.15, IVORY, segs=10, rot=(math.pi * 0.5, 0, 0))
    cottage_glow.box((cx - 0.15, cy - 1.34, 1.52), (0.98, 0.14, 0.85), WIN_WARM)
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
            # Core body + beveled architectural cornice slab
            body.box((cx, cy, z), (bw, bd, fh - 0.14), SLATE_MD)
            body.box((cx, cy, z + fh * 0.44), (bw + 0.48, bd + 0.48, 0.42), accent if i == floors - 1 else IVORY, bevel=0.06)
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
            # Garden terrace balcony + timber louver railing + continuous lush planter box (with pink blossoms)
            if i % 2 == 1:
                by = cy - bd * 0.5 - 0.55
                body.box((cx, by, z - 0.62), (bw * 0.94, 1.15, 0.28), IVORY, bevel=0.05)
                det.box((cx, by - 0.52, z - 0.22), (bw * 0.92, 0.12, 0.14), TIMBER)
                det.box((cx, by - 0.15, z - 0.08), (bw * 0.78, 0.66, 0.64), LEAF_LT if i % 4 == 1 else LEAF_DK)
                if i % 4 == 1:
                    det.sphere((cx - bw * 0.22, by - 0.18, z + 0.30), (0.34, 0.28, 0.24), SAKURA, segs=6, rings=3)
                    det.sphere((cx + bw * 0.24, by - 0.18, z + 0.28), (0.30, 0.26, 0.22), SAKURA_LT, segs=6, rings=3)
        # Rooftop garden, timber shade pergola & solar hot-water panels
        top_z = 1.75 + floors * fh - 0.85
        body.box((cx, cy, top_z + 0.32), (w * 0.60, d * 0.58, 0.65), IVORY, bevel=0.06)
        body.box((cx - w * 0.12, cy + 0.1, top_z + 0.95), (w * 0.30, d * 0.28, 0.95), accent, bevel=0.05)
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

    # Unified beveled concrete foundation apron (matches Lot 3 footprint)
    apron.box((0.0, -0.22, 0.18), (13.4, 12.6, 0.36), CONCRETE, bevel=0.06)

    def add_hyperbolic_tower(vm: VCMesh, tx: float, ty: float, h: float):
        # Classic flared base -> narrow throat -> slight flare top (silky 24-seg)
        prof = [
            (2.70, 0.55),
            (2.22, h * 0.28),
            (1.90, h * 0.60),
            (2.14, h * 0.88),
            (2.24, h),
            (1.88, h),
            (1.75, h - 0.55),
        ]
        vm.ring_lathe((tx, ty), prof, IVORY, segs=24, cap_top=False, cap_bot=False, smooth=True)
        # Slender exterior structural meridian ribs catching sunlight
        for r_idx in range(12):
            ang = (r_idx * 2.0 * math.pi) / 12.0
            rx, ry = tx + math.cos(ang) * 2.12, ty + math.sin(ang) * 2.12
            vm.box((rx, ry, h * 0.50), (0.09, 0.10, h * 0.82), CONCRETE, rot=(0, 0, ang))
        # Crisp coral & mint warning bands standing proud of the concave hyperbolic shell
        vm.cyl((tx, ty, h - 0.52), 2.30, 2.34, 0.56, CORAL, segs=24, smooth=True)
        vm.cyl((tx, ty, h - 1.75), 2.18, 2.24, 0.52, MINT, segs=24, smooth=True)
        # Dark base concrete collar & diagonal air-intake V-struts
        vm.cyl((tx, ty, 0.45), 2.85, 2.75, 0.46, STEEL, segs=20, smooth=True)
        for j in range(6):
            a = (j * 2.0 * math.pi) / 6.0
            sx, sy = tx + math.cos(a) * 2.52, ty + math.sin(a) * 2.52
            vm.box((sx, sy, 0.52), (0.20, 0.20, 0.88), STEEL, rot=(0.25, 0.0, a))
        # Dark recessed interior fan hub & radial blades
        vm.cyl((tx, ty, h - 0.38), 1.72, 1.72, 0.14, SLATE, segs=20)
        vm.cyl((tx, ty, h - 0.22), 0.45, 0.42, 0.32, IVORY, segs=10)
        for b in range(3):
            a = (b * 2.0 * math.pi) / 3.0
            vm.box((tx + math.cos(a) * 0.92, ty + math.sin(a) * 0.92, h - 0.26), (1.15, 0.28, 0.10), STEEL_LT, rot=(0.18, 0, a))

    # Twin towers at Three.js x = -0.75, +0.65, z = -0.46 -> Blender x = -3.375, +2.925, y = +2.07
    for tx in (-3.375, 2.925):
        add_hyperbolic_tower(upg_t, tx, 2.07, 12.2)
        # Cyan-mint status ring glow near base throat (proud of shell so clearly readable)
        glow.cyl((tx, 2.07, 3.2), 2.24, 2.24, 0.26, CYAN_GLOW, segs=20, cap=False)

    # Overhead mint coolant bridge pipe + brass/coral steam valve wheels
    apron.cyl((-0.225, 2.07, 4.95), 0.32, 0.32, 4.85, MINT, segs=12, rot=(0, math.pi * 0.5, 0))
    for fx in (-1.35, -0.225, 0.90):
        det.cyl((fx, 2.07, 4.95), 0.42, 0.42, 0.18, BRASS, segs=10, rot=(0, math.pi * 0.5, 0))
    # East-side brass & mint steam manifold pipes with coral valve wheels (01.png motif)
    det.cyl((5.45, 2.85, 2.85), 0.22, 0.22, 4.8, BRASS, segs=8)
    det.cyl((5.45, 2.05, 3.25), 0.18, 0.18, 3.8, MINT, segs=8)
    det.cyl((4.25, 2.85, 4.95), 0.20, 0.20, 2.6, BRASS, segs=8, rot=(0, math.pi * 0.5, 0))
    for vy in (2.05, 2.85):
        det.cyl((5.85, vy, 2.35), 0.42, 0.42, 0.10, CORAL, segs=10, rot=(0, math.pi * 0.5, 0))

    # East transformer substation with ceramic HV insulators & beacon
    apron.box((5.65, 0.35, 1.38), (1.52, 2.25, 1.98), STEEL, bevel=0.05)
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

    # Stepped beveled coastal stone & ivory foundation plinth + entry steps
    body.box((0.0, 0.0, 0.28), (13.4, 12.9, 0.56), STONE, bevel=0.06)
    body.box((0.0, 0.0, 0.68), (12.8, 12.3, 0.26), SLATE)
    for st in range(2):
        body.box((-4.3 + st * 0.55, -6.55, 0.18 + st * 0.22), (2.05, 0.95 - st * 0.35, 0.28), IVORY, bevel=0.03)

    # Twin asymmetric near-future ivory ceramic server halls with recessed slate cooling bays
    wings = [
        (-3.87, 0.22, 4.30, 10.6, 9.6),
        ( 3.87, -0.54, 4.30, 9.3, 7.3),
    ]
    for wx, wy, ww, wd, wh in wings:
        # Warm ivory architectural outer monolith + deep slate recessed mechanical core
        body.box((wx, wy, 0.82 + wh * 0.5), (ww, wd, wh), IVORY, bevel=0.06)
        body.box((wx, wy, 0.82 + wh * 0.52), (ww - 0.52, wd + 0.08, wh - 1.55), SLATE)
        # Pine-green architectural roof coping cornice & steel base skirt
        body.box((wx, wy, 0.82 + wh + 0.34), (ww + 0.50, wd + 0.50, 0.64), IVORY, bevel=0.06)
        body.box((wx, wy, 0.82 + wh + 0.04), (ww + 0.36, wd + 0.36, 0.16), PINE)
        body.box((wx, wy, 1.16), (ww + 0.28, wd + 0.28, 0.50), STEEL, bevel=0.03)
        # Sculpted horizontal heat-sink baffle ribs on front (-Y) and rear (+Y) facades
        n_ribs = int(wh // 1.45)
        for a in range(n_ribs):
            rz = 2.05 + a * 1.42
            det.box((wx, wy - wd * 0.5 - 0.06, rz), (ww - 0.85, 0.24, 0.18), STEEL_LT)
            det.box((wx, wy + wd * 0.5 + 0.06, rz), (ww - 0.85, 0.24, 0.18), STEEL_LT)
        # Vertical anodized radiator louvers & copper liquid-cooling risers along outer flank
        out_x = wx - (ww * 0.5 + 0.10) if wx < 0 else wx + (ww * 0.5 + 0.10)
        for q in (-2, -1, 0, 1, 2):
            det.box((out_x, wy + q * (wd * 0.16), 0.82 + wh * 0.52), (0.20, 0.28, wh - 1.35), IVORY)
        for py_off in (-wd * 0.26, wd * 0.26):
            det.cyl((out_x * 0.99, wy + py_off, 0.82 + wh * 0.48), 0.14, 0.14, wh - 1.1, BRASS, segs=8)
        # Restrained architectural mint-cyan telemetry slit bars (front & top crown accent only)
        glow.box((wx, wy - wd * 0.5 - 0.12, 0.82 + wh - 0.58), (ww - 1.15, 0.10, 0.14), CYAN_GLOW)
        glow.box((wx, wy - wd * 0.5 - 0.12, 2.25), (ww - 1.55, 0.10, 0.10), CYAN_GLOW)
        glow.box((out_x + (-0.06 if wx < 0 else 0.06), wy, 0.82 + wh - 0.58), (0.08, wd - 2.4, 0.12), CYAN_GLOW)

    # Translucent glass skybridge gallery joining twin wings with timber-tone deck soffit
    glass.box((0.0, -0.18, 5.20), (4.10, 3.85, 2.25), 0xaad6df)
    body.box((0.0, -0.18, 6.45), (4.25, 4.10, 0.36), IVORY, bevel=0.05)
    body.box((0.0, -0.18, 3.95), (4.25, 4.10, 0.36), STONE, bevel=0.05)
    for bx in (-1.05, 0.0, 1.05):
        det.box((bx, -2.14, 5.20), (0.16, 0.16, 2.15), PINE)

    # Lush rooftop terrace planter on lower East wing
    body.box((3.87, -3.75, 8.75), (3.45, 1.95, 0.42), STONE, bevel=0.03)
    det.box((3.87, -3.75, 8.98), (3.18, 1.68, 0.16), LEAF_DK)
    for t in range(4):
        det.sphere((2.78 + t * 0.72, -3.75 + (0.14 if t % 2 else -0.14), 9.35), (0.46, 0.42, 0.38), LEAF_DK if t % 2 else LEAF_LT, segs=7, rings=4)

    # 3 cylindrical adiabatic rooftop chillers with copper trim rings & turbine blades
    for cx, cy, cz in [(-3.87, 2.52, 10.95), (-3.87, -1.98, 10.95), (3.87, 1.44, 8.65)]:
        body.cyl((cx, cy, cz + 0.58), 1.52, 1.46, 1.12, IVORY, segs=12)
        det.cyl((cx, cy, cz + 1.06), 1.54, 1.54, 0.14, PINE, segs=12)
        body.cyl((cx, cy, cz + 1.22), 1.20, 1.20, 0.22, SLATE, segs=12)
        det.cyl((cx, cy, cz + 1.32), 0.34, 0.34, 0.24, CORAL, segs=8)
        for b in range(3):
            det.box((cx, cy, cz + 1.30), (2.02, 0.30, 0.08), STEEL_LT, rot=(0, 0, b * math.pi / 3.0))

    # Overhead copper & mint coolant pipe manifold bridging the wings
    for py in (0.99, -1.08):
        det.cyl((0.0, py, 7.65), 0.21, 0.21, 7.8, COPPER, segs=8, rot=(0, math.pi * 0.5, 0))
        det.cyl((0.0, py, 7.65), 0.28, 0.28, 0.20, BRASS, segs=8, rot=(0, math.pi * 0.5, 0))
        for px in (-1.85, 1.85):
            det.cyl((px, py, 6.95), 0.14, 0.14, 1.40, SLATE, segs=6)

    # Corner telemetry mast + status beacon tip
    det.cyl((-5.65, 4.25, 13.0), 0.12, 0.10, 4.8, SLATE, segs=6)
    glow.box((-5.65, 4.25, 15.65), (0.44, 0.44, 0.44), CYAN_GLOW, smooth=True)

    body.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    glass.finalize(root, mats["glass"], with_vc=False)
    glow.finalize(root, mats["glow_compute"], with_vc=False)
    return root


# ---------------------------------------------------------------------------
# 5. Landmark_Pavilion (Lot 11 SE waterfront octagonal pagoda pavilion)
# ---------------------------------------------------------------------------
def build_pavilion(mats):
    root = make_empty("Landmark_Pavilion")
    body = VCMesh("Pavilion_Body")
    det = VCMesh("Pavilion_Detail")
    glow = VCMesh("Pavilion_Lantern_Glow")

    # Two-tier octagonal stone plinth + warm timber deck
    body.cyl((0, 0, 0.16), 4.65, 4.55, 0.34, STONE, segs=8, smooth=False)
    body.cyl((0, 0, 0.44), 4.18, 4.12, 0.26, TIMBER_LT, segs=8, smooth=False)
    # South-facing (-Y) stone entrance steps with low cheek blocks
    body.box((0, -4.65, 0.14), (2.45, 0.92, 0.28), IVORY, bevel=0.04)
    body.box((0, -4.25, 0.30), (2.25, 0.65, 0.24), STONE, bevel=0.04)
    for sx in (-1.32, 1.32):
        det.box((sx, -4.55, 0.30), (0.24, 1.05, 0.48), STONE_DK, bevel=0.03)

    # 8 vermilion columns on carved ivory stone drum bases + eaves hanging lanterns
    for a_idx in range(8):
        ang = (a_idx * math.pi) / 4.0 + math.pi / 8.0
        cx, cy = math.cos(ang) * 3.05, math.sin(ang) * 3.05
        det.cyl((cx, cy, 0.66), 0.30, 0.28, 0.22, IVORY, segs=10)
        body.cyl((cx, cy, 2.38), 0.19, 0.17, 3.25, VERMILION, segs=10, smooth=True)
        det.cyl((cx, cy, 3.92), 0.24, 0.22, 0.22, BRASS, segs=10)
        # Hanging warm eaves lantern outside each column
        lx, ly = math.cos(ang) * 3.72, math.sin(ang) * 3.72
        det.cyl((lx, ly, 3.82), 0.03, 0.03, 0.32, SLATE, segs=6)
        glow.sphere((lx, ly, 3.55), (0.24, 0.24, 0.30), WIN_WARM, segs=8, rings=5)

    # Carved timber lattice balustrades on 6 bays (leave South & North entry bays open)
    for a_idx in range(8):
        if a_idx in (1, 5):  # North (+Y) & South (-Y) bays open
            continue
        ang0 = (a_idx * math.pi) / 4.0 + math.pi / 8.0
        ang1 = ((a_idx + 1) * math.pi) / 4.0 + math.pi / 8.0
        mid = (ang0 + ang1) * 0.5
        mx, my = math.cos(mid) * 2.86, math.sin(mid) * 2.86
        rot_z = mid + math.pi * 0.5
        body.box((mx, my, 1.32), (2.15, 0.16, 0.14), VERMILION, rot=(0, 0, rot_z), bevel=0.02)
        det.box((mx, my, 0.96), (2.05, 0.10, 0.56), TIMBER, rot=(0, 0, rot_z))
        for b in (-0.65, 0.0, 0.65):
            det.box((mx + math.cos(rot_z) * b, my + math.sin(rot_z) * b, 0.96), (0.10, 0.14, 0.58), IVORY, rot=(0, 0, rot_z))

    # Interior tea table, curved timber bench & brass estuary viewing telescope
    det.cyl((0.0, 0.0, 1.05), 0.85, 0.82, 0.14, STONE, segs=10)
    det.cyl((0.0, 0.0, 0.76), 0.34, 0.42, 0.48, STONE_DK, segs=10)
    det.box((0.0, 1.65, 1.06), (2.85, 0.72, 0.18), TIMBER_LT, bevel=0.03)
    for bx in (-1.05, 1.05):
        det.box((bx, 1.65, 0.78), (0.18, 0.58, 0.42), SLATE)
    # Brass tripod telescope angled South-West toward harbor channel
    det.cyl((1.35, -1.55, 1.26), 0.06, 0.05, 1.38, SLATE, segs=6)
    det.cyl((1.42, -1.78, 1.98), 0.14, 0.18, 0.95, BRASS, segs=10, rot=(1.32, 0.0, 0.35))

    # Double-tier sweeping glazed turquoise octagonal pagoda roofs with ivory fascia soffits
    body.cyl((0, 0, 4.18), 4.72, 4.55, 0.24, IVORY, segs=8, smooth=False)
    low_roof = [(4.98, 4.22), (4.20, 4.78), (2.85, 5.55), (2.35, 5.88)]
    body.ring_lathe((0, 0), low_roof, TEAL_ROOF, segs=8, cap_top=True, cap_bot=True, smooth=False)
    # Upper lantern neck + coffered warm ceiling glow
    body.cyl((0, 0, 6.08), 2.52, 2.52, 0.36, IVORY, segs=8, smooth=False)
    glow.cyl((0, 0, 5.86), 2.15, 2.15, 0.14, WIN_WARM, segs=8, cap=True)
    # Upper roof tier
    up_roof = [(3.18, 6.26), (2.45, 6.76), (1.32, 7.45), (0.55, 7.82)]
    body.ring_lathe((0, 0), up_roof, TEAL_ROOF_DK, segs=8, cap_top=True, cap_bot=True, smooth=False)

    # 8 raised ceramic hip ribs & upturned eaves corner finials on both tiers
    for a_idx in range(8):
        ang = (a_idx * math.pi) / 4.0
        ca, sa = math.cos(ang), math.sin(ang)
        det.box((ca * 3.66, sa * 3.66, 5.09), (3.08, 0.16, 0.18), IVORY, rot=(0, 0.56, ang))
        det.sphere((ca * 4.96, sa * 4.96, 4.34), (0.20, 0.14, 0.24), AMBER, segs=6, rings=3)
        det.box((ca * 1.86, sa * 1.86, 7.08), (3.02, 0.14, 0.15), IVORY, rot=(0, 0.53, ang))
        det.sphere((ca * 3.15, sa * 3.15, 6.38), (0.16, 0.12, 0.20), AMBER, segs=6, rings=3)

    # Gilded brass lotus-gourd finial spire
    det.cyl((0, 0, 8.02), 0.72, 0.45, 0.34, BRASS, segs=12)
    det.sphere((0, 0, 8.46), (0.42, 0.42, 0.48), BRASS, segs=10, rings=6)
    det.cyl((0, 0, 9.18), 0.14, 0.04, 1.05, BRASS, segs=8)

    body.finalize(root, mats["solid"])
    det.finalize(root, mats["solid"])
    glow.finalize(root, mats["glow_pavilion"], with_vc=False)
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
        ("Landmark_Lighthouse", (14, -17, 13.5), (0, 0, 6.2), "红白灯塔 + 粉绣球海堤 + 救生圈小屋"),
        ("Landmark_Home",       (18, -22, 16.5), (0, 0, 6.0), "花园退台公寓（倒角挑檐 + 樱花阳台）"),
        ("Landmark_Power",      (18, -21, 14.5), (0, 0, 4.6), "24段双曲线冷却塔 + 竖肋 + 黄铜阀组"),
        ("Landmark_Compute",    (19, -22, 15.0), (0, 0, 5.2), "边缘算力站（倒角外壳 + 冷却百叶 + 连廊）"),
        ("Landmark_Pavilion",   (12, -14, 10.5), (0, 0, 3.8), "八角双层滨海亭（戗脊/翘角/鎏金葫芦顶）"),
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

    # 3x2 studio sheet (5 landmarks + metadata card)
    sheet = Image.new("RGB", (1968, 1400), (246, 241, 232))
    draw = ImageDraw.Draw(sheet)
    fp_font = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
    f_t = ImageFont.truetype(fp_font, 32); f_t.set_variation_by_axes([700])
    f_s = ImageFont.truetype(fp_font, 20); f_s.set_variation_by_axes([700])
    f_m = ImageFont.truetype(fp_font, 22); f_m.set_variation_by_axes([500])
    draw.text((24, 18), "PortSim 1.8.0-x1.6 · 五大核心地标精模设定图（倒角 / 烘焙 AO / 零贴图 COLOR_0 + Meshopt）", fill=(28, 42, 54), font=f_t)
    for i, (fp, label) in enumerate(imgs):
        im = Image.open(fp).convert("RGB")
        col, row = i % 3, i // 3
        x0, y0 = 16 + col * 648, 76 + row * 658
        sheet.paste(im, (x0, y0))
        draw.rectangle((x0, y0 + 592, x0 + 640, y0 + 640), fill=(26, 42, 56))
        draw.text((x0 + 16, y0 + 603), label, fill=(255, 245, 228), font=f_s)
    # 6th slot: craft spec card
    cx0, cy0 = 16 + 2 * 648, 76 + 658
    draw.rectangle((cx0, cy0, cx0 + 640, cy0 + 640), fill=(28, 46, 60))
    specs = [
        "微缩画质登顶专项 · 资产规范",
        "──────────────────────",
        "• 引擎管线：Blender 5.3 -> Meshopt GLB",
        "• 材质方案：零外部贴图 + 烘焙接触/缝隙 AO",
        "• 运行着色：512² 三平面微法线与粗糙度扰动",
        "• 窗景表现：三维正交视差假室内 + 玻璃反射",
        "• 植被升级：簇状球化法线 + 樱花/银杏 SSS",
        "• 海洋氛围：碎钻波光 + 泡沫蕾丝 + 丁达尔光束",
        "• 目标帧率：Radeon 780M 46–60 FPS (高画质)",
    ]
    for si, line in enumerate(specs):
        draw.text((cx0 + 44, cy0 + 120 + si * 46), line, fill=(243, 235, 221) if si > 0 else (255, 207, 112), font=f_t if si == 0 else f_m)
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
        build_pavilion(mats),
    ]
    if os.environ.get("SKIP_RENDERS") != "1":
        render_sheet(roots)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    export_glb(roots)


if __name__ == "__main__":
    main()
