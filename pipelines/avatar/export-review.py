"""Export the saved avatar for automatic motion review without saving the Blend.

Blender --background work/character.blend --disable-autoexec --python-exit-code 1
  --python export-review.py -- --output review.vrm [--audit audit.json] [--fbx model.fbx]
--audit runs the spring audit (spring-setup.py) on the saved Blend in this same
process, before anything in memory changes, so the review needs one Blender start.
--fbx also writes the rig and its meshes as an FBX (the registered model of the rig step)
from the same state. The Blend file is never written.
"""
import argparse
import hashlib
import importlib.util
import json
import sys
from pathlib import Path
import bpy


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def belongs(obj, rig):
    if any(m.type == 'ARMATURE' and m.object == rig for m in obj.modifiers):
        return True
    parent = obj.parent
    while parent:
        if parent == rig:
            return True
        parent = parent.parent
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True)
    parser.add_argument('--audit')
    parser.add_argument('--fbx')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    api = load('mtoon_export', 'mtoon-export.py')
    api.enable_vrm()
    if args.audit:
        spring = load('charakit_spring_audit', 'spring-setup.py')
        planned = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and spring.KEY in o]
        if len(planned) != 1:
            raise ValueError('検証する揺れもの計画を一つのリグへ登録してください。')
        report = spring.audit(planned[0])
        report['blendHash'] = hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
        Path(args.audit).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    rigs = [o for o in bpy.data.objects if o.type == 'ARMATURE' and
            getattr(getattr(o.data, 'vrm_addon_extension', None), 'spec_version', None) == '1.0']
    if len(rigs) != 1:
        raise RuntimeError('確認用VRMのHumanoidリグを一つにしてください。')
    rig = rigs[0]
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render and belongs(o, rig)]
    if not meshes:
        raise RuntimeError('確認するメッシュがHumanoidリグにありません。')
    api.apply_mtoon(meshes)
    meta = rig.data.vrm_addon_extension.vrm1.meta
    if not meta.vrm_name:
        meta.vrm_name = 'Motion review'
    if not meta.authors:
        meta.authors.add().value = '__CHARAKIT_REVIEW__'
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [rig, *meshes]:
        obj.hide_set(False)
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    if args.fbx:
        Path(args.fbx).resolve().parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.fbx(filepath=str(Path(args.fbx).resolve()), use_selection=True, object_types={'ARMATURE', 'MESH'},
                                 add_leaf_bones=False, bake_anim=False, path_mode='COPY', embed_textures=True)
    output = Path(args.output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    result = bpy.ops.export_scene.vrm(filepath=str(output), armature_object_name=rig.name,
        export_only_selections=True, export_invisibles=False, use_addon_preferences=False)
    if 'FINISHED' not in result:
        raise RuntimeError('確認用VRMを書き出せませんでした。Humanoid設定を確認してください。')
    api.inspect_vrm(output)


if __name__ == '__main__':
    main()
