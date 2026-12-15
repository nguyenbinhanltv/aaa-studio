"""VFX loop round 54: after r53's frame-by-frame score against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r54.py            put the changes in
    python tools/patches/wire-vfx-r54.py --remove   take them out again

In the wide void shot the shaft took a twelfth of the frame; the clip's takes about a fifth, with her in it. The shaft
is wider (1.6 m at the top of the frame, 0.9 m at her feet; was 0.95 and 0.3). The dome is darker again (0.4 of its
gradient, r50 0.6): shot 1's background is near black in the clip.
Backup before the first run: work/kit/backup-vfx-r54/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RU = "src/rinult.ts"
SWAPS = [
    (RU,
     '// vfx-r54: wider',
     '    tube = new T.CylinderGeometry(1, 0.32, 1, 28, 1, true).translate(0, 0.5, 0), // vfx-r48: narrow at her feet',
     '    tube = new T.CylinderGeometry(1, 0.55, 1, 28, 1, true).translate(0, 0.5, 0), // vfx-r54: wider at her feet (r48 0.32)'),
    (RU,
     'shaft.scale.set(1.6, 15, 1.6); // vfx-r54',
     '        shaft.scale.set(0.95, 15, 0.95); // vfx-r48',
     '        shaft.scale.set(1.6, 15, 1.6); // vfx-r54 (r48 0.95)'),
    (DF,
     'smoothstep(-.4,.95,e))*.4; // vfx-r54',
     '  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e))*.6; // vfx-r50: darker, so she is the bright thing in it\n',
     '  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e))*.4; // vfx-r54: darker again (r50 .6), so she is the bright thing in it\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r54")


def backup():
    if REMOVE or os.path.isdir(BACKUP):
        return
    import hashlib, shutil
    os.makedirs(BACKUP)
    lines = []
    for f in sorted({e[0] for e in SWAPS}):
        src = os.path.join(ROOT, f)
        shutil.copy2(src, os.path.join(BACKUP, os.path.basename(f)))
        lines.append("%s  %s" % (hashlib.md5(open(src, "rb").read()).hexdigest(), f))
    open(os.path.join(BACKUP, "MANIFEST"), "w").write("\n".join(lines) + "\n")


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        if new not in s:
            return
        old, new = new, old
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old[:90], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
