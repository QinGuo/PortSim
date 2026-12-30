#!/usr/bin/env python3
"""
Blender 5.3 generator for PortSim 1.8.0-x1.49 high-precision craft asset pack:
  art/runtime/harbor_craft.glb  (zero raster images, COLOR_0 vertex colors + Meshopt)

25 distinct sculpted root empties:
  - 9 playable facilities:
      Craft_University, Craft_Hospital, Craft_Workshop, Craft_Factory,
      Craft_Creative, Craft_Institute, Craft_Apartment, Craft_Coop, Craft_SupplyCoop
  - 3 ward power substations (Lot 3, south apron Three.js z > 1.18 / Blender y < -5.31 clear):
      Craft_Power_OldPort, Craft_Power_Campus, Craft_Power_South
  - 3 ward headland beacons (lens glow centered at Blender Z = 11.565 m / Three.js y = 2.57):
      Craft_Beacon_Campus, Craft_Beacon_South, Craft_Beacon_East
  - 4 ward waterfront homes (Lot 8):
      Craft_Home_OldPort, Craft_Home_Campus, Craft_Home_South, Craft_Home_East
  - 6 maritime fleet & offshore wind turbine assets:
      Craft_CargoShip (includes child "ShipRadar" pivoted at (-5.40, 0.0, 8.73)),
      Craft_Ferry, Craft_Sailboat, Craft_Skiff, Craft_TurbineTower, Craft_TurbineRotor

Scale: 1.0 m in Blender = 1/4.5 Three.js world units (runtime SCALE = 1/4.5).
Axis (glTF export_yup=True): Blender +X -> Three.js +X; Blender -Y -> Three.js +Z (South); Blender +Z -> Three.js +Y (Up).
BYTE_COLOR rule: bmesh vertex colors use hex_srgb() (sRGB [0..1]); Principled BSDF sockets use hex_lin().
"""
import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLEND_PATH = os.path.join(ROOT, "art", "source", "harbor_craft.blend")
GLB_RAW_PATH = os.path.join(ROOT, "art", "source", "harbor_craft_raw.glb")
GLB_OUT_PATH = os.path.join(ROOT, "art", "runtime", "harbor_craft.glb")
SHEET_PATH = os.path.join(ROOT, "art", "docs", "harbor_craft_sheet.png")
RENDER_DIR = os.path.join(ROOT, ".sxs", "craft_renders")

os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
os.makedirs(os.path.dirname(SHEET_PATH), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

# Unified harbor palette (aligned with models.ts & architecture.ts)
IVORY = 0xf3ebdd
CREAM_DK = 0xd9cfc0
BRICK = 0xb7583d
BRICK_DK = 0x8d412c
CORAL = 0xd16d4b
CORAL_DK = 0xa84b31
TERRA = 0xe07e5a
PINE = 0x3b867a
PINE_DK = 0x2c685f
COPPER = 0x3c9189
COPPER_DK = 0x2b6e68
MINT = 0x71b7af
SLATE = 0x344e60
SLATE_DK = 0x233543
SLATE_MD = 0x416e7e
STEEL = 0x7b8d98
STEEL_LT = 0xb4c2ca
CONCRETE = 0xcbd0c8
STONE = 0xcfb28c
STONE_DK = 0x9b8976
TIMBER = 0x965e38
TIMBER_LT = 0xc68e5a
AMBER = 0xecab59
GOLD = 0xffcf70
BRASS = 0xd49e46
LEAF = 0x6aa578
LEAF_LT = 0x8cb05d
SAKURA = 0xf2a8b8
SOLAR = 0x2e536b
CYAN = 0x68fff3
WIN_WARM = 0xffd580
NAVY = 0x253b4f
GLASS_TINT = 0x99cbd6
RED_CROSS = 0xd64f3b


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
        mat = (
            Matrix.Translation(Vector(center))
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        )
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bv = bmesh.ops.bevel(
                self.bm, geom=edges, offset=bevel, segments=1,
                affect="EDGES", clamp_overlap=True,
            )
            verts = {v for v in verts if v.is_valid} | {
                v for v in bv["verts"] if isinstance(v, bmesh.types.BMVert) and v.is_valid
            }
            smooth = True
        self._paint(verts, color_hex, smooth=smooth)

    def cyl(self, center, r1, r2, depth, color_hex: int, segs=12, rot=(0.0, 0.0, 0.0), cap=True, smooth=True):
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=depth, matrix=mat,
        )
        self._paint(res["verts"], color_hex, smooth=smooth)

    def sphere(self, center, radii, color_hex: int, segs=8, rings=4, rot=(0.0, 0.0, 0.0)):
        mat = (
            Matrix.Translation(Vector(center))
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
        )
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=mat)
        self._paint(res["verts"], color_hex, smooth=True)

    def quad(self, p0, p1, p2, p3, color_hex: int, smooth=False):
        v = [self.bm.verts.new(p) for p in (p0, p1, p2, p3)]
        f = self.bm.faces.new(v)
        f.smooth = smooth
        rgba = hex_srgb(color_hex)
        for lp in f.loops:
            lp[self.cl] = rgba
        return f

    def tri(self, p0, p1, p2, color_hex: int, smooth=False):
        v = [self.bm.verts.new(p) for p in (p0, p1, p2)]
        f = self.bm.faces.new(v)
        f.smooth = smooth
        rgba = hex_srgb(color_hex)
        for lp in f.loops:
            lp[self.cl] = rgba
        return f

    def win_strip(self, center, size, color_hex: int, rot=(0.0, 0.0, 0.0)):
        """Emit a single DoubleSide vertical quad (4 verts) for thin wall window/glow strips."""
        sx, sy, sz = size
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        if sy <= 0.22 and sx > 0.22:
            # Outward face centered at y = -hy (or +hy when center is positive? DoubleSide renders both!)
            quad_pts = [(-hx, 0.0, -hz), (hx, 0.0, -hz), (hx, 0.0, hz), (-hx, 0.0, hz)]
        elif sx <= 0.22 and sy > 0.22:
            quad_pts = [(0.0, -hy, -hz), (0.0, hy, -hz), (0.0, hy, hz), (0.0, -hy, hz)]
        else:
            self.box(center, size, color_hex, rot=rot)
            return
        mat = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        rgba = hex_srgb(color_hex)
        vs = [self.bm.verts.new(mat @ Vector(p)) for p in quad_pts]
        f = self.bm.faces.new(vs)
        f.smooth = False
        for lp in f.loops:
            lp[self.cl] = rgba

    def gable_prism(self, center, length, width, height, color_hex: int, axis="X"):
        """Triangular gable/pediment prism."""
        cx, cy, cz = center
        hl, hw, hh = length * 0.5, width * 0.5, height
        if axis == "X":
            pts0 = [(-hl, -hw, 0), (-hl, hw, 0), (-hl, 0, hh)]
            pts1 = [(hl, -hw, 0), (hl, hw, 0), (hl, 0, hh)]
        else:
            pts0 = [(-hw, -hl, 0), (hw, -hl, 0), (0, -hl, hh)]
            pts1 = [(-hw, hl, 0), (hw, hl, 0), (0, hl, hh)]
        v0 = [self.bm.verts.new((cx + p[0], cy + p[1], cz + p[2])) for p in pts0]
        v1 = [self.bm.verts.new((cx + p[0], cy + p[1], cz + p[2])) for p in pts1]
        rgba = hex_srgb(color_hex)
        faces = [
            (v0[0], v0[2], v0[1]),
            (v1[0], v1[1], v1[2]),
            (v0[0], v1[0], v1[2], v0[2]),
            (v0[1], v0[2], v1[2], v1[1]),
            (v0[0], v0[1], v1[1], v1[0]),
        ]
        for fv in faces:
            f = self.bm.faces.new(fv)
            f.smooth = False
            for lp in f.loops:
                lp[self.cl] = rgba

    def ring_lathe(self, center_xy, profile_rz, color_hex: int, segs=16, cap_top=False, cap_bot=False, smooth=True):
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

    def loft_hull_x(self, stations, z_bot, z_top, color_hex: int, cap_ends=True, smooth=True):
        """
        Loft a closed symmetric hull along X between z_bot and z_top.
        stations: list of (x, half_beam_bot, half_beam_top) ordered stern(-X) -> bow(+X).
        """
        rgba = hex_srgb(color_hex)
        rings = []
        for x, bb, bt in stations:
            pts = [
                (x, 0.0, z_bot),
                (x, -bb, z_bot + 0.08 * (z_top - z_bot)),
                (x, -bt, z_top),
                (x, bt, z_top),
                (x, bb, z_bot + 0.08 * (z_top - z_bot)),
            ]
            rings.append([self.bm.verts.new(p) for p in pts])
        m = len(rings[0])
        for j in range(len(rings) - 1):
            r0, r1 = rings[j], rings[j + 1]
            for s in range(m):
                sn = (s + 1) % m
                try:
                    f = self.bm.faces.new((r0[s], r1[s], r1[sn], r0[sn]))
                    f.smooth = smooth and (s not in (2,))  # Keep flat deck top crisp
                    for lp in f.loops:
                        lp[self.cl] = rgba
                except ValueError:
                    pass
        if cap_ends:
            for r, rev in ((rings[0], True), (rings[-1], False)):
                try:
                    f = self.bm.faces.new(list(reversed(r)) if rev else r)
                    f.smooth = False
                    for lp in f.loops:
                        lp[self.cl] = rgba
                except ValueError:
                    pass

    def barrel_vault(self, center, length, radius, z_scale, color_hex: int, segs=10, axis="Y", thickness=0.0):
        """Arch/barrel vault extruded along axis (length), bottom at center.z."""
        cx, cy, cz = center
        hl = length * 0.5
        rgba = hex_srgb(color_hex)
        outer = []
        for end in (-hl, hl):
            ring = []
            for i in range(segs + 1):
                a = math.pi * (i / segs)
                u = math.cos(a) * radius
                w = math.sin(a) * radius * z_scale
                if axis == "Y":
                    pt = (cx + u, cy + end, cz + w)
                else:
                    pt = (cx + end, cy + u, cz + w)
                ring.append(self.bm.verts.new(pt))
            outer.append(ring)
        for i in range(segs):
            f = self.bm.faces.new((outer[0][i], outer[0][i + 1], outer[1][i + 1], outer[1][i]))
            f.smooth = True
            for lp in f.loops:
                lp[self.cl] = rgba
        # End caps & bottom face
        for r, rev in ((outer[0], True), (outer[1], False)):
            f = self.bm.faces.new(list(reversed(r)) if rev else r)
            f.smooth = False
            for lp in f.loops:
                lp[self.cl] = rgba
        f_bot = self.bm.faces.new((outer[0][0], outer[1][0], outer[1][-1], outer[0][-1]))
        f_bot.smooth = False
        for lp in f_bot.loops:
            lp[self.cl] = rgba
        _ = thickness

    def cambered_sail(self, p_tack, p_head, p_clew, camber, color_hex: int, nx=4, nz=5):
        """Double-sided 3D billowing triangular sail quad grid with subtle wind belly."""
        tack, head, clew = Vector(p_tack), Vector(p_head), Vector(p_clew)
        n_dir = (head - tack).cross(clew - tack)
        n_dir = n_dir.normalized() if n_dir.length > 1e-5 else Vector((0, 1, 0))
        grid = []
        for iz in range(nz + 1):
            v = iz / nz
            row = []
            max_cols = max(1, nx - int(v * (nx - 1)))
            for ix in range(max_cols + 1):
                u = ix / max_cols
                base = tack.lerp(head, v).lerp(clew.lerp(head, v), u)
                belly = camber * math.sin(math.pi * u) * math.sin(math.pi * v * 0.92 + 0.12)
                row.append(self.bm.verts.new(base + n_dir * belly))
            grid.append(row)
        rgba = hex_srgb(color_hex)
        for iz in range(nz):
            r0, r1 = grid[iz], grid[iz + 1]
            for j in range(max(len(r0), len(r1)) - 1):
                a0 = r0[min(j, len(r0) - 1)]
                b0 = r0[min(j + 1, len(r0) - 1)]
                a1 = r1[min(j, len(r1) - 1)]
                b1 = r1[min(j + 1, len(r1) - 1)]
                pts = [a0, b0, b1, a1]
                uniq = []
                for pt in pts:
                    if pt not in uniq:
                        uniq.append(pt)
                if len(uniq) >= 3:
                    try:
                        f = self.bm.faces.new(uniq)
                        f.smooth = True
                        for lp in f.loops:
                            lp[self.cl] = rgba
                    except ValueError:
                        pass

    def finalize(self, parent, mat, with_vc=True, bake_ao=True, location=(0.0, 0.0, 0.0)):
        if len(self.bm.faces) == 0:
            self.bm.free()
            return None
        if with_vc and bake_ao:
            # Strip strictly downward-facing buried foundation bottom faces (Z <= 0.05) to trim bytes
            dead = [
                f for f in self.bm.faces
                if f.normal.z < -0.98 and f.calc_center_median().z <= 0.05
            ]
            if dead:
                bmesh.ops.delete(self.bm, geom=dead, context="FACES")
            self.bm.verts.ensure_lookup_table()
            self.bm.faces.ensure_lookup_table()
            self.bm.normal_update()
            cell_sz = 1.0
            grid = {}
            for f in self.bm.faces:
                c = f.calc_center_median()
                key = (int(math.floor(c.x / cell_sz)), int(math.floor(c.y / cell_sz)), int(math.floor(c.z / cell_sz)))
                grid.setdefault(key, []).append(c)
            for f in self.bm.faces:
                for lp in f.loops:
                    v = lp.vert
                    p = v.co
                    n = v.normal if v.normal.length > 1e-4 else f.normal
                    ao_g = 0.84 + 0.16 * min(1.0, max(0.0, p.z / 0.90))
                    ao_s = 0.84 if n.z < -0.35 else (1.0 - 0.16 * max(0.0, -n.z - 0.05) / 0.30 if n.z < -0.05 else 1.0)
                    kx, ky, kz = int(math.floor(p.x / cell_sz)), int(math.floor(p.y / cell_sz)), int(math.floor(p.z / cell_sz))
                    occ = 0.0
                    for ox in (-1, 0, 1):
                        for oy in (-1, 0, 1):
                            for oz in (0, 1):
                                bucket = grid.get((kx + ox, ky + oy, kz + oz))
                                if not bucket:
                                    continue
                                for fc in bucket:
                                    d = fc - p
                                    dist2 = d.length_squared
                                    if 0.05 < dist2 < 0.72:
                                        dotv = d.dot(n) / math.sqrt(dist2)
                                        if dotv > 0.28:
                                            occ += (dotv - 0.28) * (1.0 - dist2 / 0.72) * 0.045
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
        obj.location = location
        obj.data.materials.append(mat)
        obj.parent = parent
        return obj


