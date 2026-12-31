"""
Blender 5.2 LTS headless sculptor for Wutai Haven (霧臺軟陶家園).
Generates 9 cohesive, low-poly, hand-molded polymer-clay GLB models with zero Banana API quota:
  public/assets/haven3d/{cherry_tree,mountain_tree,taro,quinoa,millet,lily,hearth,lantern,totem}.glb

Run:
  "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python scripts/haven_clay_models.py
"""
import math
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = Path(__file__).resolve().parents[1] / "public" / "assets" / "haven3d"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), 1.0)


def make_clay_mat(name, hex_color, roughness=0.82, emission_hex=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.28
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def link_obj(name, mesh, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def make_clay_blob(name, radius, mat, loc=(0, 0, 0), scale=(1, 1, 1), subdiv=2, amp=0.11, seed=1):
    """Organic hand-kneaded polymer-clay puff with gentle thumbprint lobes."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    lobes = [
        (Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))).normalized(),
         rng.uniform(0.65, 1.05))
        for _ in range(9)
    ]
    for v in bm.verts:
        d = v.co.normalized()
        bump = 0.0
        for axis, freq in lobes:
            dot = max(0.0, d.dot(axis))
            bump += (dot ** 3) * (amp * freq * 0.45)
        ripple = amp * 0.25 * math.sin(d.x * 5.0 + seed) * math.cos(d.y * 4.5 - d.z * 3.0)
        v.co *= (1.0 + bump + ripple)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, scale=scale)


def make_tapered_branch(name, points, radii, mat, segments=8, cap_ends=True):
    """Create a smooth organic tapered clay branch/stem/trunk along 3D spine points."""
    bm = bmesh.new()
    rings = []
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        p = Vector(pt)
        if idx == 0:
            tangent = (Vector(points[1]) - p).normalized()
        elif idx == len(points) - 1:
            tangent = (p - Vector(points[-2])).normalized()
        else:
            tangent = (Vector(points[idx + 1]) - Vector(points[idx - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side_a = tangent.cross(up).normalized()
        side_b = tangent.cross(side_a).normalized()
        ring = []
        for s in range(segments):
            ang = (s / segments) * math.tau
            offset = (side_a * math.cos(ang) + side_b * math.sin(ang)) * rad
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat)


def make_rounded_slab(name, w, d, h, bevel, mat, loc=(0, 0, 0), rot=(0, 0, 0), jitter_seed=None):
    """Chunky hand-pressed clay stone / brick with rounded edges and subtle organic irregularity."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges) + list(bm.verts),
        offset=bevel,
        segments=2,
        affect='EDGES',
        clamp_overlap=True,
    )
    if jitter_seed is not None:
        rng = random.Random(jitter_seed)
        for v in bm.verts:
            v.co.x += rng.uniform(-0.008, 0.008)
            v.co.y += rng.uniform(-0.008, 0.008)
            v.co.z += rng.uniform(-0.005, 0.005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot)


def export_all_to_glb(filename):
    bpy.ops.object.select_all(action='SELECT')
    out_path = str(OUT_DIR / filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    kb = (OUT_DIR / filename).stat().st_size / 1024.0
    print(f"  Exported {filename} ({kb:.1f} KB)")


# ─────────────────────────────────────────────────────────────────────────────
# 1. CHERRY BLOSSOM TREE (Wutai Sakura — forked trunk + kneaded pink puffs!)
# ─────────────────────────────────────────────────────────────────────────────
def build_cherry_tree():
    clear_scene()
    m_trunk = make_clay_mat("ClayTrunk", "#7D5236", 0.84)
    m_p1 = make_clay_mat("SakuraMain", "#F6B4C6", 0.80)
    m_p2 = make_clay_mat("SakuraLight", "#FCD6E0", 0.78)
    m_p3 = make_clay_mat("SakuraDeep", "#E996AE", 0.82)

    # Organic curved main trunk + 3 root flares
    make_tapered_branch(
        "Trunk",
        [(0, 0, -0.02), (0.02, -0.01, 0.22), (0.04, 0.02, 0.48), (0.01, 0.01, 0.76)],
        [0.18, 0.125, 0.105, 0.08],
        m_trunk,
        segments=10,
    )
    for i in range(4):
        a = i * math.tau / 4 + 0.35
        make_tapered_branch(
            f"Root_{i}",
            [(math.cos(a) * 0.09, math.sin(a) * 0.09, 0.09), (math.cos(a) * 0.21, math.sin(a) * 0.21, -0.01)],
            [0.07, 0.035],
            m_trunk,
            segments=7,
        )
    # 3 visible curved clay branches cradling the sakura clouds
    branches = [
        [(0.03, 0.01, 0.52), (0.18, 0.09, 0.70), (0.28, 0.14, 0.86)],
        [(0.02, 0.01, 0.55), (-0.16, 0.12, 0.72), (-0.26, 0.18, 0.88)],
        [(0.01, 0.00, 0.50), (-0.04, -0.18, 0.70), (-0.08, -0.27, 0.85)],
    ]
    for idx, pts in enumerate(branches):
        make_tapered_branch(f"Branch_{idx}", pts, [0.068, 0.05, 0.032], m_trunk, segments=8)

    # Hand-kneaded scalloped pink blossom clouds (dimpled clay puffs!)
    puffs = [
        ((0.0, 0.0, 1.12), 0.36, (1.08, 1.05, 0.92), m_p1, 11),
        ((0.30, 0.14, 0.92), 0.29, (1.05, 0.98, 0.90), m_p2, 12),
        ((-0.29, 0.16, 0.94), 0.28, (1.02, 1.04, 0.88), m_p1, 13),
        ((-0.05, -0.30, 0.91), 0.29, (1.06, 0.96, 0.90), m_p3, 14),
        ((0.20, -0.20, 1.00), 0.25, (1.0, 1.0, 0.92), m_p2, 15),
        ((-0.20, -0.14, 1.06), 0.25, (1.02, 0.98, 0.90), m_p1, 16),
        ((0.06, 0.24, 1.04), 0.26, (1.04, 1.0, 0.88), m_p2, 17),
        ((0.02, 0.02, 1.32), 0.24, (1.05, 1.05, 0.84), m_p2, 18),
    ]
    for idx, (loc, rad, sc, mat, sd) in enumerate(puffs):
        make_clay_blob(f"Blossom_{idx}", rad, mat, loc=loc, scale=sc, subdiv=2, amp=0.14, seed=sd)

    export_all_to_glb("cherry_tree.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 2. MOUNTAIN EVERGREEN TREE (Layered scalloped round-lobe olive clay tiers!)
# ─────────────────────────────────────────────────────────────────────────────
def build_mountain_tree():
    clear_scene()
    m_trunk = make_clay_mat("ClayTrunk", "#795035", 0.84)
    m_g1 = make_clay_mat("TreeDeep", "#688E40", 0.84)
    m_g2 = make_clay_mat("TreeMid", "#7EA84D", 0.82)
    m_g3 = make_clay_mat("TreeLight", "#98C062", 0.80)

    make_tapered_branch(
        "Trunk",
        [(0, 0, -0.02), (0.01, 0, 0.25), (0, 0, 0.52)],
        [0.17, 0.12, 0.09],
        m_trunk,
        segments=10,
    )
    for i in range(4):
        a = i * math.tau / 4 + 0.15
        make_tapered_branch(
            f"Root_{i}",
            [(math.cos(a) * 0.08, math.sin(a) * 0.08, 0.08), (math.cos(a) * 0.20, math.sin(a) * 0.20, -0.01)],
            [0.065, 0.03],
            m_trunk,
            segments=7,
        )

    # 3 lush scalloped tiers of rounded clay foliage lobes (Concept A1 silhouette!)
    tiers = [
        (0.56, 0.34, 6, 0.23, m_g1, 21),
        (0.90, 0.25, 5, 0.21, m_g2, 31),
        (1.18, 0.13, 4, 0.17, m_g3, 41),
    ]
    for t_idx, (z, ring_r, count, puff_r, mat, sd_base) in enumerate(tiers):
        # Central core puff
        make_clay_blob(f"TierCore_{t_idx}", puff_r * 1.15, mat, loc=(0, 0, z + 0.06), scale=(1.05, 1.05, 0.9), subdiv=2, amp=0.10, seed=sd_base)
        for k in range(count):
            ang = (k / count) * math.tau + t_idx * 0.55
            px = math.cos(ang) * ring_r
            py = math.sin(ang) * ring_r
            make_clay_blob(
                f"TierLobe_{t_idx}_{k}",
                puff_r,
                mat,
                loc=(px, py, z),
                scale=(1.05, 1.05, 0.85),
                subdiv=2,
                amp=0.12,
                seed=sd_base + k + 1,
            )
    # Cute plump top bud
    make_clay_blob("TopBud", 0.18, m_g3, loc=(0, 0, 1.38), scale=(0.95, 0.95, 1.12), subdiv=2, amp=0.10, seed=55)

    export_all_to_glb("mountain_tree.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 3. WATER TARO (Sculpted 3D heart-shaped cupped leaves with notched lobes!)
# ─────────────────────────────────────────────────────────────────────────────
def make_heart_taro_leaf(name, mat_leaf, mat_vein, scale=1.0):
    """Build a thick sculpted 3D heart-shaped clay taro leaf centered at stem attachment."""
    bm = bmesh.new()
    # Parametric heart contour in XY plane
    n_pts = 18
    ring_top = []
    ring_bot = []
    thick = 0.022 * scale
    for i in range(n_pts):
        t = (i / n_pts) * math.tau
        # Plump botanical heart curve (pointed tip at +Y, notched basal lobes at -Y)
        hx = 0.155 * (math.sin(t) ** 3) * scale
        hy = (0.135 * math.cos(t) - 0.052 * math.cos(2 * t) - 0.022 * math.cos(3 * t) - 0.008 * math.cos(4 * t)) * scale
        # Cup leaf gently upward along X and droop slightly toward tip
        cup_z = (abs(hx) * 0.28) - max(0.0, hy) * 0.10
        ring_top.append(bm.verts.new((hx, hy, cup_z + thick)))
        ring_bot.append(bm.verts.new((hx, hy, cup_z - thick)))

    center_top = bm.verts.new((0, 0.01 * scale, -0.008 * scale + thick))
    center_bot = bm.verts.new((0, 0.01 * scale, -0.008 * scale - thick))

    for i in range(n_pts):
        ni = (i + 1) % n_pts
        bm.faces.new((center_top, ring_top[i], ring_top[ni]))
        bm.faces.new((center_bot, ring_bot[ni], ring_bot[i]))
        bm.faces.new((ring_top[i], ring_bot[i], ring_bot[ni], ring_top[ni]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    leaf_obj = link_obj(name, mesh, mat_leaf)

    # Raised pale-green center clay midrib ridge for extra tactile detail
    vein = make_tapered_branch(
        f"{name}_Vein",
        [(0, -0.02 * scale, 0.018 * scale), (0, 0.08 * scale, 0.014 * scale), (0, 0.15 * scale, 0.004 * scale)],
        [0.014 * scale, 0.010 * scale, 0.004 * scale],
        mat_vein,
        segments=5,
    )
    return leaf_obj, vein


def build_taro():
    clear_scene()
    m_leaf = make_clay_mat("TaroLeaf", "#3E8848", 0.68)
    m_leaf2 = make_clay_mat("TaroLeafBright", "#4FA056", 0.68)
    m_stem = make_clay_mat("TaroStem", "#6FB15C", 0.74)

    configs = [
        (0.0, 0.44, 0.18, 1.15, m_leaf),
        (1.25, 0.36, 0.22, 1.02, m_leaf2),
        (2.45, 0.40, 0.20, 1.08, m_leaf),
        (3.75, 0.32, 0.23, 0.96, m_leaf2),
        (5.05, 0.38, 0.19, 1.04, m_leaf),
    ]
    for idx, (ang, h, rad, sc, mat) in enumerate(configs):
        dx, dy = math.cos(ang), math.sin(ang)
        make_tapered_branch(
            f"Stem_{idx}",
            [(dx * 0.03, dy * 0.03, -0.01), (dx * rad * 0.55, dy * rad * 0.55, h * 0.58), (dx * rad, dy * rad, h)],
            [0.036, 0.026, 0.018],
            m_stem,
            segments=7,
        )
        leaf, vein = make_heart_taro_leaf(f"Leaf_{idx}", mat, m_stem, scale=sc)
        rot = Euler((0.32, 0.0, ang - math.pi * 0.5), 'XYZ')
        for part in (leaf, vein):
            part.location = (dx * rad, dy * rad, h + 0.01)
            part.rotation_euler = rot

    export_all_to_glb("taro.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 4. FORMOSAN RED QUINOA (Lush stacked clay berry plumes in crimson/orange/gold)
# ─────────────────────────────────────────────────────────────────────────────
def build_quinoa():
    clear_scene()
    m_stem = make_clay_mat("QuinoaStem", "#6D9C48", 0.78)
    m_red = make_clay_mat("QuinoaRed", "#D63F34", 0.74)
    m_org = make_clay_mat("QuinoaOrange", "#EA7832", 0.74)
    m_gld = make_clay_mat("QuinoaGold", "#F2BD3E", 0.74)
    m_leaf = make_clay_mat("QuinoaLeaf", "#5B8E42", 0.78)
    mats = [m_red, m_org, m_red, m_gld, m_red]

    stalks = [
        (0.0, 0.0, 0.58, 0.0, 0.0),
        (0.15, 0.10, 0.48, 0.16, 0.55),
        (-0.14, 0.12, 0.50, 0.18, 2.35),
        (-0.13, -0.13, 0.46, 0.18, 3.85),
        (0.14, -0.11, 0.47, 0.16, 5.45),
    ]
    for s_idx, (bx, by, h, lean, ang) in enumerate(stalks):
        dx, dy = math.cos(ang) * lean, math.sin(ang) * lean
        make_tapered_branch(
            f"Stalk_{s_idx}",
            [(bx * 0.4, by * 0.4, -0.01), (bx + dx * 0.4, by + dy * 0.4, h * 0.5), (bx + dx, by + dy, h)],
            [0.028, 0.020, 0.012],
            m_stem,
            segments=6,
        )
        # Small clay leaves halfway up stalk
        for lf in range(2):
            la = ang + (lf * 2.6) + 0.8
            make_clay_blob(
                f"QLeaf_{s_idx}_{lf}",
                0.06,
                m_leaf,
                loc=(bx + math.cos(la) * 0.06, by + math.sin(la) * 0.06, h * 0.34),
                scale=(1.4, 0.65, 0.35),
                subdiv=1,
                amp=0.06,
                seed=100 + s_idx * 4 + lf,
            )

        # Plump conical cluster of clay quinoa berries!
        mat_p = mats[s_idx % len(mats)]
        for ring in range(6):
            t = ring / 5.0
            rz = h * 0.50 + t * (h * 0.55)
            ring_rad = (1.0 - t * 0.72) * 0.062
            count = 5 if ring < 3 else (3 if ring < 5 else 1)
            for k in range(count):
                ka = (k / max(1, count)) * math.tau + ring * 0.7
                px = bx + dx * (0.45 + t * 0.65) + math.cos(ka) * ring_rad
                py = by + dy * (0.45 + t * 0.65) + math.sin(ka) * ring_rad
                b_rad = 0.044 * (1.0 - t * 0.25)
                b_mat = m_gld if (ring == 5 and s_idx % 2 == 0) else mat_p
                make_clay_blob(
                    f"Berry_{s_idx}_{ring}_{k}",
                    b_rad,
                    b_mat,
                    loc=(px, py, rz),
                    subdiv=1,
                    amp=0.08,
                    seed=200 + s_idx * 30 + ring * 5 + k,
                )

    export_all_to_glb("quinoa.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 5. GOLDEN FOXTAIL MILLET (Arched green blades + heavy drooping golden heads!)
# ─────────────────────────────────────────────────────────────────────────────
def build_millet():
    clear_scene()
    m_blade = make_clay_mat("MilletBlade", "#6EA04B", 0.78)
    m_gold = make_clay_mat("MilletGold", "#EEBA3F", 0.76)
    m_gold2 = make_clay_mat("MilletGoldWarm", "#E0A42E", 0.78)

    # 6 curving green grass blades around base
    for i in range(6):
        a = (i / 6.0) * math.tau + 0.2
        dx, dy = math.cos(a), math.sin(a)
        make_tapered_branch(
            f"Blade_{i}",
            [(dx * 0.04, dy * 0.04, -0.01), (dx * 0.14, dy * 0.14, 0.18), (dx * 0.26, dy * 0.26, 0.26)],
            [0.028, 0.022, 0.006],
            m_blade,
            segments=5,
        )

    # 5 heavy curving golden foxtail grain heads!
    for i in range(5):
        a = (i / 5.0) * math.tau + 0.45
        dx, dy = math.cos(a), math.sin(a)
        h = 0.42 + (i % 2) * 0.08
        # Curved stem
        make_tapered_branch(
            f"MStalk_{i}",
            [(dx * 0.04, dy * 0.04, -0.01), (dx * 0.10, dy * 0.10, h * 0.65), (dx * 0.18, dy * 0.18, h)],
            [0.022, 0.016, 0.012],
            m_blade,
            segments=6,
        )
        # Drooping segmented foxtail grain ear (6 overlapping golden clay lobes)
        for seg in range(6):
            t = seg / 5.0
            gx = dx * (0.18 + t * 0.17)
            gy = dy * (0.18 + t * 0.17)
            gz = h + math.sin(t * math.pi) * 0.03 - (t * t) * 0.14
            rad = 0.048 * (1.0 - abs(t - 0.35) * 0.55)
            make_clay_blob(
                f"Grain_{i}_{seg}",
                rad,
                m_gold if seg % 2 == 0 else m_gold2,
                loc=(gx, gy, gz),
                scale=(1.15, 1.15, 0.95),
                subdiv=1,
                amp=0.14,
                seed=300 + i * 10 + seg,
            )

    export_all_to_glb("millet.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 6. FORMOSAN WILD LILY (Sculpted 6-petal trumpet white clay lilies + gold stamens)
# ─────────────────────────────────────────────────────────────────────────────
def build_lily():
    clear_scene()
    m_leaf = make_clay_mat("LilyLeaf", "#498C47", 0.75)
    m_white = make_clay_mat("LilyWhite", "#FCFBF7", 0.70)
    m_gold = make_clay_mat("LilyStamen", "#F2B632", 0.68)

    for i in range(6):
        a = (i / 6.0) * math.tau
        dx, dy = math.cos(a), math.sin(a)
        make_tapered_branch(
            f"LLeaf_{i}",
            [(dx * 0.03, dy * 0.03, 0.0), (dx * 0.15, dy * 0.15, 0.11), (dx * 0.27, dy * 0.27, 0.08)],
            [0.034, 0.028, 0.006],
            m_leaf,
            segments=5,
        )

    blooms = [
        ((0.0, 0.0, 0.34), (0.18, 0.0, 0.3), 1.05),
        ((0.16, 0.10, 0.24), (0.35, 0.15, 1.6), 0.90),
        ((-0.15, 0.08, 0.26), (0.32, -0.20, 3.8), 0.92),
    ]
    for b_idx, (pos, rot_e, sc) in enumerate(blooms):
        px, py, pz = pos
        make_tapered_branch(
            f"LStem_{b_idx}",
            [(px * 0.3, py * 0.3, -0.01), (px * 0.7, py * 0.7, pz * 0.55), (px, py, pz - 0.03)],
            [0.022, 0.016, 0.013],
            m_leaf,
            segments=6,
        )
        rot_m = Euler(rot_e, 'XYZ').to_matrix()
        # 6 sculpted clay petals fanning out into a graceful lily trumpet!
        for p in range(6):
            pa = (p / 6.0) * math.tau
            local_pts = [
                Vector((0, 0, 0)),
                Vector((math.cos(pa) * 0.06 * sc, math.sin(pa) * 0.06 * sc, 0.05 * sc)),
                Vector((math.cos(pa) * 0.13 * sc, math.sin(pa) * 0.13 * sc, 0.075 * sc)),
            ]
            world_pts = [Vector(pos) + (rot_m @ lp) for lp in local_pts]
            make_tapered_branch(
                f"Petal_{b_idx}_{p}",
                world_pts,
                [0.024 * sc, 0.036 * sc, 0.012 * sc],
                m_white,
                segments=6,
            )
        # Warm golden stamen cluster at center
        center_pos = Vector(pos) + (rot_m @ Vector((0, 0, 0.055 * sc)))
        make_clay_blob(f"Stamen_{b_idx}", 0.034 * sc, m_gold, loc=tuple(center_pos), subdiv=1, amp=0.08, seed=400 + b_idx)

    export_all_to_glb("lily.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 7. RUKAI SLATE FIRE PIT / HEARTH (2 courses hand-pressed stones + logs + flames)
# ─────────────────────────────────────────────────────────────────────────────
def build_hearth():
    clear_scene()
    m_s1 = make_clay_mat("SlateA", "#687684", 0.84)
    m_s2 = make_clay_mat("SlateB", "#566370", 0.85)
    m_s3 = make_clay_mat("SlateC", "#768492", 0.83)
    m_char = make_clay_mat("Charcoal", "#322D2B", 0.90)
    m_log = make_clay_mat("Firewood", "#75482A", 0.84)
    m_f1 = make_clay_mat("EmissiveFireOuter", "#FF7B24", 0.45, "#FF6514", 2.2)
    m_f2 = make_clay_mat("EmissiveFireInner", "#FFD55C", 0.40, "#FFBC3B", 2.6)
    s_mats = [m_s1, m_s2, m_s3]

    # Charcoal base bed
    make_clay_blob("CharcoalBed", 0.24, m_char, loc=(0, 0, 0.06), scale=(1.05, 1.05, 0.35), subdiv=2, amp=0.08, seed=501)

    # 2 staggered circular courses of hand-molded slate slabs!
    for course in range(2):
        n = 9
        z = 0.075 + course * 0.115
        for i in range(n):
            ang = (i / n) * math.tau + course * (math.pi / n)
            rad = 0.285
            make_rounded_slab(
                f"HStone_{course}_{i}",
                0.18,
                0.13,
                0.105,
                0.032,
                s_mats[(i + course) % 3],
                loc=(math.cos(ang) * rad, math.sin(ang) * rad, z),
                rot=(0.03 * ((i % 3) - 1), 0.02, ang + math.pi * 0.5),
                jitter_seed=510 + course * 20 + i,
            )

    # Crossed clay firewood logs
    for idx, ang in enumerate([0.3, 1.4, 2.5]):
        dx, dy = math.cos(ang) * 0.16, math.sin(ang) * 0.16
        make_tapered_branch(
            f"Log_{idx}",
            [(-dx, -dy, 0.09), (dx, dy, 0.16)],
            [0.042, 0.036],
            m_log,
            segments=7,
        )

    # Sculpted curved clay flame tongues (glowing!)
    flames = [
        ((0.0, 0.0, 0.14), (0.02, 0.01, 0.38), 0.085, m_f1),
        ((0.06, -0.04, 0.13), (0.09, -0.06, 0.31), 0.060, m_f1),
        ((-0.05, 0.05, 0.13), (-0.07, 0.07, 0.30), 0.058, m_f2),
        ((0.01, 0.02, 0.15), (0.01, 0.02, 0.31), 0.052, m_f2),
    ]
    for idx, (p0, p1, rad, mat) in enumerate(flames):
        mid = ((p0[0] + p1[0]) * 0.5 + 0.015, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.52)
        make_tapered_branch(f"Flame_{idx}", [p0, mid, p1], [rad, rad * 0.72, 0.008], mat, segments=7)

    export_all_to_glb("hearth.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 8. RUKAI SLATE GARDEN LANTERN (Stacked slate plinth + 4-post glowing firebox + curved cap!)
# ─────────────────────────────────────────────────────────────────────────────
def build_lantern():
    clear_scene()
    m_s1 = make_clay_mat("LanternSlateA", "#687684", 0.84)
    m_s2 = make_clay_mat("LanternSlateB", "#566370", 0.85)
    m_s3 = make_clay_mat("LanternSlateC", "#798795", 0.82)
    m_glow = make_clay_mat("EmissiveLantern", "#FFE28A", 0.40, "#FFBC42", 2.4)

    # Stepped stacked clay-slate base
    make_rounded_slab("Base1", 0.40, 0.40, 0.10, 0.032, m_s2, loc=(0, 0, 0.05), jitter_seed=601)
    make_rounded_slab("Base2", 0.31, 0.31, 0.09, 0.028, m_s1, loc=(0, 0, 0.135), rot=(0, 0, 0.05), jitter_seed=602)
    # Tapered stone pedestal shaft
    make_rounded_slab("Shaft1", 0.21, 0.21, 0.14, 0.028, m_s3, loc=(0, 0, 0.24), jitter_seed=603)
    make_rounded_slab("Shaft2", 0.20, 0.20, 0.14, 0.028, m_s1, loc=(0, 0, 0.36), rot=(0, 0, -0.04), jitter_seed=604)
    # Lantern shelf
    make_rounded_slab("Shelf", 0.34, 0.34, 0.075, 0.025, m_s2, loc=(0, 0, 0.46), jitter_seed=605)

    # Glowing inner amber firebox core + 4 chunky corner slate posts!
    make_rounded_slab("GlowCore", 0.20, 0.20, 0.22, 0.025, m_glow, loc=(0, 0, 0.60))
    for sx in (-1, 1):
        for sy in (-1, 1):
            make_rounded_slab(
                f"LPost_{sx}_{sy}",
                0.065,
                0.065,
                0.24,
                0.018,
                m_s2,
                loc=(sx * 0.115, sy * 0.115, 0.60),
                jitter_seed=610 + sx * 3 + sy,
            )

    # Overhanging stepped pagoda-style slate cap + cute round clay finial
    make_rounded_slab("Cap1", 0.46, 0.46, 0.085, 0.032, m_s1, loc=(0, 0, 0.75), jitter_seed=620)
    make_rounded_slab("Cap2", 0.32, 0.32, 0.075, 0.028, m_s3, loc=(0, 0, 0.82), jitter_seed=621)
    make_clay_blob("Finial", 0.075, m_s2, loc=(0, 0, 0.90), scale=(1.0, 1.0, 0.85), subdiv=2, amp=0.06, seed=622)

    export_all_to_glb("lantern.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 9. RUKAI TERRACOTTA POT ON CARVED WOOD STUMP (with ochre band + tiny white lily!)
# ─────────────────────────────────────────────────────────────────────────────
def build_totem():
    clear_scene()
    m_stump = make_clay_mat("StumpWood", "#875938", 0.85)
    m_stump_top = make_clay_mat("StumpTop", "#B88A5E", 0.82)
    m_pot = make_clay_mat("Terracotta", "#C96A46", 0.76)
    m_band = make_clay_mat("OchreBand", "#E9C07A", 0.78)
    m_white = make_clay_mat("MiniLilyWhite", "#FCFBF7", 0.72)
    m_gold = make_clay_mat("MiniLilyGold", "#F2B632", 0.70)

    # Chunky hand-sculpted wood stump pedestal with root flares
    make_tapered_branch(
        "StumpBody",
        [(0, 0, -0.02), (0, 0, 0.16), (0, 0, 0.36)],
        [0.24, 0.195, 0.21],
        m_stump,
        segments=12,
    )
    for i in range(5):
        a = (i / 5.0) * math.tau + 0.2
        make_tapered_branch(
            f"SRoot_{i}",
            [(math.cos(a) * 0.16, math.sin(a) * 0.16, 0.10), (math.cos(a) * 0.26, math.sin(a) * 0.26, -0.01)],
            [0.065, 0.032],
            m_stump,
            segments=6,
        )
    make_clay_blob("StumpCap", 0.19, m_stump_top, loc=(0, 0, 0.365), scale=(1.0, 1.0, 0.18), subdiv=2, amp=0.05, seed=701)

    # Plump hand-thrown Rukai terracotta clay pot (lathed profile!)
    pot_profile = [
        (0.0, 0.37, 0.11),
        (0.0, 0.44, 0.19),
        (0.0, 0.54, 0.22),
        (0.0, 0.64, 0.18),
        (0.0, 0.71, 0.12),
        (0.0, 0.76, 0.155),
        (0.0, 0.78, 0.13),
    ]
    make_tapered_branch(
        "TerracottaPot",
        [(0, 0, z) for _, z, _ in pot_profile],
        [r for _, _, r in pot_profile],
        m_pot,
        segments=16,
    )
    # Decorative raised ochre clay dots/diamonds around pot belly
    for i in range(10):
        a = (i / 10.0) * math.tau
        make_clay_blob(
            f"Motif_{i}",
            0.034,
            m_band,
            loc=(math.cos(a) * 0.215, math.sin(a) * 0.215, 0.55),
            scale=(0.8, 0.8, 1.2),
            subdiv=1,
            amp=0.05,
            seed=710 + i,
        )

    # Cute miniature white wild lily tucked at the stump corner!
    lx, ly, lz = 0.15, 0.12, 0.40
    for p in range(5):
        pa = (p / 5.0) * math.tau
        make_clay_blob(
            f"MiniPetal_{p}",
            0.032,
            m_white,
            loc=(lx + math.cos(pa) * 0.035, ly + math.sin(pa) * 0.035, lz),
            scale=(1.2, 0.8, 0.55),
            subdiv=1,
            amp=0.05,
            seed=730 + p,
        )
    make_clay_blob("MiniCenter", 0.022, m_gold, loc=(lx, ly, lz + 0.015), subdiv=1, amp=0.04, seed=739)

    export_all_to_glb("totem.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 10. RUKAI TRADITIONAL WEDDING SWING (4 tall lashed poles + rattan seat!)
# ─────────────────────────────────────────────────────────────────────────────
def build_swing():
    clear_scene()
    m_bamboo = make_clay_mat("SwingPole", "#A8844C", 0.80)
    m_rope = make_clay_mat("SwingRope", "#6E4B2E", 0.88)
    m_seat = make_clay_mat("SwingSeat", "#C8955A", 0.82)
    m_lily = make_clay_mat("SwingLily", "#FCFBF7", 0.72)

    # Four tall slightly curved wooden/bamboo A-frame legs meeting at apex (z=1.55)
    legs = [
        ((-0.34, -0.32, -0.02), (-0.18, -0.16, 0.78), (0.0, 0.0, 1.56)),
        ((0.34, -0.32, -0.02), (0.18, -0.16, 0.78), (0.0, 0.0, 1.56)),
        ((-0.34, 0.32, -0.02), (-0.18, 0.16, 0.78), (0.0, 0.0, 1.56)),
        ((0.34, 0.32, -0.02), (0.18, 0.16, 0.78), (0.0, 0.0, 1.56)),
    ]
    for idx, pts in enumerate(legs):
        make_tapered_branch(f"Pole_{idx}", pts, [0.052, 0.044, 0.036], m_bamboo, segments=8)

    # Lashed vine knot at top apex + festive white lily ornament
    make_clay_blob("ApexKnot", 0.095, m_rope, loc=(0, 0, 1.48), scale=(1.1, 1.1, 0.85), subdiv=2, amp=0.10, seed=801)
    make_clay_blob("ApexLily", 0.065, m_lily, loc=(0, 0.09, 1.50), scale=(1.1, 0.7, 1.1), subdiv=1, amp=0.08, seed=802)

    # Twin hanging rattan ropes + woven clay seat pad
    for side in (-1, 1):
        make_tapered_branch(
            f"Rope_{side}",
            [(side * 0.05, 0, 1.44), (side * 0.11, 0.02, 0.90), (side * 0.14, 0.04, 0.38)],
            [0.016, 0.015, 0.015],
            m_rope,
            segments=6,
        )
    make_rounded_slab("SwingSeat", 0.34, 0.18, 0.055, 0.02, m_seat, loc=(0, 0.04, 0.36), jitter_seed=805)

    export_all_to_glb("swing.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 11. RUKAI STILT MILLET GRANARY (4 stilt posts + rat-guard discs + slate roof!)
# ─────────────────────────────────────────────────────────────────────────────
def build_granary():
    clear_scene()
    m_wood = make_clay_mat("GranaryWood", "#8D5B34", 0.84)
    m_wood_l = make_clay_mat("GranaryLight", "#B58152", 0.82)
    m_slate1 = make_clay_mat("GranarySlate1", "#63717F", 0.84)
    m_slate2 = make_clay_mat("GranarySlate2", "#768492", 0.83)
    m_door = make_clay_mat("GranaryDoor", "#5C3920", 0.86)

    # 4 sturdy stilt posts with iconic circular wooden rat-guard discs (防鼠板!)
    for ix, sx in enumerate((-0.24, 0.24)):
        for iy, sy in enumerate((-0.22, 0.22)):
            make_tapered_branch(
                f"Stilt_{ix}_{iy}",
                [(sx, sy, -0.02), (sx, sy, 0.36)],
                [0.048, 0.044],
                m_wood,
                segments=8,
            )
            make_clay_blob(
                f"RatGuard_{ix}_{iy}",
                0.095,
                m_wood_l,
                loc=(sx, sy, 0.24),
                scale=(1.0, 1.0, 0.26),
                subdiv=2,
                amp=0.05,
                seed=810 + ix * 3 + iy,
            )

    # Raised wooden granary cabin + small front hatch door
    make_rounded_slab("FloorDeck", 0.62, 0.56, 0.07, 0.022, m_wood, loc=(0, 0, 0.37), jitter_seed=820)
    make_rounded_slab("CabinBody", 0.54, 0.48, 0.36, 0.032, m_wood_l, loc=(0, 0, 0.58), jitter_seed=821)
    make_rounded_slab("HatchDoor", 0.18, 0.06, 0.22, 0.018, m_door, loc=(0, 0.24, 0.57), jitter_seed=822)

    # Cozy overhanging double-slope clay slate roof + ridge cap
    for side in (-1, 1):
        make_rounded_slab(
            f"RoofSlope_{side}",
            0.70,
            0.38,
            0.07,
            0.024,
            m_slate1 if side == 1 else m_slate2,
            loc=(0, side * 0.15, 0.87),
            rot=(side * 0.52, 0, 0),
            jitter_seed=825 + side,
        )
    make_rounded_slab("RidgeCap", 0.72, 0.11, 0.09, 0.03, m_slate2, loc=(0, 0, 0.99), jitter_seed=829)

    export_all_to_glb("granary.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 12. COURTYARD SLATE TABLE & STOOLS SET (石板桌椅組 + 迷你陶茶杯)
# ─────────────────────────────────────────────────────────────────────────────
def build_slate_table():
    clear_scene()
    m_s1 = make_clay_mat("TableSlate1", "#6C7A88", 0.83)
    m_s2 = make_clay_mat("TableSlate2", "#586573", 0.85)
    m_s3 = make_clay_mat("TableSlate3", "#7E8C9A", 0.82)
    m_cup = make_clay_mat("TeaCup", "#C96A46", 0.75)

    # Round chunky stacked-slate table pedestal + wide rounded tabletop
    make_clay_blob("TablePed", 0.14, m_s2, loc=(0, 0, 0.15), scale=(1.0, 1.0, 1.15), subdiv=2, amp=0.06, seed=840)
    make_clay_blob("TableTop", 0.28, m_s1, loc=(0, 0, 0.31), scale=(1.1, 1.0, 0.24), subdiv=2, amp=0.05, seed=841)
    # Tiny terracotta teapot/cup on tabletop
    make_clay_blob("Teapot", 0.055, m_cup, loc=(0.05, -0.03, 0.40), scale=(1.0, 1.0, 0.9), subdiv=2, amp=0.05, seed=842)

    # 3 cute rounded stone stools tucked neatly around the slate table
    for idx, ang in enumerate([0.4, 2.5, 4.6]):
        sx, sy = math.cos(ang) * 0.33, math.sin(ang) * 0.33
        make_clay_blob(f"StoolBase_{idx}", 0.085, m_s2, loc=(sx, sy, 0.08), scale=(0.95, 0.95, 0.9), subdiv=2, amp=0.06, seed=845 + idx)
        make_clay_blob(f"StoolTop_{idx}", 0.115, m_s3, loc=(sx, sy, 0.18), scale=(1.05, 1.05, 0.34), subdiv=2, amp=0.05, seed=850 + idx)

    export_all_to_glb("slate_table.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 13. HUNDRED-PACE VIPER CARVED SLATE STELE (百步蛇紋石板雕刻碑)
# ─────────────────────────────────────────────────────────────────────────────
def build_totem_stele():
    clear_scene()
    m_s1 = make_clay_mat("SteleMain", "#5D6B78", 0.84)
    m_s2 = make_clay_mat("SteleBase", "#4C5865", 0.86)
    m_gold = make_clay_mat("SteleCarve", "#E2B86B", 0.78)
    m_red = make_clay_mat("SteleRed", "#CC5442", 0.78)
    m_white = make_clay_mat("SteleLily", "#FAF8F2", 0.72)

    # Heavy stacked slate plinth
    make_rounded_slab("Plinth1", 0.46, 0.30, 0.10, 0.032, m_s2, loc=(0, 0, 0.05), jitter_seed=860)
    make_rounded_slab("Plinth2", 0.36, 0.24, 0.08, 0.028, m_s1, loc=(0, 0, 0.13), jitter_seed=861)
    # Tall hand-dressed slate stele slab
    make_rounded_slab("SteleSlab", 0.30, 0.11, 0.76, 0.036, m_s1, loc=(0, 0, 0.54), jitter_seed=862)

    # Raised geometric hundred-pace viper diamond motifs on BOTH front & back faces!
    for side in (-1, 1):
        for k in range(4):
            z = 0.28 + k * 0.145
            make_rounded_slab(
                f"Diamond_{side}_{k}",
                0.10,
                0.035,
                0.10,
                0.012,
                m_gold if k % 2 == 0 else m_red,
                loc=(0, side * 0.055, z),
                rot=(0, math.pi * 0.25, 0),
                jitter_seed=870 + k,
            )
    # Crown white lily crest at top of stele
    make_clay_blob("CrownLily", 0.075, m_white, loc=(0, 0, 0.94), scale=(1.2, 0.75, 0.85), subdiv=2, amp=0.08, seed=879)

    export_all_to_glb("totem_stele.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 14. SHENSHAN AIYU JELLY FIG TRELLIS (神山愛玉攀爬木棚架＋垂吊愛玉果!)
# ─────────────────────────────────────────────────────────────────────────────
def build_aiyu_trellis():
    clear_scene()
    m_wood = make_clay_mat("TrellisWood", "#8C5D38", 0.84)
    m_vine = make_clay_mat("AiyuVine", "#4D8E46", 0.78)
    m_vine2 = make_clay_mat("AiyuVineLit", "#68AB54", 0.76)
    m_fruit = make_clay_mat("AiyuFruit", "#82B84A", 0.70)

    # 4 corner timber pergola posts + overhead lattice beams
    for ix, sx in enumerate((-0.30, 0.30)):
        for iy, sy in enumerate((-0.28, 0.28)):
            make_tapered_branch(
                f"TPost_{ix}_{iy}",
                [(sx, sy, -0.02), (sx, sy, 0.72)],
                [0.045, 0.038],
                m_wood,
                segments=7,
            )
    for sy in (-0.28, 0.0, 0.28):
        make_tapered_branch(f"BeamX_{sy}", [(-0.36, sy, 0.70), (0.36, sy, 0.70)], [0.032, 0.032], m_wood, segments=6)
    for sx in (-0.30, 0.0, 0.30):
        make_tapered_branch(f"BeamY_{sx}", [(sx, -0.34, 0.73), (sx, 0.34, 0.73)], [0.028, 0.028], m_wood, segments=6)

    # Lush sculpted clay vine canopy draped over the top pergola
    canopy_pts = [
        ((-0.20, -0.16, 0.80), 0.19, m_vine),
        ((0.18, -0.14, 0.82), 0.20, m_vine2),
        ((-0.15, 0.18, 0.81), 0.19, m_vine2),
        ((0.20, 0.16, 0.79), 0.18, m_vine),
        ((0.0, 0.0, 0.86), 0.22, m_vine2),
    ]
    for idx, (loc, r, mat) in enumerate(canopy_pts):
        make_clay_blob(f"Canopy_{idx}", r, mat, loc=loc, scale=(1.15, 1.15, 0.55), subdiv=2, amp=0.14, seed=880 + idx)

    # 5 plump pear-shaped hanging green Aiyu fig fruits under the trellis!
    fruits = [(-0.16, -0.10), (0.14, -0.12), (0.0, 0.05), (-0.12, 0.14), (0.16, 0.12)]
    for idx, (fx, fy) in enumerate(fruits):
        make_clay_blob(
            f"AiyuFig_{idx}",
            0.068,
            m_fruit,
            loc=(fx, fy, 0.56 - (idx % 2) * 0.05),
            scale=(0.82, 0.82, 1.25),
            subdiv=2,
            amp=0.08,
            seed=890 + idx,
        )

    export_all_to_glb("aiyu_trellis.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 15. WUTAI HIGHLAND COFFEE BUSH (霧臺高山咖啡樹叢＋紅通通咖啡果!)
# ─────────────────────────────────────────────────────────────────────────────
def build_coffee_bush():
    clear_scene()
    m_stem = make_clay_mat("CoffeeWood", "#734B30", 0.85)
    m_g1 = make_clay_mat("CoffeeLeaf1", "#356F3C", 0.74)
    m_g2 = make_clay_mat("CoffeeLeaf2", "#4B8A4A", 0.72)
    m_berry1 = make_clay_mat("CoffeeRed", "#D43832", 0.62)
    m_berry2 = make_clay_mat("CoffeeOrange", "#E66D2E", 0.64)

    make_tapered_branch("CTrunk", [(0, 0, -0.02), (0, 0, 0.34)], [0.075, 0.048], m_stem, segments=8)
    # Plump glossy dark-green clay coffee foliage puffs
    puffs = [
        ((0, 0, 0.44), 0.25, m_g1),
        ((0.18, 0.10, 0.34), 0.19, m_g2),
        ((-0.18, 0.12, 0.36), 0.19, m_g1),
        ((0.02, -0.20, 0.34), 0.20, m_g2),
        ((0.0, 0.04, 0.62), 0.17, m_g2),
    ]
    for idx, (loc, r, mat) in enumerate(puffs):
        make_clay_blob(f"CLeaf_{idx}", r, mat, loc=loc, scale=(1.05, 1.05, 0.92), subdiv=2, amp=0.14, seed=900 + idx)

    # 12 bright red/orange coffee cherries nestled around the bush!
    for i in range(12):
        ang = (i / 12.0) * math.tau + 0.3
        rad = 0.24 + (i % 2) * 0.05
        z = 0.30 + (i % 3) * 0.13
        make_clay_blob(
            f"Cherry_{i}",
            0.038,
            m_berry1 if i % 3 != 0 else m_berry2,
            loc=(math.cos(ang) * rad, math.sin(ang) * rad, z),
            subdiv=1,
            amp=0.06,
            seed=910 + i,
        )

    export_all_to_glb("coffee_bush.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 16. MILLET DRYING BAMBOO RACK (小米晾曬竹架＋一排垂吊金黃小米束!)
# ─────────────────────────────────────────────────────────────────────────────
def build_millet_rack():
    clear_scene()
    m_bamboo = make_clay_mat("RackBamboo", "#B08D50", 0.80)
    m_rope = make_clay_mat("RackRope", "#754F32", 0.86)
    m_gold1 = make_clay_mat("DryMillet1", "#EAB83E", 0.76)
    m_gold2 = make_clay_mat("DryMillet2", "#D99C28", 0.78)

    # Left & right X-braced bamboo legs
    for sx in (-0.34, 0.34):
        make_tapered_branch(f"LegA_{sx}", [(sx, -0.18, -0.02), (sx, 0.05, 0.76)], [0.036, 0.028], m_bamboo, segments=7)
        make_tapered_branch(f"LegB_{sx}", [(sx, 0.18, -0.02), (sx, -0.05, 0.76)], [0.036, 0.028], m_bamboo, segments=7)
        make_clay_blob(f"Tie_{sx}", 0.052, m_rope, loc=(sx, 0, 0.64), subdiv=1, amp=0.08, seed=920)

    # Horizontal drying bamboo crossbar
    make_tapered_branch("Crossbar", [(-0.42, 0, 0.66), (0.42, 0, 0.66)], [0.034, 0.034], m_bamboo, segments=8)

    # 5 plump golden millet bundles hanging neatly along the bamboo bar!
    for i in range(5):
        bx = -0.24 + i * 0.12
        make_clay_blob(f"Cord_{i}", 0.032, m_rope, loc=(bx, 0, 0.62), subdiv=1, amp=0.05, seed=930 + i)
        for k in range(3):
            ox = (k - 1) * 0.024
            make_clay_blob(
                f"Bundle_{i}_{k}",
                0.048,
                m_gold1 if (i + k) % 2 == 0 else m_gold2,
                loc=(bx + ox, (k - 1) * 0.015, 0.44 - abs(k - 1) * 0.02),
                scale=(0.68, 0.68, 2.35),
                subdiv=2,
                amp=0.12,
                seed=940 + i * 4 + k,
            )

    export_all_to_glb("millet_rack.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 17. BIRD'S-NEST FERN & MOSSY ROCK CLUSTER (山蘇蕨類苔石叢)
# ─────────────────────────────────────────────────────────────────────────────
def build_fern_rock():
    clear_scene()
    m_rock1 = make_clay_mat("MossRock1", "#6D7B84", 0.86)
    m_rock2 = make_clay_mat("MossRock2", "#596670", 0.86)
    m_fern1 = make_clay_mat("FernBright", "#68B34C", 0.72)
    m_fern2 = make_clay_mat("FernDeep", "#4C8E3E", 0.74)

    # 2 chunky hand-molded mossy boulders
    make_clay_blob("RockMain", 0.22, m_rock1, loc=(-0.12, -0.06, 0.12), scale=(1.25, 0.95, 0.75), subdiv=2, amp=0.14, seed=950)
    make_clay_blob("RockSub", 0.14, m_rock2, loc=(0.14, -0.14, 0.08), scale=(1.1, 1.0, 0.68), subdiv=2, amp=0.14, seed=951)

    # Rosette of arching wide Bird's-nest Fern (山蘇) clay fronds!
    for i in range(8):
        ang = (i / 8.0) * math.tau + 0.15
        dx, dy = math.cos(ang), math.sin(ang)
        h = 0.24 + (i % 2) * 0.08
        rad = 0.26 + (i % 2) * 0.05
        make_tapered_branch(
            f"Frond_{i}",
            [(0.04 + dx * 0.03, 0.06 + dy * 0.03, 0.04),
             (0.04 + dx * rad * 0.55, 0.06 + dy * rad * 0.55, h),
             (0.04 + dx * rad, 0.06 + dy * rad, h * 0.65)],
            [0.022, 0.054, 0.014],
            m_fern1 if i % 2 == 0 else m_fern2,
            segments=6,
        )

    export_all_to_glb("fern_rock.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 18. ARCHED WOODEN STREAM BRIDGE (跨溪原木小拱橋 — spans along local X axis!)
# ─────────────────────────────────────────────────────────────────────────────
def build_bridge():
    clear_scene()
    m_plank = make_clay_mat("BridgePlank", "#B88454", 0.80)
    m_plank2 = make_clay_mat("BridgePlank2", "#A37044", 0.82)
    m_beam = make_clay_mat("BridgeBeam", "#7D502E", 0.84)

    # Curved arched wooden deck planks spanning X in [-0.62, +0.62], width Y = 0.72
    n_planks = 8
    for i in range(n_planks):
        t = (i + 0.5) / n_planks  # 0..1
        x = (t - 0.5) * 1.22
        arch_z = 0.16 + math.sin(t * math.pi) * 0.18
        slope = math.cos(t * math.pi) * 0.34
        make_rounded_slab(
            f"Plank_{i}",
            0.145,
            0.72,
            0.065,
            0.020,
            m_plank if i % 2 == 0 else m_plank2,
            loc=(x, 0, arch_z),
            rot=(0, -slope, 0),
            jitter_seed=960 + i,
        )

    # Two arched side stringer beams + chunky wooden handrail posts & rails!
    for side in (-1, 1):
        sy = side * 0.35
        make_tapered_branch(
            f"Stringer_{side}",
            [(-0.62, sy, 0.10), (-0.30, sy, 0.24), (0.0, sy, 0.30), (0.30, sy, 0.24), (0.62, sy, 0.10)],
            [0.052, 0.052, 0.052, 0.052, 0.052],
            m_beam,
            segments=7,
        )
        # 3 chunky handrail posts per side
        for px, pz in [(-0.46, 0.19), (0.0, 0.33), (0.46, 0.19)]:
            make_tapered_branch(
                f"BPost_{side}_{px}",
                [(px, sy, pz - 0.06), (px, sy, pz + 0.34)],
                [0.044, 0.040],
                m_beam,
                segments=7,
            )
        # Curved top handrail
        make_tapered_branch(
            f"Rail_{side}",
            [(-0.50, sy, 0.50), (0.0, sy, 0.65), (0.50, sy, 0.50)],
            [0.036, 0.036, 0.036],
            m_plank,
            segments=7,
        )

    export_all_to_glb("bridge.glb")


# ─────────────────────────────────────────────────────────────────────────────
# 19. MOUNTAIN SPRING BAMBOO WATER SPOUT (山泉引水竹管＋小石盆水注!)
# ─────────────────────────────────────────────────────────────────────────────
def build_bamboo_spout():
    clear_scene()
    m_b1 = make_clay_mat("GreenBamboo", "#689F48", 0.72)
    m_b2 = make_clay_mat("BambooNode", "#528238", 0.76)
    m_stone = make_clay_mat("BasinStone", "#647280", 0.85)
    m_water = make_clay_mat("SpoutWater", "#6CD6E6", 0.22)

    # Vertical bamboo supply post + angled pouring spout
    make_tapered_branch("BPost", [(-0.14, 0, -0.02), (-0.14, 0, 0.54)], [0.052, 0.048], m_b1, segments=9)
    make_tapered_branch("BSpout", [(-0.18, 0, 0.44), (0.16, 0, 0.36)], [0.038, 0.034], m_b1, segments=8)
    make_clay_blob("BNode", 0.056, m_b2, loc=(-0.14, 0, 0.28), scale=(1.05, 1.05, 0.35), subdiv=1, amp=0.04, seed=970)

    # Hollowed clay stone water basin catching the spring trickle
    for i in range(8):
        a = (i / 8.0) * math.tau
        make_clay_blob(
            f"BasinRim_{i}",
            0.072,
            m_stone,
            loc=(0.18 + math.cos(a) * 0.14, math.sin(a) * 0.14, 0.075),
            scale=(1.0, 1.0, 0.85),
            subdiv=1,
            amp=0.08,
            seed=975 + i,
        )
    make_clay_blob("BasinPool", 0.135, m_water, loc=(0.18, 0, 0.085), scale=(1.0, 1.0, 0.24), subdiv=2, amp=0.04, seed=985)
    # Glossy pouring water arc from bamboo spout into basin
    make_tapered_branch("WaterArc", [(0.15, 0, 0.35), (0.19, 0, 0.24), (0.18, 0, 0.09)], [0.020, 0.018, 0.026], m_water, segments=7)

    export_all_to_glb("bamboo_spout.glb")


if __name__ == "__main__":
    print(f"Sculpting 19 Wutai Haven Clay GLB models into {OUT_DIR} ...")
    build_cherry_tree()
    build_mountain_tree()
    build_taro()
    build_quinoa()
    build_millet()
    build_lily()
    build_hearth()
    build_lantern()
    build_totem()
    build_swing()
    build_granary()
    build_slate_table()
    build_totem_stele()
    build_aiyu_trellis()
    build_coffee_bush()
    build_millet_rack()
    build_fern_rock()
    build_bridge()
    build_bamboo_spout()
    print("All 19 Blender 5.2 Clay GLB models exported successfully!")
