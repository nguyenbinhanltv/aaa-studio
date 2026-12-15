"""Put the WebP images of one GLB into another GLB that is otherwise left byte for byte as it was.

    python tools/glb-splice-images.py <original.glb> <with-webp.glb> <out.glb>

For GLBs packed with EXT_meshopt_compression: `gltf-transform webp` decodes meshopt and writes the
geometry and animation back uncompressed, which can make the file larger than before. This keeps the
original's binary chunk (meshopt streams and all), swaps only the bytes of each image that the second
file has as WebP (matched by image name, or by index), and marks the textures EXT_texture_webp.
Every other buffer view keeps its bytes; only offsets move.
"""
import json, struct, sys


def read(path):
    b = open(path, "rb").read()
    magic, ver, _ = struct.unpack_from("<III", b, 0)
    assert magic == 0x46546C67 and ver == 2, path
    jl, jt = struct.unpack_from("<II", b, 12)
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl, bt = struct.unpack_from("<II", b, off)
    return j, bytearray(b[off + 8:off + 8 + bl])


def view_bytes(j, binc, vi):
    v = j["bufferViews"][vi]
    o = v.get("byteOffset", 0)
    return bytes(binc[o:o + v["byteLength"]])


def main(orig, webp, out):
    j, binc = read(orig)
    w, wbin = read(webp)
    wimgs = {im.get("name", i): im for i, im in enumerate(w.get("images", []))}
    swaps = {}  # bufferView index in orig -> new bytes
    for i, im in enumerate(j.get("images", [])):
        src = wimgs.get(im.get("name", i))
        if not src or src.get("mimeType") != "image/webp" or im.get("mimeType") == "image/webp":
            continue
        swaps[im["bufferView"]] = view_bytes(w, wbin, src["bufferView"])
        im["mimeType"] = "image/webp"
    if not swaps:
        sys.exit("no image to swap")
    # every range of the binary chunk that something points at: plain views and meshopt streams
    refs = []
    for vi, v in enumerate(j["bufferViews"]):
        if v.get("buffer", 0) == 0 and "byteLength" in v and j["buffers"][v["buffer"]].get("uri") is None and not j["buffers"][v["buffer"]].get("extensions", {}).get("EXT_meshopt_compression", {}).get("fallback"):
            refs.append((v.get("byteOffset", 0), v["byteLength"], ("view", vi)))
        mo = v.get("extensions", {}).get("EXT_meshopt_compression")
        if mo and mo.get("buffer", 0) == 0:
            refs.append((mo.get("byteOffset", 0), mo["byteLength"], ("meshopt", vi)))
    refs.sort()
    new = bytearray()
    for o, n, (kind, vi) in refs:
        while len(new) % 4:
            new.append(0)
        data = swaps[vi] if kind == "view" and vi in swaps else bytes(binc[o:o + n])
        target = j["bufferViews"][vi] if kind == "view" else j["bufferViews"][vi]["extensions"]["EXT_meshopt_compression"]
        target["byteOffset"] = len(new)
        target["byteLength"] = len(data)
        new += data
    while len(new) % 4:
        new.append(0)
    j["buffers"][0]["byteLength"] = len(new)
    # textures: EXT_texture_webp, as gltf-transform writes it
    webp_imgs = {i for i, im in enumerate(j["images"]) if im.get("mimeType") == "image/webp"}
    for t in j.get("textures", []):
        if t.get("source") in webp_imgs:
            t.setdefault("extensions", {})["EXT_texture_webp"] = {"source": t.pop("source")}
    for key in ("extensionsUsed", "extensionsRequired"):
        j.setdefault(key, [])
        if "EXT_texture_webp" not in j[key]:
            j[key].append("EXT_texture_webp")
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(new)
    with open(out, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(new), 0x004E4942) + new)
    print("spliced %d image(s): %s -> %s, %d KB" % (len(swaps), orig, out, total // 1024))


if __name__ == "__main__":
    main(*sys.argv[1:4])