def make_empty(name: str, parent=None, location=(0.0, 0.0, 0.0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = location
    if parent is not None:
        o.parent = parent
    return o


def make_materials():
    m_solid = bpy.data.materials.new("Mat_Craft_Solid")
    m_solid.use_nodes = True
    nt = m_solid.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Metallic"].default_value = 0.08
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Color"
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    m_glass = bpy.data.materials.new("Mat_Craft_Glass")
    m_glass.use_nodes = True
    bg = m_glass.node_tree.nodes.get("Principled BSDF")
    bg.inputs["Base Color"].default_value = hex_lin(GLASS_TINT)
    bg.inputs["Roughness"].default_value = 0.09
    bg.inputs["Metallic"].default_value = 0.16
    bg.inputs["Alpha"].default_value = 0.30
    if hasattr(m_glass, "blend_method"):
        m_glass.blend_method = "BLEND"

    def make_glow(name, col_hex, strength=1.25):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes.get("Principled BSDF")
        b.inputs["Base Color"].default_value = hex_lin(col_hex)
        b.inputs["Roughness"].default_value = 0.32
        b.inputs["Emission Color"].default_value = hex_lin(col_hex)
        b.inputs["Emission Strength"].default_value = strength
        return m

    m_accent = bpy.data.materials.new("Mat_Craft_Accent")
    m_accent.use_nodes = True
    ba = m_accent.node_tree.nodes.get("Principled BSDF")
    ba.inputs["Base Color"].default_value = hex_lin(COPPER)
    ba.inputs["Roughness"].default_value = 0.44
    ba.inputs["Metallic"].default_value = 0.14

    return {
        "solid": m_solid,
        "glass": m_glass,
        "accent": m_accent,
        "win": make_glow("Mat_Craft_Win_Glow", WIN_WARM, 1.15),
        "warm": make_glow("Mat_Craft_Warm_Glow", GOLD, 1.45),
        "cyan": make_glow("Mat_Craft_Cyan_Glow", CYAN, 1.35),
    }


def make_bundle(root_name: str, mats, prefix: str, status_kind="cyan", merge_detail=False):
    root = make_empty(root_name)
    body = VCMesh(f"{prefix}_Body")
    parts = {
        "root": root,
        "body": body,
        "det": body if merge_detail else VCMesh(f"{prefix}_Detail"),
        "glass": VCMesh(f"{prefix}_Glass"),
        "win": VCMesh(f"{prefix}_Win_Glow"),
        "glow": VCMesh(f"{prefix}_Status_Glow"),
        "accent": VCMesh(f"{prefix}_Accent"),
        "status_kind": status_kind,
        "merge_detail": merge_detail,
    }
    return parts


def finalize_bundle(b, mats):
    r = b["root"]
    b["body"].finalize(r, mats["solid"])
    if not b.get("merge_detail"):
        b["det"].finalize(r, mats["solid"])
    b["glass"].finalize(r, mats["glass"], with_vc=False)
    b["win"].finalize(r, mats["win"], with_vc=False)
    b["glow"].finalize(r, mats[b["status_kind"]], with_vc=False)
    b["accent"].finalize(r, mats["accent"], with_vc=False)
    return r


def add_foliage_cluster(det: VCMesh, cx, cy, cz, r, col=LEAF):
    det.sphere((cx, cy, cz), (r, r * 0.92, r * 0.78), col, segs=5, rings=2)
    det.sphere((cx + r * 0.52, cy - r * 0.2, cz + r * 0.14), (r * 0.65, r * 0.62, r * 0.58), LEAF_LT if col == LEAF else col, segs=4, rings=2)


# ===========================================================================
# 1. Nine Playable Facilities (Lot pad X,Y in [-6.2, +6.2] m, base Z = 0)
# ===========================================================================

def build_university(mats):
    b = make_bundle("Craft_University", mats, "Univ", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    # Stepped limestone academic podium
    body.box((0, 0, 0.28), (11.6, 11.2, 0.56), STONE, bevel=0.08)
    body.box((0, 0.4, 0.68), (10.4, 9.6, 0.28), IVORY, bevel=0.05)
    # Front broad ceremonial steps (south = -Y)
    for st in range(3):
        body.box((0, -4.55 - st * 0.42, 0.56 - st * 0.18), (4.6 + st * 0.4, 0.52, 0.20), CREAM_DK, bevel=0.02)

    # L-shaped brick & ivory cloister wing
    body.box((-1.6, 1.5, 3.0), (6.6, 5.2, 4.4), IVORY, bevel=0.06)
    body.box((-1.6, 1.5, 5.38), (7.1, 5.7, 0.36), STONE, bevel=0.04)
    acc.box((-1.6, 1.5, 5.72), (7.2, 5.8, 0.34), COPPER, bevel=0.03)
    # East wing
    body.box((3.2, 0.3, 2.5), (3.4, 7.2, 3.4), BRICK, bevel=0.05)
    body.box((3.2, 0.3, 4.35), (3.7, 7.5, 0.28), IVORY, bevel=0.03)
    body.gable_prism((3.2, 0.3, 4.48), 7.6, 3.9, 1.25, COPPER, axis="Y")

    # Warm parallax window bands + crisp architectural mullions
    for wz in (2.1, 3.7):
        win.win_strip((-1.6, -1.12, wz), (5.2, 0.08, 0.92), WIN_WARM)
        win.win_strip((4.92, 0.3, min(wz, 3.3)), (0.08, 5.4, 0.86), WIN_WARM)
        win.win_strip((3.2, -3.32, min(wz, 3.2)), (2.2, 0.08, 0.82), WIN_WARM)
    for mx in (-3.6, -1.6, 0.4):
        det.box((mx, -1.15, 2.95), (0.16, 0.14, 3.65), CREAM_DK)
    for my in (-1.5, 0.3, 2.1):
        det.box((4.95, my, 2.55), (0.14, 0.16, 3.15), IVORY)
    # East wing dormer vents & brass ceremonial stair handrails
    for dy in (-1.4, 2.0):
        det.box((3.95, dy, 4.95), (0.65, 0.92, 0.56), IVORY)
        det.box((4.28, dy, 4.95), (0.08, 0.62, 0.36), SLATE)
    for hx in (-2.45, 2.45):
        det.box((hx, -5.05, 0.72), (0.08, 1.35, 0.08), BRASS, rot=(0.32, 0, 0))
    # Campus noticeboard kiosk & limestone bench in south courtyard
    det.box((2.85, -4.65, 1.22), (1.35, 0.14, 0.86), TIMBER)
    det.box((2.85, -4.74, 1.22), (1.08, 0.06, 0.62), IVORY)
    det.box((2.85, -4.65, 1.72), (1.56, 0.42, 0.12), COPPER)
    for lx in (2.25, 3.45):
        det.box((lx, -4.65, 0.90), (0.10, 0.10, 1.25), SLATE)
    det.box((1.05, -4.95, 0.74), (1.35, 0.46, 0.14), TIMBER_LT)

    # 6-column classical portico + beveled triangular pediment facing south
    for i in range(6):
        cx = -3.9 + i * 0.92
        body.cyl((cx, -2.55, 2.85), 0.24, 0.20, 4.1, IVORY, segs=7, cap=False)
        det.box((cx, -2.55, 0.92), (0.56, 0.56, 0.22), STONE)
    body.box((-1.6, -2.55, 5.20), (5.6, 1.35, 0.42), IVORY, bevel=0.04)
    body.gable_prism((-1.6, -2.55, 5.40), 5.8, 1.45, 1.35, STONE, axis="X")
    body.box((-1.6, -3.28, 5.92), (0.72, 0.12, 0.72), BRASS, rot=(math.pi * 0.5, 0, 0))

    # 14-seg ribbed copper-patina rotunda dome + lantern cupola
    body.cyl((-1.6, 1.5, 6.4), 2.55, 2.45, 1.65, IVORY, segs=12, cap=False)
    for k in range(6):
        a = k * (math.pi / 3.0)
        win.win_strip((-1.6 + math.cos(a) * 2.48, 1.5 + math.sin(a) * 2.48, 6.4), (0.58, 0.08, 0.88), WIN_WARM, rot=(0, 0, a + math.pi * 0.5))
    dome_prof = [(2.65, 7.20), (2.52, 7.80), (2.15, 8.65), (1.42, 9.45), (0.62, 9.95), (0.28, 10.10)]
    body.ring_lathe((-1.6, 1.5), dome_prof, COPPER, segs=12, cap_top=True, cap_bot=False)
    for k in range(4):
        a = k * math.pi * 0.5
        det.box((-1.6 + math.cos(a) * 1.45, 1.5 + math.sin(a) * 1.45, 8.7), (0.14, 2.35, 0.18), STONE, rot=(0.68, 0, a + math.pi * 0.5))
    glass.cyl((-1.6, 1.5, 10.55), 0.45, 0.45, 0.90, GLASS_TINT, segs=8, cap=False)
    glow.cyl((-1.6, 1.5, 10.55), 0.24, 0.24, 0.65, GOLD, segs=6, cap=False)
    body.cyl((-1.6, 1.5, 11.25), 0.62, 0.06, 0.56, COPPER, segs=8)

    # Courtyard bronze armillary sphere & shrubs
    det.cyl((-3.5, -4.1, 1.05), 0.34, 0.26, 0.95, STONE, segs=8)
    det.cyl((-3.5, -4.1, 2.02), 0.56, 0.56, 0.10, BRASS, segs=10, rot=(0.65, 0.0, 0.3))
    det.cyl((-3.5, -4.1, 2.02), 0.54, 0.54, 0.10, BRASS, segs=10, rot=(-0.65, 0.55, 0.0))
    add_foliage_cluster(det, 4.3, -4.3, 1.0, 0.72, LEAF)
    add_foliage_cluster(det, -4.5, 3.8, 1.2, 0.85, AMBER)
    return finalize_bundle(b, mats)


def build_hospital(mats):
    b = make_bundle("Craft_Hospital", mats, "Hosp", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    # Stepped warm stone & concrete podium base with entrance ramp curb
    body.box((0, 0, 0.25), (11.6, 11.2, 0.50), STONE)
    body.box((-1.4, 1.4, 0.58), (8.2, 5.2, 0.16), CREAM_DK)

    # 5-story ivory ceramic coastal ward tower with vertical pine louvers & deep sun-eyebrows
    body.box((-1.4, 1.4, 4.4), (7.6, 4.6, 7.8), IVORY, bevel=0.08)
    for fl in range(5):
        z = 1.4 + fl * 1.48
        body.box((-1.4, 1.4, z + 0.62), (7.96, 4.98, 0.17), CREAM_DK)
        win.win_strip((-1.4, -0.92, z), (6.45, 0.08, 0.74), WIN_WARM)
        win.win_strip((-1.4, 3.72, z), (6.45, 0.08, 0.74), WIN_WARM)
        win.win_strip((2.42, 1.4, z), (0.08, 3.45, 0.74), WIN_WARM)
    # Crisp vertical pine-green architectural mullions breaking the boxy facade
    for mx in (-4.2, -1.4, 1.4):
        det.box((mx, -0.96, 4.45), (0.18, 0.18, 7.55), PINE)
    # Rooftop parapet rim & solar-thermal water heaters behind helipad
    body.box((-1.4, 1.4, 8.38), (7.86, 4.86, 0.22), PINE)
    det.box((-4.0, 2.75, 8.80), (1.65, 1.25, 0.10), SOLAR, rot=(0.38, 0.0, 0.0))

    # 2-story warm outpatient wing with rooftop healing garden terrace & timber pergola
    body.box((2.8, -1.6, 1.9), (4.4, 4.8, 2.8), IVORY)
    win.win_strip((2.8, -4.02, 1.9), (3.4, 0.08, 1.62), WIN_WARM)
    acc.box((2.8, -1.6, 3.40), (4.68, 5.08, 0.22), MINT)
    # Healing garden planters + timber pergola beams on outpatient roof
    det.box((2.8, -0.45, 3.68), (3.6, 1.15, 0.34), STONE_DK)
    det.box((2.8, -0.45, 3.92), (3.25, 0.86, 0.18), LEAF)
    for px in (1.35, 2.8, 4.25):
        det.box((px, -2.55, 4.35), (0.14, 2.55, 0.12), TIMBER)
    for py in (-3.6, -1.5):
        det.box((1.35, py, 3.92), (0.14, 0.14, 0.84), TIMBER)
        det.box((4.25, py, 3.92), (0.14, 0.14, 0.84), TIMBER)

    # Cantilevered curved glass ambulance canopy facing south (-Y) + ground lobby glazing
    glass.barrel_vault((-2.1, -2.9, 1.55), 3.4, 2.15, 0.35, GLASS_TINT, segs=8, axis="Y")
    for px in (-3.9, -0.3):
        det.cyl((px, -4.2, 1.05), 0.13, 0.13, 1.12, STEEL, segs=6)
    body.box((-2.1, -2.9, 0.56), (4.2, 3.6, 0.12), STEEL_LT)
    det.box((-2.1, -4.58, 0.63), (3.6, 0.22, 0.04), AMBER)

    # Sculpted coral-red medical cross (emissive accent sign)
    glow.win_strip((-1.4, -0.98, 6.95), (1.35, 0.14, 0.42), RED_CROSS)
    glow.win_strip((-1.4, -0.98, 6.95), (0.42, 0.14, 1.35), RED_CROSS)
    body.box((2.8, -4.06, 3.55), (0.95, 0.16, 0.28), RED_CROSS)
    body.box((2.8, -4.06, 3.55), (0.28, 0.16, 0.95), RED_CROSS)

    # Rooftop H emergency helipad + perimeter beacons
    body.box((-1.4, 1.4, 8.58), (4.1, 3.7, 0.32), SLATE)
    det.cyl((-1.4, 1.4, 8.77), 1.58, 1.58, 0.06, AMBER, segs=12)
    det.cyl((-1.4, 1.4, 8.79), 1.34, 1.34, 0.06, SLATE_DK, segs=12)
    for hx in (-0.36, 0.36):
        det.box((-1.4 + hx, 1.4, 8.83), (0.18, 1.12, 0.04), IVORY)
    det.box((-1.4, 1.4, 8.83), (0.80, 0.18, 0.04), IVORY)
    for bx in (-3.15, 0.35):
        for by in (-0.15, 2.95):
            glow.sphere((bx, by, 8.82), (0.13, 0.13, 0.11), GOLD, segs=5, rings=3)

    # Oxygen tank manifold & courtyard tree
    for k in range(2):
        det.cyl((-4.4, 3.6 - k * 1.15, 1.8), 0.42, 0.42, 2.55, STEEL_LT, segs=8)
        det.sphere((-4.4, 3.6 - k * 1.15, 3.08), (0.42, 0.42, 0.35), STEEL_LT, segs=6, rings=3)
    add_foliage_cluster(det, 4.3, 3.4, 1.2, 0.92, LEAF)
    return finalize_bundle(b, mats)


def build_workshop(mats):
    b = make_bundle("Craft_Workshop", mats, "Work", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    # Timber & concrete yard slab
    body.box((0, 0, 0.22), (11.4, 10.8, 0.44), STONE_DK, bevel=0.05)

    # Main beveled red-brick workshop hall
    body.box((-0.6, 0.8, 2.15), (9.0, 6.2, 3.45), BRICK, bevel=0.06)
    body.box((-0.6, 0.8, 0.65), (9.24, 6.44, 0.48), STONE_DK, bevel=0.03)
    # 3-bay sawtooth north-light skylight roof
    for i in range(3):
        bx = -3.4 + i * 2.8
        body.gable_prism((bx, 0.8, 3.88), 6.5, 2.85, 1.48, SLATE, axis="Y")
        glass.box((bx + 0.56, 0.8, 4.46), (0.14, 6.1, 1.15), GLASS_TINT, rot=(0, -0.52, 0))
        det.box((bx - 0.65, 0.8, 4.62), (1.75, 6.55, 0.14), SLATE_DK, rot=(0, 0.62, 0))
    # Ward-tintable cornice trim fascia
    acc.box((-0.6, -2.35, 3.88), (9.2, 0.24, 0.28), COPPER, bevel=0.02)

    # Open hoist bay with I-beam monorail, truss brackets & warm forge interior
    glow.win_strip((-2.2, -2.26, 1.65), (2.4, 0.10, 2.05), AMBER)
    det.box((-2.2, -3.2, 2.95), (0.22, 2.4, 0.28), AMBER)
    det.box((-2.2, -4.15, 2.95), (0.36, 0.36, 0.42), SLATE)
    det.cyl((-2.2, -4.15, 2.2), 0.05, 0.05, 1.3, STEEL, segs=6)
    for bx in (-3.25, -1.15):
        det.box((bx, -2.36, 2.25), (0.22, 0.22, 3.1), BRICK_DK)
    det.box((-2.2, -2.85, 3.28), (0.14, 1.15, 0.14), SLATE, rot=(0.55, 0, 0))
    # Side warm windows with industrial brick pilasters & steel sash mullions
    win.win_strip((1.9, -2.32, 2.25), (3.4, 0.08, 1.15), WIN_WARM)
    win.win_strip((3.92, 0.8, 2.25), (0.08, 4.4, 1.15), WIN_WARM)
    for mx in (0.7, 1.9, 3.1):
        det.box((mx, -2.35, 2.25), (0.14, 0.12, 1.25), SLATE)
    for my in (-0.8, 0.8, 2.4):
        det.box((3.96, my, 2.25), (0.14, 0.18, 3.2), BRICK_DK)
    # External galvanized dust-collector cyclone & exhaust duct on east-north wall
    det.cyl((4.45, 2.85, 2.15), 0.48, 0.44, 1.85, STEEL_LT, segs=8)
    det.cyl((4.45, 2.85, 0.92), 0.18, 0.48, 0.72, STEEL, segs=8)
    det.cyl((4.20, 2.85, 3.18), 0.16, 0.16, 1.05, STEEL_LT, segs=6, rot=(0, 1.35, 0))
    # Yard tool-chest & coiled hawser rope beside brass propeller
    det.box((-4.15, -3.55, 0.92), (1.15, 0.72, 0.92), CORAL_DK)
    det.box((-4.15, -3.55, 1.42), (1.22, 0.78, 0.10), STEEL_LT)
    det.cyl((-0.65, -4.15, 0.56), 0.42, 0.42, 0.24, STONE, segs=8)

    # Brick chimney flue
    body.box((-4.1, 2.9, 3.8), (1.05, 1.05, 6.7), BRICK, bevel=0.04)
    body.box((-4.1, 2.9, 7.25), (1.22, 1.22, 0.28), IVORY, bevel=0.03)
    det.box((-4.1, 2.9, 7.50), (0.92, 0.92, 0.22), SLATE)

    # Yard seasoned lumber stacks & brass ship propeller workpiece on cradle
    for t in range(4):
        det.box((2.4, -3.7, 0.62 + t * 0.28), (3.2, 1.15, 0.24), TIMBER_LT if t % 2 else TIMBER, bevel=0.02)
    det.box((-2.2, -4.1, 0.68), (1.65, 1.35, 0.48), TIMBER, bevel=0.03)
    det.cyl((-2.2, -4.1, 1.25), 0.26, 0.20, 0.45, BRASS, segs=8)
    for k in range(3):
        a = k * (2.0 * math.pi / 3.0)
        det.box((-2.2 + math.cos(a) * 0.52, -4.1 + math.sin(a) * 0.52, 1.25), (0.76, 0.34, 0.08), BRASS, rot=(0.45, 0, a))
    return finalize_bundle(b, mats)


def build_factory(mats):
    b = make_bundle("Craft_Factory", mats, "Fact", "cyan")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.24), (11.6, 11.2, 0.48), CONCRETE, bevel=0.05)

    # Twin barrel-vault steel-ribbed production halls
    for hx in (-2.6, 1.25):
        body.box((hx, 0.65, 2.15), (3.55, 7.6, 3.35), SLATE_MD, bevel=0.06)
        body.barrel_vault((hx, 0.65, 3.82), 7.7, 1.78, 0.52, STEEL, segs=8, axis="Y")
        # Glazed roof monitor
        glass.box((hx, 0.65, 4.92), (0.95, 6.8, 0.55), GLASS_TINT)
        body.box((hx, 0.65, 5.26), (1.12, 7.0, 0.14), SLATE, bevel=0.02)
        for ry in (-2.4, 0.0, 2.4):
            det.barrel_vault((hx, 0.65 + ry, 3.82), 0.18, 1.84, 0.54, SLATE, segs=6, axis="Y")
        # Loading bay door + yellow/black bumper
        body.box((hx, -3.18, 1.38), (2.05, 0.16, 1.92), STEEL_LT, bevel=0.02)
        det.box((hx, -3.35, 0.56), (2.25, 0.26, 0.24), AMBER)
        glow.win_strip((hx, -3.22, 2.52), (2.2, 0.08, 0.18), CYAN)
        win.win_strip((hx, -3.19, 3.22), (2.6, 0.08, 0.46), WIN_WARM)
        # Ward-tintable hall fascia strip
        acc.box((hx, -3.18, 3.80), (3.68, 0.22, 0.22), COPPER)

    # Twin vertical cylindrical raw-material silos + overhead catwalk + pipe bridge & cyclone
    for sy in (-1.3, 1.65):
        body.cyl((4.35, sy, 3.15), 1.08, 1.08, 5.3, STEEL_LT, segs=10)
        body.cyl((4.35, sy, 5.2), 1.12, 1.12, 0.36, CORAL, segs=10)
        body.cyl((4.35, sy, 5.95), 1.12, 0.18, 0.46, STEEL, segs=10)
        # Feed conveyor pipe from each silo into east production hall
        det.cyl((3.55, sy, 3.65), 0.18, 0.18, 1.65, STEEL, segs=6, rot=(0, math.pi * 0.5, 0))
    det.box((4.35, 0.18, 6.18), (0.85, 3.2, 0.16), SLATE)
    for rx in (3.96, 4.74):
        det.box((rx, 0.18, 6.56), (0.06, 3.15, 0.06), AMBER)
    det.cyl((4.35, 3.7, 3.8), 0.58, 0.22, 1.5, STEEL, segs=8)
    det.cyl((4.35, 3.7, 4.75), 0.58, 0.58, 0.62, STEEL_LT, segs=8)
    # South wall structural steel ribs, intake baffles & shipping container pallet on apron
    for hx in (-2.6, 1.25):
        for sx in (-1.62, 1.62):
            det.box((hx + sx, -3.20, 2.15), (0.18, 0.20, 3.25), SLATE_DK)
        det.box((hx, -3.22, 3.55), (2.5, 0.14, 0.22), SLATE)
    det.box((-0.65, -4.35, 0.88), (2.15, 0.96, 0.78), PINE)
    det.box((-0.65, -4.35, 1.32), (2.22, 1.02, 0.08), SLATE)

    # Twin tall coral-banded exhaust stacks
    for sy in (2.8, 0.9):
        body.cyl((-4.45, sy, 4.55), 0.58, 0.44, 8.2, CONCRETE, segs=10)
        for bz in (6.1, 7.6):
            body.cyl((-4.45, sy, bz), 0.50, 0.48, 0.46, CORAL, segs=10)
        glow.cyl((-4.45, sy, 8.70), 0.46, 0.46, 0.16, CORAL_DK, segs=8)
    return finalize_bundle(b, mats)


def build_creative(mats):
    b = make_bundle("Craft_Creative", mats, "Crea", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.22), (11.2, 10.8, 0.44), IVORY, bevel=0.05)

    # Cantilevered staggered loft cubes with dark slate frames
    body.box((-1.5, 0.8, 2.0), (6.4, 5.2, 3.1), TERRA, bevel=0.06)
    win.win_strip((-1.5, -1.82, 2.0), (5.0, 0.08, 1.85), WIN_WARM)
    body.box((0.9, 0.2, 4.5), (6.8, 4.6, 2.5), IVORY, bevel=0.06)
    win.win_strip((0.9, -2.12, 4.5), (5.4, 0.08, 1.35), WIN_WARM)
    win.win_strip((4.32, 0.2, 4.5), (0.08, 3.4, 1.35), WIN_WARM)
    body.box((-1.8, 0.2, 6.95), (5.2, 4.4, 2.35), SLATE, bevel=0.06)
    acc.box((-1.8, 0.2, 8.15), (5.38, 4.58, 0.22), COPPER)
    win.win_strip((-1.8, -2.02, 6.95), (3.8, 0.08, 1.32), WIN_WARM)

    # Diagonal corten-steel exo-braces + loft window mullions + studio awning
    for bx in (2.8, 3.9):
        det.box((bx, -1.85, 2.25), (0.20, 0.20, 3.6), BRICK_DK, rot=(0, 0.42, 0))
    for mx in (-3.2, -1.5, 0.2):
        det.box((mx, -1.86, 2.0), (0.14, 0.12, 1.92), SLATE)
    for mx in (-0.8, 0.9, 2.6):
        det.box((mx, -2.16, 4.5), (0.14, 0.12, 1.42), SLATE)
    det.box((-1.5, -2.32, 3.12), (5.2, 0.96, 0.12), PINE, rot=(0.24, 0, 0))
    # Double-height angled north studio skylight + compact roof HVAC inverter box
    glass.box((-1.8, 0.5, 8.65), (4.6, 3.6, 1.2), GLASS_TINT, rot=(0.24, 0, 0))
    det.box((-1.8, 0.5, 8.2), (4.85, 3.85, 0.18), SLATE)
    det.box((-3.8, -1.35, 8.52), (0.95, 0.68, 0.56), STEEL_LT)

    # Rooftop timber pergola + terrace balustrade + warm festoon globes + planters
    for px in (1.4, 3.8):
        for py in (-1.4, 1.4):
            det.box((px, py, 6.55), (0.14, 0.14, 1.55), TIMBER)
    for k in range(5):
        det.box((1.3 + k * 0.65, 0.0, 7.36), (0.16, 3.1, 0.14), TIMBER_LT)
    det.box((2.6, -1.96, 6.18), (2.75, 0.08, 0.62), SLATE)
    for gx in (1.85, 2.60, 3.35):
        glow.sphere((gx, -1.15, 7.12), (0.12, 0.12, 0.12), GOLD, segs=5, rings=3)
    add_foliage_cluster(det, 2.6, 1.2, 6.2, 0.72, LEAF_LT)
    det.cyl((2.6, -0.8, 6.08), 0.42, 0.42, 0.10, TIMBER_LT, segs=8)
    det.cyl((2.6, -0.8, 5.90), 0.08, 0.08, 0.34, SLATE, segs=6)

    # Forecourt kinetic sculpture + glowing gallery sign
    body.box((-3.2, -3.5, 0.62), (2.2, 1.8, 0.36), STONE, bevel=0.04)
    body.box((-3.45, -3.5, 1.85), (0.48, 0.48, 2.25), CORAL, rot=(0, -0.34, 0.22))
    det.box((-2.85, -3.5, 2.05), (0.38, 0.38, 2.65), MINT, rot=(0, 0.28, -0.25))
    glow.win_strip((1.8, -3.5, 1.35), (2.4, 0.12, 0.85), GOLD)
    det.cyl((1.8, -3.5, 0.68), 0.14, 0.14, 0.52, SLATE, segs=6)
    add_foliage_cluster(det, 4.4, -3.4, 1.1, 0.78, SAKURA)
    return finalize_bundle(b, mats)


def build_institute(mats):
    b = make_bundle("Craft_Institute", mats, "Inst", "cyan")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.26), (11.6, 11.2, 0.52), CONCRETE, bevel=0.06)

    # Ribbed titanium-copper geodesic observation dome on west side
    body.cyl((-2.4, 0.8, 2.35), 2.85, 2.75, 3.65, IVORY, segs=14)
    body.cyl((-2.4, 0.8, 4.25), 2.98, 2.98, 0.28, SLATE, segs=14)
    dome_prof = [(2.86, 4.38), (2.68, 5.25), (2.22, 6.18), (1.46, 6.96), (0.62, 7.42), (0.12, 7.52)]
    body.ring_lathe((-2.4, 0.8), dome_prof, COPPER, segs=14, cap_top=True, cap_bot=True)
    for k in range(6):
        a = k * math.pi / 3.0
        det.box((-2.4 + math.cos(a) * 1.5, 0.8 + math.sin(a) * 1.5, 6.15), (0.14, 2.55, 0.16), STEEL_LT, rot=(0.66, 0, a + math.pi * 0.5))
    glow.cyl((-2.4, 0.8, 4.55), 2.95, 2.95, 0.14, CYAN, segs=14)
    # Telescope barrel slit peeking south
    det.cyl((-2.4, -0.55, 6.45), 0.44, 0.40, 2.45, SLATE, segs=10, rot=(0.82, 0, 0))
    glow.cyl((-2.4, -1.45, 7.22), 0.34, 0.34, 0.14, CYAN, segs=8, rot=(0.82, 0, 0))

    # 4-story cleanroom laboratory wing on east side with ceramic sun-louvers & floor eyebrows
    body.box((2.9, 0.5, 3.4), (3.9, 7.4, 5.8), IVORY, bevel=0.07)
    for fl in range(4):
        z = 1.4 + fl * 1.32
        body.box((2.9, 0.5, z + 0.52), (4.16, 7.66, 0.14), CREAM_DK)
        win.win_strip((2.9, -3.22, z), (3.1, 0.08, 0.72), WIN_WARM)
        win.win_strip((4.88, 0.5, z), (0.08, 6.2, 0.72), WIN_WARM)
    for ly in (-2.0, -0.35, 1.35, 3.0):
        det.box((4.96, ly, 3.45), (0.20, 0.12, 5.45), PINE)
    for lx in (1.75, 2.9, 4.05):
        det.box((lx, -3.28, 3.45), (0.14, 0.20, 5.45), PINE)
    body.box((2.9, 0.5, 6.45), (4.15, 7.65, 0.28), SLATE, bevel=0.03)
    acc.box((2.9, 0.5, 6.62), (4.22, 7.72, 0.18), COPPER)

    # Glazed skybridge connecting dome & cleanroom lab + structural mullions
    glass.box((0.35, 0.65, 2.85), (2.4, 2.0, 1.55), GLASS_TINT)
    body.box((0.35, 0.65, 2.02), (2.5, 2.2, 0.22), SLATE)
    body.box((0.35, 0.65, 3.68), (2.5, 2.2, 0.22), IVORY)
    for bx in (-0.25, 0.35, 0.95):
        det.box((bx, -0.38, 2.85), (0.10, 0.10, 1.52), SLATE)

    # External LN2 cryo tanks on concrete pad + stainless pipe bridge + rooftop dish & solar panel
    det.box((-3.15, -3.6, 0.58), (2.55, 1.45, 0.16), STONE_DK)
    for cx in (-3.8, -2.5):
        det.cyl((cx, -3.6, 1.85), 0.46, 0.46, 2.45, STEEL_LT, segs=8)
        det.sphere((cx, -3.6, 3.08), (0.46, 0.46, 0.36), STEEL_LT, segs=6, rings=3)
    det.cyl((-2.4, -2.4, 2.25), 0.14, 0.14, 2.8, MINT, segs=6, rot=(math.pi * 0.5, 0, 0))
    det.cyl((3.0, 2.4, 7.3), 0.16, 0.16, 1.4, SLATE, segs=6)
    det.cyl((3.0, 2.4, 8.15), 1.15, 0.22, 0.52, IVORY, segs=10, rot=(0.65, 0, -0.35))
    det.box((2.85, -1.25, 7.05), (2.15, 1.45, 0.10), SOLAR, rot=(0.35, 0, 0))
    det.cyl((2.15, 0.45, 6.95), 0.22, 0.22, 0.72, STEEL_LT, segs=6)
    return finalize_bundle(b, mats)


