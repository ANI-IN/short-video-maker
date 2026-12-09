"""Builds 'The Iron Regent' character from the CC0 Blender human base mesh.
- realistic male base body (Blender Foundation Human Base Meshes bundle, CC0)
- simple auto-weighted rig, posed with IK: both hands resting on a planted greatsword
- armour plates grown from the body surface (mask -> offset -> solidify), so they follow anatomy
- sculpted helm/face-mask from the head surface, swept horns, ember eye slits
- crimson cape: real cloth simulation settled on the body, then applied + animated wind folds
Everything is built at the origin (character space, floor z=0, facing -Y) under an empty, then the
caller moves/scales that empty into the set.
"""
import bpy, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BUNDLE = os.path.join(HERE, "..", "assets", "human-base-meshes", "bundle",
                      "human-base-meshes-bundle-v1.4.1", "human_base_meshes_bundle.blend")
R = math.radians


def _mat(name, base, metal=0.0, rough=0.5, emit=None, estr=0.0, bump=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1); p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    for k, v in kw.items(): p.inputs[k].default_value = v
    if bump:
        kind, scale, strength = bump
        if kind == "wave":  # quilted leather
            tx = nt.nodes.new("ShaderNodeTexWave"); tx.inputs["Scale"].default_value = scale
            tx.inputs["Distortion"].default_value = 1.5; out = tx.outputs["Fac"]
        else:  # worn / scratched metal
            tx = nt.nodes.new("ShaderNodeTexNoise"); tx.inputs["Scale"].default_value = scale
            tx.inputs["Detail"].default_value = 12; out = tx.outputs["Fac"]
            mr = nt.nodes.new("ShaderNodeMapRange")
            mr.inputs["To Min"].default_value = rough * 0.6; mr.inputs["To Max"].default_value = min(1, rough * 1.8)
            nt.links.new(out, mr.inputs["Value"]); nt.links.new(mr.outputs["Result"], p.inputs["Roughness"])
        b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength
        nt.links.new(out, b.inputs["Height"]); nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def _link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o


