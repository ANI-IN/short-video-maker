"""Cinematic 3D sample: "Monolith Field".
A procedural field of pillars (geometry nodes) breathing like a wave, with a
glass-and-gold sphere hovering above it. Slow dolly-in camera with depth of field.

Run (headless):
  blender -b --factory-startup --python scene.py -- [--preview] [--save scene.blend]
Then render with render.sh. All settings live in render_settings.json.
"""
import bpy, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in argv
CFG = json.load(open(os.path.join(HERE, "render_settings.json")))
R = CFG["preview" if PREVIEW else "final"]

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = CFG["fps"]
sc.frame_start, sc.frame_end = 1, CFG["frames"]
F = CFG["frames"]

# ---------------------------------------------------------------- render
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
try:
    prefs.refresh_devices()
except Exception:
    prefs.get_devices()
print("DEVICES", [(d.name, d.type) for d in prefs.devices])
for d in prefs.devices:
    d.use = (d.type == "METAL") or os.environ.get("USE_CPU") == "1"
sc.cycles.device = "GPU"
sc.cycles.samples = R["samples"]
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = R["noise_threshold"]
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
sc.cycles.denoising_prefilter = "ACCURATE"
try:
    sc.cycles.denoising_use_gpu = True  # OIDN on Metal GPU
except Exception:
    pass
sc.cycles.max_bounces = 8
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 8
sc.cycles.volume_bounces = 0
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.blur_glossy = 1.0  # filter glossy to kill fireflies
sc.cycles.sample_clamp_indirect = 6.0
sc.render.use_persistent_data = True  # keep BVH between frames
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5  # 180-degree shutter
sc.render.resolution_x, sc.render.resolution_y = R["res"]
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_depth = "16"
sc.render.filepath = os.path.join(HERE, "frames" if not PREVIEW else "preview", "f_")

# ---------------------------------------------------------------- world (Poly Haven HDRI, CC0)
w = bpy.data.worlds.new("World"); sc.world = w
w.use_nodes = True
wn, wl = w.node_tree.nodes, w.node_tree.links
wn.clear()
env = wn.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.path.join(HERE, "assets/hdri/studio_small_09_2k.hdr"))
mapn = wn.new("ShaderNodeMapping"); tc = wn.new("ShaderNodeTexCoord")
mapn.inputs["Rotation"].default_value[2] = math.radians(110)
bg = wn.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 0.8
# Camera rays see a dark gradient instead of the studio walls
bgcam = wn.new("ShaderNodeBackground"); bgcam.inputs["Color"].default_value = (0.004, 0.005, 0.008, 1)
lp = wn.new("ShaderNodeLightPath"); mix = wn.new("ShaderNodeMixShader")
out = wn.new("ShaderNodeOutputWorld")
wl.new(tc.outputs["Generated"], mapn.inputs["Vector"]); wl.new(mapn.outputs[0], env.inputs[0])
wl.new(env.outputs[0], bg.inputs[0])
wl.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
wl.new(bg.outputs[0], mix.inputs[1]); wl.new(bgcam.outputs[0], mix.inputs[2])
wl.new(mix.outputs[0], out.inputs[0])