def build_apartment(mats):
    b = make_bundle("Craft_Apartment", mats, "Apt", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.22), (11.4, 10.8, 0.44), STONE, bevel=0.05)

    # U-shaped 5-story west/north block & 4-story east block
    body.box((-2.2, 0.6, 4.15), (4.8, 7.6, 7.4), IVORY, bevel=0.07)
    body.box((2.6, 1.6, 3.35), (4.2, 5.6, 5.8), IVORY, bevel=0.07)
    for fl in range(5):
        z = 1.45 + fl * 1.42
        win.win_strip((-2.2, -3.22, z), (3.8, 0.08, 0.72), WIN_WARM)
        win.win_strip((-4.62, 0.6, z), (0.08, 6.2, 0.72), WIN_WARM)
        # Beveled concrete balcony slabs + railings + coastal AC units & laundry lines
        body.box((-2.2, -3.55, z - 0.36), (4.2, 0.78, 0.18), CREAM_DK, bevel=0.03)
        det.box((-2.2, -3.88, z - 0.10), (4.0, 0.16, 0.42), SLATE)
        # Compact balcony AC outdoor unit tucked at east end
        det.box((-0.45, -3.48, z - 0.08), (0.48, 0.28, 0.36), CREAM_DK)
        if fl % 2 == 1:
            add_foliage_cluster(det, -3.1 + fl * 0.45, -3.72, z + 0.08, 0.42, LEAF)
        elif fl > 0:
            # Sun-warmed laundry drying line on even upper balconies
            det.box((-2.65, -3.72, z + 0.22), (1.75, 0.04, 0.04), STEEL_LT)
            for li, lcol in enumerate((IVORY, CORAL, MINT)):
                det.box((-3.25 + li * 0.52, -3.72, z + 0.04), (0.32, 0.06, 0.30), lcol)
    for fl in range(4):
        z = 1.45 + fl * 1.42
        win.win_strip((2.6, -1.22, z), (3.3, 0.08, 0.72), WIN_WARM)
        win.win_strip((4.72, 1.6, z), (0.08, 4.4, 0.72), WIN_WARM)
        body.box((2.6, -1.55, z - 0.36), (3.7, 0.72, 0.18), CREAM_DK, bevel=0.03)
        det.box((2.6, -1.86, z - 0.10), (3.5, 0.14, 0.40), SLATE)
        det.box((4.15, -1.48, z - 0.08), (0.46, 0.26, 0.34), CREAM_DK)
        if fl % 2 == 0:
            add_foliage_cluster(det, 1.9 + fl * 0.5, -1.7, z + 0.08, 0.40, SAKURA)
    # Vertical architectural mullions + east-block rooftop solar water heaters
    det.box((-2.2, -3.24, 4.30), (0.16, 0.12, 6.85), CREAM_DK)
    det.box((2.6, -1.24, 3.60), (0.16, 0.12, 5.20), CREAM_DK)
    det.box((2.6, 1.6, 6.32), (4.35, 5.75, 0.18), CREAM_DK)
    for sx in (1.75, 3.45):
        det.box((sx, 1.75, 6.72), (1.15, 1.45, 0.10), SOLAR, rot=(0.40, 0, 0))
        det.cyl((sx, 2.38, 7.05), 0.22, 0.22, 1.05, IVORY, segs=6, rot=(0, math.pi * 0.5, 0))

    # Warm timber entry canopy & courtyard seating
    body.box((0.4, -2.5, 1.35), (3.2, 1.8, 0.22), TIMBER, bevel=0.03)
    glow.box((0.4, -2.5, 1.18), (2.4, 1.2, 0.08), GOLD)
    det.box((1.9, -3.6, 0.72), (1.8, 0.65, 0.18), TIMBER_LT, bevel=0.02)
    det.cyl((3.5, -3.6, 1.15), 0.10, 0.10, 1.45, SLATE, segs=6)
    glow.sphere((3.5, -3.6, 1.95), (0.24, 0.24, 0.24), GOLD, segs=6, rings=3)

    # Pitched terracotta-tile rooftop garden pavilion on west block
    acc.box((-2.2, 0.6, 7.98), (5.05, 7.85, 0.26), COPPER, bevel=0.03)
    for px in (-3.3, -1.1):
        for py in (-0.8, 1.4):
            det.box((px, py, 8.75), (0.18, 0.18, 1.35), TIMBER)
    body.gable_prism((-2.2, 0.3, 9.42), 2.9, 2.8, 1.05, CORAL, axis="Y")
    add_foliage_cluster(det, -2.2, 3.0, 8.55, 0.88, LEAF_LT)
    return finalize_bundle(b, mats)


