"""Numeria skinned cartoon adventurer — continuous limbs via armature + weights.
Blender: /workspace/blender/blender -b -t 4 --python scripts/author-hero-skinned.py
Exports public/game/hero-skinned.glb. Bone names match AuthoredHero animation anchors.
"""
from __future__ import annotations
import bpy, bmesh, math, json, os
from mathutils import Vector, Matrix

ROOT = "/workspace/numera"
OUT = ROOT + "/public/game/hero-skinned.glb"
STATS = ROOT + "/screenshots/run197/stats.json"

# Clear scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

COLORS = {
    "skin": "#dfa06e",
    "cheek": "#dc8d70",
    "hair": "#bf8836",
    "hairTop": "#ddae5a",
    "ink": "#32241c",
    "cream": "#f3dbb2",
    "tunic": "#3e7445",
    "cape": "#774b37",
    "pants": "#55616a",
    "boot": "#49392e",
    "gold": "#d6ad56",
    "mouth": "#945749",
}
MATS = {}
for name, h in COLORS.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    rgb = tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1.0,)
    p.inputs["Base Color"].default_value = rgb
    p.inputs["Roughness"].default_value = 0.87
    p.inputs["Specular IOR Level"].default_value = 0.16
    MATS[name] = m


def game_to_blender(x, y, z):
    """Game Y-up (x,y,z) -> Blender Z-up (x,-z,y)."""
    return (x, -z, y)


def sel(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def smooth_obj(o):
    for p in o.data.polygons:
        p.use_smooth = True


def make_tube(name, rings, mat, seg=12, sub=1):
    """rings: list of (y, x, z, w, d) in GAME space along a limb/torso."""
    vs, fs = [], []
    for y, x, z, w, d in rings:
        for i in range(seg):
            a = math.tau * i / seg
            vs.append(game_to_blender(x + w * math.cos(a), y, z + d * math.sin(a)))
    for j in range(len(rings) - 1):
        for i in range(seg):
            a = j * seg + i
            b = j * seg + (i + 1) % seg
            fs.append((a, a + seg, b + seg, b))
    # caps
    for j_idx, j in enumerate((0, len(rings) - 1)):
        y, x, z, w, d = rings[j]
        c = len(vs)
        vs.append(game_to_blender(x, y, z))
        for i in range(seg):
            a = j * seg + i
            b = j * seg + (i + 1) % seg
            if j_idx == 0:
                fs.append((c, b, a))
            else:
                fs.append((c, a, b))
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    smooth_obj(o)
    sel(o)
    if sub:
        m = o.modifiers.new("round", "SUBSURF")
        m.levels = sub
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def make_ell(name, p, r, mat, segments=12, rings=8):
    """Ellipsoid at game (x,y,z) with radii (rx,ry,rz)."""
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, location=game_to_blender(*p)
    )
    o = bpy.context.object
    o.scale = (r[0], r[2], r[1])  # blender x,y,z = game x,z,y scales
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.name = name
    o.data.materials.append(MATS[mat])
    smooth_obj(o)
    return o


