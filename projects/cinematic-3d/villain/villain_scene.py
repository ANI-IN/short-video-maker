"""'The Iron Regent' - 30 s original villain teaser (original character, no IP).
A horned, face-plated tyrant on a spiked throne in a fog-filled hall, lit by storm light.
Five shots via camera markers:
  1  0-6 s   dolly down the aisle toward the throne (silhouette, lightning)
  2  6-12 s  low-angle crane on the seated figure
  3  12-18 s close-up on the face-plate, eyes ignite
  4  18-24 s slow orbit, embers rising, lightning burst
  5  24-30 s title reveal in the fog
Run: blender -b --factory-startup --python villain_scene.py -- [--preview] [--stills] [--render] [x.blend]
"""
import bpy, json, math, os, sys, random
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in argv
CFG = json.load(open(os.path.join(HERE, "villain_settings.json")))
R = CFG["preview" if PREVIEW else "final"]
random.seed(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
FPS = CFG["fps"]; F = CFG["frames"]
sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, F
def fr(sec): return int(round(sec * FPS)) + 1

# ------------------------------------------------------------ render settings
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
try: prefs.refresh_devices()
except Exception: prefs.get_devices()
for d in prefs.devices: d.use = (d.type == "METAL")
c = sc.cycles
c.device = "GPU"; c.samples = R["samples"]; c.use_adaptive_sampling = True
c.adaptive_threshold = R["noise_threshold"]; c.use_denoising = True
c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.denoising_prefilter = "ACCURATE"
try: c.denoising_use_gpu = True
except Exception: pass
c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.volume_bounces = 0
c.caustics_reflective = c.caustics_refractive = False
c.blur_glossy = 1.0; c.sample_clamp_indirect = 4.0
c.volume_step_rate = R["volume_step_rate"]; c.volume_max_steps = 256
sc.render.use_persistent_data = True
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.5
sc.render.resolution_x, sc.render.resolution_y = R["res"]
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_depth = "16"
sc.render.filepath = os.path.join(HERE, "frames", "f_")

w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.002, 0.003, 0.005, 1)

# ------------------------------------------------------------ helpers
def mat(name, base, metal=0.0, rough=0.5, emit=None, estr=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1); p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    for k, v in kw.items(): p.inputs[k].default_value = v
    return m

def add_noise_bump(m, scale=40, strength=0.25):
    nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 8
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength
    nt.links.new(n.outputs["Fac"], b.inputs["Height"]); nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    # roughness variation (worn metal / stone)
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = max(0, p.inputs["Roughness"].default_value - 0.15)
    mr.inputs["To Max"].default_value = min(1, p.inputs["Roughness"].default_value + 0.2)
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"]); nt.links.new(mr.outputs["Result"], p.inputs["Roughness"])
    return m

IRON = add_noise_bump(mat("Iron", (0.045, 0.045, 0.05), metal=1.0, rough=0.3), 60, 0.12)
TRIM = add_noise_bump(mat("Bronze", (0.55, 0.32, 0.16), metal=1.0, rough=0.3), 80, 0.1)
CLOAK = add_noise_bump(mat("Cloak", (0.2, 0.012, 0.018), rough=0.75, **{"Sheen Weight": 0.6, "Sheen Tint": (0.6, 0.15, 0.12, 1)}), 120, 0.4)
STONE = add_noise_bump(mat("Stone", (0.05, 0.048, 0.046), rough=0.8), 6, 0.6)
FLOOR = add_noise_bump(mat("Floor", (0.03, 0.03, 0.032), rough=0.3), 3, 0.3)
EYES = mat("Eyes", (0, 0, 0), emit=(1.0, 0.18, 0.03), estr=0.0)
EMBER = mat("Ember", (0, 0, 0), emit=(1.0, 0.35, 0.06), estr=6.0)

def obj(o, m, smooth=True, bevel=0.0):
    o.data.materials.append(m)
    if smooth:
        for poly in o.data.polygons: poly.use_smooth = True
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    return o
def cube(loc, size, m, rot=(0, 0, 0), bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); bpy.ops.object.transform_apply(scale=True)
    return obj(o, m, smooth=False, bevel=bevel)