def build_coop(mats):
    b = make_bundle("Craft_Coop", mats, "Coop", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.22), (11.4, 10.6, 0.44), STONE, bevel=0.05)

    # Main community hall with curved timber-lamella vaulted roof
    body.box((0, 0.4, 1.85), (9.2, 6.2, 2.85), IVORY, bevel=0.06)
    body.barrel_vault((0, 0.4, 3.28), 6.5, 4.75, 0.42, TIMBER_LT, segs=8, axis="Y")
    for ry in (-2.4, 0.0, 2.4):
        det.barrel_vault((0, 0.4 + ry, 3.28), 0.20, 4.82, 0.43, TIMBER, segs=6, axis="Y")
    # Ward-tintable cornice band below barrel roof
    acc.box((0, -2.74, 3.16), (9.45, 0.20, 0.24), COPPER)
    # Raised glazed clerestory lantern along ridge
    glass.box((0, 0.4, 5.42), (1.85, 5.8, 0.68), GLASS_TINT)
    body.box((0, 0.4, 5.86), (2.25, 6.2, 0.16), SLATE, bevel=0.03)
    glow.box((0, 0.4, 5.42), (0.85, 5.0, 0.42), GOLD)

    # Warm storefront windows, timber mullions & wrap-around striped awnings
    win.win_strip((0, -2.72, 1.68), (7.6, 0.08, 1.35), WIN_WARM)
    win.win_strip((4.62, 0.4, 1.68), (0.08, 4.6, 1.25), WIN_WARM)
    for mx in (-2.55, 0.0, 2.55):
        det.box((mx, -2.76, 1.68), (0.14, 0.14, 1.55), TIMBER)
    for i in range(6):
        col = IVORY if i % 2 else CORAL
        body.box((-3.75 + i * 1.5, -3.55, 2.42), (1.46, 1.72, 0.18), col, rot=(0.28, 0, 0))
    for bx in (-4.1, -1.4, 1.4, 4.1):
        det.box((bx, -3.18, 2.02), (0.10, 0.92, 0.10), TIMBER, rot=(-0.55, 0, 0))
    # Gable clock-bell above south entrance + community menu chalkboard & stacked crates
    det.cyl((0, -2.92, 4.35), 0.62, 0.62, 0.22, BRASS, segs=10, rot=(math.pi * 0.5, 0, 0))
    det.cyl((0, -3.05, 4.35), 0.48, 0.48, 0.16, IVORY, segs=10, rot=(math.pi * 0.5, 0, 0))
    det.box((-4.45, -3.95, 1.02), (0.68, 0.12, 0.95), SLATE, rot=(0.18, 0, 0.25))
    det.box((-4.45, -3.95, 1.02), (0.78, 0.08, 1.05), TIMBER, rot=(0.18, 0, 0.25))
    det.box((4.45, -3.85, 0.72), (0.72, 0.72, 0.52), TIMBER_LT)
    det.box((4.45, -3.85, 1.20), (0.60, 0.60, 0.44), TIMBER)

    # Outdoor wooden produce display tables & crate stacks
    for tx in (-2.8, 0.0, 2.8):
        det.box((tx, -4.25, 0.86), (1.95, 1.05, 0.14), TIMBER_LT, bevel=0.02)
        for lx in (-0.75, 0.75):
            det.box((tx + lx, -4.25, 0.62), (0.14, 0.78, 0.36), TIMBER)
        det.sphere((tx - 0.35, -4.25, 1.12), (0.34, 0.28, 0.24), AMBER, segs=5, rings=3)
        det.sphere((tx + 0.35, -4.25, 1.10), (0.32, 0.28, 0.22), LEAF_LT, segs=5, rings=3)
    return finalize_bundle(b, mats)