def make_box(name, p, s, mat, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=game_to_blender(*p))
    o = bpy.context.object
    o.scale = (s[0], s[2], s[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = bevel
    m.segments = 2
    smod = o.modifiers.new("sub", "SUBSURF")
    smod.levels = 1
    sel(o)
    bpy.ops.object.modifier_apply(modifier=smod.name)
    if o.modifiers:
        bpy.ops.object.modifier_apply(modifier=list(o.modifiers)[0].name)
    o.name = name
    o.data.materials.append(MATS[mat])
    smooth_obj(o)
    return o


def make_rope(name, pts, radius, mat, bevel=1):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.resolution_u = 4
    c.bevel_depth = radius
    c.bevel_resolution = bevel
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(pts) - 1)
    for bp, v in zip(s.bezier_points, pts):
        bp.co = game_to_blender(*v)
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    sel(o)
    bpy.ops.object.convert(target="MESH")
    smooth_obj(o)
    return o


# ---------------------------------------------------------------------------
# Joint rest positions — MUST match AuthoredHero.tsx
# ---------------------------------------------------------------------------
ARM_POS = {  # under torso
    "L": Vector((-0.228, 0.415, 0.010)),
    "R": Vector((0.228, 0.415, 0.010)),
}
FORE_OFF = Vector((0.0, -0.295, 0.010))
HAND_OFF = {  # relative to fore; side * -0.008 for x
    "L": Vector((0.008, -0.262, 0.025)),
    "R": Vector((-0.008, -0.262, 0.025)),
}
LEG_POS = {  # under bodyLift (same space as torso for our armature root)
    "L": Vector((-0.140, 0.520, 0.000)),
    "R": Vector((0.140, 0.520, 0.000)),
}
SHIN_OFF = Vector((0.0, -0.320, 0.000))
BOOT_OFF = Vector((0.0, -0.330, -0.020))

# ---------------------------------------------------------------------------
# Build geometry pieces (unparented, world/game bind pose)
# ---------------------------------------------------------------------------
parts = []  # list of mesh objects to join per region later


def track(o, region):
    o["region"] = region
    parts.append(o)
    return o


# --- TORSO / body ---
track(
    make_tube(
        "tunic",
        [
            # Run 197 TUNIC_FIT: even, hugging tunic: soft skirt that flares just past the thighs (so the
            # pants never poke out at the hips), straight waist under the belt, chest, rounded shoulders that
            # reach the arm sockets, then the collar.
            (-0.205, 0, 0.004, 0.240, 0.180),
            (-0.175, 0, 0.004, 0.248, 0.186),
            (-0.11, 0, 0.002, 0.240, 0.174),
            (-0.045, 0, 0, 0.218, 0.154),
            (0.0, 0, 0, 0.199, 0.135),
            (0.05, 0, 0, 0.199, 0.135),
            (0.16, 0, 0, 0.202, 0.137),
            (0.28, 0, 0, 0.210, 0.138),
            (0.355, 0, 0, 0.214, 0.130),
            (0.41, 0, 0, 0.178, 0.108),
            (0.445, 0, 0, 0.110, 0.080),
            (0.462, 0, 0, 0.072, 0.064),
        ],
        "tunic",
        16,
        1,
    ),
    "body",
)
track(
    make_tube(
        "neck",
        [
            (0.415, 0, 0, 0.061, 0.059),
            (0.48, 0, -0.007, 0.070, 0.061),
            (0.57, 0, -0.008, 0.068, 0.062),
        ],
        "skin",
        12,
        1,
    ),
    "body",
)
# Run 197 BELT_FLUSH: rounded belt band sized just outside the straight waist (no facets for the tunic to poke
# through), buckle sunk a little into the band so there is never a gap behind it.
track(
    make_tube(
        "belt",
        [
            (-0.004, 0, 0, 0.197, 0.133),
            (0.002, 0, 0, 0.208, 0.143),
            (0.040, 0, 0, 0.208, 0.143),
            (0.046, 0, 0, 0.197, 0.133),
        ],
        "boot",
        24,
        1,
    ),
    "body",
)
track(make_box("buckle", (0, 0.021, -0.144), (0.070, 0.056, 0.022), "gold", 0.009), "body")
track(make_box("buckleIn", (0, 0.021, -0.1545), (0.036, 0.026, 0.004), "boot", 0.003), "body")

# Cape
vs, fs = [], []
N, R = 18, 5
for j in range(R):
    t = j / (R - 1)
    for i in range(N + 1):
        # Run 197: narrower short cape that stays on the back (it used to drape over the upper arms, so swinging
        # arms cut through it and it read as a flap hanging off one side).
        a = math.radians(-98 + 196 * i / N)
        w = 0.176 + 0.07 * (t ** 0.8)
        d = 0.096 + 0.067 * t + 0.009 * math.cos(i * math.pi / 3)
        vs.append(game_to_blender(math.sin(a) * w, 0.414 - 0.30 * t + 0.022 * math.cos(a) * t, math.cos(a) * d + 0.062))
for j in range(R - 1):
    for i in range(N):
        v = j * (N + 1) + i
        fs.append((v, v + 1, v + N + 2, v + N + 1))
me = bpy.data.meshes.new("cape")
me.from_pydata(vs, [], fs)
me.update()
cape = bpy.data.objects.new("cape", me)
bpy.context.collection.objects.link(cape)
cape.data.materials.append(MATS["cape"])
smooth_obj(cape)
sel(cape)
sub = cape.modifiers.new("soft", "SUBSURF")
sub.levels = 1
bpy.ops.object.modifier_apply(modifier=sub.name)
track(cape, "body")
track(make_ell("hood", (0, 0.415, 0.163), (0.106, 0.034, 0.067), "cape"), "body")

# --- HEAD ---
track(
    make_tube(
        "face",
        [
            (0.52, 0, -0.015, 0.068, 0.069),
            (0.57, 0, -0.018, 0.117, 0.106),
            (0.652, 0, -0.015, 0.157, 0.131),
            (0.735, 0, 0, 0.175, 0.145),
            (0.833, 0, 0.013, 0.158, 0.134),
            (0.905, 0, 0.025, 0.102, 0.093),
            (0.939, 0, 0.026, 0.024, 0.025),
        ],
        "skin",
        18,
        1,
    ),
    "head",
)
for sd in (-1, 1):
    track(make_ell("ear", (0.163 * sd, 0.682, 0.010), (0.026, 0.043, 0.020), "skin"), "head")
    track(make_ell("inear", (0.183 * sd, 0.692, -0.015), (0.012, 0.029, 0.006), "cheek", 10, 6), "head")
    track(make_ell("eyeW", (sd * 0.066, 0.701, -0.124), (0.035, 0.036, 0.003), "cream", 16, 8), "head")
    track(make_ell("eyeI", (sd * 0.066, 0.700, -0.131), (0.015, 0.022, 0.0017), "ink", 12, 8), "head")
    track(make_ell("glint", (sd * 0.061, 0.714, -0.133), (0.004, 0.005, 0.0008), "cream", 8, 6), "head")
    track(
        make_rope(
            "brow",
            [(sd * 0.044, 0.760, -0.126), (sd * 0.068, 0.775, -0.131), (sd * 0.105, 0.756, -0.115)],
            0.005,
            "hair",
        ),
        "head",
    )
track(make_ell("nose", (0, 0.641, -0.133), (0.019, 0.025, 0.016), "skin"), "head")
track(
    make_rope(
        "smile",
        [(-0.026, 0.586, -0.091), (-0.011, 0.576, -0.102), (0.01, 0.578, -0.102), (0.027, 0.590, -0.092)],
        0.003,
        "mouth",
    ),
    "head",
)
track(make_ell("hairCap", (0, 0.882, 0.041), (0.179, 0.106, 0.141), "hairTop"), "head")
# Run 197: hair over the back of the head (the back view was a bare skin dome below the cap).
track(make_ell("hairBack", (0, 0.79, 0.052), (0.172, 0.135, 0.112), "hair", 18, 12), "head")
for k, arr in enumerate(
    [
        [(-0.154, 0.865, -0.018, 0.058, 0.048), (-0.091, 0.928, -0.064, 0.077, 0.040), (-0.019, 0.887, -0.107, 0.067, 0.030), (0.058, 0.809, -0.118, 0.052, 0.020), (0.072, 0.758, -0.107, 0.006, 0.004)],
        [(0.025, 0.939, -0.04, 0.053, 0.034), (0.104, 0.911, -0.043, 0.068, 0.040), (0.154, 0.839, -0.051, 0.057, 0.045), (0.134, 0.746, -0.060, 0.016, 0.025)],
        [(-0.15, 0.875, 0.043, 0.045, 0.045), (-0.177, 0.777, 0.045, 0.032, 0.042), (-0.152, 0.675, 0.056, 0.018, 0.023)],
    ]
):
    # arr entries are (x,y,z,w,d) — make_tube wants (y,x,z,w,d)
    track(
        make_tube(
            f"hair{k}",
            [(y, x, z, w, d) for x, y, z, w, d in arr],
            "hairTop" if k == 0 else "hair",
            10,
            1,
        ),
        "head",
    )
for sd in (-1, 1):
    track(
        make_tube(
            "sideHair",
            [
                (0.859, sd * 0.143, 0.081, 0.045, 0.05),
                (0.788, sd * 0.165, 0.08, 0.031, 0.043),
                (0.673, sd * 0.142, 0.062, 0.009, 0.02),
            ],
            "hair",
            12,
            1,
        ),
        "head",
    )

# --- CONTINUOUS ARMS (shoulder → hand tip) in bind pose ---
for side, letter in ((-1, "L"), (1, "R")):
    sh = ARM_POS[letter]
    el = sh + FORE_OFF
    wr = el + HAND_OFF[letter]
    tip = wr + Vector((0, -0.07, 0.01))
    # sleeve / upper (tunic) from shoulder toward elbow
    track(
        make_tube(
            f"sleeve{letter}",
            [
                # Run 197: shoulder cap starts inside the torso's rounded shoulder; slimmer sleeve (no puffy pad).
                (sh.y + 0.03, sh.x - side * 0.035, sh.z, 0.040, 0.044),
                (sh.y + 0.005, sh.x - side * 0.005, sh.z, 0.060, 0.060),
                (sh.y - 0.06, sh.x + side * 0.004, sh.z, 0.066, 0.063),
                (sh.y - 0.16, sh.x + side * 0.002, sh.z - 0.003, 0.064, 0.061),
                (el.y + 0.06, el.x, el.z, 0.062, 0.059),
                (el.y + 0.0, el.x, el.z, 0.062, 0.059),
                (el.y - 0.012, el.x, el.z, 0.054, 0.051),
            ],
            "tunic",
            12,
            1,
        ),
        f"arm{letter}",
    )
    # cream forearm
    track(
        make_tube(
            f"fore{letter}",
            [
                (el.y + 0.01, el.x, el.z, 0.053, 0.052),
                ((el.y + wr.y) * 0.55, (el.x + wr.x) * 0.55, (el.z + wr.z) * 0.55, 0.048, 0.044),
                (wr.y + 0.04, wr.x, wr.z + 0.004, 0.040, 0.036),
                (wr.y + 0.01, wr.x, wr.z + 0.005, 0.043, 0.036),
            ],
            "cream",
            14,
            1,
        ),
        f"arm{letter}",
    )
    # cuff
    track(
        make_tube(
            f"cuff{letter}",
            [
                (wr.y + 0.05, wr.x, wr.z + 0.005, 0.042, 0.036),
                (wr.y + 0.02, wr.x, wr.z + 0.005, 0.051, 0.040),
                (wr.y - 0.01, wr.x, wr.z + 0.005, 0.044, 0.038),
            ],
            "boot",
            12,
            1,
        ),
        f"arm{letter}",
    )
    # hand
    track(make_ell(f"hand{letter}", (wr.x, wr.y - 0.03, wr.z + 0.002), (0.039, 0.067, 0.028), "skin", 14, 10), f"arm{letter}")
    track(make_ell(f"thumb{letter}", (wr.x + side * 0.032, wr.y - 0.022, wr.z - 0.015), (0.016, 0.036, 0.020), "skin", 12, 8), f"arm{letter}")

# --- CONTINUOUS LEGS (hip → boot tip) ---
for side, letter in ((-1, "L"), (1, "R")):
    hip = LEG_POS[letter]
    knee = hip + SHIN_OFF
    ankle = knee + BOOT_OFF
    toe = ankle + Vector((0, -0.05, -0.10))
    track(
        make_tube(
            f"pant{letter}",
            [
                # Run 197: one continuous trouser leg hip → ankle (the two-piece leg opened a seam at the knee).
                (hip.y + 0.03, hip.x * 0.55, hip.z, 0.058, 0.062),
                (hip.y - 0.03, hip.x * 0.85, hip.z, 0.076, 0.076),
                (hip.y - 0.09, hip.x, hip.z, 0.082, 0.079),
                ((hip.y + knee.y) * 0.5, hip.x, hip.z - 0.004, 0.075, 0.071),
                (knee.y + 0.035, hip.x, hip.z - 0.005, 0.068, 0.064),
                (knee.y - 0.03, hip.x, hip.z - 0.007, 0.067, 0.062),
                ((knee.y + ankle.y) * 0.55, hip.x, hip.z - 0.010, 0.062, 0.056),
                (ankle.y + 0.06, hip.x, hip.z - 0.015, 0.055, 0.050),
                (ankle.y + 0.02, hip.x, ankle.z, 0.050, 0.048),
            ],
            "pants",
            12,
            1,
        ),
        f"leg{letter}",
    )
    track(
        make_tube(
            f"boot{letter}",
            [
                (ankle.y + 0.07, hip.x, ankle.z, 0.080, 0.062),
                (ankle.y + 0.02, hip.x, ankle.z - 0.01, 0.070, 0.061),
                (ankle.y - 0.05, hip.x, ankle.z - 0.03, 0.060, 0.055),
                (ankle.y - 0.12, hip.x, ankle.z - 0.05, 0.054, 0.050),
                (toe.y + 0.02, hip.x, toe.z + 0.04, 0.077, 0.080),
                (toe.y, hip.x, toe.z, 0.079, 0.100),
            ],
            "boot",
            12,
            1,
        ),
        f"leg{letter}",
    )
    track(
        make_tube(
            f"bootCuff{letter}",
            [
                (ankle.y + 0.04, hip.x, ankle.z, 0.078, 0.071),
                (ankle.y + 0.06, hip.x, ankle.z, 0.084, 0.071),
                (ankle.y + 0.08, hip.x, ankle.z, 0.074, 0.065),
            ],
            "boot",
            12,
            1,
        ),
        f"leg{letter}",
    )

# ---------------------------------------------------------------------------
# Join meshes by region, assign materials preserved via buckets
# ---------------------------------------------------------------------------
from collections import defaultdict

buckets = defaultdict(lambda: {"verts": [], "faces": [], "mat": None})
for o in list(parts):
    region = o["region"]
    me = o.data
    mat_name = me.materials[0].name if me.materials else "skin"
    key = (region, mat_name)
    entry = buckets[key]
    entry["mat"] = mat_name
    base = len(entry["verts"])
    mw = o.matrix_world
    for v in me.vertices:
        entry["verts"].append(tuple(mw @ v.co))
    for f in me.polygons:
        entry["faces"].append(tuple(base + i for i in f.vertices))

# delete source parts
for o in list(bpy.data.objects):
    if o.type == "MESH":
        bpy.data.objects.remove(o, do_unlink=True)

region_meshes = defaultdict(list)  # region -> [obj,...]
tris = 0
for (region, mat_name), entry in buckets.items():
    me = bpy.data.meshes.new(f"{region}_{mat_name}")
    me.from_pydata(entry["verts"], [], entry["faces"])
    me.materials.append(MATS[mat_name])
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0008)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    obj = bpy.data.objects.new(f"{region}_{mat_name}", me)
    bpy.context.collection.objects.link(obj)
    obj["region"] = region
    sel(obj)
    # Run 197: no decimation on the clothes/body (it tore small see-through gaps around the belt and buckle);
    # only the dense head pieces are thinned a little.
    if region == "head":
        dec = obj.modifiers.new("budget", "DECIMATE")
        dec.ratio = 0.8
        bpy.ops.object.modifier_apply(modifier=dec.name)
    tris += sum(len(f.vertices) - 2 for f in obj.data.polygons)
    region_meshes[region].append(obj)

