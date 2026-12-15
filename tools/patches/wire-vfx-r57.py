"""VFX loop round 57: the water-glass greatsword (r56) in frame, as the clip has it (C:/Users/PC/Videos/1215/1215-1.mp4,
2.0-2.5 s).

    python tools/patches/wire-vfx-r57.py            put the changes in
    python tools/patches/wire-vfx-r57.py --remove   take them out again

A probe at 2.1 s found the greatsword drawn but above the frame: it rose straight up from 0.6 m over her hand while
shot 6 looked at her face. It is now rooted in her right hand and leans toward the right of the frame (the clip's
mass runs from her raised hand across the top of the picture), and shot 6 looks higher (2.2 m, was 1.8).
Backup before the first run: work/kit/backup-vfx-r57/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
RU = "src/rinult.ts"
SWAPS = [
    (DF,
     '// vfx-r57: rooted in her right hand',
     '    bladeSpan(cineHilt, cineTip);\n',
     '    bladeSpan(cineHilt, cineTip);\n    bone("RightHand")?.getWorldPosition(cineHilt); // vfx-r57: rooted in her right hand (the glass greatsword)\n'),
    (RU,
     'x.addScaledVector(y, 1.2).normalize(); // vfx-r57',
     '          glass.position.copy(blade.hilt);\n          z.subVectors(camera.position, blade.hilt);\n',
     '          glass.position.copy(blade.hilt);\n          y.setFromMatrixColumn(camera.matrixWorld, 0);\n          x.addScaledVector(y, 1.2).normalize(); // vfx-r57: leans to the right of the frame, as the clip\n          z.subVectors(camera.position, blade.hilt);\n'),
    (RC,
     'vfx-r57: up, so the glass greatsword',
     '        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; vfx-r53: round to her back-left, as the clip\n        [-1.0, 1.5, 0.5],\n        [-0.75, 1.55, -0.7],\n      ],\n      look: [[0, 1.8, 0]],',
     '        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; vfx-r53: round to her back-left, as the clip\n        [-1.0, 1.5, 0.5],\n        [-0.75, 1.55, -0.7],\n      ],\n      look: [[0, 2.2, 0]], // vfx-r57: up, so the glass greatsword over her hand is in frame (1.8)'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r57")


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