def build_supply_coop(mats):
    b = make_bundle("Craft_SupplyCoop", mats, "Supp", "warm")
    body, det, glass, win, glow, acc = b["body"], b["det"], b["glass"], b["win"], b["glow"], b["accent"]

    body.box((0, 0, 0.22), (11.4, 10.6, 0.44), STONE, bevel=0.05)

    # Heritage coastal Qilou (骑楼) 4-arch veranda arcade shophouse
    body.box((0, 0.8, 2.95), (9.8, 5.4, 5.0), IVORY, bevel=0.06)
    # Recessed lower shop arcade facing south (-Y)
    win.win_strip((0, -1.92, 1.55), (8.6, 0.08, 1.55), WIN_WARM)
    win.win_strip((0, -1.92, 4.05), (8.2, 0.08, 1.25), WIN_WARM)
    # 5 arcade piers extending forward to form covered Qilou veranda
    for i in range(5):
        px = -4.5 + i * 2.25
        body.box((px, -3.55, 1.68), (0.48, 0.48, 2.52), IVORY, bevel=0.03)
        det.box((px, -3.55, 0.62), (0.62, 0.62, 0.36), STONE_DK, bevel=0.02)
        if i < 4:
            # Veranda beam & decorative hanging lantern
            body.box((px + 1.125, -3.55, 3.02), (2.25, 0.48, 0.42), IVORY, bevel=0.03)
            glow.sphere((px + 1.125, -3.45, 2.42), (0.22, 0.22, 0.28), GOLD, segs=6, rings=3)
    # Second floor overhanging balcony floor above veranda + Qilou louvers & shutters
    body.box((0, -2.75, 3.25), (9.95, 2.1, 0.28), CREAM_DK, bevel=0.03)
    body.box((0, -2.75, 4.35), (9.8, 2.0, 1.92), IVORY, bevel=0.05)
    # 2nd-floor timber shutter bays & balustrade rail along south Qilou facade
    for sx in (-3.35, -1.12, 1.12, 3.35):
        win.win_strip((sx, -3.77, 4.38), (1.08, 0.08, 1.12), WIN_WARM)
        for side in (-0.68, 0.68):
            det.box((sx + side, -3.78, 4.38), (0.24, 0.10, 1.18), PINE_DK)
    det.box((0, -3.82, 3.62), (9.4, 0.12, 0.34), CREAM_DK)
    # Pine-green glazed tile pitched roof + terracotta ridge beam + decorative parapet gable
    body.gable_prism((0, 0.3, 5.45), 10.2, 6.8, 1.65, PINE, axis="X")
    det.box((0, 0.3, 7.12), (10.35, 0.24, 0.20), AMBER)
    body.box((0, -3.72, 5.75), (3.8, 0.32, 1.15), IVORY, bevel=0.04)
    acc.box((0, -3.72, 6.38), (4.1, 0.40, 0.22), PINE_DK, bevel=0.02)
    # Hanging signboard + rice barrels + wooden handcart & stacked grain sacks
    glow.win_strip((3.2, -4.15, 3.15), (0.14, 0.95, 1.45), AMBER)
    det.box((3.2, -3.95, 3.92), (0.12, 0.62, 0.10), SLATE)
    for bx in (1.55, 2.35):
        det.cyl((bx, -4.35, 0.84), 0.34, 0.38, 0.78, TIMBER, segs=8)
        det.cyl((bx, -4.35, 1.24), 0.32, 0.32, 0.06, IVORY, segs=8)
    det.box((-2.8, -4.45, 0.72), (1.75, 0.95, 0.16), TIMBER, bevel=0.02)
    for wy in (-4.98, -3.92):
        det.cyl((-2.8, wy, 0.72), 0.32, 0.32, 0.12, SLATE, segs=8, rot=(math.pi * 0.5, 0, 0))
    for k in range(3):
        det.sphere((-2.8 + (k - 1) * 0.45, -4.45, 0.98), (0.34, 0.28, 0.26), STONE, segs=5, rings=3)
    return finalize_bundle(b, mats)


# ===========================================================================
# 2. Three Ward Power Substations (Lot 3: Blender Y < -5.30 m MUST STAY EMPTY!)
# ===========================================================================

def build_power_oldport(mats):
    b = make_bundle("Craft_Power_OldPort", mats, "Pow0", "cyan", merge_detail=True)
    body, det, win, glow = b["body"], b["det"], b["win"], b["glow"]

    # Apron strictly within Y ∈ [-5.1, +5.6] m (leaves south kiosk zone clear!)
    body.box((0, 0.3, 0.22), (11.6, 10.6, 0.44), STONE_DK, bevel=0.05)
    body.box((-0.7, 1.9, 2.55), (8.6, 5.6, 4.3), BRICK, bevel=0.06)
    body.gable_prism((-0.7, 1.9, 4.70), 8.9, 5.9, 1.35, SLATE_DK, axis="X")
    # Monitor ridge skylight
    body.box((-0.7, 1.9, 6.08), (5.8, 1.5, 0.42), SLATE, bevel=0.02)
    win.win_strip((-0.7, -0.92, 2.75), (6.8, 0.08, 1.55), WIN_WARM)

    # South switchyard transformers (Y ∈ [-4.4, -1.6] m, clear of Y < -5.31)
    for tx in (-2.5, 0.2, 2.9):
        body.box((tx, -2.9, 1.45), (1.75, 1.85, 1.95), SLATE, bevel=0.04)
        for iy in (-3.3, -2.5):
            det.cyl((tx, iy, 2.85), 0.20, 0.14, 0.92, IVORY, segs=6)
        det.cyl((tx, -2.9, 3.35), 0.10, 0.10, 2.75, BRASS, segs=6, rot=(0, math.pi * 0.5, 0))
    glow.box((4.45, 1.8, 2.15), (0.35, 2.8, 0.42), CYAN)
    finalize_bundle(b, mats)

    # Upgradable twin tapered brick smokestacks mounted at z = 0.44 (scaled along Y in Three.js!)
    upg = make_empty("Power_Upgrade_Tier", parent=b["root"], location=(0.0, 0.0, 0.44))
    ub = VCMesh("Pow0_Upgrade_Body")
    ug = VCMesh("Pow0_Upgrade_Glow")
    for sx in (-3.2, 1.2):
        ub.cyl((sx, 4.1, 4.4), 1.05, 0.72, 8.8, BRICK, segs=10)
        ub.cyl((sx, 4.1, 6.2), 0.94, 0.90, 0.48, IVORY, segs=10)
        ub.cyl((sx, 4.1, 8.9), 0.96, 0.96, 0.56, IVORY, segs=10)
        ub.cyl((sx, 4.1, 9.25), 0.64, 0.64, 0.22, SLATE, segs=10)
        ug.cyl((sx, 4.1, 8.3), 0.85, 0.85, 0.22, GOLD, segs=8)
    ub.finalize(upg, mats["solid"])
    ug.finalize(upg, mats["warm"], with_vc=False)
    return b["root"]


def build_power_campus(mats):
    b = make_bundle("Craft_Power_Campus", mats, "Pow1", "cyan", merge_detail=True)
    body, det, glass, win, glow = b["body"], b["det"], b["glass"], b["win"], b["glow"]

    body.box((0, 0.3, 0.22), (11.6, 10.6, 0.44), CONCRETE, bevel=0.05)
    body.box((0, 2.3, 2.35), (9.8, 5.2, 3.85), IVORY, bevel=0.07)
    body.barrel_vault((0, 2.3, 4.28), 9.9, 2.55, 0.48, COPPER, segs=10, axis="X")
    win.win_strip((0, -0.32, 2.35), (7.6, 0.08, 1.45), WIN_WARM)

    # Stepped turquoise cooling cascade basins + PV solar racks (Y ∈ [-4.7, -1.6] m)
    for k in range(3):
        cx = -2.8 + k * 2.8
        body.box((cx, -1.25, 0.68), (2.3, 1.45, 0.48), IVORY, bevel=0.03)
        body.box((cx, -1.25, 0.94), (1.92, 1.12, 0.08), MINT)
    for k in range(3):
        px = -3.1 + k * 3.1
        det.box((px, -3.45, 1.15), (0.32, 0.32, 1.45), SLATE)
        glass.box((px, -3.45, 1.88), (2.55, 2.45, 0.18), SOLAR, rot=(0.36, 0, 0))
    glow.box((4.45, -1.2, 3.25), (0.45, 0.45, 0.45), CYAN)
    det.cyl((4.45, -1.2, 1.8), 0.16, 0.16, 2.7, BRASS, segs=6)
    finalize_bundle(b, mats)

    upg = make_empty("Power_Upgrade_Tier", parent=b["root"], location=(0.0, 0.0, 4.28))
    ub = VCMesh("Pow1_Upgrade_Body")
    ug = VCMesh("Pow1_Upgrade_Glow")
    for sx in (-2.5, 2.5):
        ub.ring_lathe((sx, 2.3), [(1.85, 0.0), (1.72, 1.2), (1.28, 2.6), (0.58, 3.8), (0.14, 4.2)], COPPER, segs=12, cap_top=True, cap_bot=True)
        ug.cyl((sx, 2.3, 2.8), 1.26, 1.26, 0.24, CYAN, segs=10)
    ub.finalize(upg, mats["solid"])
    ug.finalize(upg, mats["cyan"], with_vc=False)
    return b["root"]


