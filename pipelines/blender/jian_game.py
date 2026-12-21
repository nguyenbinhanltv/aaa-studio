"""Qingxiao's flying jian as the game loads it: the sword of jian.py and its
small copy. She carries no scabbard (dropped on 2026-12-18).

    blender -b --python pipelines/blender/jian_game.py

Reads   work/weapons/refined/qingxiao_jian_v2.glb       (Qingxiao_Sword, Qingxiao_Sword_Small, sockets)
Writes  work/weapons/refined/qingxiao_jian_game.glb

Nothing under public/ is touched: copy the result over
public/assets/weapons/qingxiao_jian.glb by hand once it has been looked at, then
run `node tools/optimize-assets.mjs weapons/qingxiao_jian.glb`.
src/weaponkit.ts reads "Qingxiao_Sword" by name; the small sword rides along for
projects/studio-demo/content/vfx/flysword.ts.
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
NEW = os.path.join(PROJECT, "work", "weapons", "refined", "qingxiao_jian_v2.glb")
OUT = os.path.join(PROJECT, "work", "weapons", "refined", "qingxiao_jian_game.glb")


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    load(NEW)
    names = sorted(o.name for o in bpy.data.objects)
    for want in ("Qingxiao_Sword", "Qingxiao_Sword_Small", "weapon_socket", "blade_hilt", "blade_tip"):
        if want not in names:
            sys.exit("missing " + want + " in " + ", ".join(names))
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects["Qingxiao_Sword"]
    bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format="GLB", export_yup=True, export_apply=True,
                              export_animations=False, export_skins=False, export_tangents=False)
    print("WROTE", os.path.relpath(OUT, PROJECT), os.path.getsize(OUT), "bytes", names)


main()
