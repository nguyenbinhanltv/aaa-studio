"""Blender background tool for registered orthographic landmark fitting."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np


def fit(spec, dest):
    if dest.exists() or dest.suffix.lower() != ".blend":
        raise ValueError("Use a new .blend")
    obj = bpy.context.scene.objects[spec["mesh"]]
    mesh = obj.data
    if obj.type != "MESH" or mesh.users != 1 or obj.mode != "OBJECT":
        raise ValueError("Use a single-user rest mesh in object mode")
    basis = np.array([v.co[:] for v in mesh.vertices], float)
    if mesh.shape_keys:
        basis = np.array([v.co[:] for v in mesh.shape_keys.reference_key.data], float)
    anchors = np.array(spec["vertices"], int)
    if len(set(anchors)) != len(anchors) or min(anchors) < 0 or max(anchors) >= len(basis):
        raise ValueError("Invalid landmark indices")
    start = basis[anchors]
    samples = []
    for view in spec["views"]:
        projection = np.asarray(view["matrix"], float)
        goal = np.asarray(view["pixels"], float)
        if projection.shape != (2, 4) or goal.shape != (len(start), 2):
            raise ValueError("Bad camera matrix or landmark count")
        weight = np.asarray(view.get("weights", [1]*len(start)), float)
        if weight.shape != (len(start),) or (weight < 0).any():
            raise ValueError("Invalid confidence")
        residual = goal - start @ projection[:, :3].T - projection[:, 3]
        samples.append((projection[:, :3], residual, weight, view.get("holdout", False)))
    target = []
    for i in range(len(start)):
        terms = [(a*np.sqrt(w[i]), b[i]*np.sqrt(w[i])) for a,b,w,hold in samples if not hold and w[i]>0]
        if not terms:
            raise ValueError("Unobserved landmark")
        a, b = zip(*terms)
        delta, _, rank, _ = np.linalg.lstsq(np.vstack(a), np.concatenate(b), rcond=1e-5)
        if rank < 3:
            raise ValueError("Add a nonparallel view or remove the ambiguous point")
        target.append(delta)
    radius, limit = float(spec["radius"]), float(spec["max_offset"])
    if not (0 < radius < np.inf and 0 < limit < np.inf):
        raise ValueError("Invalid falloff or offset limit")
    def kernel(points):
        d = np.linalg.norm(points[:, None] - start, axis=2) / radius
        return np.maximum(1-d, 0)**4 * (4*d+1)
    coeff = np.linalg.solve(kernel(start) + np.eye(len(start))*1e-5, target)
    group = obj.vertex_groups[spec["group"]].index
    mask = np.array([sum(g.weight for g in v.groups if g.group == group) for v in mesh.vertices])
    if not mask.any():
        raise ValueError("Empty deformation group")
    def warp(points):
        offsets = np.vstack([kernel(points[j:j+2048]) @ coeff for j in range(0,len(points),2048)])
        offsets *= (mask * np.minimum(1, limit / np.maximum(1e-12, np.linalg.norm(offsets,axis=1))))[:,None]
        if not np.isfinite(offsets).all():
            raise ValueError("Invalid displacement")
        return points + offsets
    result = warp(basis)
    for i,(a,b,w,hold) in enumerate(samples):
        if not w.sum():
            raise ValueError("Empty view")
        def error(d):
            return float(np.sqrt(np.average(np.sum(d*d,axis=1),weights=w)))
        print(json.dumps(dict(view=i, holdout=hold, before_px=error(b),
                              after_px=error(b-(result[anchors]-start) @ a.T))))
    if mesh.shape_keys:
        for key in mesh.shape_keys.key_blocks:
            points = np.array([v.co[:] for v in key.data])
            key.data.foreach_set("co", warp(points).astype("f").ravel())
    mesh.vertices.foreach_set("co", result.astype("f").ravel())
    mesh.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest.resolve()), copy=True)


if __name__ == "__main__":
    source, output = sys.argv[sys.argv.index("--")+1:]
    fit(json.loads(Path(source).read_text("utf-8-sig")), Path(output))