def sphere(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = scale; return obj(o, m)
def cone(loc, r1, depth, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r1, radius2=0.0, depth=depth, location=loc, rotation=rot)
    return obj(bpy.context.object, m)
def cyl(loc, r, depth, m, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = scale; return obj(o, m)
R_ = math.radians

# ------------------------------------------------------------ hall
cube((0, 0, -0.05), (16, 60, 0.1), FLOOR, bevel=0)
# dais steps
for i in range(3):
    cube((0, 14 + i * 0.7, 0.15 + i * 0.3), (7 - i * 1.4, 4.0 - i * 0.7, 0.3 + i * 0.6), STONE, bevel=0.03)
# colonnade: two rows of tall pillars with tall window gaps behind
for side in (-1, 1):
    for i in range(9):
        y = -12 + i * 3.4
        cyl((side * 4.2, y, 5), 0.42, 10, STONE)
        cube((side * 4.2, y, 0.25), (1.2, 1.2, 0.5), STONE); cube((side * 4.2, y, 9.9), (1.2, 1.2, 0.4), STONE)
    # outer wall, broken into tall windows (gaps let storm light in)
    for i in range(9):
        y = -12 + i * 3.4
        cube((side * 7.0, y, 6), (0.6, 1.6, 12), STONE, bevel=0.02)
cube((0, 19.5, 6), (16, 0.8, 12), STONE, bevel=0)     # back wall
cube((0, 2, 12.4), (16, 36, 0.6), STONE, bevel=0)     # ceiling

# ------------------------------------------------------------ throne (at y=15.6, seat height ~1.9)
TY, TZ = 15.9, 1.35
cube((0, TY + 0.1, TZ + 0.35), (1.9, 1.3, 0.5), IRON, bevel=0.05)          # seat block
cube((0, TY + 0.75, TZ + 2.4), (2.0, 0.35, 4.2), IRON, bevel=0.06)          # high back
for x in (-0.85, 0.85):
    cube((x, TY + 0.05, TZ + 0.95), (0.32, 1.3, 0.7), IRON, bevel=0.04)    # armrests
    cube((x, TY - 0.55, TZ + 1.35), (0.36, 0.36, 0.12), TRIM, bevel=0.02)
for i, (x, h) in enumerate([(-0.85, 1.6), (-0.45, 2.3), (0, 3.0), (0.45, 2.3), (0.85, 1.6)]):
    cone((x, TY + 0.75, TZ + 4.5 + h / 2), 0.16, h, IRON)                     # spiked crown of throne
cube((0, TY + 0.58, TZ + 2.4), (0.08, 0.05, 3.8), TRIM, bevel=0.01)          # bronze spine inlay

# ------------------------------------------------------------ the Regent (CC0 base body, see regent.py)
sys.path.insert(0, HERE)
import importlib, regent; importlib.reload(regent)
REG_LOC, REG_SCALE = Vector((0, 14.55, 1.5)), 1.2
reg_root, reg_rig = regent.build(sc, F, EYES)
reg_root.location = REG_LOC; reg_root.scale = (REG_SCALE,) * 3
bpy.context.view_layer.update()
FZ = REG_LOC.z + 0.95 * REG_SCALE                                  # hip height (used by light targets)
HEAD = REG_LOC + Vector((0, -0.04, 1.60)) * REG_SCALE              # eye line, world space

# ------------------------------------------------------------ fog volume
bpy.ops.mesh.primitive_cube_add(location=(0, 2, 6)); fog = bpy.context.object
fog.scale = (7.6, 18.5, 6.1)
fm = bpy.data.materials.new("Fog"); fm.use_nodes = True; nt = fm.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
pv = nt.nodes.new("ShaderNodeVolumePrincipled")
pv.inputs["Density"].default_value = R["fog_density"]; pv.inputs["Anisotropy"].default_value = 0.55
pv.inputs["Color"].default_value = (0.75, 0.8, 0.9, 1)
nt.links.new(pv.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
fog.data.materials.append(fm)

# ------------------------------------------------------------ lights
def light(kind, name, loc, energy, color, rot=None, size=None, spot=None, target=None):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    if size and kind == "AREA": d.shape = "RECTANGLE"; d.size, d.size_y = size
    if spot: d.spot_size = R_(spot); d.spot_blend = 0.4
    if kind in ("SPOT", "POINT"): d.shadow_soft_size = 0.15
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
    if rot: o.rotation_euler = [R_(a) for a in rot]
    if target is not None:
        tc = o.constraints.new("TRACK_TO"); tc.target = target; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
    return o
def aisle(x, y):
    e = bpy.data.objects.new("AisleT", None); sc.collection.objects.link(e); e.location = (x, y, 0); return e
thr_t = bpy.data.objects.new("ThroneTarget", None); sc.collection.objects.link(thr_t); thr_t.location = (0, REG_LOC.y, REG_LOC.z + 1.3)
# cold storm light through the windows (shafts in the fog)
for side in (-1, 1):
    for i in (1, 4, 7):
        light("SPOT", f"Win{side}{i}", (side * 9.5, -12 + i * 3.4 + 1.7, 11), 9000, (0.55, 0.68, 1.0),
              spot=18, target=aisle(-side * 1.5, -12 + i * 3.4 + 3.5))
# hero lights
key = light("SPOT", "Key", (-3.5, TY - 5, 7), 450, (1.0, 0.78, 0.6), spot=18, target=thr_t)
head_rim = bpy.data.objects.new("HeadRimT", None); sc.collection.objects.link(head_rim); head_rim.location = (0, REG_LOC.y, HEAD.z - 0.3)
for s_ in (-1, 1):
    rl_ = light("SPOT", f"Rim{s_}", (s_ * 2.2, REG_LOC.y + 2.2, HEAD.z + 1.0), 900, (0.5, 0.65, 1.0), spot=25, target=head_rim)
    rl_.visible_volume_scatter = False  # edge light only, no visible cone in the fog
brazier = []
for s in (-1, 1):  # fire bowls by the throne
    cyl((s * 2.6, TY - 2.6, 1.5), 0.35, 0.25, TRIM); cyl((s * 2.6, TY - 2.6, 0.75), 0.07, 1.4, IRON)
    brazier.append(light("POINT", f"Fire{s}", (s * 2.6, TY - 2.6, 1.9), 300, (1.0, 0.45, 0.12)))
# lightning: big cold area light outside a window, flashing
bolt = light("AREA", "Lightning", (-11, 4, 9), 0, (0.75, 0.85, 1.0), rot=(0, -70, 0), size=(6, 10))
flashes = [(2.4, 1.0), (2.6, 0.5), (9.2, 1.0), (19.5, 1.0), (19.7, 0.6), (19.95, 1.0), (24.2, 0.8)]
bolt.data.energy = 0; bolt.data.keyframe_insert("energy", frame=1)
for t0, a in flashes:
    f0 = fr(t0)
    for df, e in ((-1, 0), (0, 60000 * a), (1, 15000 * a), (2, 40000 * a), (4, 0)):
        bolt.data.energy = e; bolt.data.keyframe_insert("energy", frame=f0 + df)
# fire flicker
for b in brazier:
    for f in range(1, F + 1, 3):
        b.data.energy = 110 + random.uniform(-35, 35); b.data.keyframe_insert("energy", frame=f)
# eyes ignite at 14 s, flare at 20 s
pe = EYES.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
for t0, v in ((0, 0), (13.8, 0), (15.0, 40), (19.4, 25), (20.0, 120), (21.0, 40), (30, 40)):
    pe.default_value = v; pe.keyframe_insert("default_value", frame=fr(t0))
eye_l = light("POINT", "EyeGlow", HEAD + Vector((0, -0.5, 0.0)), 0, (1.0, 0.2, 0.05))
for t0, v in ((0, 0), (13.8, 0), (15.0, 0.6), (20.0, 2.0), (21.0, 0.6)):
    eye_l.data.energy = v; eye_l.data.keyframe_insert("energy", frame=fr(t0))

# ------------------------------------------------------------ embers (geometry nodes, rising + drifting)
ng = bpy.data.node_groups.new("Embers", "GeometryNodeTree")
ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
N, L = ng.nodes, ng.links
gout = N.new("NodeGroupOutput")
pts = N.new("GeometryNodePoints"); pts.inputs["Count"].default_value = 220
rp = N.new("FunctionNodeRandomValue"); rp.data_type = "FLOAT_VECTOR"
rp.inputs["Min"].default_value = (-3.0, TY - 4, 0); rp.inputs["Max"].default_value = (3.0, TY + 0.5, 1)
rs = N.new("FunctionNodeRandomValue"); rs.data_type = "FLOAT"
for so in rs.inputs:
    if so.type == "VALUE" and so.name == "Min": so.default_value = 0.25
    if so.type == "VALUE" and so.name == "Max": so.default_value = 0.7
rs_out = [o for o in rs.outputs if o.type == "VALUE"][0]
rs.inputs["Seed"].default_value = 5
t = N.new("GeometryNodeInputSceneTime")
sep = N.new("ShaderNodeSeparateXYZ"); comb = N.new("ShaderNodeCombineXYZ")
# z = (z0*6 + t*speed) mod 6 ; x drifts with sin
zt = N.new("ShaderNodeMath"); zt.operation = "MULTIPLY"
z0 = N.new("ShaderNodeMath"); z0.operation = "MULTIPLY"; z0.inputs[1].default_value = 6
zs = N.new("ShaderNodeMath"); zs.operation = "ADD"
zm = N.new("ShaderNodeMath"); zm.operation = "FLOORED_MODULO"; zm.inputs[1].default_value = 6
xs = N.new("ShaderNodeMath"); xs.operation = "SINE"
xin = N.new("ShaderNodeMath"); xin.operation = "MULTIPLY_ADD"; xin.inputs[1].default_value = 0.9
xa = N.new("ShaderNodeMath"); xa.operation = "MULTIPLY_ADD"; xa.inputs[1].default_value = 0.25
L.new([o for o in rp.outputs if o.type == "VECTOR"][0], sep.inputs[0])
L.new(t.outputs["Seconds"], zt.inputs[0]); L.new(rs_out, zt.inputs[1])
L.new(sep.outputs["Z"], z0.inputs[0]); L.new(z0.outputs[0], zs.inputs[0]); L.new(zt.outputs[0], zs.inputs[1])
L.new(zs.outputs[0], zm.inputs[0])
L.new(t.outputs["Seconds"], xin.inputs[0]); L.new(sep.outputs["Y"], xin.inputs[2]); L.new(xin.outputs[0], xs.inputs[0])
L.new(xs.outputs[0], xa.inputs[0]); L.new(sep.outputs["X"], xa.inputs[2])
L.new(xa.outputs[0], comb.inputs["X"]); L.new(sep.outputs["Y"], comb.inputs["Y"]); L.new(zm.outputs[0], comb.inputs["Z"])
L.new(comb.outputs[0], pts.inputs["Position"])
ico = N.new("GeometryNodeMeshIcoSphere"); ico.inputs["Radius"].default_value = 0.0055; ico.inputs["Subdivisions"].default_value = 1
inst = N.new("GeometryNodeInstanceOnPoints")
sm = N.new("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = EMBER
L.new(pts.outputs["Points"], inst.inputs["Points"]); L.new(ico.outputs["Mesh"], inst.inputs["Instance"])
L.new(inst.outputs["Instances"], sm.inputs["Geometry"]); L.new(sm.outputs["Geometry"], gout.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=0.1, location=(0, 0, 0)); emb = bpy.context.object; emb.name = "Embers"
emb.modifiers.new("GN", "NODES").node_group = ng
emb.data.materials.append(EMBER)

# ------------------------------------------------------------ title
bpy.ops.object.text_add(location=(0, TY - 7.0, 2.6), rotation=(R_(90), 0, 0))
title = bpy.context.object; title.data.body = "THE IRON REGENT"
title.data.align_x = "CENTER"; title.data.align_y = "CENTER"; title.data.size = 0.3
title.data.extrude = 0.04; title.data.bevel_depth = 0.008; title.data.space_character = 1.25
title.data.materials.append(mat("TitleMetal", (0.8, 0.5, 0.25), metal=1.0, rough=0.25))
title.hide_render = True; title.keyframe_insert("hide_render", frame=1)
title.hide_render = False; title.keyframe_insert("hide_render", frame=fr(24.0))
title_l = light("AREA", "TitleSweep", (-6, TY - 8.5, 3.6), 0, (1.0, 0.8, 0.6), rot=(70, 0, -40), size=(1.2, 1.2))
for t0, x, e in ((24.0, -6, 0), (25.0, -4, 900), (28.5, 5, 900), (30, 6, 400)):
    title_l.location.x = x; title_l.keyframe_insert("location", frame=fr(t0))
    title_l.data.energy = e; title_l.data.keyframe_insert("energy", frame=fr(t0))

# ------------------------------------------------------------ cameras + shot markers
def camera(name, lens, focus, fstop):
    d = bpy.data.cameras.new(name); o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    d.lens = lens; d.dof.use_dof = True; d.dof.focus_object = focus; d.dof.aperture_fstop = fstop
    d.dof.aperture_blades = 6; d.clip_end = 200
    return o
def keyframes(o, path, keys):
    for t0, v in keys:
        setattr(o, path, v); o.keyframe_insert(path, frame=fr(t0))
def aim(o, target):
    c = o.constraints.new("TRACK_TO"); c.target = target; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"
head_e = bpy.data.objects.new("HeadT", None); sc.collection.objects.link(head_e); head_e.location = HEAD
title_e = bpy.data.objects.new("TitleT", None); sc.collection.objects.link(title_e); title_e.location = (0, TY - 7.0, 2.6)

c1 = camera("Shot1_Aisle", 32, thr_t, 4.0); aim(c1, thr_t)
keyframes(c1, "location", [(0, (0, -13, 2.2)), (6.2, (0, 0.5, 2.0))])
c2 = camera("Shot2_LowCrane", 28, thr_t, 2.8); aim(c2, head_e)
keyframes(c2, "location", [(6, (2.6, TY - 6.5, 0.4)), (12.2, (1.4, TY - 5.0, 1.6))])
c3 = camera("Shot3_Face", 60, head_e, 2.0); aim(c3, head_e)
keyframes(c3, "location", [(12, (0.6, REG_LOC.y - 3.6, HEAD.z - 0.35)), (18.2, (0.15, REG_LOC.y - 2.6, HEAD.z - 0.15))])
c4 = camera("Shot4_Orbit", 40, head_e, 2.5); aim(c4, thr_t)
orb = [(18 + k * 1.55, (5.5 * math.sin(R_(-50 + k * 18)), TY - 5.5 * math.cos(R_(-50 + k * 18)), 1.8 + k * 0.15)) for k in range(5)]
keyframes(c4, "location", orb)
c5 = camera("Shot5_Title", 40, title_e, 3.5); aim(c5, title_e)
keyframes(c5, "location", [(24, (0, TY - 14.0, 2.5)), (30.2, (0, TY - 12.8, 2.6))])
for t0, cam in ((0, c1), (6, c2), (12, c3), (18, c4), (24, c5)):
    m = sc.timeline_markers.new(cam.name, frame=fr(t0)); m.camera = cam
sc.camera = c1

# smooth (eased) camera motion; linear for the orbit so it never stalls
def fcurves(o):
    ad = o.animation_data
    if not (ad and ad.action): return []
    try: return list(ad.action.fcurves)
    except AttributeError:
        return [fc for l in ad.action.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]
for cam in (c1, c2, c3, c5):
    for fc in fcurves(cam):
        for k in fc.keyframe_points: k.interpolation = "BEZIER"; k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
for o in (bolt.data,):
    for fc in fcurves(o):
        for k in fc.keyframe_points: k.interpolation = "LINEAR"

# ------------------------------------------------------------ compositor: bloom
try:
    tree = bpy.data.node_groups.new("Comp", "CompositorNodeTree"); sc.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = tree.nodes.new("CompositorNodeRLayers"); gl = tree.nodes.new("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 0.8), ("Strength", 0.5), ("Size", 0.7)):
        if k in gl.inputs: gl.inputs[k].default_value = v
    o = tree.nodes.new("NodeGroupOutput")
    tree.links.new(rl.outputs["Image"], gl.inputs["Image"]); tree.links.new(gl.outputs["Image"], o.inputs[0])
except Exception as e:
    print("compositor skipped:", e)

# ------------------------------------------------------------ actions
for a in argv:
    if a.endswith(".blend"): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, a))
if "--stills" in argv:
    import time
    os.makedirs(os.path.join(HERE, "preview"), exist_ok=True)
    for t0 in CFG["still_times"]:
        f = fr(t0); sc.frame_set(f)
        sc.render.filepath = os.path.join(HERE, "preview", f"still_{f:04d}.png")
        t1 = time.time(); bpy.ops.render.render(write_still=True); print("STILL", f, round(time.time() - t1, 1), "s")
if "--render" in argv:
    sc.render.use_overwrite = False; sc.render.use_placeholder = True
    bpy.ops.render.render(animation=True)
print("villain scene built", R)