def build_power_south(mats):
    b = make_bundle("Craft_Power_South", mats, "Pow2", "warm", merge_detail=True)
    body, det, glass, win = b["body"], b["det"], b["glass"], b["win"]

    body.box((0, 0.3, 0.22), (11.6, 10.6, 0.44), STONE, bevel=0.05)
    # Inverter pavilion
    body.box((0, 2.1, 1.95), (3.6, 4.2, 3.05), IVORY, bevel=0.06)
    body.box((0, 2.1, 3.58), (4.1, 4.7, 0.34), TERRA, bevel=0.04)
    win.win_strip((0, -0.02, 2.0), (2.2, 0.08, 1.25), WIN_WARM)

    # Terracotta-framed solar shade pergolas strictly inside Y ∈ [-4.7, -1.6] m
    for k in range(3):
        px = -3.1 + k * 3.1
        det.box((px, -3.45, 0.95), (0.38, 0.38, 1.02), IVORY)
        body.box((px, -3.45, 1.48), (2.75, 2.65, 0.20), TERRA, bevel=0.02)
        glass.box((px, -3.45, 1.88), (2.55, 2.45, 0.18), SOLAR, rot=(0.30, 0, 0))
    finalize_bundle(b, mats)

    # Twin sculpted helical vertical-axis wind spires on east/west pedestals
    upg = make_empty("Power_Upgrade_Tier", parent=b["root"], location=(0.0, 0.0, 0.44))
    ub = VCMesh("Pow2_Upgrade_Body")
    ug = VCMesh("Pow2_Upgrade_Glow")
    for sx in (-3.2, 3.2):
        ub.cyl((sx, 2.1, 0.55), 1.55, 1.35, 1.1, IVORY, segs=10)
        ub.cyl((sx, 2.1, 5.2), 0.48, 0.34, 8.6, IVORY, segs=10)
        for band in range(6):
            ang = band * 0.85
            bz = 1.65 + band * 1.22
            ub.box((sx + math.cos(ang) * 0.65, 2.1 + math.sin(ang) * 0.65, bz), (1.35, 0.36, 0.28), TERRA if band % 2 else MINT, rot=(0.18, 0, ang), bevel=0.02)
        ug.sphere((sx, 2.1, 9.75), (0.42, 0.42, 0.42), GOLD, segs=6, rings=3)
    ub.finalize(upg, mats["solid"])
    ug.finalize(upg, mats["warm"], with_vc=False)
    return b["root"]


# ===========================================================================
# 3. Three Ward Headland Beacons (Lens glow MUST sit at Blender Z = 11.565 m!)
# ===========================================================================

def build_beacon_campus(mats):
    b = make_bundle("Craft_Beacon_Campus", mats, "Bcn1", "cyan", merge_detail=True)
    body, det, glass, win, glow = b["body"], b["det"], b["glass"], b["win"], b["glow"]
    # Octagonal dressed-limestone seawall plinth
    body.cyl((0, 0, -0.08), 3.6, 3.3, 2.1, STONE, segs=8, smooth=False)
    body.cyl((0, 0, 1.08), 2.8, 2.7, 0.48, IVORY, segs=8, smooth=False)
    # Octagonal hydrographic beacon tower
    body.cyl((0, 0, 5.55), 2.15, 1.85, 8.5, IVORY, segs=8, smooth=False, cap=False)
    for k in range(4):
        a = k * math.pi * 0.5
        det.box((math.cos(a) * 1.98, math.sin(a) * 1.98, 5.55), (0.20, 0.20, 8.5), STONE_DK, rot=(0, 0, a))
    body.cyl((0, 0, 10.05), 2.48, 2.48, 0.42, COPPER, segs=8, smooth=False)
    glass.cyl((0, 0, 11.565), 1.48, 1.48, 2.35, GLASS_TINT, segs=8, cap=False, smooth=False)
    glow.cyl((0, 0, 11.565), 1.02, 1.02, 1.68, CYAN, segs=10)
    body.ring_lathe((0, 0), [(1.85, 12.75), (2.25, 13.05), (1.92, 13.85), (1.15, 14.65), (0.25, 15.15)], COPPER, segs=8, cap_top=True, cap_bot=True, smooth=False)
    det.cyl((0, 0, 15.8), 0.10, 0.06, 1.4, BRASS, segs=6)
    # Riverside observation study cottage
    body.box((-3.6, -0.45, 1.65), (3.1, 2.55, 2.1), IVORY, bevel=0.05)
    body.gable_prism((-3.6, -0.45, 2.70), 3.45, 2.95, 0.95, COPPER, axis="X")
    win.win_strip((-3.6, -1.74, 1.65), (1.45, 0.08, 0.85), WIN_WARM)
    return finalize_bundle(b, mats)


def build_beacon_south(mats):
    b = make_bundle("Craft_Beacon_South", mats, "Bcn2", "warm", merge_detail=True)
    body, det, glass, glow = b["body"], b["det"], b["glass"], b["glow"]
    body.cyl((0, 0, -0.08), 3.7, 3.4, 2.1, STONE, segs=12)
    body.cyl((0, 0, 1.10), 2.9, 2.8, 0.45, IVORY, segs=12)
    # Open 4-column timber-and-ivory coastal pavilion base
    body.box((0, 0, 5.4), (2.75, 2.75, 4.2), IVORY, bevel=0.05)
    for sx in (-1.95, 1.95):
        for sy in (-1.95, 1.95):
            det.cyl((sx, sy, 5.6), 0.24, 0.22, 8.8, IVORY, segs=8)
    # Lower sweeping coral eave
    body.ring_lathe((0, 0), [(3.25, 7.65), (2.95, 8.02), (2.15, 8.75), (1.45, 9.2)], TERRA, segs=8, cap_top=True, cap_bot=True, smooth=False)
    # Upper glowing lantern room centered at Z = 11.565 m
    glass.cyl((0, 0, 11.565), 1.42, 1.42, 2.25, GLASS_TINT, segs=8, cap=False, smooth=False)
    glow.cyl((0, 0, 11.565), 0.96, 0.96, 1.62, GOLD, segs=10)
    # Upper sweeping coral pagoda cap
    body.ring_lathe((0, 0), [(2.75, 12.70), (2.35, 13.08), (1.55, 13.85), (0.62, 14.55), (0.14, 14.85)], CORAL, segs=8, cap_top=True, cap_bot=True, smooth=False)
    det.sphere((0, 0, 15.1), (0.34, 0.34, 0.42), BRASS, segs=6, rings=3)
    add_foliage_cluster(det, -3.5, -0.7, 1.4, 0.95, SAKURA)
    return finalize_bundle(b, mats)


def build_beacon_east(mats):
    b = make_bundle("Craft_Beacon_East", mats, "Bcn3", "cyan", merge_detail=True)
    body, det, glass, glow = b["body"], b["det"], b["glass"], b["glow"]
    # Chamfered dark-slate caisson base
    body.box((0, 0, -0.10), (7.2, 6.8, 2.15), SLATE_DK, bevel=0.38)
    # Canted high-tech Maritime VTS Radar Control Tower shaft
    body.box((0, 0, 5.2), (2.85, 3.05, 9.2), SLATE, rot=(0, -0.07, 0), bevel=0.08)
    # Cantilevered observation collar
    body.box((0.35, 0, 9.85), (5.4, 4.3, 1.05), IVORY, bevel=0.08)
    glow.box((0.35, 0, 9.95), (5.65, 4.55, 0.24), CYAN)
    # Panoramic dark-glass lantern room centered at Z = 11.565 m
    glass.box((0.25, 0, 11.565), (3.4, 2.9, 2.15), GLASS_TINT, bevel=0.05)
    glow.cyl((0.25, 0, 11.565), 1.0, 1.0, 1.38, CYAN, segs=10)
    body.box((0.25, 0, 12.88), (4.85, 3.85, 0.46), SLATE, bevel=0.06)
    # Rooftop dual radar scanner bars
    body.cyl((0.25, 0, 14.15), 0.16, 0.14, 2.25, IVORY, segs=8)
    body.box((0.25, 0, 15.15), (3.85, 0.34, 0.30), CORAL, bevel=0.03)
    det.box((0.25, 0, 14.45), (2.45, 0.24, 0.22), STEEL_LT)
    return finalize_bundle(b, mats)


# ===========================================================================
# 4. Four Ward Waterfront Homes (Lot 8, child Home_Growth_Tier scaled by growth)
# ===========================================================================

def _build_warehouse(b, cx, cy, z_base, floors):
    body, det, win = b["body"], b["det"], b["win"]
    h = floors * 2.15 + 1.0
    body.box((cx, cy, z_base + h * 0.5), (6.1, 7.6, h), BRICK, bevel=0.06)
    body.box((cx, cy, z_base + 0.48), (6.35, 7.85, 0.96), STONE_DK, bevel=0.04)
    for f in range(floors):
        wz = z_base + 1.45 + f * 2.15
        win.win_strip((cx, cy - 3.82, wz), (4.6, 0.08, 1.08), WIN_WARM)
        win.win_strip((cx + 3.06, cy, wz), (0.08, 5.8, 1.02), WIN_WARM)
        body.box((cx, cy, wz + 0.98), (6.35, 7.85, 0.22), IVORY, bevel=0.02)
    det.box((cx, cy - 4.35, z_base + 1.95), (5.2, 1.15, 0.22), SLATE, rot=(0.18, 0, 0))
    body.gable_prism((cx, cy, z_base + h), 7.85, 6.45, 1.55, BRICK_DK, axis="Y")
    body.box((cx - 1.8, cy + 2.1, z_base + h + 1.4), (0.95, 1.05, 2.6), BRICK, bevel=0.03)


def build_home_oldport(mats):
    b = make_bundle("Craft_Home_OldPort", mats, "Hom0", "warm", merge_detail=True)
    body, det, glow = b["body"], b["det"], b["glow"]
    _build_warehouse(b, -3.35, 2.1, 0.0, 2)
    _build_warehouse(b, 3.35, 2.1, 0.0, 2)

    # Corner brick-and-copper Harbor Clock Tower (facing south -Y)
    tx, ty = -2.95, -4.15
    body.box((tx, ty, 6.6), (3.55, 3.55, 13.2), BRICK, bevel=0.07)
    for sx in (-1.68, 1.68):
        det.box((tx + sx, ty - 1.68, 6.6), (0.42, 0.42, 13.2), IVORY)
    body.box((tx, ty, 13.35), (4.25, 4.25, 0.42), IVORY, bevel=0.04)
    for ang, dx, dy in [(0, 0, -1.84), (math.pi * 0.5, 1.84, 0)]:
        det.cyl((tx + dx, ty + dy, 11.4), 1.35, 1.35, 0.18, SLATE, segs=10, rot=(math.pi * 0.5, 0, ang))
        glow.cyl((tx + dx * 1.03, ty + dy * 1.03, 11.4), 1.10, 1.10, 0.14, GOLD, segs=10, rot=(math.pi * 0.5, 0, ang))
    body.ring_lathe((tx, ty), [(2.25, 13.56), (1.85, 14.35), (1.1, 15.25), (0.28, 15.95)], COPPER, segs=8, cap_top=True, cap_bot=True, smooth=False)
    body.cyl((tx, ty, 16.9), 0.10, 0.06, 2.1, BRASS, segs=6)
    finalize_bundle(b, mats)

    gt = make_empty("Home_Growth_Tier", parent=b["root"], location=(0.0, 0.0, 5.25))
    gb = VCMesh("Hom0_Growth_Body")
    gw = VCMesh("Hom0_Growth_Win")
    for wx in (-3.35, 3.35):
        gb.box((wx, 2.1, 2.0), (5.8, 7.2, 4.0), BRICK, bevel=0.06)
        gw.win_strip((wx, -1.52, 2.0), (4.3, 0.08, 1.8), WIN_WARM)
        gb.gable_prism((wx, 2.1, 4.0), 7.5, 6.2, 1.45, BRICK_DK, axis="Y")
    gb.finalize(gt, mats["solid"])
    gw.finalize(gt, mats["win"], with_vc=False)
    return b["root"]


def build_home_campus(mats):
    b = make_bundle("Craft_Home_Campus", mats, "Hom1", "warm", merge_detail=True)
    body, det, win = b["body"], b["det"], b["win"]
    # Copper-domed scholar rotunda residence
    body.cyl((-2.0, 1.9, 4.35), 4.1, 4.0, 8.7, IVORY, segs=14)
    for wz in (2.0, 4.2, 6.4):
        body.cyl((-2.0, 1.9, wz + 0.9), 4.22, 4.22, 0.24, CREAM_DK, segs=14)
        for k in range(6):
            a = k * (math.pi / 3.0)
            win.win_strip((-2.0 + math.cos(a) * 4.12, 1.9 + math.sin(a) * 4.12, wz), (1.28, 0.08, 1.12), WIN_WARM, rot=(0, 0, a + math.pi * 0.5))
    body.ring_lathe((-2.0, 1.9), [(4.15, 8.70), (3.85, 9.8), (2.95, 11.15), (1.65, 12.15), (0.35, 12.55)], COPPER, segs=14, cap_top=True, cap_bot=True)
    det.cyl((-2.0, 0.0, 11.2), 0.52, 0.45, 3.2, SLATE, segs=8, rot=(0.82, 0, 0))
    # Flanking faculty apartment wing with arched loggia
    body.box((4.1, 1.2, 3.2), (3.8, 7.6, 6.4), IVORY, bevel=0.06)
    win.win_strip((4.1, -2.62, 3.2), (2.8, 0.08, 4.2), WIN_WARM)
    body.box((4.1, 1.2, 6.55), (4.05, 7.85, 0.30), COPPER, bevel=0.03)
    # South promenade pergola strip
    for i in range(6):
        det.cyl((-5.2 + i * 2.0, -5.1, 1.05), 0.16, 0.16, 2.1, IVORY, segs=6)
    body.box((-0.2, -5.1, 2.18), (10.8, 1.25, 0.24), COPPER, bevel=0.02)
    finalize_bundle(b, mats)

    gt = make_empty("Home_Growth_Tier", parent=b["root"], location=(4.1, 1.2, 6.6))
    gb = VCMesh("Hom1_Growth_Body")
    gw = VCMesh("Hom1_Growth_Win")
    gb.box((0, 0, 2.1), (3.6, 7.2, 4.2), IVORY, bevel=0.05)
    gw.win_strip((0, -3.62, 2.1), (2.6, 0.08, 2.4), WIN_WARM)
    gb.box((0, 0, 4.35), (3.85, 7.45, 0.28), COPPER, bevel=0.03)
    gb.finalize(gt, mats["solid"])
    gw.finalize(gt, mats["win"], with_vc=False)
    return b["root"]