# ---------------------------------------------------------------- materials
def principled(name, base, metal=0.0, rough=0.5, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    for k, v in kw.items():
        p.inputs[k].default_value = v
    return m, p

# Pillars: dark satin ceramic, with a warm emissive band driven by the wave height
pill, pp = principled("Pillar", (0.018, 0.02, 0.025), rough=0.32,
                      **{"Coat Weight": 0.4, "Coat Roughness": 0.15})
nt = pill.node_tree
attr = nt.nodes.new("ShaderNodeAttribute"); attr.attribute_name = "glow"; attr.attribute_type = "INSTANCER"
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.62; ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
ramp.color_ramp.elements[1].position = 1.0;  ramp.color_ramp.elements[1].color = (1.0, 0.42, 0.12, 1)
# only the top faces glow
geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
top = nt.nodes.new("ShaderNodeMath"); top.operation = "GREATER_THAN"; top.inputs[1].default_value = 0.9
mul = nt.nodes.new("ShaderNodeVectorMath"); mul.operation = "SCALE"
nt.links.new(attr.outputs["Fac"], ramp.inputs[0])
nt.links.new(geo.outputs["Normal"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], top.inputs[0])
nt.links.new(ramp.outputs[0], mul.inputs[0]); nt.links.new(top.outputs[0], mul.inputs["Scale"])
nt.links.new(mul.outputs[0], pp.inputs["Emission Color"])
pp.inputs["Emission Strength"].default_value = 3.0

floor_m, _ = principled("Floor", (0.006, 0.006, 0.007), rough=0.55, **{"Specular IOR Level": 0.15})
gold, _ = principled("Gold", (1.0, 0.72, 0.38), metal=1.0, rough=0.12)
glass, gp = principled("Glass", (0.95, 0.97, 1.0), rough=0.0,
                       **{"Transmission Weight": 1.0, "IOR": 1.45})

# ---------------------------------------------------------------- geometry nodes: pillar field
ng = bpy.data.node_groups.new("PillarField", "GeometryNodeTree")
ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
N, L = ng.nodes, ng.links
gin = N.new("NodeGroupInput"); gout = N.new("NodeGroupOutput")
grid = N.new("GeometryNodeMeshGrid")
grid.inputs["Size X"].default_value = 44; grid.inputs["Size Y"].default_value = 44
grid.inputs["Vertices X"].default_value = 111; grid.inputs["Vertices Y"].default_value = 111
pts = N.new("GeometryNodeMeshToPoints")
cube = N.new("GeometryNodeMeshCube"); cube.inputs["Size"].default_value = (0.36, 0.36, 1.0)
# move cube so its base sits at z=0
xf = N.new("GeometryNodeTransform"); xf.inputs["Translation"].default_value = (0, 0, 0.5)
bev = None
pos = N.new("GeometryNodeInputPosition")
t = N.new("GeometryNodeInputSceneTime")
tsc = N.new("ShaderNodeMath"); tsc.operation = "MULTIPLY"; tsc.inputs[1].default_value = 0.18
comb = N.new("ShaderNodeCombineXYZ")
add = N.new("ShaderNodeVectorMath"); add.operation = "ADD"
noise = N.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 0.16
noise.inputs["Detail"].default_value = 1.5
# radial ripple from the centre
leng = N.new("ShaderNodeVectorMath"); leng.operation = "LENGTH"
rip = N.new("ShaderNodeMath"); rip.operation = "MULTIPLY"; rip.inputs[1].default_value = 0.9
tph = N.new("ShaderNodeMath"); tph.operation = "MULTIPLY"; tph.inputs[1].default_value = -1.6
rsum = N.new("ShaderNodeMath"); rsum.operation = "ADD"
sinn = N.new("ShaderNodeMath"); sinn.operation = "SINE"
sinw = N.new("ShaderNodeMath"); sinw.operation = "MULTIPLY_ADD"; sinw.inputs[1].default_value = 0.18; sinw.inputs[2].default_value = 0.0
hsum = N.new("ShaderNodeMath"); hsum.operation = "ADD"
mapr = N.new("ShaderNodeMapRange")
mapr.inputs["From Min"].default_value = 0.25; mapr.inputs["From Max"].default_value = 0.95
mapr.inputs["To Min"].default_value = 0.15; mapr.inputs["To Max"].default_value = 1.9
powr = N.new("ShaderNodeMath"); powr.operation = "POWER"; powr.inputs[1].default_value = 1.6
# carve a clearing under the sphere so the hero reads cleanly
clr = N.new("ShaderNodeMapRange")
clr.inputs["From Min"].default_value = 1.2; clr.inputs["From Max"].default_value = 3.2
clr.inputs["To Min"].default_value = 0.05; clr.inputs["To Max"].default_value = 1.0
hmul = N.new("ShaderNodeMath"); hmul.operation = "MULTIPLY"
scl = N.new("ShaderNodeCombineXYZ"); scl.inputs["X"].default_value = 1; scl.inputs["Y"].default_value = 1
inst = N.new("GeometryNodeInstanceOnPoints")
store = N.new("GeometryNodeStoreNamedAttribute"); store.data_type = "FLOAT"; store.domain = "INSTANCE"
store.inputs["Name"].default_value = "glow"
setm = N.new("GeometryNodeSetMaterial"); setm.inputs["Material"].default_value = pill

L.new(grid.outputs["Mesh"], pts.inputs["Mesh"])
L.new(cube.outputs["Mesh"], xf.inputs["Geometry"])
L.new(t.outputs["Seconds"], tsc.inputs[0])
L.new(tsc.outputs[0], comb.inputs["Z"])
L.new(pos.outputs[0], add.inputs[0]); L.new(comb.outputs[0], add.inputs[1])
L.new(add.outputs[0], noise.inputs["Vector"])
L.new(pos.outputs[0], leng.inputs[0])
L.new(leng.outputs["Value"], rip.inputs[0])
L.new(t.outputs["Seconds"], tph.inputs[0])
L.new(rip.outputs[0], rsum.inputs[0]); L.new(tph.outputs[0], rsum.inputs[1])
L.new(rsum.outputs[0], sinn.inputs[0]); L.new(sinn.outputs[0], sinw.inputs[0])
L.new(noise.outputs["Fac"], hsum.inputs[0]); L.new(sinw.outputs[0], hsum.inputs[1])
L.new(hsum.outputs[0], mapr.inputs["Value"])
L.new(mapr.outputs["Result"], powr.inputs[0])
L.new(leng.outputs["Value"], clr.inputs["Value"])
L.new(powr.outputs[0], hmul.inputs[0]); L.new(clr.outputs["Result"], hmul.inputs[1])
L.new(hmul.outputs[0], scl.inputs["Z"])
L.new(pts.outputs["Points"], inst.inputs["Points"])
L.new(xf.outputs["Geometry"], inst.inputs["Instance"])
L.new(scl.outputs[0], inst.inputs["Scale"])
L.new(inst.outputs["Instances"], store.inputs["Geometry"])
L.new(hsum.outputs[0], store.inputs["Value"])
L.new(store.outputs["Geometry"], setm.inputs["Geometry"])
L.new(setm.outputs["Geometry"], gout.inputs[0])

bpy.ops.mesh.primitive_plane_add(size=1)
field = bpy.context.object; field.name = "PillarField"
mod = field.modifiers.new("GN", "NODES"); mod.node_group = ng
field.data.materials.append(pill)

bpy.ops.mesh.primitive_plane_add(size=46, location=(0, 0, 0.001))
floor = bpy.context.object; floor.data.materials.append(floor_m)

# ---------------------------------------------------------------- hero: glass sphere with a gold core and ring
HZ = 2.7
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=0.85, location=(0, 0, HZ))
shell = bpy.context.object; shell.name = "Hero"; shell.data.materials.append(glass)
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=0.38, location=(0, 0, HZ))
core = bpy.context.object; core.data.materials.append(gold); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.025, major_segments=192, minor_segments=24,
                                 location=(0, 0, HZ))
