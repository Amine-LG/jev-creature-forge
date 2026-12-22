"""Render a candidate mesh in clay and in its own textures so a person can judge it.

blender -b -P tools/assets/inspect_model.py -- OUT.png MODEL [MODEL...]
Cycles on the CPU: needs no display and no particular GPU.
"""
import bpy, sys, math, os
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1:]
out, models = args[0], args[1:]
VIEWS = [("side", 90, 4), ("three-quarter", 40, 12), ("front", 0, 4)]


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


for number, path in enumerate(models):
    clear()
    if path.endswith((".glb", ".gltf")):
        bpy.ops.import_scene.gltf(filepath=path)
    elif path.endswith(".obj"):
        bpy.ops.wm.obj_import(filepath=path)
    elif path.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=path)
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == "MESH" and not o.hide_render]
    # Bone display shapes imported by the glTF add-on are not part of the animal.
    meshes = [o for o in meshes if o.name not in {"Icosphere"}]
    for o in scene.objects:
        if o.type == "MESH" and o not in meshes:
            o.hide_render = True
    deps = bpy.context.evaluated_depsgraph_get()
    points = []
    for o in meshes:
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        step = max(1, len(me.vertices) // 4000)
        points += [ev.matrix_world @ v.co for v in list(me.vertices)[::step]]
    lo = Vector(min(p[i] for p in points) for i in range(3))
    hi = Vector(max(p[i] for p in points) for i in range(3))
    centre, size = (lo + hi) / 2, (hi - lo)
    # Long horizontal axis = body axis; the "side" view looks across it.
    along = 0 if size.x > size.y else 1
    radius = size.length / 2
    print("MODEL", path, "faces", sum(len(o.data.polygons) for o in meshes), "meshes", len(meshes),
          "armatures", sum(o.type == "ARMATURE" for o in scene.objects),
          "actions", len(bpy.data.actions), "size", tuple(round(s, 2) for s in size))
    world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.75, .78, .82, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .6
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3; sun.data.angle = .1
    sun.rotation_euler = (math.radians(45), math.radians(15), math.radians(30)); scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); scene.collection.objects.link(cam); scene.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = max(size) * 1.12; cam.data.clip_end = radius * 40; cam.data.clip_start = radius * .01
    clay = bpy.data.materials.new("clay"); clay.use_nodes = True
    clay.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.5, .47, .44, 1)
    scene.render.engine = "CYCLES"; scene.cycles.samples = 12; scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2; scene.render.threads_mode = "FIXED"; scene.render.threads = 3
    scene.render.resolution_x, scene.render.resolution_y = 520, 420
    scene.view_settings.view_transform = "Standard"
    for kind in ("clay", "own"):
        scene.view_layers[0].material_override = clay if kind == "clay" else None
        for name, angle, elev in VIEWS:
            a = math.radians(angle + (90 if along == 0 else 0)); e = math.radians(elev)
            d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
            cam.location = centre + d * radius * 6
            cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = f"{out}.parts/{number:02d}-{kind}-{name}.png"
            bpy.ops.render.render(write_still=True)