print("PRE_JOIN_TRIS", tris, flush=True)

# Join each region into one multi-material mesh for cleaner skinning
joined = {}
for region, objs in region_meshes.items():
    objs = [o for o in objs if o.name in bpy.data.objects]
    if not objs:
        continue
    if len(objs) == 1:
        objs[0].name = region
        joined[region] = objs[0]
        continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    active = bpy.context.view_layer.objects.active
    active.name = region
    joined[region] = active

# ---------------------------------------------------------------------------
# Armature — bone names match AuthoredHero / Humanoid refs
# Blender edit bones use Blender coords (x,-z,y)
# ---------------------------------------------------------------------------
arm_data = bpy.data.armatures.new("heroArmature")
arm_obj = bpy.data.objects.new("heroArmature", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
arm_obj.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


TORSO_Y = 0.58  # heroTorso anchor sits 0.58 above bodyLift; torso-local art/bones lift by this
LEG_BONES = ("lLeg", "rLeg", "lShin", "rShin", "lBoot", "rBoot")


def add_bone(name, head_game, tail_game, parent=None):
    b = eb.new(name)
    dy = 0.0 if name in LEG_BONES else TORSO_Y
    b.head = game_to_blender(head_game[0], head_game[1] + dy, head_game[2])
    b.tail = game_to_blender(tail_game[0], tail_game[1] + dy, tail_game[2])
    b.use_connect = False
    if parent is not None:
        b.parent = parent
    return b


# torso at origin; head pivots at neck
torso_b = add_bone("torso", (0, 0.20, 0), (0, 0.45, 0))
head_b = add_bone("head", (0, 0.55, 0), (0, 0.90, 0), torso_b)

arm_bones = {}
for letter in ("L", "R"):
    sh = ARM_POS[letter]
    el = sh + FORE_OFF
    wr = el + HAND_OFF[letter]
    tip = wr + Vector((0, -0.08, 0))
    prefix = "l" if letter == "L" else "r"
    a = add_bone(f"{prefix}Arm", tuple(sh), tuple(el), torso_b)
    f = add_bone(f"{prefix}Fore", tuple(el), tuple(wr), a)
    h = add_bone(f"{prefix}Hand", tuple(wr), tuple(tip), f)
    arm_bones[letter] = (a, f, h)

leg_bones = {}
for letter in ("L", "R"):
    hip = LEG_POS[letter]
    knee = hip + SHIN_OFF
    ankle = knee + BOOT_OFF
    toe = ankle + Vector((0, -0.02, -0.12))
    prefix = "l" if letter == "L" else "r"
    # Legs parented to torso for a single armature root (bodyLift is identity-ish)
    lg = add_bone(f"{prefix}Leg", tuple(hip), tuple(knee), None)
    shn = add_bone(f"{prefix}Shin", tuple(knee), tuple(ankle), lg)
    bt = add_bone(f"{prefix}Boot", tuple(ankle), tuple(toe), shn)
    leg_bones[letter] = (lg, shn, bt)

bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------------------
# Skin weights
# ---------------------------------------------------------------------------
BONE_NAMES = [
    "torso",
    "head",
    "lArm",
    "lFore",
    "lHand",
    "rArm",
    "rFore",
    "rHand",
    "lLeg",
    "lShin",
    "lBoot",
    "rLeg",
    "rShin",
    "rBoot",
]


def clamp01(t):
    return max(0.0, min(1.0, t))


def smoothstep(t):
    t = clamp01(t)
    return t * t * (3 - 2 * t)


def weight_body(co_game):
    """co_game: Vector game-space. Return {bone: w}."""
    y = co_game.y
    # head vs torso by height
    t = smoothstep((y - 0.48) / 0.12)
    return {"head": t, "torso": 1.0 - t}


def weight_arm(co_game, letter):
    sh = ARM_POS[letter]
    el = sh + FORE_OFF
    wr = el + HAND_OFF[letter]
    # project along shoulder→hand axis using Y primarily
    y = co_game.y
    # blend shoulder→elbow around elbow y
    e = smoothstep((el.y + 0.06 - y) / 0.12)  # 0 at shoulder side, 1 past elbow
    # wait: shoulder is higher y, hand is lower y. So as y decreases, more distal.
    to_elbow = smoothstep((sh.y - y) / (sh.y - el.y + 1e-6))
    to_hand = smoothstep((el.y - y) / (el.y - wr.y + 1e-6))
    # three-bone blend
    # near shoulder: arm=1; near elbow blend arm/fore; near hand blend fore/hand
    if y > el.y:
        # upper arm region
        w_fore = smoothstep((el.y + 0.08 - y) / 0.14)
        return {f"{'l' if letter=='L' else 'r'}Arm": 1 - w_fore, f"{'l' if letter=='L' else 'r'}Fore": w_fore}
    else:
        w_hand = smoothstep((el.y - 0.05 - y) / ((el.y - wr.y) + 0.05))
        w_hand = clamp01(w_hand)
        pref = "l" if letter == "L" else "r"
        return {f"{pref}Fore": 1 - w_hand, f"{pref}Hand": w_hand}


def weight_leg(co_game, letter):
    hip = LEG_POS[letter]
    knee = hip + SHIN_OFF
    ankle = knee + BOOT_OFF
    y = co_game.y
    pref = "l" if letter == "L" else "r"
    if y > knee.y + 0.02:
        w = smoothstep((hip.y - y) / (hip.y - knee.y + 1e-6))
        # blend into shin near knee
        w_shin = smoothstep((knee.y + 0.08 - y) / 0.14)
        return {f"{pref}Leg": 1 - w_shin, f"{pref}Shin": w_shin}
    else:
        w_boot = smoothstep((knee.y - 0.04 - y) / ((knee.y - ankle.y) + 0.04))
        w_boot = clamp01(w_boot)
        return {f"{pref}Shin": 1 - w_boot, f"{pref}Boot": w_boot}


def blender_to_game(co):
    # blender (x,y,z) = (gx, -gz, gy) => gx=x, gy=z, gz=-y
    return Vector((co.x, co.z, -co.y))


skinned = []
for region, obj in joined.items():
    sel(obj)
    # vertex groups
    for bn in BONE_NAMES:
        if bn not in obj.vertex_groups:
            obj.vertex_groups.new(name=bn)
    me = obj.data
    for vi, v in enumerate(me.vertices):
        gco = blender_to_game(v.co)
        if region == "body":
            wmap = weight_body(gco)
            # Run 197 SKIRT_LEGS: the tunic skirt below the hips follows the thighs part-way (each side its own
            # leg, the middle a blend) so a striding leg never pushes through the hem and the skirt swings.
            hip_y = LEG_POS["L"].y - TORSO_Y
            if gco.y < hip_y + 0.05:
                wl = smoothstep((hip_y + 0.05 - gco.y) / 0.17) * 0.75
                sL = clamp01(0.5 - gco.x / 0.18)
                wmap = {k: v * (1 - wl) for k, v in wmap.items()}
                wmap["lLeg"] = wl * sL
                wmap["rLeg"] = wl * (1 - sL)
            # also tiny bleed to arms near shoulders
            for letter in ("L", "R"):
                sh = ARM_POS[letter]
                dist = (Vector((gco.x, gco.y, gco.z)) - sh).length
                if dist < 0.12:
                    bleed = (1 - dist / 0.12) * 0.35
                    pref = "l" if letter == "L" else "r"
                    wmap[f"{pref}Arm"] = wmap.get(f"{pref}Arm", 0) + bleed
                    wmap["torso"] = wmap.get("torso", 0) * (1 - bleed * 0.5)
        elif region == "head":
            wmap = weight_body(gco)
            # force mostly head
            wmap = {"head": max(0.85, wmap.get("head", 0)), "torso": min(0.15, wmap.get("torso", 0))}
        elif region in ("armL", "armR"):
            letter = region[-1]
            wmap = weight_arm(gco, letter)
            # Run 197: the shoulder cap stays half with the torso so it doesn't lift off the body when the arm swings.
            shy = ARM_POS[letter].y
            if gco.y > shy - 0.07:
                wt = smoothstep((gco.y - (shy - 0.07)) / 0.1) * 0.5
                wmap = {k: v * (1 - wt) for k, v in wmap.items()}
                wmap["torso"] = wt
        elif region in ("legL", "legR"):
            letter = region[-1]
            wmap = weight_leg(gco, letter)
        else:
            wmap = {"torso": 1.0}
        total = sum(wmap.values()) or 1.0
        for bn, w in wmap.items():
            obj.vertex_groups[bn].add([vi], w / total, "REPLACE")
    # armature modifier
    mod = obj.modifiers.new("skin", "ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True
    # parent to armature without inverse so rest pose aligns
    obj.parent = arm_obj
    skinned.append(obj)

# Lift torso-local regions into bodyLift space (legs are already there)
for o in skinned:
    if o.name in ("body", "head", "armL", "armR"):
        for v in o.data.vertices:
            v.co.z += TORSO_Y
bpy.context.view_layer.update()

final_tris = sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in skinned)
print("HERO_SKINNED_TRIS", final_tris, "MESHES", len(skinned), flush=True)
assert final_tris < 20000, final_tris

# Export
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_yup=True,
    export_animations=False,
    export_skins=True,
    export_def_bones=True,
    export_extras=True,
    export_apply=False,
)

with open(STATS, "w") as f:
    json.dump(
        {
            "triangles": final_tris,
            "meshes": [o.name for o in skinned],
            "bones": BONE_NAMES,
            "out": OUT,
        },
        f,
        indent=2,
    )
print("DONE", OUT, flush=True)
