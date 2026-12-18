"""Blender script: "photograph" the built-in Suzanne head from known camera angles (orthographic).
usage: blender -b -P recon_views.py -- <outdir>"""
import bpy, math, sys
from pathlib import Path
out = Path(sys.argv[sys.argv.index("--") + 1]); out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.mesh.primitive_monkey_add(size=2)
o = bpy.context.object
o.modifiers.new("s", "SUBSURF").render_levels = 2
bpy.ops.object.shade_smooth()
m = bpy.data.materials.new("clay"); m.use_nodes = True
b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.8, 0.34, 0.12, 1); b.inputs["Roughness"].default_value = 0.55
o.data.materials.append(m)
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 3.2
c = bpy.data.objects.new("c", cam); sc.collection.objects.link(c); sc.camera = c
for name, energy, rot in (("key", 3.5, (0.8, 0.3, 0.6)), ("fill", 1.2, (1.2, -0.4, -1.8))):
    l = bpy.data.lights.new(name, "SUN"); l.energy = energy
    lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.rotation_euler = rot
sc.world = bpy.data.worlds.new("w")
sc.render.engine = "BLENDER_EEVEE"
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 480
sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"
# 36 views around the head plus 12 from above
views = [(i * 10, 0) for i in range(36)] + [(i * 30, 50) for i in range(12)]
for n, (az, el) in enumerate(views):
    a, e = math.radians(az), math.radians(el)
    pos = (6 * math.sin(a) * math.cos(e), -6 * math.cos(a) * math.cos(e), 6 * math.sin(e))
    c.location = pos
    c.rotation_euler = (math.radians(90 - el), 0, a)
    sc.render.filepath = str(out / f"view{n:02d}.png")
    bpy.ops.render.render(write_still=True)