def build_home_south(mats):
    b = make_bundle("Craft_Home_South", mats, "Hom2", "warm", merge_detail=True)
    body, det, win = b["body"], b["det"], b["win"]
    # 5 stepped whitewashed Mediterranean/East-Asian garden terrace floors
    for j in range(5):
        w = 8.8 - j * 0.62
        d = 7.2 - j * 0.35
        zc = 1.1 + j * 2.15
        ox = -0.6 + 0.35 * math.sin(j * 1.4)
        oy = j * 0.38
        body.box((ox, oy, zc), (w, d, 2.02), IVORY, bevel=0.07)
        win.win_strip((ox, oy - d * 0.5 - 0.04, zc), (w * 0.78, 0.08, 1.05), WIN_WARM)
        body.box((ox, oy - d * 0.5 - 0.45, zc + 0.85), (w + 0.55, 1.15, 0.24), TERRA, bevel=0.03)
        for kx in (-w * 0.32, w * 0.32):
            add_foliage_cluster(det, ox + kx, oy - d * 0.5 - 0.62, zc + 1.18, 0.64, SAKURA if (j + int(kx)) % 2 else LEAF)
    finalize_bundle(b, mats)

    gt = make_empty("Home_Growth_Tier", parent=b["root"], location=(-0.5, 1.8, 10.7))
    gb = VCMesh("Hom2_Growth_Body")
    gb.box((0, 0, 1.45), (5.4, 4.4, 2.9), IVORY, bevel=0.06)
    gb.box((0, 0, 3.05), (5.9, 4.9, 0.28), TERRA, bevel=0.03)
    add_foliage_cluster(gb, 0, -2.0, 3.55, 0.85, LEAF_LT)
    gb.finalize(gt, mats["solid"])
    return b["root"]


