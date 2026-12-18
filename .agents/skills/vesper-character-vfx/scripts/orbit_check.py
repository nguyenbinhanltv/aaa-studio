"""Run in a disposable background Blender process. No file is saved."""
import argparse
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector


def sample(obj):
    current = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = current.to_mesh()
    try:
        coords = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", coords)
        mat = np.array(current.matrix_world, dtype=float)
        points = coords.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]
        if not len(points) or not np.isfinite(points).all():
            raise ValueError("Empty or invalid geometry on " + obj.name)
        return mat, points
    finally:
        current.to_mesh_clear()


def check(args):
    scene = bpy.context.scene
    cam = scene.camera
    if not cam or cam.constraints or cam.parent or cam.animation_data:
        raise ValueError("Use a static, unparented active camera without drivers or constraints")
    objects = [scene.objects[name] for name in args.mesh]
    if any(obj.type != "MESH" for obj in objects):
        raise ValueError("Select mesh objects by exact name")
    pivot = Vector(args.center)
    initial = cam.matrix_world.copy()
    if (initial.translation - pivot).xy.length < 1e-6:
        raise ValueError("Start with a camera offset horizontally from the pivot")
    baseline = {obj.name: sample(obj) for obj in objects}
    failures = []
    try:
        for angle in (30, 45, 60, 90, 135, 180, 225, 270, 300, 315, 330, 360):
            cam.matrix_world = (Matrix.Translation(pivot)
                                @ Matrix.Rotation(math.radians(angle), 4, 'Z')
                                @ Matrix.Translation(-pivot) @ initial)
            bpy.context.view_layer.update()
            for obj in objects:
                matrix, points = sample(obj)
                base, rest = baseline[obj.name]
                delta = float(np.max(np.abs(matrix - base)))
                drift = None if points.shape != rest.shape else float(
                    np.linalg.norm(points - rest, axis=1).max())
                if drift is None or drift > args.tolerance or delta > args.tolerance:
                    failures.append(dict(mesh=obj.name, yaw=angle, world_drift=drift,
                                         matrix_delta=delta))
    finally:
        cam.matrix_world = initial
        bpy.context.view_layer.update()
    print(json.dumps(dict(frame=scene.frame_current, meshes=args.mesh, views=12,
                          tolerance=args.tolerance, deviations=failures)))
    if failures:
        raise RuntimeError("Inspect camera-dependent changes or vertex reordering")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mesh", nargs="+", required=True)
    parser.add_argument("--center", nargs=3, type=float, required=True)
    parser.add_argument("--tolerance", type=float, default=1e-5)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not math.isfinite(args.tolerance) or args.tolerance < 0:
        parser.error("Tolerance must be finite and nonnegative")
    check(args)