ring = bpy.context.object; ring.data.materials.append(gold); bpy.ops.object.shade_smooth()
ring.rotation_euler = (math.radians(72), 0, 0)
ring.keyframe_insert("rotation_euler", frame=1)
ring.rotation_euler = (math.radians(72), math.radians(15), math.radians(140))
ring.keyframe_insert("rotation_euler", frame=F)
for ob, amp in ((shell, 0.12), (core, 0.12), (ring, 0.12)):
    ob.location.z = HZ - amp; ob.keyframe_insert("location", frame=1)
    ob.location.z = HZ + amp; ob.keyframe_insert("location", frame=F)
core.rotation_euler = (0, 0, 0); core.keyframe_insert("rotation_euler", frame=1)
core.rotation_euler = (0.4, 0, math.radians(200)); core.keyframe_insert("rotation_euler", frame=F)

# ---------------------------------------------------------------- lights
def area(name, loc, rot, energy, color, size):
    d = bpy.data.lights.new(name, "AREA"); d.energy = energy; d.color = color
    d.shape = "RECTANGLE"; d.size, d.size_y = size
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    return o
area("Key", (6, -5, 8), (45, 0, 50), 3000, (1.0, 0.86, 0.72), (3, 3))
area("Rim", (-7, 8, 5), (-65, 0, -140), 4000, (0.55, 0.72, 1.0), (6, 1.0))
area("Top", (0, 0, 10), (0, 0, 0), 1500, (0.9, 0.95, 1.0), (2, 2))

