"""Qingxiao's flying jian as the game loads it: the new sword of jian_v2.py with
the scabbard the game already has.

    blender -b --python tools/blender/jian_v2_game.py [-- --from <old game file>]

Reads   work/weapons/refined/qingxiao_jian_v2.glb       (Qingxiao_Sword, Qingxiao_Sword_Small, sockets)
        work/kit/backup-flysword/public/assets/weapons/qingxiao_jian.glb   (Qingxiao_Scabbard, scabbard_socket)
Writes  work/weapons/refined/qingxiao_jian_game.glb

Nothing under public/ is touched: copy the result over
public/assets/weapons/qingxiao_jian.glb by hand once it has been looked at.
src/weaponkit.ts reads "Qingxiao_Sword" and "Qingxiao_Scabbard" by name; the
small sword rides along for src/flysword.ts.
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
NEW = os.path.join(PROJECT, "work", "weapons", "refined", "qingxiao_jian_v2.glb")
OLD = os.path.join(PROJECT, "work", "kit", "backup-flysword", "public", "assets", "weapons", "qingxiao_jian.glb")
if "--from" in ARGS:
    OLD = ARGS[ARGS.index("--from") + 1]
OUT = os.path.join(PROJECT, "work", "weapons", "refined", "qingxiao_jian_game.glb")


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    old = load(OLD)
    sheath = next(o for o in old if o.name == "Qingxiao_Scabbard")
    keep = {sheath, *sheath.children_recursive}
    for o in old:
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    new = load(NEW)
    for o in new:
        # The import renames what collides with a name already in the file.
        base = o.name.split(".")[0]
        if o.name != base and base not in bpy.data.objects:
            o.name = base
    names = sorted(o.name for o in bpy.data.objects)
    for want in ("Qingxiao_Sword", "Qingxiao_Sword_Small", "Qingxiao_Scabbard", "weapon_socket", "blade_hilt", "blade_tip", "scabbard_socket"):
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
