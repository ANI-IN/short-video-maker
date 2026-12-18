"""Blender (Cycles) cinematic loops for the fibre-optics film: glass fibre, light bouncing inside, a fibre bundle.
usage: blender -b -P fiber_shots.py -- <outdir> <shot: core|bounce|bundle> [--test]
Every shot loops seamlessly over FRAMES frames."""
import bpy, math, random, sys
from pathlib import Path
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
out, shot, test = Path(args[0]), args[1], "--test" in args
FRAMES = 90
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, color, emit=0.0, glass=False, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = 0.04 if glass else 0.4
    if glass:
        b.inputs["Transmission Weight"].default_value = 1.0; b.inputs["IOR"].default_value = 1.12
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m

def rim(m):
    """faint glow on grazing angles so the glass edge reads against black"""
    n = m.node_tree.nodes; lw = n.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.35
    pw = n.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 3.0
    m.node_tree.links.new(lw.outputs["Facing"], pw.inputs[0])
    b = n["Principled BSDF"]; b.inputs["Emission Color"].default_value = (0.1, 0.45, 0.9, 1)
    m.node_tree.links.new(pw.outputs[0], b.inputs["Emission Strength"]); return m

def tube(points, radius, m, name="t"):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = radius; cu.bevel_resolution = 12; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (*p, 1)
    o = bpy.data.objects.new(name, cu); o.data.materials.append(m); sc.collection.objects.link(o); return o

def ball(r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o

def area(loc, color, energy, size=4):
    l = bpy.data.lights.new("a", "AREA"); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new("a", l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()

CYAN, AMBER, PINK = (0.05, 0.75, 1.0), (1.0, 0.55, 0.08), (1.0, 0.12, 0.45)
cam = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cam); sc.collection.objects.link(c); sc.camera = c
movers = []  # (object, path, phase)

def look(pos, target=(0, 0, 0), lens=60, focus=None, fstop=None):
    c.location = pos; cam.lens = lens
    c.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    if fstop:
        cam.dof.use_dof = True; cam.dof.focus_distance = focus; cam.dof.aperture_fstop = fstop

if shot in ("core", "bounce"):
    # a vertical fibre with the light path zig-zagging between its walls
    R, step = 0.9, 2.4
    tube([(0, 0, -12), (0, 0, 12)], R, rim(mat("glass", (0.75, 0.9, 1.0), glass=True)))
    path = [((R * 0.82) * (1 if i % 2 else -1), 0, -12 + i * step / 2) for i in range(21)]
    tube(path, 0.035, mat("ray", CYAN, 9))
    hit = mat("hit", (0.7, 0.95, 1.0), 14)
    for p in path:
        ball(0.09, hit).location = p
    pulse = mat("pulse", AMBER, 30)
    for k in range(8):
        movers.append((ball(0.15, pulse), path, k / 8))
    if shot == "core":
        look((5.5, -13, 3.5), (0, 0, 0), 62, 14.5, 0.5)
    else:
        look((0, -11, 0), (0, 0, 0), 75)
else:
    random.seed(4)
    glass = rim(mat("glass", (0.8, 0.9, 1.0), glass=True))
    cols = [mat("a", CYAN, 25), mat("b", AMBER, 25), mat("c", PINK, 25)]
    for i in range(60):
        a, r = i * 2.39996, 0.34 * math.sqrt(i + 0.5)
        bx, by = r * math.cos(a), r * math.sin(a)
        sway = random.uniform(-0.6, 0.6)
        pts = [(bx * (1 + (t / 14) ** 2 * 3) + sway * (t / 14) ** 2 * 3, by * (1 + (t / 14) ** 2 * 3), -t) for t in [x * 0.5 for x in range(29)]]
        tube(pts, 0.11, glass)
        m = cols[i % 3]
        ball(0.1, m).location = pts[0]
        movers.append((ball(0.07, m), pts[::-1], random.random()))
    look((3.2, -6.5, 4.6), (0, 0, -2.2), 50, 8.6, 0.35)

def along(path, f):
    n = len(path) - 1; x = f * n; i = min(int(x), n - 1); k = x - i
    return Vector(path[i]).lerp(Vector(path[i + 1]), k)

w = bpy.data.worlds.new("w"); w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.002, 0.004, 0.012, 1); sc.world = w
area((-6, -4, 3), (0.2, 0.5, 1.0), 600)
area((6, -2, -3), (1.0, 0.35, 0.15), 300)
area((2, 5, 6), (0.6, 0.8, 1.0), 500, 2)

sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"; prefs.get_devices()
for d in prefs.devices:
    d.use = True
sc.cycles.device = "GPU"; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.cycles.transmission_bounces = 16; sc.cycles.max_bounces = 16
sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = 720, 1280
sc.view_settings.view_transform = "AgX"

out.mkdir(parents=True, exist_ok=True)
for f in ([30] if test else range(FRAMES)):
    for o, path, phase in movers:  # core/bounce advance one pulse spacing per loop, bundle one full fibre
        o.location = along(path, (f / FRAMES * (1.0 if shot == "bundle" else 0.125) + phase) % 1.0)
    sc.render.filepath = str(out / f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