# ---------------------------------------------------------------- camera: slow arc + dolly in, eased
cam_d = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cam_d)
sc.collection.objects.link(cam); sc.camera = cam
cam_d.lens = 40; cam_d.sensor_width = 36
cam_d.dof.use_dof = True; cam_d.dof.focus_object = shell
cam_d.dof.aperture_fstop = 2.2; cam_d.dof.aperture_blades = 7
tgt = bpy.data.objects.new("Target", None); sc.collection.objects.link(tgt)
tgt.location = (0, 0, HZ - 0.1)
tr = cam.constraints.new("TRACK_TO"); tr.target = tgt
tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"
# keys: (frame, angle deg around Z, radius, height, lens)
keys = [(1, -150, 16.0, 6.5, 38), (int(F * 0.55), -100, 10.0, 4.6, 45), (F, -60, 7.8, 3.7, 52)]
for fr, ang, rad, h, lens in keys:
    a = math.radians(ang)
    cam.location = (rad * math.cos(a), rad * math.sin(a), h)
    cam.keyframe_insert("location", frame=fr)
    cam_d.lens = lens; cam_d.keyframe_insert("lens", frame=fr)
tgt.location.z = HZ - 0.6; tgt.keyframe_insert("location", frame=1)
tgt.location.z = HZ; tgt.keyframe_insert("location", frame=F)
for o in (cam, cam_d, tgt, shell, core, ring):
    ad = o.animation_data
    if ad and ad.action:
        try:
            fcs = ad.action.fcurves
        except AttributeError:  # Blender 5 layered actions
            fcs = [fc for l in ad.action.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]
        for fc in fcs:
            for k in fc.keyframe_points:
                k.interpolation = "BEZIER"; k.easing = "AUTO"
                k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"

# ---------------------------------------------------------------- compositor: subtle bloom (glare)
try:
    tree = bpy.data.node_groups.new("Comp", "CompositorNodeTree")
    sc.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = tree.nodes.new("CompositorNodeRLayers")
    gl = tree.nodes.new("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "High")):
        if k in gl.inputs: gl.inputs[k].default_value = v
    for k, v in (("Threshold", 1.0), ("Strength", 0.35), ("Size", 0.6)):
        if k in gl.inputs: gl.inputs[k].default_value = v
    o = tree.nodes.new("NodeGroupOutput")
    tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
    tree.links.new(gl.outputs["Image"], o.inputs[0])
    print("compositor: bloom on")
except Exception as e:
    print("compositor skipped:", e)

for a in argv:
    if a.endswith(".blend"):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, a))
if "--render" in argv:
    sc.render.use_overwrite = False; sc.render.use_placeholder = True
    bpy.ops.render.render(animation=True)
if "--stills" in argv:
    for fr in (1, F//2, F):
        sc.frame_set(fr); sc.render.filepath = os.path.join(HERE, "preview", f"still_{fr:04d}.png")
        import time; t0=time.time(); bpy.ops.render.render(write_still=True); print("STILL", fr, round(time.time()-t0,1), "s")
print("scene built", "PREVIEW" if PREVIEW else "FINAL", R)
