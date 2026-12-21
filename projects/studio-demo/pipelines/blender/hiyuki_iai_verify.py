"""Compare the packed float animation channels written by the HIYUKI Blender exporter."""

from pathlib import Path
import json, struct, numpy as np


def load(name):
    data = Path(name).read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + n])

    def channel(idx):
        a = doc["accessors"][idx]
        assert a["componentType"] == 5126
        v = doc["bufferViews"][a["bufferView"]]
        offset = 28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(
            data,
            "<f4",
            a["count"] * {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]],
            offset,
        ).reshape(a["count"], -1)

    result = {}
    for a in doc["animations"]:
        for c in a["channels"]:
            s = a["samplers"][c["sampler"]]
            node = doc["nodes"][c["target"]["node"]]["name"]
            result[(a["name"], node, c["target"]["path"])] = (
                channel(s["input"]),
                channel(s["output"]),
            )
    return result


a = load("public/assets/hiyuki/HIYUKI.glb")
b = load("work/hiyuki-katana/export/v12/HIYUKI.glb")
assert a.keys() == b.keys()
deltas = []
for k, (times, pose) in a.items():
    t, p = b[k]
    assert t.shape == times.shape and np.max(abs(t - times)) <= 1e-6, k
    changed = np.where(abs(p - pose).max(axis=1) > 1e-5)[0]
    if len(changed):
        deltas.append(
            (
                k,
                [round(float(t[i, 0]) * 30) for i in changed],
                float(abs(p - pose).max()),
            )
        )
print("channels", len(a), "changed", len(deltas), "clips", sorted({k[0] for k in b}))
print(deltas[:12])
assert len(deltas) == 6
for (clip, bone, prop), frames, _ in deltas:
    assert clip == "ue_katana_iai" and prop == "rotation" and frames == [124, 125, 126]
    assert bone in {
        part + "." + side
        for part in ("upper_leg", "lower_leg", "foot")
        for side in "LR"
    }
Path("work/hiyuki-katana/mocap-ue/v12-glb.json").write_text(
    json.dumps(deltas, indent=1)
)
