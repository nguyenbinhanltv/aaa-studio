"""vfx-r46 (the user, 2026-12-15: "Làm cả A B C D", B = her poses): a 2.9 s clip Transform_In_Cine for the staged
transformation (src/rincinematics.ts RIN_TRANSFORM), after the clip C:/Users/PC/Videos/1215/1215-1.mp4: head bowed
over crossed wrists (0-0.42), rising (0.42-0.72), floating with her arms spread (0.72-1.65), the right arm raised as
the greatsword forms (1.98-2.66), the drop to the guard (2.7). Transform_In (1.1 s) stays as it is, for play without
the director. The name starts with "Transform_In" so rin_polish hands it over to Sov_Idle like Transform_In.

    python tools/patches/rin-transform-cine.py            add the clip to tools/blender/rin_kit_clips.py
    python tools/patches/rin-transform-cine.py --remove   take it out

Then export (RIN_OUT=<aside> blender -b --python tools/blender/rin_clips.py), meshopt --level medium, and install
with tools/patches/rin-transform-cine-install.py.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
FILE = os.path.join(ROOT, "tools", "blender", "rin_kit_clips.py")
MARK = "# vfx-r46: Transform_In_Cine"
ANCHOR = """        # She may act once the burst has landed (0.66 s).
        cancel=0.84,
        calm=True,
    )
"""
CROSS = 'hr=(-0.3, 0.72, 0.05, 0.4), sw=(0.2, 0.3, -0.93), hl=(0.3, 0.72, 0.1, 0.4), grip=(0.85,), er=(0.7, -0.2, -0.65), el=(-0.7, -0.2, -0.65)'
SPREAD = 'sw=(0.6, 0.1, -0.79), grip=(0.3,), er=(0.2, -0.3, -0.93), el=(-0.2, -0.3, -0.93)'
RAISE = 'hr=(0.32, 0.15, 0.93, 0.98), sw=(0.14, 0.12, 0.98), hl=(-0.85, 0.25, -0.1, 0.88), grip=(0.0,), er=(0.7, -0.2, -0.65), el=(-0.2, -0.3, -0.93)'
CLIP = f"""
    {MARK} (tools/patches/rin-transform-cine.py). The staged transformation, 2.9 s, keyed
    # on the director's beats: wrists .02, brow .28, wrap .42, star .52, depth .72, swirl 1.65, sword 1.98, land 2.75.
    clip(
        "Transform_In_Cine",
        2.9,
        [
            KS(0, **BASE),
            KS(0.14, "out", hips=(0.0, 0.0, -0.1), hrot=(-0.3, 0.12, 0.0), chest=(0.0, 0.22, 0.0), head=(0, 0.42, 0),
              {CROSS}),
            KS(0.42, "inout", **sov(dz=0.04, yaw=0.3, pitch=0.1), chest=(0.0, 0.2, 0.0), head=(0, 0.36, 0),
              {CROSS}),
            KS(0.72, "out", **sov(dz=0.3, yaw=0.3, pitch=-0.04, tuck=0.1), chest=(0.0, -0.18, 0.0), head=(0, -0.2, 0),
              hr=(0.92, 0.2, 0.15, 0.95), hl=(-0.92, 0.2, 0.15, 0.95), {SPREAD}),
            KS(1.25, "inout", **sov(dz=0.42, yaw=0.3, pitch=-0.08, tuck=0.05), chest=(0.0, -0.24, 0.0), head=(0, -0.28, 0),
              hr=(0.9, 0.15, 0.32, 0.97), hl=(-0.9, 0.15, 0.32, 0.97), {SPREAD}),
            KS(1.65, "inout", **sov(dz=0.45, yaw=0.3, pitch=-0.06, tuck=0.08), chest=(0.0, -0.2, 0.0), head=(0, -0.22, 0),
              hr=(0.72, 0.3, 0.5, 0.92), hl=(-0.8, 0.25, 0.3, 0.92), {SPREAD}),
            KS(1.98, "out", **sov(dz=0.4, yaw=0.3, pitch=-0.1, tuck=0.2), chest=(0.0, -0.22, 0.0), head=(0, -0.32, 0),
              {RAISE}),
            KS(2.56, "inout", **sov(dz=0.36, yaw=0.3, pitch=-0.08, tuck=0.22), chest=(0.0, -0.2, 0.0), head=(0, -0.3, 0),
              {RAISE}),
            KS(2.72, "in", **sov(dz=-0.03, yaw=0.15, pitch=0.0, tuck=0.15), chest=(-0.05, -0.08, 0.0), head=(0, -0.05, 0),
              hr=(0.6, -0.1, -0.35, 0.9), sw=(0.5, -0.5, -0.7), hl=(-0.65, 0.0, -0.5, 0.86)),
            KS(2.9, "inout", **SOV),
        ],
        cancel=2.75,
        calm=True,
    )
"""

src = io.open(FILE, encoding="utf-8", newline="").read()
nl = "\r\n" if "\r\n" in src else "\n"
block = CLIP.replace("\n", nl)
anchor = ANCHOR.replace("\n", nl)
if "--remove" in sys.argv:
    if MARK not in src:
        sys.exit("not applied")
    src = src.replace(block, "", 1)
    if MARK in src:
        sys.exit("block changed since it was added; not removing")
    print("removed")
else:
    if MARK in src:
        sys.exit("already applied")
    if src.count(anchor) != 1:
        sys.exit("anchor found %d times" % src.count(anchor))
    src = src.replace(anchor, anchor + block, 1)
    print("applied")
io.open(FILE, "w", encoding="utf-8", newline="").write(src)
