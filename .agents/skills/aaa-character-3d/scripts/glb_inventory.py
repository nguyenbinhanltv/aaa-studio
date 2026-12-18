"""Read GLB 2.0 declarations locally. No scene execution, decoding or URI access."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys


def read_glb(path):
    with path.open("rb") as stream:
        header = stream.read(20)
        magic, version, length, size, kind = struct.unpack("<4sIII4s", header)
        if (magic, version, kind) != (b"glTF", 2, b"JSON"):
            raise ValueError("Expected GLB 2.0 with a JSON first chunk")
        if length != path.stat().st_size or size > length - 20 or size % 4:
            raise ValueError("Invalid file or JSON chunk length")
        if size > 64 * 1024**2:
            raise ValueError("Metadata exceeds this inventory tool's 64 MiB limit")
        chunk = stream.read(size)
        doc = json.loads(chunk)
        digest = hashlib.sha256(header)
        digest.update(chunk)
        for block in iter(lambda: stream.read(1024**2), b""):
            digest.update(block)
    return doc, digest.hexdigest()


def inventory(doc):
    def count(index):
        if type(index) is not int or not 0 <= index < len(doc["accessors"]):
            raise ValueError(f"Invalid accessor index {index}")
        return doc["accessors"][index]["count"]

    primitives = []
    for i, mesh in enumerate(doc.get("meshes", [])):
        for j, prim in enumerate(mesh["primitives"]):
            attrs = prim["attributes"]
            pos = attrs["POSITION"]
            n = count(prim.get("indices", pos))
            mode = prim.get("mode", 4)
            triangles = n // 3 if mode == 4 else max(0, n - 2) if mode in (5, 6) else 0
            primitives.append(dict(mesh=i, name=mesh.get("name"), primitive=j,
                                   mode=mode, vertices=count(pos), triangles=triangles,
                                   attributes=sorted(attrs), material=prim.get("material"),
                                   morph_targets=len(prim.get("targets", []))))
    if not primitives:
        raise ValueError("No mesh primitives found")
    external = {key: [i for i, obj in enumerate(doc.get(key, []))
                      if "uri" in obj and not obj["uri"].lower().startswith("data:")]
                for key in ("buffers", "images")}
    return dict(generator=doc["asset"].get("generator"),
                required_extensions=doc.get("extensionsRequired", []),
                stored_triangles=sum(p["triangles"] for p in primitives),
                primitives=primitives,
                materials=[m.get("name") for m in doc.get("materials", [])],
                images=len(doc.get("images", [])), external_uri_indices=external,
                joints_per_skin=[len(s["joints"]) for s in doc.get("skins", [])],
                animations=[a.get("name") for a in doc.get("animations", [])])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    try:
        gltf, sha = read_glb(args.source)
        report = dict(file=args.source.name, sha256=sha, **inventory(gltf))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, struct.error) as exc:
        sys.exit(f"Cannot inventory {args.source.name}: {exc}")
    print(json.dumps(report, indent=2))
