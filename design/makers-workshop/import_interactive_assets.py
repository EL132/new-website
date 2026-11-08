"""Import actual browser-exported workspaces into a separate editable Blender file.

Run in a fresh background process, never against the forest source file:
  blender --background --python import_interactive_assets.py -- 
    --hardware exports/hardware.glb --craft exports/craft.glb

Each asset has its own authoring scene at its original local origin. The overview
scene uses collection instances, so edits to either source collection also appear
in the overview without making duplicate geometry.
"""

import argparse
from pathlib import Path
import sys

import bpy
from mathutils import Vector


HERE = Path(__file__).resolve().parent


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hardware', type=Path, default=HERE / 'exports' / 'hardware.glb')
    parser.add_argument('--craft', type=Path, default=HERE / 'exports' / 'craft.glb')
    parser.add_argument('--output', type=Path, default=HERE / 'interactive-workspaces.blend')
    return parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def bounds(objects):
    points = [obj.matrix_world @ Vector(corner) for obj in objects if obj.type == 'MESH' for corner in obj.bound_box]
    if not points:
        raise RuntimeError('The exported workspace contains no editable meshes.')
    low = Vector(tuple(min(point[axis] for point in points) for axis in range(3)))
    high = Vector(tuple(max(point[axis] for point in points) for axis in range(3)))
    return low, high


def aim(object_, target):
    object_.rotation_euler = (Vector(target) - object_.location).to_track_quat('-Z', 'Y').to_euler()


def configure_scene(scene, label, low, high):
    presentation = bpy.data.collections.new(f'{label} :: cameras and lights')
    scene.collection.children.link(presentation)
    center = (low + high) / 2
    size = high - low
    span = max(size.x, size.y, size.z, 2.0)
    camera_data = bpy.data.cameras.new(f'{label} :: overview camera')
    camera = bpy.data.objects.new(camera_data.name, camera_data)
    presentation.objects.link(camera)
    camera.location = center + Vector((span * 1.05, -span * 1.5, span * 1.05))
    aim(camera, center)
    camera_data.type = 'ORTHO'
    camera_data.ortho_scale = span * 1.65
    camera_data.clip_end = max(100, span * 12)
    scene.camera = camera

    for name, offset, energy, color in [
        ('warm key', (-0.8, -0.9, 1.6), 1000, (1.0, 0.85, 0.66)),
        ('soft fill', (0.9, 0.6, 1.0), 450, (0.86, 0.93, 1.0)),
    ]:
        data = bpy.data.lights.new(f'{label} :: {name}', 'AREA')
        data.energy = energy * max(1.0, span / 5)
        data.color = color
        data.shape = 'DISK'
        data.size = span * 0.9
        light = bpy.data.objects.new(data.name, data)
        presentation.objects.link(light)
        light.location = center + Vector(offset) * span
        aim(light, center)

    world = bpy.data.worlds.new(f'{label} :: studio world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.59, 0.50, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
    scene.world = world
    try:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.clip_end = max(1000, span * 20)


def import_workspace(kind, path, index):
    scene = bpy.data.scenes.new(f'{index:02d} · {kind} · edit at local origin')
    collection = bpy.data.collections.new(f'{kind} :: editable asset')
    scene.collection.children.link(collection)
    bpy.context.window.scene = scene
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[collection.name]
    before_objects = set(bpy.data.objects)
    before_data = {name: set(getattr(bpy.data, name)) for name in ['meshes', 'materials', 'images', 'curves']}
    bpy.ops.import_scene.gltf(filepath=str(path))
    imported = [object_ for object_ in bpy.data.objects if object_ not in before_objects]
    for object_ in imported:
        source_name = object_.name
        object_.name = f'{kind} :: {source_name}'
        object_['workspace'] = kind
        object_['source_part_name'] = source_name
        for existing in list(object_.users_collection):
            existing.objects.unlink(object_)
        collection.objects.link(object_)
    for name, previous in before_data.items():
        for data in getattr(bpy.data, name):
            if data not in previous:
                data.name = f'{kind} :: {data.name}'
    collection['source_glb'] = str(path)
    collection['authoring_origin'] = 'local, outer browser transform removed'
    bpy.context.view_layer.update()
    low, high = bounds(imported)
    configure_scene(scene, kind, low, high)
    return collection, imported, low, high


def main():
    options = arguments()
    inputs = [('hardware', options.hardware.expanduser().resolve()), ('craft', options.craft.expanduser().resolve())]
    for kind, path in inputs:
        if not path.is_file():
            raise FileNotFoundError(f'{kind} export is missing: {path}')
    output = options.output.expanduser().resolve()
    if output.name != 'interactive-workspaces.blend':
        raise ValueError('Use a separate output named interactive-workspaces.blend; forest source files must remain untouched.')
    if not bpy.app.background:
        raise RuntimeError('Run this importer in a separate background Blender process to preserve any open work.')

    bpy.ops.wm.read_factory_settings(use_empty=True)
    overview = bpy.context.scene
    overview.name = '00 · interactive workspaces · overview'
    imported = [import_workspace(kind, path, index + 1) for index, (kind, path) in enumerate(inputs)]
    bpy.context.window.scene = overview
    overview_collection = bpy.data.collections.new('overview :: linked workspace instances')
    overview.collection.children.link(overview_collection)
    gap = max(2.0, max((high.x - low.x) for _, _, low, high in imported) * 0.2)
    total_width = sum(high.x - low.x for _, _, low, high in imported) + gap
    cursor = -total_width / 2
    all_bounds = []
    for (kind, _), (collection, objects, low, high) in zip(inputs, imported):
        instance = bpy.data.objects.new(f'overview :: {kind}', None)
        instance.instance_type = 'COLLECTION'
        instance.instance_collection = collection
        instance.location = (cursor - low.x, -(low.y + high.y) / 2, -low.z)
        overview_collection.objects.link(instance)
        all_bounds.extend([low + instance.location, high + instance.location])
        cursor += high.x - low.x + gap
    low = Vector(tuple(min(point[axis] for point in all_bounds) for axis in range(3)))
    high = Vector(tuple(max(point[axis] for point in all_bounds) for axis in range(3)))
    configure_scene(overview, 'overview', low, high)

    readme = bpy.data.texts.new('README · editable browser workspaces')
    readme.write('Actual geometry and textures exported from the interactive web workspaces.\n\n')
    readme.write('Choose scene 01 or 02 to edit an asset at its local origin.\n')
    readme.write('The overview uses collection instances; source edits appear there automatically.\n')
    readme.write('Each asset has a namespaced collection. Cameras/lights are kept separately.\n\n')
    for (kind, path), (_, objects, _, _) in zip(inputs, imported):
        readme.write(f'{kind}: {len(objects)} imported objects\nsource: {path}\n\n')
    bpy.ops.file.pack_all()
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(output))
    print(f'INTERACTIVE_WORKSPACES_READY {output}')


if __name__ == '__main__':
    main()
