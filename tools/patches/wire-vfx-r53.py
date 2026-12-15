"""VFX loop round 53: Skyrend's timing after the cut, measured against the clip (C:/Users/PC/Videos/1215/1215-1.mp4).

    python tools/patches/wire-vfx-r53.py            put the changes in
    python tools/patches/wire-vfx-r53.py --remove   take them out again

Frame by frame the sequence ran 0.4-0.5 s ahead of the clip after the cut: the clip holds the torn sky in colour about
0.7 s (0.45), its black-and-white frames 0.95 s (0.73) and the line drawing 0.7 s (0.42). The floor rift lasts 3.0 s
(2.5) so the colour return still finds it, and the tear itself 1.1 s (0.85); the camera hands back later by the same amount. A starburst at her as the
white lance leaves the tear (the clip's white figure in rays, just before the ink). The transformation's shot 6 ends
behind her left shoulder, as the clip turns away from her.
Backup before the first run: work/kit/backup-vfx-r53/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RC = "src/rincinematics.ts"
SWAPS = [
    (DF,
     'const SKETCH_HOLD',
     "// vfx-r48: in the clip's order and length (0.73 s, was 0.2 s): white, the strokes inverted, the brush mass, white\n// strokes on black, the white line, inverted again.\nconst INK: [number, number][] = [\n  [8, 3],\n  [9, 6],\n  [7, 7],\n  [5, 14],\n  [6, 9],\n  [9, 5],\n];\nconst INK_LONGER = (44 - 12) / 60; // vfx-r48: seconds longer than r44's frames, for the hand-back\n",
     "// vfx-r53: timed on the clip (0.95 s, r48 0.73 s): white, the strokes inverted, the brush mass, white strokes on\n// black, the white line, inverted again.\nconst INK: [number, number][] = [\n  [8, 4],\n  [9, 8],\n  [7, 9],\n  [5, 18],\n  [6, 12],\n  [9, 6],\n];\nconst SKETCH_HOLD = 0.7; // vfx-r53: the line drawing holds as long as the clip's (0.42)\nconst INK_LONGER = (57 - 12) / 60 + (SKETCH_HOLD - 0.42); // vfx-r53: seconds later than r44's ink and line drawing, for the hand-back\n"),
    (DF,
     'const TEAR = 0.7; // vfx-r53',
     '  const TEAR = 0.45; // vfx-r44 (was 0.2)',
     "  const TEAR = 0.7; // vfx-r53: the clip's hold (0.45); vfx-r44 (was 0.2)"),
    (DF,
     'f.hit - f.drawn >= SKETCH_HOLD',
     'else if (f.hit - f.drawn >= 0.42 && riftLeft > 0 && asc()) aftermath();',
     'else if (f.hit - f.drawn >= SKETCH_HOLD && riftLeft > 0 && asc()) aftermath(); // vfx-r53'),
    (DF,
     'riftLeft = 3.0; // vfx-r53',
     '    riftLeft = 2.5;\n',
     '    riftLeft = 3.0; // vfx-r53: outlasts the longer tear, ink and line drawing (2.5)\n'),
    (DF,
     'cine.burst(u1, 3.0, 0.3); // vfx-r53',
     '          shapes.glint(u1, 2.4, 0.25);\n',
     '          shapes.glint(u1, 2.4, 0.25);\n          cine.burst(u1, 3.0, 0.3); // vfx-r53: rays round the lance, as the clip goes white\n'),
    (RC,
     'vfx-r53: round to her back-left',
     '        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; round to her side\n        [-0.95, 1.5, 0.8],\n        [-0.8, 1.55, 0.0],\n      ],\n      look: [[0, 1.8, 0]],',
     '        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; vfx-r53: round to her back-left, as the clip\n        [-1.0, 1.5, 0.5],\n        [-0.75, 1.55, -0.7],\n      ],\n      look: [[0, 1.8, 0]],'),
    (DF,
     'beamLeft = 1.1; // vfx-r53',
     '    beamLeft = 0.85; // vfx-r44 (was 0.6)\n',
     '    beamLeft = 1.1; // vfx-r53: the tear holds in colour as long as the clip (0.85); vfx-r44 (was 0.6)\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r53")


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