def build(sc, frames, eyes_mat):
    root = _link(bpy.data.objects.new("Regent", None))

    # ---------------------------------------------------------------- materials
    STEEL = _mat("BlackSteel", (0.035, 0.034, 0.036), metal=1.0, rough=0.28, bump=("noise", 90, 0.08))
    EDGE = _mat("BronzeEdge", (0.62, 0.38, 0.18), metal=1.0, rough=0.25, bump=("noise", 150, 0.05))
    MASK = _mat("MaskSteel", (0.05, 0.048, 0.05), metal=1.0, rough=0.16, bump=("noise", 200, 0.03))
    SUIT = _mat("Leather", (0.018, 0.014, 0.013), rough=0.6, bump=("wave", 28, 0.25),
                **{"Coat Weight": 0.15, "Coat Roughness": 0.4})
    CAPE = _mat("CapeVelvet", (0.16, 0.006, 0.012), rough=0.8, bump=("noise", 60, 0.15),
                **{"Sheen Weight": 0.8, "Sheen Roughness": 0.35, "Sheen Tint": (0.9, 0.25, 0.2, 1)})
    CAPE_IN = _mat("CapeLining", (0.01, 0.008, 0.008), rough=0.7)

    # ---------------------------------------------------------------- body
    with bpy.data.libraries.load(BUNDLE) as (src, dst):
        dst.objects = ["GEO-body_male_realistic"]
    body = dst.objects[0]; _link(body)
    body.name = "RegentBody"; body.rotation_euler = (0, 0, 0); body.location = (0, 0, 0)
    for m in list(body.modifiers): body.modifiers.remove(m)   # drop multires; subsurf after rig instead
    body.data.materials.clear(); body.data.materials.append(SUIT)
    for p in body.data.polygons: p.use_smooth = True

    # region vertex groups, from rest-pose coordinates
    regions = {
        "helm":     lambda v, ax: v.z > 1.47,
        "gorget":   lambda v, ax: 1.34 < v.z <= 1.45 and ax < 0.12,
        "chest":    lambda v, ax: 1.02 < v.z < 1.40 and ax < 0.165,
        "pauldron": lambda v, ax: 1.18 < v.z < 1.47 and ax > 0.135 and not (ax > 0.24 and v.z < 1.26),
        "vambrace": lambda v, ax: 0.29 < ax < 0.37 and 0.86 < v.z < 1.12,
        "gauntlet": lambda v, ax: ax >= 0.365 and v.z < 0.98,
        "faulds":   lambda v, ax: 0.74 < v.z < 1.0 and ax < 0.21,
        "cuisse":   lambda v, ax: 0.52 < v.z < 0.73 and ax < 0.2,
        "greave":   lambda v, ax: 0.07 < v.z < 0.47 and ax < 0.2,
        "sabaton":  lambda v, ax: v.z <= 0.075,
    }
    for name, test in regions.items():
        vg = body.vertex_groups.new(name=name)
        idx = [v.index for v in body.data.vertices if test(v.co, abs(v.co.x))]
        vg.add(idx, 1.0, "REPLACE")

    # ---------------------------------------------------------------- rig
    arm_d = bpy.data.armatures.new("RegentRig"); rig = _link(bpy.data.objects.new("RegentRig", arm_d), root)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_d.edit_bones
    def bone(n, h, t, parent=None):
        b = eb.new(n); b.head = h; b.tail = t
        if parent: b.parent = eb[parent]
        return b
    bone("hips", (0, 0, 0.92), (0, 0, 1.08)); bone("spine", (0, 0, 1.08), (0, 0, 1.25), "hips")
    bone("chest", (0, 0, 1.25), (0, 0, 1.42), "spine"); bone("neck", (0, 0, 1.42), (0, -0.01, 1.53), "chest")
    bone("head", (0, -0.01, 1.53), (0, -0.01, 1.76), "neck")
    for s, sx in (("L", 1), ("R", -1)):
        bone(f"shoulder.{s}", (0.03 * sx, 0, 1.41), (0.17 * sx, 0.01, 1.38), "chest")
        bone(f"upper_arm.{s}", (0.17 * sx, 0.01, 1.38), (0.29 * sx, 0.0, 1.11), f"shoulder.{s}")
        bone(f"forearm.{s}", (0.29 * sx, 0.0, 1.11), (0.37 * sx, -0.06, 0.89), f"upper_arm.{s}")
        bone(f"hand.{s}", (0.37 * sx, -0.06, 0.89), (0.42 * sx, -0.1, 0.74), f"forearm.{s}")
        bone(f"thigh.{s}", (0.09 * sx, 0, 0.92), (0.1 * sx, -0.02, 0.49), "hips")
        bone(f"shin.{s}", (0.1 * sx, -0.02, 0.49), (0.11 * sx, 0.02, 0.08), f"thigh.{s}")
        bone(f"foot.{s}", (0.11 * sx, 0.02, 0.08), (0.11 * sx, -0.12, 0.02), f"shin.{s}")
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT"); body.select_set(True); rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # pose: hands rest on the sword pommel (IK), elbows flared out and back
    def empty(n, loc):
        e = _link(bpy.data.objects.new(n, None), root); e.location = loc; return e
    POMMEL = Vector((0, -0.27, 1.08))
    for s, sx in (("L", 1), ("R", -1)):
        tgt = empty(f"Grip.{s}", (0.03 * sx, -0.26, 1.0 - 0.03 * (sx > 0)))
        pole = empty(f"Pole.{s}", (0.55 * sx, 0.35, 1.15))
        ik = rig.pose.bones[f"forearm.{s}"].constraints.new("IK")
        ik.target = tgt; ik.pole_target = pole; ik.chain_count = 2; ik.pole_angle = R(90)
        hb = rig.pose.bones[f"hand.{s}"]; hb.rotation_mode = "XYZ"; hb.rotation_euler = (R(-20), 0, 0)
    # slight weight shift + head performance: bowed, then lifts to camera on the lightning at 19.5 s
    rig.pose.bones["hips"].rotation_mode = "XYZ"; rig.pose.bones["hips"].rotation_euler = (0, R(2), 0)
    hd = rig.pose.bones["head"]; hd.rotation_mode = "XYZ"
    nk = rig.pose.bones["neck"]; nk.rotation_mode = "XYZ"
    fps = sc.render.fps
    for t0, a in ((0, 14), (18.8, 13), (19.6, 1), (21, -2), (30, -2)):
        f = int(t0 * fps) + 1
        hd.rotation_euler = (R(a * 0.6), 0, 0); hd.keyframe_insert("rotation_euler", frame=f)
        nk.rotation_euler = (R(a * 0.4), 0, 0); nk.keyframe_insert("rotation_euler", frame=f)
    ch = rig.pose.bones["chest"]; ch.rotation_mode = "XYZ"
    for k in range(0, frames + 1, 60):  # slow breathing
        ch.rotation_euler = (R(-1.2 if (k // 60) % 2 else 0.4), 0, 0); ch.keyframe_insert("rotation_euler", frame=k + 1)

    hm = body.modifiers.new("HideHead", "MASK"); hm.vertex_group = "helm"; hm.invert_vertex_group = True
    sub = body.modifiers.new("Sub", "SUBSURF"); sub.levels = 1; sub.render_levels = 2

    # ---------------------------------------------------------------- armour plates grown from the body
    plates = {  # name: (offset m, thickness m, smooth factor)
        "chest": (0.022, 0.010, 0.6), "gorget": (0.03, 0.008, 0.5), "pauldron": (0.035, 0.010, 0.8),
        "vambrace": (0.014, 0.007, 0.4), "gauntlet": (0.008, 0.005, 0.2), "faulds": (0.03, 0.008, 0.5),
        "cuisse": (0.016, 0.007, 0.5), "greave": (0.014, 0.007, 0.5), "sabaton": (0.012, 0.006, 0.3),
        "helm": (0.02, 0.012, 1.0),
    }
    helm_center = _link(bpy.data.objects.new("HelmCenter", None))
    helm_center.location = (0, -0.01, 1.585)
    bpy.context.view_layer.update(); mwc = helm_center.matrix_world.copy()
    helm_center.parent = rig; helm_center.parent_type = "BONE"; helm_center.parent_bone = "head"
    bpy.context.view_layer.update(); helm_center.matrix_world = mwc
    armour = []
    for name, (off, thick, smooth) in plates.items():
        o = body.copy(); o.data = body.data.copy(); o.name = f"Armour_{name}"; _link(o)
        o.parent = rig; o.matrix_parent_inverse = body.matrix_parent_inverse.copy()
        for m in list(o.modifiers):
            if m.type != "ARMATURE": o.modifiers.remove(m)  # drop HideHead/Sub copied from the body
        o.data.materials.clear()
        o.data.materials.append(MASK if name == "helm" else STEEL); o.data.materials.append(EDGE)
        mk = o.modifiers.new("Mask", "MASK"); mk.vertex_group = name
        if name == "helm":  # round the face into a closed great-helm (no face features)
            cast = o.modifiers.new("Cast", "CAST"); cast.cast_type = "SPHERE"; cast.factor = 1.0
            cast.object = helm_center; cast.use_x = cast.use_y = cast.use_z = True
        if smooth:
            sm = o.modifiers.new("Smooth", "SMOOTH"); sm.factor = smooth; sm.iterations = 6 if name != "helm" else 30
        d = o.modifiers.new("Offset", "DISPLACE"); d.mid_level = 0.0; d.strength = off; d.direction = "NORMAL"
        so = o.modifiers.new("Solid", "SOLIDIFY"); so.thickness = thick; so.offset = 1.0
        so.use_rim = True; so.material_offset_rim = 1; so.use_even_offset = False
        so.use_quality_normals = True; so.thickness_clamp = 1.0
        ss = o.modifiers.new("Sub", "SUBSURF"); ss.levels = 1; ss.render_levels = 2
        armour.append(o)

    # ---------------------------------------------------------------- head pieces (follow the head bone)
    def to_head(o):
        o.parent = rig; o.parent_type = "BONE"; o.parent_bone = "head"
        o.matrix_world = o.matrix_world  # keep placement (set after parenting below)
    head_items = []
    def add_cone(loc, r1, depth, rot, m):
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r1, radius2=0.002, depth=depth, location=loc, rotation=rot)
        o = bpy.context.object; o.data.materials.append(m)
        for p in o.data.polygons: p.use_smooth = True
        sd = o.modifiers.new("Sub", "SUBSURF"); sd.levels = 2; head_items.append(o); return o
    for sx in (1, -1):  # swept-back horns, two segments each for a curve
        add_cone((0.125 * sx, 0.03, 1.73), 0.026, 0.2, (R(-55), R(40 * sx), 0), EDGE)
    for x, h in ((-0.035, 0.07), (0, 0.11), (0.035, 0.07)):  # brow crown points
        add_cone((x, -0.115, 1.655 + h / 2), 0.01, h, (R(-25), 0, 0), EDGE)
    bpy.ops.mesh.primitive_cube_add(location=(0, -0.143, 1.555), rotation=(R(8), 0, 0))  # central bronze crest
    o = bpy.context.object; o.scale = (0.004, 0.012, 0.06); o.data.materials.append(EDGE)
    b = o.modifiers.new("Bev", "BEVEL"); b.width = 0.004; b.segments = 2; head_items.append(o)
    for sx in (1, -1):  # ember eye slits, angled into a scowl
        bpy.ops.mesh.primitive_cube_add(location=(0.036 * sx, -0.146, 1.598), rotation=(R(-8), R(-14 * sx), R(-6 * sx)))
        o = bpy.context.object; o.scale = (0.019, 0.004, 0.0032); o.data.materials.append(eyes_mat); head_items.append(o)
    bpy.context.view_layer.update()
    for o in head_items:
        mw = o.matrix_world.copy()
        o.parent = rig; o.parent_type = "BONE"; o.parent_bone = "head"
        bpy.context.view_layer.update()
        o.matrix_world = mw

    # ---------------------------------------------------------------- greatsword, planted point-down
    sword = []
    def part(kind, loc, scale, m, rot=(0, 0, 0), bevel=0.003):
        if kind == "cube": bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
        elif kind == "cyl": bpy.ops.mesh.primitive_cylinder_add(vertices=32, location=loc, rotation=rot)
        else: bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=loc, rotation=rot)
        o = bpy.context.object; o.scale = scale; bpy.ops.object.transform_apply(scale=True)
        o.data.materials.append(m)
        if bevel: b = o.modifiers.new("Bev", "BEVEL"); b.width = bevel; b.segments = 3
        for p in o.data.polygons: p.use_smooth = kind != "cube"
        o.parent = root; sword.append(o); return o
    BLADE = _mat("Blade", (0.5, 0.5, 0.52), metal=1.0, rough=0.18, bump=("noise", 300, 0.02))
    part("cube", (0, -0.27, 0.47), (0.028, 0.006, 0.45), BLADE, bevel=0.004)           # blade
    part("cube", (0, -0.27, 0.93), (0.19, 0.022, 0.018), EDGE, bevel=0.008)            # cross-guard
    for sx in (1, -1): part("cube", (0.19 * sx, -0.27, 0.955), (0.012, 0.018, 0.035), EDGE, rot=(0, R(25 * sx), 0))
    part("cyl", (0, -0.27, 1.01), (0.017, 0.017, 0.075), _mat("Grip", (0.02, 0.012, 0.01), rough=0.7, bump=("wave", 120, 0.4)), bevel=0)
    part("sph", POMMEL, (0.035, 0.035, 0.03), EDGE, bevel=0)

    # ---------------------------------------------------------------- cape: cloth simulation on the posed body
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=36, y_subdivisions=56, size=1.0, location=(0, 0, 0))
    cape = bpy.context.object; cape.name = "Cape"
    for v in cape.data.vertices:  # grid in XY (-0.5..0.5) -> hang it in XZ behind the shoulders
        u, w = v.co.x, v.co.y + 0.5                     # w: 0 bottom .. 1 top
        x = u * (0.48 + 0.6 * (1 - w))                   # narrow at shoulders, wide at the hem
        z = 1.44 - (1 - w) * 1.62
        y = 0.13 + 0.06 * (1 - w)
        if w > 0.97:  # collar edge wraps forward over the pauldrons
            y -= 0.05 * (abs(u) * 2) ** 2
        v.co = (x, y, z)
    pin = cape.vertex_groups.new(name="pin")
    top = [v.index for v in cape.data.vertices if v.co.z > 1.43]
    pin.add(top, 1.0, "REPLACE")
    cape.data.materials.append(CAPE); cape.data.materials.append(CAPE_IN)
    for p in cape.data.polygons: p.use_smooth = True
    cl = cape.modifiers.new("Cloth", "CLOTH"); cs = cl.settings
    cs.quality = 10; cs.mass = 0.6; cs.tension_stiffness = 40; cs.compression_stiffness = 40
    cs.bending_stiffness = 4.0; cs.air_damping = 2.0; cs.vertex_group_mass = "pin"
    cl.collision_settings.distance_min = 0.008; cl.collision_settings.use_self_collision = False
    for o in [body] + armour:
        if o.name in ("RegentBody", "Armour_pauldron", "Armour_chest", "Armour_faulds", "Armour_cuisse", "Armour_greave"):
            o.modifiers.new("Collision", "COLLISION"); o.collision.thickness_outer = 0.012
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0)); floor = bpy.context.object
    floor.modifiers.new("Collision", "COLLISION"); floor.hide_render = True
    cl.point_cache.frame_start = 1; cl.point_cache.frame_end = 90
    for f in range(1, 91): sc.frame_set(f)   # settle the cloth
    bpy.context.view_layer.objects.active = cape
    bpy.ops.object.modifier_apply(modifier="Cloth")
    for o in [body] + armour + [floor]:
        for m in list(o.modifiers):
            if m.type == "COLLISION": o.modifiers.remove(m)
    bpy.data.objects.remove(floor)
    sc.frame_set(1)
    # wind: animated noise displacement, weighted to the lower cape
    flow = cape.vertex_groups.new(name="flow")
    zs = [v.co.z for v in cape.data.vertices]; z0, z1 = min(zs), max(zs)
    for v in cape.data.vertices: flow.add([v.index], (1 - (v.co.z - z0) / (z1 - z0)) ** 1.5, "REPLACE")
    tex = bpy.data.textures.new("Wind", "CLOUDS"); tex.noise_scale = 0.45; tex.noise_depth = 2
    wind = _link(bpy.data.objects.new("WindDriver", None))
    wind.location = (0, 0, 0); wind.keyframe_insert("location", frame=1)
    wind.location = (0.6, 0.3, 1.8); wind.keyframe_insert("location", frame=frames)
    d = cape.modifiers.new("Wind", "DISPLACE"); d.texture = tex; d.texture_coords = "OBJECT"
    d.texture_coords_object = wind; d.strength = 0.06; d.vertex_group = "flow"; d.direction = "NORMAL"
    so = cape.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.008; so.material_offset = 1
    ss = cape.modifiers.new("Sub", "SUBSURF"); ss.levels = 1; ss.render_levels = 2
    cape.parent = root

    # parent remaining loose bits to the root
    for o in (body,):
        pass  # body/armour already under rig, rig under root
    return root, rig