def build_home_east(mats):
    b = make_bundle("Craft_Home_East", mats, "Hom3", "cyan", merge_detail=True)
    body, det, glass, win, glow = b["body"], b["det"], b["glass"], b["win"], b["glow"]
    # Twin chamfered futuristic marine habitat towers
    for sign, h in ((-1, 13.8), (1, 11.4)):
        cx = sign * 2.55
        body.box((cx, 1.0, h * 0.5), (3.85, 6.4, h), SLATE, bevel=0.26)
        for y_fl in range(int(h // 2.1)):
            fz = 1.6 + y_fl * 2.1
            body.box((cx, 1.0, fz), (4.05, 6.62, 0.20), IVORY, bevel=0.02)
            glow.win_strip((cx, -2.26, fz + 0.24), (2.75, 0.08, 0.16), CYAN)
            win.win_strip((cx, -2.22, fz + 0.92), (2.8, 0.08, 1.02), WIN_WARM)
        det.box((cx + sign * 1.92, 1.0, h * 0.5), (0.38, 6.6, h + 0.3), STEEL_LT, bevel=0.04)
    # Glazed skybridge conservatory joining twin towers
    glass.box((0.0, -0.4, 8.2), (1.85, 3.4, 2.2), GLASS_TINT)
    body.box((0.0, -0.4, 7.0), (2.2, 3.7, 0.28), IVORY, bevel=0.03)
    body.box((0.0, -0.4, 9.4), (2.2, 3.7, 0.28), IVORY, bevel=0.03)
    finalize_bundle(b, mats)

    gt = make_empty("Home_Growth_Tier", parent=b["root"], location=(2.55, 1.0, 11.4))
    gb = VCMesh("Hom3_Growth_Body")
    gg = VCMesh("Hom3_Growth_Glow")
    gb.box((0, 0, 2.1), (3.55, 6.0, 4.2), SLATE, bevel=0.22)
    gb.box((0, 0, 4.35), (3.85, 6.25, 0.28), IVORY, bevel=0.03)
    gg.cyl((0, 0, 5.2), 0.24, 0.24, 0.45, CYAN, segs=6)
    gb.finalize(gt, mats["solid"])
    gg.finalize(gt, mats["cyan"], with_vc=False)
    return b["root"]


# ===========================================================================
# 5. Hero Maritime Fleet & Offshore Wind Turbine (6 roots -> 25 total!)
# ===========================================================================

def build_cargo_ship(mats):
    root = make_empty("Craft_CargoShip")
    body = VCMesh("Ship_Body")
    det = body
    glass = VCMesh("Ship_Glass")
    win = VCMesh("Ship_Win_Glow")
    glow = VCMesh("Ship_Status_Glow")

    # Lofted V-bow hull (X: stern -9.7 .. bow +9.95 m, half-beam 2.8 m, waterline Z = -0.225 m)
    navy_st = [
        (-9.65, 2.15, 2.45), (-7.2, 2.75, 2.82), (0.0, 2.82, 2.84),
        (5.5, 2.65, 2.80), (7.9, 1.85, 2.25), (9.4, 0.72, 1.12), (9.98, 0.06, 0.14),
    ]
    boot_st = [
        (-9.4, 1.95, 2.18), (-7.0, 2.55, 2.74), (0.0, 2.65, 2.78),
        (5.3, 2.45, 2.62), (7.6, 1.65, 1.85), (9.1, 0.55, 0.76), (9.65, 0.05, 0.08),
    ]
    body.loft_hull_x(navy_st, 0.35, 1.72, NAVY)
    body.loft_hull_x(boot_st, -0.82, 0.36, CORAL)
    body.loft_hull_x(boot_st, 0.32, 0.44, IVORY, cap_ends=False)
    # Bulbous bow & rudder
    body.cyl((9.85, 0.0, -0.18), 0.52, 0.38, 1.25, CORAL, segs=12, rot=(0, math.pi * 0.5, 0))
    body.box((-9.85, 0.0, -0.22), (0.95, 0.18, 0.92), CORAL_DK, bevel=0.02)

    # Raised weather deck & forecastle bow
    body.box((-0.6, 0.0, 1.76), (14.8, 4.95, 0.24), IVORY, bevel=0.03)
    body.box((6.9, 0.0, 2.02), (3.6, 3.35, 0.62), IVORY, bevel=0.04)
    body.box((8.45, 0.0, 2.38), (1.15, 1.65, 0.72), SLATE, bevel=0.03)
    # Hawsepipes & deck bollards
    for side in (-1, 1):
        det.box((7.55, side * 2.15, 1.15), (0.62, 0.26, 0.62), SLATE_DK)
        for fx in (-4.4, 0.2, 4.4):
            det.cyl((fx, side * 2.86, 0.72), 0.30, 0.30, 0.22, SLATE_DK, segs=6, rot=(math.pi * 0.5, 0, 0))
        # Side deck safety railings
        det.box((-0.5, side * 2.40, 2.52), (14.5, 0.12, 0.14), IVORY)

    # CRITICAL gantry container alignment:
    # Live crane containers (waterfront.ts) land on port row Y = +1.1475 m (Three.js z = -0.255)
    # at Blender Z = 4.185 m (Three.js y = 0.93), width 2.682 m (+/-1.341 m):
    #   Gantry 0 centered at X = -2.34 m (spans [-3.681, -0.999])
    #   Gantry 1 centered at X = +3.60 m (spans [+2.259, +4.941])
    # Support base containers sit flush from deck top Z = 1.88 m to Z = 4.185 m (h = 2.305 m)!
    deck_specs = [
        # (cx, length, stbd_h, stbd_col, port_h, port_col, is_crane_pad)
        (-2.34, 2.48, 2.95, CORAL,    2.305, SLATE_MD, True),
        ( 0.45, 2.44, 2.25, MINT,     1.85,  CREAM_DK, False),
        ( 3.60, 2.48, 2.95, AMBER,    2.305, MINT,     True),
        ( 6.18, 2.18, 2.20, CREAM_DK, 1.78,  CORAL,    False),
    ]
    for cx, clen, stbd_h, stbd_col, port_h, port_col, _pad in deck_specs:
        body.box((cx, -1.1475, 1.88 + stbd_h * 0.5), (clen, 1.98, stbd_h), stbd_col, bevel=0.03)
        body.box((cx,  1.1475, 1.88 + port_h * 0.5), (clen, 1.98, port_h), port_col, bevel=0.03)

    # 4-tier white aft bridge superstructure (X ≈ -6.2 m)
    body.box((-6.2, 0.0, 3.35), (3.95, 4.35, 3.05), IVORY, bevel=0.06)
    body.box((-6.35, 0.0, 5.05), (3.25, 5.65, 1.15), IVORY, bevel=0.05)
    glass.box((-6.2, 0.0, 5.12), (3.32, 5.72, 0.62), GLASS_TINT)
    win.win_strip((-4.58, 0.0, 5.12), (0.08, 4.65, 0.50), WIN_WARM)
    body.box((-6.45, 0.0, 5.78), (3.55, 4.45, 0.28), IVORY, bevel=0.03)
    # Raked coral/cream funnel
    body.box((-7.15, 0.0, 6.82), (1.35, 2.0, 1.92), CORAL, bevel=0.05)
    body.box((-7.15, 0.0, 6.96), (1.42, 2.06, 0.36), IVORY)
    body.box((-7.15, 0.0, 7.88), (1.02, 1.45, 0.42), SLATE)
    # Twin orange lifeboats on side davits + nav lights
    for side in (-1, 1):
        det.cyl((-5.95, side * 2.55, 3.05), 0.34, 0.34, 1.88, 0xff7632, segs=8, rot=(0, math.pi * 0.5, 0))
        glow.box((-6.2, side * 2.90, 5.58), (0.34, 0.24, 0.32), MINT if side < 0 else RED_CROSS)
    # Signal mast & foremast
    det.cyl((-5.40, 0.0, 7.35), 0.14, 0.11, 3.0, SLATE, segs=6)
    det.box((-5.40, 0.0, 8.45), (0.18, 2.95, 0.20), IVORY)
    glow.sphere((-5.40, 0.0, 9.05), (0.20, 0.20, 0.20), GOLD, segs=6, rings=3)
    det.cyl((7.05, 0.0, 4.05), 0.11, 0.08, 3.45, IVORY, segs=6)
    glow.sphere((7.05, 0.0, 5.82), (0.18, 0.18, 0.18), GOLD, segs=5, rings=3)

    body.finalize(root, mats["solid"])
    glass.finalize(root, mats["glass"], with_vc=False)
    win.finalize(root, mats["win"], with_vc=False)
    glow.finalize(root, mats["warm"], with_vc=False)

    # Separate rotating radar scanner pivoted at exact Three.js (-1.20, 1.94, 0) -> Blender (-5.40, 0.0, 8.73)
    radar = VCMesh("ShipRadar")
    radar.box((0, 0, 0), (0.26, 2.08, 0.18), IVORY, bevel=0.02)
    radar.finalize(root, mats["solid"], bake_ao=False, location=(-5.40, 0.0, 8.73))
    return root


def build_ferry(mats):
    b = make_bundle("Craft_Ferry", mats, "Ferry", "warm")
    body, glass, win, glow = b["body"], b["glass"], b["win"], b["glow"]
    st = [(-3.8, 1.25, 1.48), (-1.5, 1.48, 1.52), (1.8, 1.42, 1.50), (3.3, 0.85, 1.05), (3.95, 0.08, 0.12)]
    body.loft_hull_x(st, 0.08, 0.82, NAVY)
    body.loft_hull_x(st, -0.34, 0.12, CORAL)
    body.box((-0.3, 0.0, 1.48), (5.5, 2.55, 1.45), IVORY, bevel=0.05)
    win.win_strip((-0.3, -1.30, 1.52), (4.6, 0.08, 0.62), WIN_WARM)
    win.win_strip((-0.3, 1.30, 1.52), (4.6, 0.08, 0.62), WIN_WARM)
    body.box((-0.6, 0.0, 2.68), (3.9, 2.15, 1.08), IVORY, bevel=0.05)
    glass.box((-0.6, 0.0, 2.75), (4.0, 2.24, 0.48), GLASS_TINT)
    body.box((-0.6, 0.0, 3.30), (4.2, 2.35, 0.24), MINT, bevel=0.03)
    # Keep funnel & mast inside body so low quality never hides them!
    body.cyl((-1.9, 0.0, 4.05), 0.36, 0.32, 1.35, CORAL, segs=8)
    body.cyl((-1.9, 0.0, 4.22), 0.38, 0.38, 0.20, IVORY, segs=8)
    body.cyl((0.8, 0.0, 4.05), 0.12, 0.09, 1.35, SLATE, segs=6)
    glow.sphere((0.8, 0.0, 4.78), (0.18, 0.18, 0.18), GOLD, segs=6, rings=3)
    return finalize_bundle(b, mats)


def build_sailboat(mats):
    b = make_bundle("Craft_Sailboat", mats, "Sail", "warm")
    body, glow, acc = b["body"], b["glow"], b["accent"]
    st = [(-2.4, 0.56, 0.72), (-1.0, 0.85, 0.92), (0.8, 0.82, 0.90), (2.1, 0.32, 0.45), (2.65, 0.05, 0.08)]
    body.loft_hull_x(st, 0.02, 0.76, IVORY)
    acc.loft_hull_x(st, -0.22, 0.06, CORAL)
    body.box((-0.35, 0.0, 0.92), (2.45, 1.25, 0.38), TIMBER_LT, bevel=0.03)
    # Keep mast & boom inside body so low quality never leaves floating sails!
    body.cyl((0.18, 0.0, 3.25), 0.09, 0.05, 5.1, SLATE, segs=6)
    body.cyl((-0.95, 0.0, 1.48), 0.05, 0.04, 2.3, SLATE, segs=6, rot=(0, math.pi * 0.5, 0))
    # 3D cambered billowing cream mainsail & jib + crisp colored sunbrella jib trim band!
    body.cambered_sail((0.08, 0.0, 1.52), (0.14, 0.0, 5.75), (-2.05, 0.0, 1.52), 0.42, 0xfffaf0, nx=4, nz=5)
    body.cambered_sail((0.28, 0.0, 1.38), (0.18, 0.0, 5.15), (2.42, 0.0, 1.05), 0.32, 0xfff4de, nx=3, nz=4)
    acc.cambered_sail((1.88, 0.02, 1.13), (0.18, 0.02, 5.15), (2.44, 0.02, 1.04), 0.31, CORAL, nx=1, nz=3)
    glow.sphere((0.18, 0.0, 5.88), (0.14, 0.14, 0.14), GOLD, segs=5, rings=3)
    return finalize_bundle(b, mats)


def build_skiff(mats):
    b = make_bundle("Craft_Skiff", mats, "Skiff", "warm")
    body = b["body"]
    st = [(-1.62, 0.48, 0.62), (-0.4, 0.66, 0.72), (0.9, 0.58, 0.68), (1.72, 0.06, 0.12)]
    body.loft_hull_x(st, -0.05, 0.58, TIMBER)
    body.box((-0.38, 0.0, 0.55), (1.55, 1.12, 0.18), IVORY, bevel=0.02)
    body.box((0.72, 0.0, 0.85), (0.78, 0.84, 0.66), CORAL, bevel=0.04)
    body.cyl((-0.95, 0.25, 0.68), 0.20, 0.20, 0.12, STONE, segs=6)
    return finalize_bundle(b, mats)


def build_turbine_tower(mats):
    b = make_bundle("Craft_TurbineTower", mats, "WTow", "warm")
    body, glow = b["body"], b["glow"]
    # Yellow offshore monopile + transition piece + service platform railing (in body so always visible!)
    body.cyl((0, 0, -1.8), 1.08, 1.08, 3.1, AMBER, segs=10)
    body.cyl((0, 0, 0.05), 1.38, 1.38, 0.18, SLATE, segs=10)
    for k in range(6):
        a = k * (math.pi / 3.0)
        body.cyl((math.cos(a) * 1.30, math.sin(a) * 1.30, 0.58), 0.05, 0.05, 0.96, AMBER, segs=5)
    body.cyl((0, 0, 1.06), 1.32, 1.32, 0.08, AMBER, segs=10, cap=False)
    # Tapered white tubular tower rising to hub Z = 15.12 m (Three.js y = 3.36)
    body.cyl((0, 0, 7.62), 0.58, 0.30, 14.9, IVORY, segs=10)
    # Streamlined nacelle extending forward toward -Y (Three.js +Z toward rotor hub at Y = -0.675!)
    body.box((0, 0.20, 15.12), (0.98, 2.05, 0.92), IVORY, bevel=0.14)
    glow.sphere((0, 0.95, 15.85), (0.18, 0.18, 0.18), CORAL, segs=5, rings=3)
    return finalize_bundle(b, mats)


def build_turbine_rotor(mats):
    root = make_empty("Craft_TurbineRotor")
    body = VCMesh("WRot_Body")
    # Bullet nose spinner centered at (0,0,0), pointing toward Blender -Y (Three.js +Z)
    body.ring_lathe((0, 0), [(0.56, 0.0), (0.58, 0.28), (0.46, 0.72), (0.18, 1.02)], CORAL, segs=10, cap_top=True, cap_bot=True)
    # Rotate spinner from +Z to -Y
    bmesh.ops.rotate(body.bm, verts=body.bm.verts[:], cent=(0, 0, 0), matrix=Euler((math.pi * 0.5, 0, 0), "XYZ").to_matrix())
    # 3 tapered twisted aerodynamic airfoil blades in Blender XZ plane (Three.js XY rotation plane)
    for i in range(3):
        ang = (i * 2.0 * math.pi) / 3.0
        sa, ca = math.sin(ang), math.cos(ang)
        body.box((-sa * 3.15, 0.0, ca * 3.15), (0.44, 0.20, 5.65), IVORY, rot=(0, -ang, 0.0), bevel=0.05)
        body.box((-sa * 5.95, 0.0, ca * 5.95), (0.28, 0.14, 0.95), CORAL, rot=(0, -ang, 0.0), bevel=0.02)
    body.finalize(root, mats["solid"])
    return root


# ===========================================================================
# Studio Contact Sheet (5x5 overview of all 25 sculpted assets)
# ===========================================================================

def render_sheet(roots):
    from PIL import Image, ImageDraw, ImageFont
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 400
    scene.render.resolution_y = 400
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("CraftStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.87, 0.90, 0.93, 1.0)
        bg.inputs["Strength"].default_value = 0.9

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
        add_sun("Key", (14, -18, 20), (0.82, 0.22, 0.56), 2.7, (1.0, 0.94, 0.84)),
        add_sun("Fill", (-14, -8, 10), (1.12, -0.2, -0.82), 1.05, (0.76, 0.88, 1.0)),
    ]
    cam_d = bpy.data.cameras.new("CraftCam")
    cam_d.lens = 42
    cam = bpy.data.objects.new("CraftCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def set_only(rname):
        for r in roots:
            vis = r.name == rname
            r.hide_render = not vis
            for ch in r.children_recursive:
                ch.hide_render = not vis

    shots = [
        ("Craft_University", (16, -19, 13.5), (0, 0, 4.2)),
        ("Craft_Hospital", (16, -19, 13.0), (0, 0, 4.2)),
        ("Craft_Workshop", (15, -18, 11.5), (0, 0, 2.5)),
        ("Craft_Factory", (16, -19, 12.5), (0, 0, 3.4)),
        ("Craft_Creative", (16, -19, 13.0), (0, 0, 4.2)),
        ("Craft_Institute", (16, -19, 12.5), (0, 0, 3.8)),
        ("Craft_Apartment", (16, -19, 13.5), (0, 0, 4.5)),
        ("Craft_Coop", (15, -18, 11.5), (0, 0, 2.8)),
        ("Craft_SupplyCoop", (15, -18, 11.5), (0, 0, 3.0)),
        ("Craft_Power_OldPort", (16, -19, 13.0), (0, 0, 3.8)),
        ("Craft_Power_Campus", (16, -19, 12.0), (0, 0, 3.4)),
        ("Craft_Power_South", (16, -19, 13.0), (0, 0, 3.8)),
        ("Craft_Beacon_Campus", (15, -18, 13.5), (0, 0, 6.2)),
        ("Craft_Beacon_South", (15, -18, 13.5), (0, 0, 6.2)),
        ("Craft_Beacon_East", (15, -18, 13.5), (0, 0, 6.2)),
        ("Craft_Home_OldPort", (18, -22, 16.0), (0, 0, 6.2)),
        ("Craft_Home_Campus", (18, -22, 15.5), (0, 0, 6.0)),
        ("Craft_Home_South", (18, -22, 16.0), (0, 0, 6.2)),
        ("Craft_Home_East", (18, -22, 16.5), (0, 0, 6.8)),
        ("Craft_CargoShip", (16, -19, 11.5), (0, 0, 2.6)),
        ("Craft_Ferry", (9, -11, 6.0), (0, 0, 1.8)),
        ("Craft_Sailboat", (7, -9, 6.0), (0, 0, 2.4)),
        ("Craft_Skiff", (5, -6, 3.5), (0, 0, 0.5)),
        ("Craft_TurbineTower", (16, -18, 14.0), (0, 0, 7.2)),
        ("Craft_TurbineRotor", (0, -14, 1.0), (0, 0, 0.0)),
    ]
    imgs = []
    for rname, loc, tgt in shots:
        set_only(rname)
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        fp = os.path.join(RENDER_DIR, rname + ".png")
        scene.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        imgs.append((fp, rname.replace("Craft_", "")))

    for r in roots:
        r.hide_render = False
        for ch in r.children_recursive:
            ch.hide_render = False
    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)

    cols, rows = 5, 5
    tile = 320
    pad = 12
    sheet = Image.new("RGB", (cols * (tile + pad) + pad, rows * (tile + 34 + pad) + 64 + pad), (242, 237, 229))
    draw = ImageDraw.Draw(sheet)
    fp_font = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
    try:
        f_t = ImageFont.truetype(fp_font, 28)
        f_s = ImageFont.truetype(fp_font, 17)
    except Exception:
        f_t = ImageFont.load_default()
        f_s = ImageFont.load_default()
    draw.text((pad, 16), "PortSim 1.8.0-x1.49 · harbor_craft.glb (25 Sculpted Blender 5.3 Assets, 0 Images + Baked AO + Meshopt)", fill=(28, 42, 54), font=f_t)
    for i, (fp, label) in enumerate(imgs):
        im = Image.open(fp).convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS)
        c, r = i % cols, i // cols
        x0 = pad + c * (tile + pad)
        y0 = 64 + pad + r * (tile + 34 + pad)
        sheet.paste(im, (x0, y0))
        draw.rectangle((x0, y0 + tile, x0 + tile, y0 + tile + 30), fill=(30, 46, 58))
        draw.text((x0 + 10, y0 + tile + 5), label, fill=(255, 245, 226), font=f_s)
    sheet.save(SHEET_PATH)
    print(f"Saved craft contact sheet: {SHEET_PATH}")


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
        export_all_vertex_colors=False,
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
        export_all_vertex_colors=False,
        export_meshopt_compression_enable=True,
    )
    opt_b = os.path.getsize(GLB_OUT_PATH)
    if os.path.exists(GLB_RAW_PATH):
        os.remove(GLB_RAW_PATH)
    print(f"CRAFT GLB RAW: {raw_b:,} B | MESHOPT: {opt_b:,} B ({opt_b / raw_b * 100:.1f}%)")
    with open(GLB_OUT_PATH, "rb") as f:
        data = f.read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20:20 + jlen].decode("utf-8"))
    nodes = [n.get("name", "") for n in js.get("nodes", [])]
    images = len(js.get("images", []))
    print("GLB_INSPECT:", json.dumps({"bytes": opt_b, "images": images, "rootCount": len(roots), "nodeCount": len(nodes)}, ensure_ascii=False))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = make_materials()
    roots = [
        build_university(mats),
        build_hospital(mats),
        build_workshop(mats),
        build_factory(mats),
        build_creative(mats),
        build_institute(mats),
        build_apartment(mats),
        build_coop(mats),
        build_supply_coop(mats),
        build_power_oldport(mats),
        build_power_campus(mats),
        build_power_south(mats),
        build_beacon_campus(mats),
        build_beacon_south(mats),
        build_beacon_east(mats),
        build_home_oldport(mats),
        build_home_campus(mats),
        build_home_south(mats),
        build_home_east(mats),
        build_cargo_ship(mats),
        build_ferry(mats),
        build_sailboat(mats),
        build_skiff(mats),
        build_turbine_tower(mats),
        build_turbine_rotor(mats),
    ]
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    export_glb(roots)
    if os.environ.get("SKIP_RENDERS") != "1":
        render_sheet(roots)


if __name__ == "__main__":
    main()
